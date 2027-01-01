/* ============================================================
   MOON WARS — renderer.js
   Main canvas rendering pipeline.
   Owns the canvas, manages resolution, orchestrates all
   draw calls in correct layer order.
   ============================================================ */

'use strict';

const Renderer = (() => {

  let _canvas  = null;
  let _ctx     = null;
  /* ══ THE SCREEN (update109, 1920×1080 — part 1, the foundation) ══════
   *
   * LOGICAL is the screen the game is laid out for: 1920×1080, 16:9. It is
   * fitted to the window with its proportions kept (the empty strips are
   * the container's background — letterbox), and the canvas BACKING is
   * the real pixels it covers × devicePixelRatio, so nothing is drawn
   * small and stretched up any more: text and lines are sharp at any size.
   *
   * DESIGN is the coordinate space the screens still draw in, 1280×720,
   * until each one is laid out natively (packages 2–4). One transform maps
   * it onto the backing — at Full HD that is ×1.5, at 4K ×3 — and the
   * mouse comes back through the same numbers (`Input.toCanvas`). When a
   * screen goes native, DESIGN becomes LOGICAL and the transform ×1.
   * Every number about the screen's size is here and nowhere else. */
  const LOGICAL = Object.freeze({ W: 1920, H: 1080 });
  const DESIGN  = Object.freeze({ W: 1280, H: 720 });
  let _W       = DESIGN.W;
  let _H       = DESIGN.H;
  let _pixelRatio = 1;
  let _k       = 1;          // backing pixels per design unit

  // Parallax star layers
  const _starLayers = [
    { speed: 0.05, alpha: 0.6 },
    { speed: 0.12, alpha: 0.8 },
  ];
  let _starOffset = 0;

  // ── Init ────────────────────────────────────────────────

  /** The words on the screen with the player's own people in them (update385, Story.say) — drawn and measured the same. */
  function _castNames(ctx) {
    if (!ctx || ctx._cast || typeof Story === 'undefined' || !Story.say) return;
    ctx._cast = true;
    ['fillText', 'strokeText', 'measureText'].forEach(f => {
      const real = ctx[f]; if (typeof real !== 'function') return;
      ctx[f] = function (s, ...a) { return real.call(this, Story.say(s), ...a); };
    });
  }
  function init(canvasEl) {
    _canvas = canvasEl;
    _ctx    = _canvas.getContext('2d');
    /* the colour filter (update137): CLASSIC passes everything through */
    if (typeof Palette !== 'undefined') Palette.install(_ctx);
    _castNames(_ctx);
    _resize();
    window.addEventListener('resize', _resize);
    return _ctx;
  }

  function _resize() {
    const winW  = window.innerWidth  || LOGICAL.W;
    const winH  = window.innerHeight || LOGICAL.H;
    // Fit the 16:9 screen in the window; the container centres it.
    const fit   = Math.min(winW / LOGICAL.W, winH / LOGICAL.H);
    const cssW  = Math.max(1, Math.round(LOGICAL.W * fit));
    const cssH  = Math.max(1, Math.round(LOGICAL.H * fit));
    _pixelRatio = Math.max(1, window.devicePixelRatio || 1);

    _canvas.style.width  = cssW + 'px';
    _canvas.style.height = cssH + 'px';
    // The backing is the pixels on the glass — 1:1, so nothing is stretched.
    _canvas.width        = Math.max(1, Math.round(cssW * _pixelRatio));
    _canvas.height       = Math.max(1, Math.round(cssH * _pixelRatio));
    _k = _canvas.width / _W;
    _applyBase();

    // Inform input system of CSS→canvas scale
    const rect = _canvas.getBoundingClientRect();
    Input.setScale(
      rect.width  / _W || 1,
      rect.height / _H || 1
    );

    Camera.resize(_W, _H);
  }

  /** Design units → backing pixels. A resize resets the context, and so
   *  does nothing else: every frame starts from this (see `clear`). */
  function _applyBase() {
    if (!_ctx) return;
    _ctx.setTransform(_k, 0, 0, _k, 0, 0);
    _ctx.imageSmoothingEnabled = true;
    try { _ctx.imageSmoothingQuality = 'high'; } catch (e) { /* older engines */ }
  }

  /** How the screen is set up — read by the input mapping and the tests. */
  function screenInfo() {
    return { logical: { ...LOGICAL }, design: { ...DESIGN }, viewScale: LOGICAL.W / _W,
             backing: { w: _canvas?.width ?? 0, h: _canvas?.height ?? 0 },
             pixelRatio: _pixelRatio, k: _k };
  }

  function getCtx()    { return _ctx; }
  function getWidth()  { return _W; }
  function getHeight() { return _H; }

  // ── Clear ───────────────────────────────────────────────

  function clear() {
    _applyBase();          // a frame always starts in design units (update109)
    _ctx.clearRect(0, 0, _W, _H);
    _ctx.fillStyle = '#07080f';
    _ctx.fillRect(0, 0, _W, _H);
  }

  // ── Starfield background ─────────────────────────────────

  /** THE ONE SKY (update285, jj 1.12: „niebo nad hangarem jest inne niż background nieba stacji — wszędzie zrób takie
   *  same, użyj uniwersalnie wszędzie backgroundu gwiazd ze stacji"): the stars of `drawBackground` (bg_stars, its two
   *  layers, not moving), drawn into a rectangle of the current drawing — but laid as on the whole screen, so every
   *  window onto space (the roof's opening, the band over a hangar, past a prison's wall) shows the very sky behind
   *  the station. Returns false without the picture (the caller draws its own). */
  function drawSkyIn(ctx, x, y, w, h) {
    const stars = typeof Assets !== 'undefined' ? Assets.get?.('bg_stars') : null;
    if (!stars || !(w > 0) || !(h > 0)) return false;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const k = ctx === _ctx ? _k : 1;
    ctx.setTransform?.(k, 0, 0, k, 0, 0);
    ctx.fillStyle = '#07080f'; ctx.fillRect(0, 0, _W, _H);
    ctx.globalAlpha = 0.7; ctx.drawImage(stars, 0, 0, _W, _H);
    ctx.globalAlpha = 0.5; ctx.drawImage(stars, 0, 0, _W, _H);
    ctx.restore();
    return true;
  }

  /* THE STILL SKY, PAINTED ONCE (update394, jj 27.12: „muzyka się przycina, gra zwalnia, lagi”): behind every window that stands
     still — a room of the base, the moon's screen, a report — the two layers of stars and the Moon were stretched over the whole
     screen again every frame. Now they are drawn once at the screen's own size and laid down as one picture; a new size, another
     moon or her surface just painted: once more. The drifting sky (a flight, the title) is drawn as before. */
  const STILL_SKY = { on: true };
  const _still = new Map();
  function _stillSky(stars, opts) {
    if (!STILL_SKY.on || !stars || typeof document === 'undefined' || !document.createElement || !_canvas?.width) return null;
    const seen = !opts.noMoon && SKY_MOON.on && typeof MoonView !== 'undefined' && MoonView.charted ? MoonView.charted('luna') >= 1 : false;
    const w = _canvas.width, h = _canvas.height, m = opts.moon, key = `${w}x${h}|${opts.noMoon ? 'none' : seen}|${m ? `${m.x},${m.y},${m.k},${m.a}` : ''}`;
    let c = _still.get(key);
    if (c && c._of === stars) return c;
    c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { alpha: false }) ?? c.getContext('2d'); if (!g || !g.setTransform) return null;
    const was = _ctx, on = STILL_SKY.on;
    try { STILL_SKY.on = false; _ctx = g; _applyBase(); g.fillStyle = '#07080f'; g.fillRect(0, 0, _W, _H); drawBackground(0, opts); }
    finally { _ctx = was; STILL_SKY.on = on; }
    if (_still.size > 5) _still.clear();
    c._of = stars; _still.set(key, c);
    return c;
  }
  function drawBackground(scrollX = 0, opts = {}) {
    const stars = Assets.get('bg_stars');
    const moon  = Assets.get('bg_moon');
    if (!scrollX) { const c = _stillSky(stars, opts); if (c) { _ctx.globalAlpha = 1; _ctx.drawImage(c, 0, 0, _W, _H); return; } }

    if (stars) {
      // Layer 1: slow parallax
      const off1 = ((-scrollX * 0.05) % _W + _W) % _W;
      _ctx.globalAlpha = 0.7;
      _ctx.drawImage(stars, off1 - _W, 0, _W, _H);
      _ctx.drawImage(stars, off1,      0, _W, _H);

      // Layer 2: faster
      _ctx.globalAlpha = 0.5;
      const off2 = ((-scrollX * 0.15) % _W + _W) % _W;
      _ctx.drawImage(stars, off2 - _W, 0, _W, _H);
      _ctx.drawImage(stars, off2,      0, _W, _H);
      _ctx.globalAlpha = 1;
    } else {
      _ctx.fillStyle = '#07080f';
      _ctx.fillRect(0, 0, _W, _H);
    }

    // Moon in background (not on the title: the Sun is there, update320)
    if (!opts.noMoon && drawSkyMoon(_ctx, opts.moon)) return;       // the real one (update373)
    if (moon && !opts.noMoon) {
      _ctx.globalAlpha = 0.18;
      _ctx.drawImage(moon, _W - 260, 30, 200, 200);
      _ctx.globalAlpha = 1;
    }
  }

  /* THE MOON IN THE SKY (update373): a flat grey ring stood behind the ship on every quiet screen. Now it is Luna herself —
     the moon view's own surface, half in the Sun, a breath of light round her lit edge: small and dim behind a window,
     large and low on the right in the ship's view between fights (`FLIGHT`), where the screen was empty. Until her surface
     is painted (a second or two in the background) the old one stands in. Returns whether she was drawn. */
  const SKY_MOON = { on: true, r: 320, x: 1120, y: 130, k: 0.31, a: 0.5, FLIGHT: { x: 985, y: 362, k: 0.5, a: 1 }, DRIFT: 6 };
  function drawSkyMoon(ctx, o = {}) {
    if (!SKY_MOON.on || typeof MoonView === 'undefined' || !MoonView.portrait) return false;
    const im = MoonView.portrait('luna', SKY_MOON.r, 8, -18);
    if (!im) return false;
    const { x, y, k, a } = { ...SKY_MOON, ...o }, R = SKY_MOON.r * k;
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = a;
    const g = ctx.createRadialGradient?.(x + R * 0.2, y - R * 0.08, R * 0.86, x + R * 0.2, y - R * 0.08, R * 1.5);
    if (g) { g.addColorStop(0, 'rgba(150,180,230,0.16)'); g.addColorStop(1, 'rgba(150,180,230,0)'); ctx.fillStyle = g; ctx.fillRect(x - R * 1.6, y - R * 1.7, R * 3.4, R * 3.4); }
    ctx.drawImage(im, x - R, y - R, R * 2, R * 2);
    ctx.restore();
    return true;
  }

  /* THE TITLE'S SKY (update320, jj 12.12: „fajny background … zamiast księżyca ma być słońce"; „2. słońce zrób").
     The stars drifting as before, two slow nebula clouds, and the SUN up on the right — a white core, a gold disc darker
     at its rim, a corona that breathes, long faint rays turning very slowly, and its warm light washed over the screen
     from that corner. All gradients, no picture to load; on a context without gradients the disc alone. */
  const SUN = { fx: 0.84, fy: 0.2, r: 54 };
  function drawSun(ctx, x, y, r, t = 0) {
    const rg = (x0, y0, r0, x1, y1, r1, stops) => {
      const g = ctx.createRadialGradient?.(x0, y0, r0, x1, y1, r1);
      if (!g) return null;
      stops.forEach(([o, c]) => g.addColorStop(o, c));
      return g;
    };
    ctx.save();
    /* the light over the whole sky */
    const wash = rg(x, y, 0, x, y, Math.max(_W, _H) * 0.9, [[0, 'rgba(255,170,70,0.20)'], [0.35, 'rgba(255,120,40,0.07)'], [1, 'rgba(0,0,0,0)']]);
    if (wash) { ctx.fillStyle = wash; ctx.fillRect(0, 0, _W, _H); }
    /* the rays, turning */
    ctx.translate(x, y);
    ctx.rotate(t * 0.02);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2, len = r * (2.6 + 1.0 * Math.sin(i * 2.3 + t * 0.4)), wd = r * (i % 2 ? 0.08 : 0.14);
      ctx.save(); ctx.rotate(a);
      const g = ctx.createLinearGradient?.(0, 0, len, 0);
      if (g) { g.addColorStop(0, 'rgba(255,220,150,0.11)'); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; }
      else ctx.fillStyle = 'rgba(255,220,150,0.05)';
      ctx.beginPath(); ctx.moveTo(r * 0.6, -wd); ctx.lineTo(len, 0); ctx.lineTo(r * 0.6, wd); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.rotate(-t * 0.02);
    /* the corona, breathing */
    const br = 1 + 0.04 * Math.sin(t * 1.3);
    const cor = rg(0, 0, r * 0.8, 0, 0, r * 2.6 * br, [[0, 'rgba(255,236,180,0.75)'], [0.3, 'rgba(255,190,90,0.30)'], [1, 'rgba(255,140,40,0)']]);
    if (cor) { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(0, 0, r * 2.6 * br, 0, Math.PI * 2); ctx.fill(); }
    /* the disc: white-hot in the middle, gold, darker at the rim */
    const disc = rg(-r * 0.15, -r * 0.15, 0, 0, 0, r, [[0, '#ffffff'], [0.45, '#fff4c8'], [0.8, '#ffd070'], [1, '#f09030']]);
    ctx.fillStyle = disc ?? '#ffe39a';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  /* THE PAINTED TITLE SKY, WHEN IT COMES (update324 — GPT prompts v37): `menu_bg_far` (the Sun painted in it) still; over
     it, sliding left at their own speeds, `menu_bg_stars` and `menu_bg_dust` (added light, on black), `menu_bg_moon` (the
     horizon) and `menu_bg_debris`. Any layer missing is skipped; no far layer at all → the code's sky below. */
  /* update326 (jj 13.12 00:51): the Sun is its own picture, drawn AFTER the stars and the dust — they pass behind it, not
     over it; the far sky has no Sun of its own any more. `sun`: a still layer at SUN's place, `d` its size over the screen's height. */
  const MENU_LAYERS = [
    { n: 'menu_bg_stars',  sp: 4,  add: true },
    { n: 'menu_bg_dust',   sp: 9,  add: true },
    { n: 'menu_sun',       sun: true, d: 0.42 },
    { n: 'menu_bg_moon',   sp: 16 },
    { n: 'menu_bg_debris', sp: 34 },
  ];
  function _menuArt(n) { if (Assets.has && !Assets.has(n)) return null; const im = Assets.get?.(n); return im && im.width > 0 ? im : null; }   // quietly: no warning a frame
  function drawMenuPainted(t = 0) {
    const far = _menuArt('menu_bg_far');
    if (!far) return false;
    const s = Math.max(_W / far.width, _H / far.height);
    _ctx.drawImage(far, (_W - far.width * s) / 2, (_H - far.height * s) / 2, far.width * s, far.height * s);
    MENU_LAYERS.forEach(L => {
      const im = _menuArt(L.n);
      if (!im) return;
      _ctx.save();
      /* SMOOTH, NOT STEPPED (update326, jj: „animacja gwiazd paralaksy skacze, słabo płynna"): filtered, and at the
         fraction of a pixel it has reached — a whole-pixel step every quarter second was the jump */
      _ctx.imageSmoothingEnabled = true;
      if (L.sun) {
        const s = _H * L.d * (1 + 0.015 * Math.sin(t * 0.9));
        _ctx.drawImage(im, _W * SUN.fx - s / 2, _H * SUN.fy - s / 2, s, s);
        _ctx.restore();
        return;
      }
      const k = _H / im.height, w = im.width * k, off = ((t * L.sp) % w + w) % w;
      if (L.add) _ctx.globalCompositeOperation = 'lighter';
      for (let x = -off; x < _W; x += w) _ctx.drawImage(im, x, 0, w + 0.5, _H);
      _ctx.restore();
    });
    return true;
  }
  function drawMenuSky(t = 0) {
    if (drawMenuPainted(t)) return;
    drawBackground(t * 8, { noMoon: true });
    const cloud = (cx, cy, rr, col) => {
      const g = _ctx.createRadialGradient?.(cx, cy, 0, cx, cy, rr);
      if (!g) return;
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      _ctx.fillStyle = g; _ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    };
    cloud(_W * 0.18 + Math.sin(t * 0.03) * 30, _H * 0.72, _W * 0.42, 'rgba(70,40,120,0.20)');
    cloud(_W * 0.55 + Math.cos(t * 0.025) * 40, _H * 0.38, _W * 0.36, 'rgba(30,80,130,0.14)');
    cloud(_W * 0.92, _H * 0.62, _W * 0.25, 'rgba(140,60,40,0.12)');
    drawSun(_ctx, _W * SUN.fx, _H * SUN.fy, SUN.r, t);
  }

  // ── HUD ─────────────────────────────────────────────────

  /**
   * THE REPAIR, IN THE PIP (update120, jj — as FTL does it): the broken
   * pip a man is working on fills from the left in green. It used to be
   * a ring in the middle of the room, under whoever was standing there.
   * Only the LOWEST broken pip — that is the one a finished repair gives
   * back (the top ones break first).
   */
  function repairFill(ctx, x, y, w, h, progress) {
    const p = Utils.clamp(progress ?? 0, 0, 1);
    if (p <= 0) return;
    ctx.fillStyle = '#1aff8c';
    ctx.fillRect(x, y, w * p, h);
  }
  /* A LEVEL GOING UNDER A BOARDER'S FISTS (update318, jj 8.12: „nie ma postępu rozwalanych modułów na paskach, jak
     przeciwnika załogant rozwala moduły w statku"). How far the man smashing this module's console is towards the next
     level (crew.js: `_smashing`, `_sabT` of SABOTAGE_SECONDS) — the furthest of them, 0 with nobody at it. Drawn on the
     unit that goes next — the top one still working — as a red fill eating it from the right, the way repair fills a
     broken one green from the left. */
  function sabotageOf(ship, sys) {
    if (!ship || !sys || typeof CrewMember === 'undefined') return 0;
    const need = CrewMember.SABOTAGE_SECONDS || 9;
    let best = 0;
    (ship.crew ?? []).forEach(c => { if (c && c._smashing && !c.dead && c.isPlayer !== ship.isPlayer && c.roomId === sys.roomId) best = Math.max(best, (c._sabT ?? 0) / need); });
    return Utils.clamp(best, 0, 1);
  }
  function sabotageFill(ctx, x, y, w, h, progress) {
    const p = Utils.clamp(progress ?? 0, 0, 1);
    if (p <= 0) return;
    const blink = 0.75 + 0.25 * Math.sin(performance.now() / 90);
    ctx.fillStyle = `rgba(255,60,40,${blink.toFixed(3)})`;
    ctx.fillRect(x + w * (1 - p), y, w * p, h);
  }

  const _powerClickZones = [];
  let _reactorBarRect = null;     // where the lying-down reactor bar went (update130)
  function getPowerClickZones() { return _powerClickZones; }
  /** A new frame: nothing of the HUD is on the screen until it is drawn (update394). */
  function clearHudZones() { _powerClickZones.length = 0; _rosterRects = new Map(); _crewListRect = null; _crewMarkZones.length = 0; _rankZones.length = 0; }
  /* The mark strip's hover boxes. A separate list from the click
     zones on purpose: a mark is not a button, and putting it in
     `_powerClickZones` would make every tooltip a thing game.js has to
     remember NOT to act on. */
  const _crewMarkZones = [];
  /* Where the roster window starts (update97), the box the wheel works
     over, and the last selection seen — so the window follows a NEW
     selection and otherwise stays where the wheel left it. */
  let _rosterScroll = 0, _rosterBox = null, _rosterSelSeen = null;
  function rosterBox() { return _rosterBox; }
  /** One notch of the wheel over the roster. Returns true if it moved. */
  function scrollRoster(step) {
    if (!_rosterBox || !_rosterBox.max) return false;
    const was = _rosterScroll;
    _rosterScroll = Utils.clamp(_rosterScroll + Math.sign(step), 0, _rosterBox.max);
    return _rosterScroll !== was;
  }
  /** How tall the rank insignia is in a roster row (twice as wide). */
  const RANK_ROW_H = 9;
  /* The insignia's hover boxes (update96) — their own list: the mark
     strip's list is "what is happening to him", and its tests count it. */
  const _rankZones = [];
  function getRankZones() { return _rankZones; }
  function getCrewMarkZones() { return _crewMarkZones; }

  /** Tiny status icon: 'crew' | 'fire' | 'noO2' — drawn at (x,y), ~12px */
  function _statusIcon(ctx, x, y, type) {
    ctx.save();
    if (type === 'crew') {
      // Little person: head + body
      ctx.fillStyle = '#4db8ff';
      ctx.beginPath(); ctx.arc(x, y - 3, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - 3, y, 6, 6);
    } else if (type === 'fire') {
      // Orange flame triangle with yellow core
      ctx.fillStyle = '#ff7c20';
      ctx.beginPath();
      ctx.moveTo(x, y - 6); ctx.lineTo(x - 5, y + 5); ctx.lineTo(x + 5, y + 5);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd700';
      ctx.beginPath();
      ctx.moveTo(x, y - 1); ctx.lineTo(x - 2, y + 4); ctx.lineTo(x + 2, y + 4);
      ctx.closePath(); ctx.fill();
    } else if (type === 'noO2') {
      // Blue circle with slash
      ctx.strokeStyle = '#4db8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#4db8ff';
      ctx.font = '8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('O', x, y + 3);
      ctx.strokeStyle = '#ff2d44';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 5); ctx.lineTo(x + 5, y - 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Status icons for a system's room: crew present, fire, low O2 */
  function _roomStatus(ship, sys) {
    const out = [];
    if (!sys.roomId) return out;
    if (ship.crew.some(c => !c.dead && c.roomId === sys.roomId)) out.push('crew');
    if (ship.fires.hasFireInRoom(sys.roomId)) out.push('fire');
    const ro = ship.oxygen.getRoom(sys.roomId);
    if (ro && ro.isWarning) out.push('noO2');
    return out;
  }

  /**
   * EVERY crew member the player owns, wherever they are standing.
   *
   * The roster used to be a flat `playerShip.crew.forEach`, which got it
   * wrong in both directions (update42): a boarding party is moved OUT
   * of playerShip.crew and INTO enemyShip.crew the moment it casts off,
   * so your away team vanished from the panel — no portrait, no HP bar,
   * no way to select them — for the whole fight they were sent to win;
   * meanwhile enemy boarders, spiders and rats standing on YOUR deck are
   * in playerShip.crew and got rows of their own.
   *
   * Own the list explicitly: our people on our hull, then our people on
   * theirs, flagged so the panel can say where they are.
   */
  /* Men out in the wreckage (update93b) — game.js tells us who. */
  let _evaCrew = () => [];
  function setEvaCrew(fn) { _evaCrew = typeof fn === 'function' ? fn : () => []; }

  function crewRoster(state) {
    const mine = (state.playerShip?.crew ?? []).filter(c => c.isPlayer && !c.isPassenger);   // the passenger is on the JOBS line (update162)
    mine.forEach(c => { c._awayTeam = false; });
    // A survivor on a wreck joins the roster when he is aboard (update90b).
    const away = (state.enemyShip?.crew ?? []).filter(c => c.isPlayer && !c._survivor);
    away.forEach(c => { c._awayTeam = true; });
    const eva = (_evaCrew() ?? []).filter(c => c && !mine.includes(c) && !away.includes(c));
    eva.forEach(c => { c._awayTeam = true; });
    /* …and the pilot out in a fighter, or the one who ejected and waits to be picked up (update252) */
    const air = (typeof Fighters !== 'undefined' ? Fighters.crewAway(state.playerShip) : [])
      .filter(c => c && c.isPlayer && !mine.includes(c) && !away.includes(c) && !eva.includes(c));
    air.forEach(c => { c._awayTeam = true; });
    return mine.concat(away, eva, air);
  }

  /* WHERE THE COMMANDER STRIP IS. Published, because update52a makes
     it clickable from the map and the hit test must be the very
     rectangle that was drawn — two copies of these four numbers would
     drift the first time the HUD moved. */
  /* THE OLD STRIP IS GONE (update104, jj): one commander panel, the bar
     at the top with the Book, and it is up whenever a commander is aboard
     — on the map too, not only in a fight. This rectangle is now the
     bar's WHO corner (his face and name): the click that opened his
     dossier from the strip opens it from here, and the escape pod's
     badge sits right beside it, where it sat beside the strip. */
  function commanderStripRect() {
    const who = commanderBarRects().who;               // the panels in the windows' finish say it themselves (update395)
    if (who) return { ...who };
    const b = commanderBarRects().bar;
    return { x: b.x + 4, y: b.y + 4, w: 84, h: 28 };
  }
  /* THE FLIGHT PANELS IN THE WINDOWS' FINISH (update395, jj 27.12: „wybór A najlepiej wygląda"): js/flightkit.js draws them;
     where they stand, what a click finds and every number stay here. Null: the consoles of update196–394. */
  const _FK = () => (_reactorLayout === 'S' && typeof FlightKit !== 'undefined' && FlightKit.on() ? FlightKit : null);

  /* ══ THE COMMANDER'S DOSSIER (update52a) ═══════════════════
   *
   * Everything about one commander on one panel: who he is, what rank
   * and level, how far to the next, his karma and what it buys him,
   * what he has actually chosen his levels on, his specialisations,
   * and a read-only picture of his CPU board.
   *
   * It lives HERE rather than in the base screen because two places
   * open it — the mess card and the HUD strip out on the map — and a
   * second copy of this layout would be a second thing to keep true.
   * It draws and nothing else: the caller owns whether it is open and
   * where the click came from.
   *
   * Returns the rectangles the caller has to hit-test.
   */
  function drawCommanderDossier(ctx, cap, opts = {}) {
    const W = _W, H = _H;
    /* 600 across since update98 (was 520): the attribute lines say what
       each point buys, and they must clear the CPU board on the right. */
    const dkit = typeof UIKit !== 'undefined' && !!UIKit.V57?.dossier;                      // update375: his file in the kit
    const tidy = dkit && !!UIKit.SKIN?.on && !!UIKit.V57?.tidy;                              // update392
    /* 428 high (update392): room for the fullest file there is — four lines of karma, eight trades, four specialties, what
       his road gives the ship — over one row of keys. Before, two trades and a specialty put one key on the other. */
    const PW = 600, PH = tidy ? 428 : 400;
    const px = Math.round(W / 2 - PW / 2), py = Math.round(H / 2 - PH / 2);
    /* RENAME sits beside CLOSE (update54) — the file is where the
       player looks at a commander, so it is where he expects to be able
       to correct his name. Same rectangle list as everything else in
       here: the caller hit-tests exactly what was drawn. */
    const out = { panel: { x: px, y: py, w: PW, h: PH },
                  close:  { x: px + PW - 92,  y: py + PH - 38, w: 80, h: 26 },
                  rename: { x: px + PW - 184, y: py + PH - 38, w: 84, h: 26 } };
    if (!cap) return out;

    // Dim what is behind it, so the panel reads as modal.
    ctx.fillStyle = 'rgba(4,7,14,0.78)';
    ctx.fillRect(0, 0, W, H);

    if (dkit) UIKit.panel(ctx, px - 8, py - 8, PW + 16, PH + 16, { accent: '#ffd700', glass: 0.96 });
    else {
    ctx.fillStyle = 'rgba(13,17,32,0.98)';
    ctx.beginPath(); ctx.roundRect(px, py, PW, PH, 8); ctx.fill();
    ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(px, py, PW, PH, 8); ctx.stroke();
    }

    const corp = (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[cap.race]?.label)
      || cap.race || '—';
    const lvl  = cap.level ?? 1;
    const rank = (typeof rankName !== 'undefined') ? rankName(lvl) : '';

    // ── header ──
    // His own face, in gold — the portrait every crew card draws (update112).
    drawCrewPortrait(ctx, cap, px + 18, py + 18, 30, CARD_GOLD);
    ctx.fillStyle = '#ffd700';
    ctx.font = '16px Orbitron, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(String(cap.name || '—'), px + 58, py + 32);
    ctx.fillStyle = '#7a90a8';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText(`${corp}   ·   SHIP COMMANDER`, px + 58, py + 48);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#4dd8c0';
    ctx.font = '13px Share Tech Mono, monospace';
    ctx.fillText(rank, px + PW - 18, py + 32);
    // …and his insignia in front of the name of it (update96).
    drawRankInsignia(ctx, lvl, px + PW - 18 - ctx.measureText(rank).width - 30, py + 21, 12);
    ctx.fillStyle = '#7a90a8';
    ctx.font = '10px Share Tech Mono, monospace';
    const maxL = (typeof Commander !== 'undefined') ? Commander.MAX_LEVEL : 24;
    ctx.fillText(`LEVEL ${lvl} / ${maxL}`, px + PW - 18, py + 48);
    ctx.textAlign = 'left';

    /* ── the XP bar, on its own line with nothing beside it.
       Crowding this was exactly what made the mess card unreadable. */
    const need = (typeof Commander !== 'undefined') ? Commander.xpToNext(cap) : 0;
    const prog = (typeof Commander !== 'undefined') ? Commander.xpProgress(cap) : 0;
    ctx.fillStyle = '#0a1018';
    ctx.fillRect(px + 18, py + 62, PW - 36, 8);
    ctx.fillStyle = '#1a8cff';
    ctx.fillRect(px + 18, py + 62, (PW - 36) * Utils.clamp(prog, 0, 1), 8);
    _richLine(ctx, need ? `{xp:${Math.round(cap.xp || 0)} / ${need} XP} to the next promotion`
                        : 'TOP OF THE LADDER — no promotions left',
              px + 18, py + 82, 9, '#5f7893');

    // ── left column: karma, picks, bonuses ──
    const LX = px + 18;
    let ly = py + 108;
    const head = (t) => {
      ctx.fillStyle = '#4db8ff'; ctx.font = '10px Orbitron, monospace';
      ctx.fillText(t, LX, ly); ly += 16;
    };
    const line = (t, col = '#c8d8f0') => {
      ctx.fillStyle = col; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(t, LX, ly); ly += 14;
    };

    head('KARMA');
    const karma = Math.round(cap.karma ?? 50);
    /* THE WEIGHING MOVED UNDER HIS BOARD (update318, jj 8.12: „info Ma'ata… pod DESTINY, na równo z kwadratami, Sumer po
       lewej, Egipt po prawej — żeby było wiadomo, że to wspólna mechanika"): the bar, his number and his columns are drawn
       under the tablet board, column for column (`drawMaatBoardBar`); here, what the world makes of it. Without the board
       (no Chips), the bar stays here. */
    if (typeof Chips === 'undefined') {
      drawMaatBar(ctx, LX + 14, ly - 6, 190, karma, { h: 7, ends: true });
      ly += 16;
      line(`${karma} / 100`);
    }

    /* WHAT THE WORLD DOES ABOUT IT (update61). The chip wall used to
       be the only consequence on this card, which made karma read as a
       board-layout stat. These three lines are the ports and the
       barracks, worded in commander.js so the shop banner and this
       card cannot disagree. */
    if (typeof Commander !== 'undefined' && Commander.karmaWorldLines) {
      Commander.karmaWorldLines(karma).forEach(t =>
        line(t, /\+\d|not trade/.test(t) ? '#ff9a4d'
              : /less/.test(t) ? '#4dd8c0' : '#7a90a8'));
    }
    ly += 6;

    /* ── ATTRIBUTES (update98) — what his levels went on, what each is
       worth, and a [+] beside each while points are owed: the file is
       a door to spend them as well as the promotion screen. */
    head('ATTRIBUTES');
    out.attrPlus = [];      // (update310: none — the points are spent on THE CAPTAIN'S PATH)
    if (typeof Commander !== 'undefined') {
      const owed = Commander.pointsOwed(cap);
      if (owed > 0) line(`${owed} POINT${owed > 1 ? 'S' : ''} TO SPEND — on THE CAPTAIN'S PATH below`, '#ffd700');
      Commander.ATTRS.forEach(k => {
        const n = Commander.attr(cap, k);
        ctx.fillStyle = '#c8d8f0'; ctx.font = '10px Share Tech Mono, monospace';
        /* each attribute with its icon, in its colour (update291, jj 3.12: „atrybuty kapitana też info ikonek wszędzie") */
        const tc = (typeof RichText !== 'undefined' && RichText.TERMS[k]) ? RichText.TERMS[k].col : '#c8d8f0';
        drawStatIcon(ctx, k, LX + 18, ly - 9, 10, tc);
        ctx.fillStyle = tc;
        ctx.fillText(`${Commander.ATTR_LABEL[k]} ${n}`, LX + 31, ly);
        ctx.fillStyle = n ? '#1aff8c' : '#4a6080';
        ctx.font = '9px Share Tech Mono, monospace';
        ctx.fillText(Commander.attrLine(cap, k), LX + 130, ly);
        ctx.font = '10px Share Tech Mono, monospace';
        if (false) {             // update310: the [+] went to the tree
          const z = { attr: k, x: LX, y: ly - 10, w: 14, h: 13 };
          const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, z.x, z.y, z.w, z.h);
          ctx.fillStyle = hot ? 'rgba(255,215,0,0.25)' : 'rgba(20,30,50,0.9)';
          ctx.fillRect(z.x, z.y, z.w, z.h);
          ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 1;
          ctx.strokeRect(z.x + 0.5, z.y + 0.5, z.w - 1, z.h - 1);
          ctx.fillStyle = '#ffd700'; ctx.textAlign = 'center';
          ctx.fillText('+', z.x + z.w / 2, z.y + 10);
          ctx.textAlign = 'left';
        }
        ly += 14;
      });
      line(`Knowledge now ${Math.floor(Commander.knowledge(cap))} / ${Commander.knowledgeMax(cap)}`, '#b9a0ff');
      line('Leadership and endurance: his own corporation only', '#5f7893');
    }
    ly += 6;

    /* ── SPECIALISATIONS. The one thing the mess card could not say
       before update52a, and the one the player most needs: a skill
       counts only when it is FULLY mastered, 3 of 3. A crewman with
       three skills at one square each brings NOTHING here, and the
       panel has to say so in words rather than by showing a blank. */
    head('SPECIALISATIONS');
    const spec = Array.isArray(cap.specialties) ? cap.specialties : [];
    /* side by side, as many as go beside his board, then the next row (update392) */
    const flow = (list) => {
      const right = px + PW - 204; let sx = LX;
      list.forEach(q => {
        ctx.font = '10px Share Tech Mono, monospace';
        const tw = ctx.measureText?.(q.t)?.width ?? 50, w = 14 + tw + (q.star ? 16 : 0);
        if (sx > LX && sx + w > right) { sx = LX; ly += 15; }
        q.icon(sx, ly - 9);
        ctx.fillStyle = q.col; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(q.t, sx + 14, ly);
        if (q.star) drawSpecStar(ctx, sx + 18 + tw, ly - 9, 11);
        sx += w + 14;
      });
      ly += 15;
    };
    const skillName = (k) => (typeof SKILL_DEFS !== 'undefined' && SKILL_DEFS[k]?.label) || k;
    if (!spec.length) {
      line('none', '#ff7c20');
      line('a skill counts only at 3/3', '#5f7893');
    } else if (tidy) flow(spec.map(k => ({ t: skillName(k), col: '#4dd8c0', star: SPEC.on, icon: (x, y) => drawSpecialties(ctx, [k], x, y, 10) })));
    else {
      /* Each with its icon (update96) — the same one the roster, the
         barracks and the mess card draw. */
      spec.forEach(k => {
        drawSpecialties(ctx, [k], LX, ly - 9, 10);
        ctx.fillStyle = '#4dd8c0'; ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText((typeof SKILL_DEFS !== 'undefined' && SKILL_DEFS[k]?.label) || k, LX + 14, ly);
        if (SPEC.on) drawSpecStar(ctx, LX + 18 + (ctx.measureText?.((typeof SKILL_DEFS !== 'undefined' && SKILL_DEFS[k]?.label) || k)?.width ?? 40), ly - 9, 11);
        ly += 14;
      });
    }
    /* THE CAPTAIN'S PATH (update306): what he took on the tree, in its path's colour, and the key to it */
    if (typeof Commander !== 'undefined' && Commander.TREE_PATHS) {
      const road = (cap.tree ?? []).map(k => ({ p: Commander.pathOf(k), o: Commander.ORDERS[k] })).filter(q => q.p && q.o);
      if (tidy) { if (road.length) flow(road.map(({ p, o }) => ({ t: o.label, col: p.col, icon: (x, y) => drawStatIcon(ctx, p.attr, x, y, 10, p.col) }))); }      // the sign of its path says which one
      else road.forEach(({ p, o }) => line(`${o.label} · ${p.label}`, p.col));
      /* WHAT HIS ROAD GIVES THE SHIP (update320): one line, only what he has */
      const sb = Commander.shipBonus?.(cap);
      if (sb) {
        const bits = [];
        if (sb.power) bits.push(`+${sb.power} power`);
        if (sb.heat)  bits.push(`−${Math.round(sb.heat * 100)}% heat`);
        if (sb.air)   bits.push(`−${Math.round(sb.air * 100)}% air`);
        if (sb.he2)   bits.push(`−${Math.round(sb.he2 * 100)}% He2`);
        if (bits.length) line(`SHIP ${bits.join(' · ')}`, '#9fd8c0');
      }
      /* the button to it (update310): where his points go now */
      const owedP = Commander.pointsOwed(cap);
      const z = tidy ? { x: LX, y: out.close.y, w: 214, h: 26 } : { x: LX, y: ly - 11, w: 300, h: 18 };      // in the row of his keys (update392)
      const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, z.x, z.y, z.w, z.h);
      if (tidy) UIKit.button(ctx, z.x, z.y, z.w, z.h, owedP ? `THE CAPTAIN'S PATH (${owedP})  [T]` : `THE CAPTAIN'S PATH ${Commander.knownSpecs(cap).length}/${Commander.TREE_MAX_SPECS}  [T]`,
        { accent: '#ffd700', icon: 'upgrade', size: 12, on: !!owedP, state: hot ? 'hover' : 'normal' });
      else {
      ctx.fillStyle = hot ? 'rgba(255,215,0,0.22)' : (owedP ? 'rgba(60,48,10,0.9)' : 'rgba(20,30,50,0.9)'); ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = owedP ? '#ffd700' : '#ffd27a'; ctx.lineWidth = 1; ctx.strokeRect(z.x + 0.5, z.y + 0.5, z.w - 1, z.h - 1);
      ctx.fillStyle = owedP ? '#ffd700' : '#ffd27a'; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText(owedP ? `✦ ${owedP} POINT${owedP > 1 ? 'S' : ''} — THE CAPTAIN'S PATH [T]` : `✦ THE CAPTAIN'S PATH [T] — ${Commander.knownSpecs(cap).length}/${Commander.TREE_MAX_SPECS} specialties`, z.x + 8, z.y + 13);
      }
      out.path = z;
      if (!tidy) ly += 22;
    }

    // ── right column: the CPU board, read-only ──
    if (typeof Chips !== 'undefined') {
      const CELL = 30, GAP = 4;
      const bw = Chips.COLS * CELL + (Chips.COLS - 1) * GAP;
      const bx = px + PW - 18 - bw, by = py + 122;
      ctx.fillStyle = '#4db8ff'; ctx.font = '10px Orbitron, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('DESTINY TABLETS', bx, by - 14);
      ctx.fillStyle = '#5f7893'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${Chips.cellsFor(lvl)}/${Chips.COLS * Chips.ROWS} cells`,
                   bx + bw, by - 14);
      ctx.textAlign = 'left';

      const grid = Chips.board(cap);
      for (let y = 0; y < Chips.ROWS; y++) {
        for (let x = 0; x < Chips.COLS; x++) {
          const cx = bx + x * (CELL + GAP), cy = by + y * (CELL + GAP);
          const open = Chips.cellOpen(cap, x, y);
          const wall = Chips.sideOfColumn(x, cap.karma) === 'wall';
          ctx.fillStyle = !open ? 'rgba(26,28,34,0.95)'
                        : wall  ? 'rgba(40,26,20,0.9)'
                                : 'rgba(13,17,32,0.85)';
          ctx.beginPath(); ctx.roundRect(cx, cy, CELL, CELL, 3); ctx.fill();
          ctx.strokeStyle = !open ? '#39404e' : wall ? '#4a3324' : '#1c2740';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.roundRect(cx, cy, CELL, CELL, 3); ctx.stroke();
          if (!open) {
            ctx.fillStyle = 'rgba(150,158,175,0.55)';
            ctx.font = '9px Share Tech Mono, monospace';
            ctx.textAlign = 'center';
            ctx.fillText(String(Chips.cellOpensAt(x, y)), cx + CELL / 2, cy + CELL / 2 + 3);
            ctx.textAlign = 'left';
          }
        }
      }
      // The chips themselves, drawn over the grid.
      (grid?.items || []).forEach(it => {
        const cx = bx + it.x * (CELL + GAP), cy = by + it.y * (CELL + GAP);
        const w = it.w * CELL + (it.w - 1) * GAP, h = it.h * CELL + (it.h - 1) * GAP;
        // Dark = works at nothing: the wall, INT 0 or karma (update99).
        const dead = Chips.itemLevel ? Chips.itemLevel(cap, it) <= 0 : Chips.isInert(cap, it);
        const col = (Chips.FAMILIES[it.def.chipFamily] || {}).col || '#b8c4d4';
        ctx.fillStyle = dead ? 'rgba(60,26,32,0.9)' : 'rgba(20,40,56,0.9)';
        ctx.beginPath(); ctx.roundRect(cx, cy, w, h, 3); ctx.fill();
        ctx.strokeStyle = dead ? '#ff5566' : col; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(cx, cy, w, h, 3); ctx.stroke();
        ctx.fillStyle = dead ? '#ff5566' : col;
        ctx.font = '9px Share Tech Mono, monospace';
        ctx.textAlign = 'center';
        const g = Chips.glyphOf ? Chips.glyphOf(it) : (Chips.DEFS[it.def.chipKey]?.glyph ?? '');
        ctx.fillText(it.def.record ? g : `${g} ${Chips.roman(it.def.chipLevel ?? 1)}`, cx + w / 2, cy + h / 2 + 3);
        ctx.textAlign = 'left';
      });

      /* HIS MA'AT, UNDER THE SQUARES IT RULES (update318): Sumer under the left columns, Egypt under the right, his
         feather under the wall */
      const mb = by + Chips.ROWS * (CELL + GAP);
      drawMaatBoardBar(ctx, bx, mb + 16, CELL, GAP, karma, { labels: true });
      const wall = Chips.wallColumn(karma), BW = Chips.COLS * CELL + (Chips.COLS - 1) * GAP;
      _richLine(ctx, `{sumer:${wall - 1} Sumerian} columns · {egypt:${Chips.COLS - wall} Egyptian}`, bx + BW, mb + 55, 9, '#7a90a8', 'right');   // their icons (update291)
      /* read-only: said at the foot of his file, left of the buttons */
      ctx.textAlign = 'left';
      if (tidy && opts.base) {                                  // at the base his file has the way to them (update392): it said „moved at base” there too
        const k = out.kit = { x: LX + 222, y: out.close.y, w: 154, h: 26 }, hk = Utils.pointInRect(Input.mouse.x, Input.mouse.y, k.x, k.y, k.w, k.h);
        UIKit.button(ctx, k.x, k.y, k.w, k.h, 'MOVE HIS TABLETS', { accent: '#4db8ff', icon: 'settings', size: 12, state: hk ? 'hover' : 'normal' });
      } else {
      ctx.fillStyle = '#8ea4bd';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(tidy ? 'tablets are moved at the base' : 'read-only — tablets are moved at base', LX + (tidy ? 228 : 0), out.close.y + 17);
      }
    }

    // ── close ──
    const c = out.close;
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, c.x, c.y, c.w, c.h);
    if (dkit) {
      const r2 = out.rename, h2 = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r2.x, r2.y, r2.w, r2.h);
      UIKit.button(ctx, c.x, c.y, c.w, c.h, 'CLOSE', { accent: '#4db8ff', main: !tidy, state: hot ? 'hover' : 'normal', ...(tidy ? { icon: 'cross', size: 12 } : {}) });      // the bright key is for what a window is for, not for leaving it
      UIKit.button(ctx, r2.x, r2.y, r2.w, r2.h, 'RENAME', { accent: '#9fb4cc', state: h2 ? 'hover' : 'normal', ...(tidy ? { icon: 'pencil', size: 12 } : {}) });
      ctx.textAlign = 'left';
      return out;
    }
    ctx.fillStyle = hot ? 'rgba(26,140,255,0.25)' : 'rgba(20,30,50,0.9)';
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 4); ctx.fill();
    ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 4); ctx.stroke();
    ctx.fillStyle = '#4db8ff';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CLOSE', c.x + c.w / 2, c.y + 17);

    const rn = out.rename;
    const rhot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, rn.x, rn.y, rn.w, rn.h);
    ctx.fillStyle = rhot ? 'rgba(122,144,168,0.25)' : 'rgba(20,30,50,0.9)';
    ctx.beginPath(); ctx.roundRect(rn.x, rn.y, rn.w, rn.h, 4); ctx.fill();
    ctx.strokeStyle = '#7a90a8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(rn.x, rn.y, rn.w, rn.h, 4); ctx.stroke();
    ctx.fillStyle = '#7a90a8';
    ctx.fillText('RENAME', rn.x + rn.w / 2, rn.y + 17);

    ctx.textAlign = 'left';
    return out;
  }


  /* ── WHERE EVERY ORDER BUTTON IS ─────────────────────────
   *
   * One function, one layout. game.js hit-tests BOARD, RECALL and
   * RETREAT against exactly the rectangles drawn here, so a button
   * cannot move on screen without its click moving with it.
   *
   * `top` is remembered from the last HUD frame because the panel
   * hangs under a crew list whose length changes as people die, and
   * the click arrives on the frame AFTER the draw.
   */
  /* ── PIPS INSTEAD OF BARS (update54) ──────────────────────
   *
   * A continuous bar says "some", "most", "nearly none". Pips say a
   * NUMBER: five boxes at twenty hit points each, so a crewman two
   * boxes down is forty off and the player can read that at a glance
   * without hovering. Same reasoning as the power bar, which has been
   * pips since the beginning — this brings the crew readouts in line
   * with the one readout in the game that was already legible.
   *
   * Twenty a box, not ten: ten boxes across a hundred-and-twenty pixel
   * card leaves each one four pixels wide with nothing between them,
   * which is a bar again, only uglier.
   *
   * ONE drawer for all of them, so the crew list, the roster panel and
   * the hover card cannot drift into three different-looking readouts
   * of the same number.
   */
  /* ── THE TWO SICKNESSES, AND THEIR COLOURS (update68) ──────
   *
   * ONE table, read by the crew roster here and by the crewman drawn
   * on the ship in crew.js — two places painting the same illness two
   * different greens is how the player ended up unable to tell a
   * nuisance from a death sentence.
   *
   *   plague — off a rotting body. Unpleasant, not fatal, and a
   *            medkit clears it. GREEN.
   *   virus  — off a void spider. Three fights and he is dead. RED.
   */
  const DISEASE_COL = { plague: '#3fd96b', virus: '#d9463c' };

  /* ══ WHAT IS WRONG WITH HIM, AND WHAT HE IS DOING (update76) ══
   *
   * Three complaints, one answer.
   *
   * ONE AT A TIME. The old drawing asked `c.virus ? … : c.infected ?
   * … : null`, so a man carrying BOTH showed only the virus and the
   * plague was invisible until he was cured of the worse thing. A
   * ladder of `?:` is a fine way to pick one colour and a terrible way
   * to report a condition.
   *
   * BESIDE THE NAME. They were drawn inside a 100px row that already
   * carries a portrait, a name, an HP bar and a star, so there was
   * room for exactly one mark and no room to ever add another. The
   * player asked for them "z boku" — the strip is its own column now,
   * clear of the row, and it grows sideways instead of fighting the
   * name for pixels.
   *
   * AND WHICH MODULE HE IS WORKING. The game has paid its skill bonus
   * to ONE man per module since update43 — the one at slot 0 — and has
   * never drawn that anywhere. Two gunners in a weapons bay look
   * identical to the player and only one of them is doing anything.
   * The mark is read off `consoleOperator`, the same call that pays
   * the bonus, so the picture cannot say one thing while the maths
   * does another.
   *
   * `crewMarks` is a FUNCTION, not a draw: the list can be asked for
   * and checked, which is how "both diseases show" is testable at all.
   */
/* WHERE THE LEFT COLUMN ENDS. The crew detail panel opens at this x
   and the mark strip has to live in the gutter before it, or the panel
   is drawn straight over the marks the moment anybody is selected —
   which is most of the time. Published, and read by ui.js, because
   two hand-written copies of one edge is how the panel came to sit on
   top of the strip in the first place (caught by the screenshot for
   update76, not by any assertion). */
  const CREW_PANEL_X = 142;
  /* ══ THE CREW LIST AND HIS CARD IN THE CONSOLE'S DRESS (update354) ══
     jj's GPT battle screen (16.12 15:33), stage one: the list is a plate of its own in her yard's frame, like the console
     under it — every row a dark well with his face in a frame, his house's sign and name over his hit points in pips,
     his insignia in the corner, and what he is doing in a row of icons beside the face. His card opens beside the
     plate, level with its top: a big face, AIR and FOOD with their icons, every skill with its three squares.
     One table of numbers; `on` off: the list and the card as they were (the old suites, written before it). */
  /* …and WITHOUT THE PLATE (update390, jj 26.12: „tracimy miejsce, jak mamy listę załogantów w kontenerze dodatkowym"):
     the rows stand on their own along the left edge, a bar of his house's colour on each; `plate` brings the frame and
     its tab back. ONE COUNT OF PIPS (update390, jj: „bar z HP powinien mieć tyle samo pipów co info przy załogancie"): the
     list and the card count hit points in the same boxes as the bar over his head (PIP_HP) — five for a hundred. */
  /* LOWER ROWS (update391, jj: „ikonkę broni w liście załogantów przeniósłbym jakoś delikatnie na ikonę załoganta, w prawy
     dolny róg, bez kwadratowej obramówki, a info dla załogantów — aby wyświetlało się z prawej strony, na liście przy
     załogancie; w ten sposób zwężymy góra–dół listę, więcej miejsca"): the bare row is his face, his name and his hit
     points — 30 px, not 42. What he holds lies over the corner of his face; what is true of him stands to the right of his
     row (`side`), in the middle of its height, each mark on a dark disc of its own, and his card opens past them. */
  const CREW_LOOK = { on: true, plate: false, x: 10, w: 128, pad: 8, face: 32, textX: 41, mark: 12, markStep: 13, markTop: 26,
                      get hpPer() { return PIP_HP; }, cardX: 146, cardW: 184,
                      bare: { x: 8, w: 122, gap: 2, h: 30, face: 28, textX: 38, drop: 1, side: true, sideX: 4, mark: 14, markStep: 17, room: 2 } };
  let _sideMarks = 0;                       // the most marks beside one row this frame: his card opens past them
  const _crewPlate = () => CREW_LOOK.on && CREW_LOOK.plate;
  /* THE GUNS ON A PLATE OF THEIR OWN (update355, stage two of jj's GPT battle screen: „panel broni” beside the console):
     the cards stand in her yard's frame — the console's, the list's — with WEAPONS on its tab, each card a well like a
     crew row, its AUTO switch inside the plate, the console's pipe running on along the plate's foot. `lift` raises
     the cards above that pipe. `on` off: the cards loose on the floor as before (the old suites). */
  /* NO PLATE, ONE UNDER ANOTHER (update390, jj 26.12: „ta grafika broni, jak mamy 3 lub 2, słabo wygląda — zrób bez
     kontenera i tak, aby się mieściły od 1 do 3 z boku całego panelu zarządzania, muszą być wysokościowo mniejsze"): the
     guns are low bars stacked beside the console, first at the top, their feet on its foot, three as tall as it is.
     `stack` false: the plate of update355. */
  const CONSOLE_LOOK = { on: true, stack: true, lift: 8, pad: 8, top: 10 };
  const GUN_BAR = { w: 204, h: 32, gap: 5, side: 8, auto: 26, art: 56, most: 3 };      // 312 × 42 before update391
  /* THE TOP OF THE SCREEN IN THE SAME DRESS (update356, stage three of jj's GPT battle screen: „górny pasek, karta celu
     ACT/CHAPTER, LOG w ramce”): the supplies plate in her yard's frame with a well for every group, the chapter's
     objectives card and the log window framed the same way. `on` off: all three as before (the old suites). */
  const HUD_LOOK = { on: true, cuts: [0, 76, 160, 226, 296, 390, 466] };
  let _weaponPlate = null;
  let _topPlate = null;
  let _slabPlate = null;
  /** The slabs' readout beside it this frame, or null (update391). */
  function slabPlateRect() { return _slabPlate; }
  /** The supplies plate at the top this frame (null in the old look). */
  function topPlateRect() { return _topPlate; }
  /** The weapons' plate this frame (null without guns or in the old look). */
  function weaponPlateRect() { return _weaponPlate; }
  let _crewListRect = null;
  let _rosterRects = new Map();
  /** A man's row on the crew list as last drawn, or null (update366). */
  function crewRowRect(c) { return _rosterRects.get(c) ?? null; }
  /** The plate the list stands on this frame (null when nobody is listed or the old look is on). */
  function crewListRect() { return _crewListRect; }
  function crewPanelX() {
    if (_FK()) return FlightKit.cardX();
    if (!CREW_LOOK.on) return CREW_PANEL_X;
    if (CREW_LOOK.plate) return CREW_LOOK.cardX;
    const B = CREW_LOOK.bare;
    return B.x + B.w + B.sideX + Math.max(B.room, _sideMarks) * B.markStep + 2;      // past the marks beside the rows (update391)
  }

  /* ONE ROW, INSIDE THE CARD (update80).
   *
   * It was 2 x 2 in the 28px gutter between the card and the detail
   * panel, which held exactly four marks — and update80 gives a man up
   * to eight things worth saying about him at once. The player's call:
   * "narazie zrob w jednej lini wszytkie, no i wieksze niz sa teraz".
   *
   * So the strip moved DOWN into the card, on its own line under the
   * hit points, and runs from there to `CREW_PANEL_X`. That is 124px,
   * eight marks at fifteen — more than a man can ever have at once.
   * The card is taller for it; the panel is not wider, which is the
   * constraint that mattered, because the board starts where the panel
   * ends.
   *
   * MARK_MAX stays as a fuse, not as a layout rule: nothing should
   * ever produce more than eight, and if something does, the strip
   * stops rather than painting over the board.
   */
  const MARK_STEP = 15, MARK_SIZE = 14, MARK_MAX = 8;

  /**
   * WHERE THE LEFT COLUMN HAS TO STOP (update82).
   *
   * The crew list, the order panel and the REACTOR COLUMN all live in
   * the same 130px strip down the left, and the reactor's pips grow
   * UPWARDS out of the bottom bar: at capacity 16 the topmost one
   * reaches y=412. The crew list grows DOWNWARDS. Nothing ever said
   * which of them gives way, and while a card was 26px tall and a
   * crew was three men they never met.
   *
   * update80 made the card 42px for the mark strip, and this package
   * put seven mouths on a frigate to watch the air go — and the
   * screenshot showed the order panel's heading printed straight
   * THROUGH the reactor pips: "NO S[pips]CIALISATIONS".
   *
   * So the two are told about each other, once, here. The pip geometry
   * is the same arithmetic `_drawPowerBar` draws with; if that moves,
   * this moves with it, because both read `_H`.
   */
  function leftColumnFloor(ship) {
    if (_FK()) return FlightKit.conTop() - FlightKit.TAB - 6;      // above the tab of the console (update395)
    if (_reactorLayout === 'S') return _H - 8 - SYS_PANEL.h - 8;   // above the systems panel (update134)
    const cap = ship?.reactor?.capacity ?? ship?.reactor?.ratedPower ?? 8;
    const topPip = (_H - 52) - 20 - 12 - Math.max(0, cap - 1) * 12;
    return topPip - 8;
  }
  /* Where the strip sits inside the card, and how tall the card has
     to be for it. One pair of numbers, read by the draw and by the
     row height, so the strip cannot end up hanging off the bottom. */
  const MARK_TOP = 25, CREW_ROW_H = MARK_TOP + MARK_SIZE + 3;
  /* ── THE MARK STRIP: ONE ROW, ONE ICON SET (update80) ─────
   *
   * Two changes the player asked for, and they are the same change.
   *
   * WHAT IS ON IT. It said: disease, hunger, which module he is at,
   * and (since 78) whether he is bleeding and what his hands are
   * doing. It did not say he is REPAIRING, FIGHTING, PUTTING OUT A
   * FIRE or OUT OF AIR — four of the things a player most needs to
   * see mid-battle, and all four were visible only by finding the man
   * on the deck and working it out from his animation. His words:
   * "wtedy gracz spojzy na zaloganta na liscie i wie wszytko co sie
   * dzieje w danym momecie".
   *
   * WHAT IT IS DRAWN WITH. Every mark is now a key into STAT_ICONS —
   * the game's one pictogram set — instead of a text character here
   * and a hand-drawn shape over his head in `crew.js`. The module
   * mark is the exception and stays a glyph, because "which module"
   * is answered by SYSTEM_GLYPHS, which is itself already one table
   * used everywhere.
   *
   * The pulse still means WARNING and nothing else: it is on the
   * things that get worse if ignored, and off everything that is
   * merely true.
   */
  function crewMarks(c, ship = null) {
    if (!c || c.dead) return [];        // the row itself says DEAD
    const out = [];
    /* IN A SLAB — first, and on its own. Nothing else about him is
       happening while he is under, so nothing else needs saying. */
    if (c.frozen) {
      return [{ key: 'frozen', icon: 'frozen', glyph: '❄', col: '#7fd4ff',
                pulse: false, tip: 'IN CARBONITE — every clock stopped' }];
    }
    if (c.virus)    out.push({ key: 'virus',  icon: 'plague', glyph: '☣',
                               col: DISEASE_COL.virus, pulse: true,
                               tip: 'VOID-SPIDER VIRUS' });
    if (c.infected) out.push({ key: 'plague', icon: 'plague', glyph: '☣',
                               col: DISEASE_COL.plague, pulse: true,
                               tip: 'CORPSE PLAGUE' });

    /* OUT OF AIR (update80). The same question the bottle over his
       head asks — `airFrac` against `LOW_FRACTION` — so the deck and
       the roster cannot disagree about who is suffocating. A man with
       no tank at all (vermin) has nothing to show. */
    if (typeof SUIT_AIR !== 'undefined' && typeof c.airMax === 'function'
        && c.airMax() > 0 && c.airFrac() < SUIT_AIR.LOW_FRACTION) {
      out.push({ key: 'air', icon: 'air', glyph: '◇', col: '#4db8ff', pulse: true,
                 tip: 'OUT OF AIR — his tank is nearly dry' });
    }

    /* Hunger, off the same bands the work speed is read from — not a
       second set of thresholds beside `HUNGER.EFFORT`. A hungry man
       works slower and nothing on this screen said so. */
    /* Not while he is eating (update87): the meal is the answer to the
       hunger, and "hungry" beside "eating" was two food marks at once. */
    if (typeof HUNGER !== 'undefined' && !c.isRobot && !(c.busy && c._busyAct === 'eat')) {   // no stomach (update291)
      const h = c.hunger ?? 100;
      if (h <= HUNGER.STARVING) {
        out.push({ key: 'starving', icon: 'hunger', glyph: '▼', col: '#ff2d44',
                   pulse: true, tip: 'STARVING — half speed' });
      } else if (h < HUNGER.HUNGRY) {
        out.push({ key: 'hungry', icon: 'hunger', glyph: '▼', col: '#ffb020',
                   pulse: false, tip: 'HUNGRY — slower' });
      }
    }

    /* STABLE OR STILL BLEEDING (update78). The row says INJURED for
       both, and until update78 that was the whole story: a man on the
       floor was a man on the floor. Now a bandage stops the clock and
       a medkit stands him up, and the player is being asked to spend
       doses on the difference — so the difference has to be on the
       screen. Without it "who is about to die" is a guess. */
    if (c.down) {
      out.push(c._bandaged
        ? { key: 'stable',   icon: 'medical', glyph: '✚', col: '#7fe08a',
            pulse: false, tip: 'BANDAGED — stable, but still down' }
        : { key: 'bleeding', icon: 'medical', glyph: '✚', col: '#ff2d44',
            pulse: true,  tip: 'BLEEDING OUT — he is on a clock' });
    }

    /* HANDS FULL (update78). Every one of the new orders takes a few
       seconds, and for those seconds the man is off his console —
       `crewOperating` drops him. Without this the row simply lost its
       module glyph and gave no reason, which reads as a bug. */
    if (c.busy) {
      const act = c._busyAct;
      out.push(act === 'eat'
        ? { key: 'eating', icon: 'eating', glyph: '◓', col: '#7fe08a',
            pulse: false, tip: 'EATING — hands full' }
        : { key: 'aiding', icon: 'medical', glyph: '✚', col: '#7fe08a',
            pulse: false, tip: act === 'medkit' ? 'USING A MEDKIT — hands full'
                             : act === 'heal'   ? 'TAKING A DOSE — hands full'
                                                : 'BANDAGING — hands full' });
    }

    /* ── WHAT HE IS DOING (update80) ──────────────────────────
     *
     * FIGHTING FIRST, and it is asked of the SHIP, not of his
     * animation frame: `roomContested` is the same predicate that
     * stops the room's other work, so "he is in a fight" has one
     * answer in the game and on the panel. A man swinging at a
     * boarder is not repairing, whatever his task field still says —
     * the brawl pre-empts every task in `CrewMember.update`, and a
     * panel that showed the stale task would be lying about the one
     * moment the player is watching hardest.
     */
    const fighting = ship && typeof ship.roomContested === 'function'
                  && !c._awayTeam && !c.down && ship.roomContested(c.roomId);
    if (fighting) {
      out.push({ key: 'fighting', icon: 'fight', glyph: '⚔', col: '#ff2d44',
                 pulse: true, tip: 'FIGHTING — a boarder is in the room' });
    } else if (!c.down) {
      if (c.task === TASK.FIRE) {
        out.push({ key: 'firefighting', icon: 'fire', glyph: '▲', col: '#ff7c20',
                   pulse: true, tip: 'PUTTING OUT A FIRE' });
      } else if (c.task === TASK.BREACH) {
        out.push({ key: 'patching', icon: 'breach', glyph: '▣', col: '#4db8ff',
                   pulse: true, tip: 'PATCHING A HULL BREACH' });
      } else if (c.task === TASK.REPAIR) {
        out.push({ key: 'repairing', icon: 'repair', glyph: '✚', col: '#ffb020',
                   pulse: false, tip: 'REPAIRING THE MODULE' });
      }
    }

    if (c._awayTeam && (c._inFighter || c._ejected)) {
      out.push({ key: 'away', glyph: '✈', sysType: 'hangar', col: c._ejected ? '#ffd700' : '#8fe4ff',
                 pulse: false, tip: c._ejected ? 'EJECTED — PICKED UP AFTER THE FIGHT' : 'FLYING THE FIGHTER' });
    } else if (c._awayTeam) {
      // On the enemy hull, so he is at nobody's console — and asking
      // OUR ship about HIS room id would match by coincidence and put
      // a module mark on a man who is not aboard.
      out.push({ key: 'away', icon: 'away', glyph: '»', col: '#ff7c20',
                 pulse: false, tip: 'ON THE ENEMY HULL' });
    } else if (ship && typeof ship.consoleOperator === 'function'
               && ship.consoleOperator(c.roomId) === c) {
      const room = ship.getRoomById ? ship.getRoomById(c.roomId) : null;
      const type = room?.system?.type ?? null;
      if (type) {
        // The one mark that stays a GLYPH: "which module" is answered
        // by SYSTEM_GLYPHS, which is already one table read everywhere.
        out.push({ key: 'console', glyph: systemGlyph(type), sysType: type, col: '#4db8ff',
                   pulse: false, tip: `WORKING ${String(type).toUpperCase()}` });
      }
    }
    return out.slice(0, MARK_MAX);
  }
  const PIP_HP = 20;          // hit points per box
  /* ONE COUNT FOR ONE MAN (update391, jj: „jak najeżdżamy na listę, to info pipów energii taki sam jak na liście, i info nad
     załogantem na statku — musi być uniwersalna ilość pipów wszędzie przy danym załogancie"): his hit points decide it —
     a box for every PIP_HP of his `maxHp`, five for a hundred, four for a Terra hand's eighty — and every other row of his
     (air, food, a robot's energy; the list, his card, the bar over his head, his pod in the barracks) has as many. */
  function crewPips(c) { return Math.max(1, Math.ceil((c?.maxHp || 100) / PIP_HP)); }
  /** …and one colour: green, yellow under half, red under a quarter — on the list, his card, over his head, in the base. */
  function hpCol(frac) { return frac > 0.5 ? '#1aff8c' : frac > 0.25 ? '#ffd700' : '#ff2d44'; }
  /** How many of `n` boxes are lit at `frac`: whole boxes, and one as long as there is anything left. */
  function pipsLit(frac, n) { return !(frac > 0) ? 0 : Math.max(1, Math.round(Math.min(1, frac) * n)); }

  /** ONE ROW OF THE LIST IN THE PLATE (update354): a well sunk into her yard's frame, his face in a frame of its own,
   *  his house's sign and name, his insignia in the corner, his hit points in pips (one for every `hpPer`) with his
   *  heart at their end — or the word that replaces them (DEAD, DECAYING, INJURED). The marks and the click zone are
   *  the caller's, as before. */
  function _crewRowKit(ctx, c, ship, cx, y, cw, ch, sel, away, K = CREW_LOOK) {
    const oy = K.drop ?? 0, Y = typeof ShipConsole !== 'undefined' ? ShipConsole.yard(ship) : null;
    const edge = Y?.edge ?? '#2a3d5c';
    ctx.save();
    ctx.fillStyle = sel && K.plate ? 'rgba(26,140,255,0.22)' : Utils.rgba(Y?.well ?? '#080c14', 0.92);
    ctx.fillRect(cx, y, cw, ch);
    if (sel && !K.plate) { ctx.fillStyle = 'rgba(26,140,255,0.24)'; ctx.fillRect(cx, y, cw, ch); }      // no plate behind it: the glass first, then the blue (update390)
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(cx, y, cw, 1); ctx.fillRect(cx, y, 1, ch);             // sunk: dark above
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(cx, y + ch - 1, cw, 1); ctx.fillRect(cx + cw - 1, y, 1, ch);
    if (!K.plate) { ctx.fillStyle = sel ? '#4db8ff' : Utils.rgba(edge, 0.9); ctx.fillRect(cx, y, 2, ch); }      // no frame round the list: an edge of the yard's metal on every row (update390)
    if (sel || away) {
      ctx.strokeStyle = sel ? '#4db8ff' : '#ff7c20'; ctx.lineWidth = 1.5;
      ctx.strokeRect(cx + 0.75, y + 0.75, cw - 1.5, ch - 1.5);
    }
    // his face, in a frame of the yard's metal
    const s = K.face, fx = cx + (K.plate ? 4 : 5), fy = y + Math.round((ch - s) / 2);
    const fr = s > 28 ? 2 : 1;                                                        // the frame round it: thinner in a low row
    ctx.fillStyle = '#05080e'; ctx.fillRect(fx - fr, fy - fr, s + 2 * fr, s + 2 * fr);
    ctx.strokeStyle = sel ? '#4db8ff' : edge; ctx.lineWidth = 1; ctx.strokeRect(fx - fr + 0.5, fy - fr + 0.5, s + 2 * fr - 1, s + 2 * fr - 1);
    ctx.restore();
    drawCrewPortrait(ctx, c, fx, fy, s, sel ? '#4db8ff' : null, true);
    if (c.dead || c.decaying) { ctx.fillStyle = 'rgba(10,12,18,0.62)'; ctx.fillRect(fx, fy, s, s); }
    /* WHAT HE HOLDS, OVER THE CORNER OF HIS FACE (update391): the picture alone, no box round it — a soft shadow keeps it
       off the portrait, its rarity glows by itself; pointing at it says which */
    if (K.side && !c.isPet && !c.dead && typeof CrewArms !== 'undefined' && CrewArms.of(c)) {
      const key = CrewArms.of(c), rar = CrewArms.rarityOf(c), gw = 19, gh = 11, gx = fx + s - gw + 5, gy = fy + s - gh + 1;
      ctx.save();
      const sh = ctx.createRadialGradient(gx + gw / 2, gy + gh / 2, 1, gx + gw / 2, gy + gh / 2, gw * 0.62);
      sh.addColorStop(0, 'rgba(4,6,12,0.88)'); sh.addColorStop(0.6, 'rgba(4,6,12,0.62)'); sh.addColorStop(1, 'rgba(4,6,12,0)');
      ctx.fillStyle = sh; ctx.fillRect(gx - 4, gy - 4, gw + 8, gh + 6);
      try { CrewArms.icon(ctx, key, gx + gw / 2, gy + gh / 2, CrewArms.iconScale(key, gw, gh), { w: gw, h: gh }, rar); } catch (e) { /* a picture */ }
      ctx.restore();
      _crewMarkZones.push({ x: gx, y: gy, w: gw, h: gh, tip: CrewArms.labelOf(key, rar), arm: key });
    }
    // the sign of his house and his name
    const tx = cx + K.textX, rx = cx + cw - 4;
    const gx = drawCorpGlyph(ctx, c, tx, y + 4 + oy, 9) ? 12 : 0;
    ctx.fillStyle = c.dead ? '#7a8298' : '#e2ecf8';
    ctx.font = 'bold 10px Share Tech Mono, monospace'; ctx.textAlign = 'left';
    ctx.fillText(c.name.slice(0, 7), tx + gx, y + 12 + oy);
    // his insignia in the corner — the zone opens nothing (his rank is in his card), as before
    if (!c.isRobot) {
      const IH = RANK_ROW_H, iw = IH * 2, ix = rx - iw, iy = y + 4 + oy;
      drawRankInsignia(ctx, c.rankLevel ? c.rankLevel() : 0, ix, iy, IH);
      _rankZones.push({ x: ix - 1, y: iy - 1, w: iw + 2, h: IH + 2, tip: rankTip(c), crew: c });
    }
    // his hit points in pips, or the word that replaces them
    if (c._rosterTag) {
      ctx.fillStyle = c._rosterTag.col;
      ctx.font = 'bold 9px Share Tech Mono, monospace';
      ctx.fillText(c._rosterTag.t, tx, y + 23 + oy);
    } else {
      const f = c.hp / Math.max(1, c.maxHp);
      drawPipRow(ctx, tx, y + 16 + oy, rx - 10 - tx, 7, f, crewPips(c), hpCol(f));
    }
    if (c.isRobot && typeof ShipConsole !== 'undefined' && (!c._rosterTag || c.dead)) {
      c._heart = null;
      drawRobotCell(ctx, c, rx - 7, y + 15 + oy);
    } else if (typeof ShipConsole !== 'undefined' && (!c._rosterTag || c.dead)) {
      c._heart = ShipConsole.drawCrewHeart(ctx, c, rx - 3, y + 19.5 + oy);
    }
  }

  function drawPips(ctx, x, y, w, h, value, max, col, per = PIP_HP, edge = null) {
    return drawPipRow(ctx, x, y, w, h, Utils.clamp(value ?? 0, 0, max || 0) / (max || 1), Math.max(1, Math.ceil((max || 1) / per)), col, edge);
  }
  /** `n` boxes across `w`, `frac` of them lit — the row under every count of a man (update391: `crewPips` says how many). */
  function drawPipRow(ctx, x, y, w, h, frac, n, col, edge = null) {
    const gap = n > 6 ? 1 : 2;
    const bw = Math.max(2, (w - gap * (n - 1)) / n);
    // A man on his last few points still shows ONE lit box: an empty
    // row would read as dead, and he is not.
    const lit = pipsLit(frac, n);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i < lit ? col : '#1a2030';
      ctx.fillRect(x + i * (bw + gap), y, bw, h);
      /* a dark box has a rim (update391): on his card's slate the empty ones ran into one dark strip, and nobody could count them */
      if (i >= lit && h >= 6 && !edge) { ctx.strokeStyle = 'rgba(150,172,205,0.34)'; ctx.lineWidth = 1; ctx.strokeRect(x + i * (bw + gap) + 0.5, y + 0.5, bw - 1, h - 1); }
      /* A HAIRLINE ROUND EACH BOX (update128) — on a hostile, red: the
         side is read off his health row, not off a ring round his body
         that looked like a shield (jj). */
      if (edge) {
        ctx.strokeStyle = edge; ctx.lineWidth = 1;
        ctx.strokeRect(x + i * (bw + gap) - 0.5, y - 0.5, bw + 1, h + 1);
      }
    }
  }

  let _orderTop = 300;
  /* Narrowed from 58 to 48 in update54 — the panel is 100 across now,
     matching the crew cards above it, and both stopped covering a
     quarter of the player's own hull. */
  const ORDER_BW = 48, ORDER_BH = 18, ORDER_GAP = 4, ORDER_X = 14;

  /* THE ORDERS LIVE ON THE CONSOLE'S MFD (update223, jj: "rozkazy przerzuć na panel, gdzie jest info … jak w
     Star Citizen"; "jak rozkazów już tam nie będzie pod listą załogantów, to mamy więcej miejsca na załogantów").
     With the Starfield panel and the yard's console, the seven buttons are laid into the MFD's ORDERS page;
     on another page they are nowhere (a click cannot land on a button that is not drawn) — R still retreats. */
  function _ordersInMFD() { return _reactorLayout === 'S' && typeof ShipConsole !== 'undefined' && !!ShipConsole.mfd; }
  let _hudInCombat = false;
  const NOWHERE = { x: -9999, y: -9999, w: 0, h: 0 };
  function orderRects() {
    if (_ordersInMFD() && _FK()) return FlightKit.orderRects();
    if (_ordersInMFD()) {
      const M = ShipConsole.mfd();
      if (!M || M.page !== 'orders') {
        return { crewSave: NOWHERE, crewReturn: NOWHERE, doorsOpen: NOWHERE, doorsClose: NOWHERE, board: NOWHERE, recall: NOWHERE, retreat: NOWHERE, inMFD: true };
      }
      const B = M.body, pad = 3, gap = 2, bw = Math.floor((B.w - pad * 2 - gap) / 2), bh = 12;
      const xa = B.x + pad, xb = xa + bw + gap, row = (r) => B.y + 2 + r * (bh + gap);
      return {
        crewSave:   { x: xa, y: row(0), w: bw, h: bh }, crewReturn: { x: xb, y: row(0), w: bw, h: bh },
        doorsOpen:  { x: xa, y: row(1), w: bw, h: bh }, doorsClose: { x: xb, y: row(1), w: bw, h: bh },
        board:      { x: xa, y: row(2), w: bw, h: bh }, recall:     { x: xb, y: row(2), w: bw, h: bh },
        retreat:    { x: xa, y: row(3), w: bw * 2 + gap, h: bh }, inMFD: true,
      };
    }
    const x2 = ORDER_X + ORDER_BW + ORDER_GAP;
    const row = (r) => _orderTop + 12 + r * (ORDER_BH + ORDER_GAP);
    const full = ORDER_BW * 2 + ORDER_GAP;
    const out = {
      crewSave:   { x: ORDER_X, y: row(0), w: ORDER_BW, h: ORDER_BH },
      crewReturn: { x: x2,      y: row(0), w: ORDER_BW, h: ORDER_BH },
      doorsOpen:  { x: ORDER_X, y: row(1), w: ORDER_BW, h: ORDER_BH },
      doorsClose: { x: x2,      y: row(1), w: ORDER_BW, h: ORDER_BH },
      board:      { x: ORDER_X, y: row(2), w: ORDER_BW, h: ORDER_BH },
      recall:     { x: x2,      y: row(2), w: ORDER_BW, h: ORDER_BH },
      retreat:    { x: ORDER_X, y: row(3), w: full,     h: ORDER_BH },
    };
    /* The special orders LEFT this panel in update98 — they are on the
       commander bar under the resources row (`commanderBarRects`). */
    return out;
  }

  /**
   * HOW TALL THE ORDER PANEL ACTUALLY IS (update82).
   *
   * Derived from the same arithmetic `orderRects` lays the buttons out
   * with, rather than guessed at as a round number where the crew list
   * is clipped. Since update98 it is four rows and nothing else — the
   * special orders went up to the commander bar, and the crew list
   * gets the room back.
   */
  function orderPanelHeight() {
    if (_ordersInMFD()) return 0;                    // on the MFD (update223): the crew list has the room
    // 12 lead-in, four button rows, a little air under RETREAT.
    return 12 + 4 * (ORDER_BH + ORDER_GAP) + 6;
  }

  /* ══ THE COMMANDER BAR (update98) ══════════════════════════
   *
   * jj's layout (makieta v2, 04.10): one strip under the resources row,
   * in a fight — who is in the chair, his KNOWLEDGE, and the special
   * orders he can give. Tablets and the Book join it in update B.
   *
   * One function lays it out and both the drawing and the click read
   * it, the rule from `orderRects`: a rectangle written twice is a
   * button that drifts off its own picture.
   */
  const CMD_BAR = { x: 300, y: 44, w: 615, h: 36 };
  /* Tighter since update99: eight specials, four tablets and the BOOK
     button share the strip (25 px a slot). */
  const CMD_SB = 23, CMD_SGAP = 2;
  /* ── OVER THE CREW, AND AS LONG AS IT HAS TO BE (update138) ──
   * jj: "cały panel, jaki mamy, przenieś nad listę załogantów podczas
   * wyprawy; powinien idealnie pasować, można go skrócić — teraz jest
   * długi i ma puste miejsce w środku; jak nie ma tabletu lub
   * specjalności, to nie ma powodu, aby była pusta przestrzeń".
   * In the systems-panel layout ('S') the top left is free since 134, so
   * the panel lives there: row one is who he is, his knowledge and the
   * BOOK; row two — only when he has any — his special orders and his
   * tablets, each group as wide as what is in it. The crew list starts
   * under it. The old layouts keep the long bar at the top. */
  /* row2 18, not 29 (update308, jj 7.12: „kapitana tam, gdzie ma specjalności, zwęź tę rubrykę, teraz za dużo miejsca zajmuje,
     wystarczy, że będą płaskie przyciski, nie kwadratowe"): his orders and tablets are FLAT buttons, CMD_FW × CMD_FH */
  const CMD_PANEL = { x: 14, y: 14, row1: 36, row2: 18, pad: 6, gap: 10 };
  const CMD_FW = 30, CMD_FH = 14;
  function _compactCmd() { return _reactorLayout === 'S'; }
  function commanderBarRects() {
    if (_FK()) return FlightKit.capRects();
    const cap = (typeof Commander !== 'undefined' && Commander.active) ? Commander.active() : null;
    const list = cap ? Commander.ordersFor(cap) : [];
    const quick = (cap && typeof Chips !== 'undefined' && Chips.quick) ? Chips.quick(cap) : [];
    if (_compactCmd()) {
      const P = CMD_PANEL, x = P.x, y = P.y;
      const W1 = 248 + 35 + 4;
      const step = CMD_FW + CMD_SGAP;
      const nS = list.length, nT = quick.length;
      const grp = (n) => n ? n * step - CMD_SGAP : 0;
      const row2 = nS + nT > 0;
      const specialsX = x + P.pad;
      const tabletsX = specialsX + grp(nS) + (nS && nT ? P.gap : 0);
      const W2 = row2 ? (tabletsX - x) + grp(nT) + P.pad : 0;
      const out = {
        compact: true,
        bar:       { x, y, w: Math.max(W1, W2), h: P.row1 + (row2 ? P.row2 : 0) },
        portrait:  { x: x + 4,   y: y + 4, w: 28, h: 28 },
        knowledge: { x: x + 124, y: y + 20, w: 116, h: 8 },
        specials: [], specialsX, tablets: [], tabletsX,
        book:      { x: x + 248, y: y + 5, w: 35, h: CMD_SB },
        seps: [{ x: x + 244, y: y + 5, h: P.row1 - 10 }],
      };
      if (row2) out.seps.push({ x: x + 4, y: y + P.row1, w: out.bar.w - 8, horiz: true });
      if (nS && nT) out.seps.push({ x: tabletsX - P.gap / 2, y: y + P.row1 + 4, h: P.row2 - 8 });
      const sy = y + P.row1 + 2;
      list.forEach((def, n) => out.specials.push({ key: def.key, def, x: specialsX + n * step, y: sy, w: CMD_FW, h: CMD_FH, flat: true }));
      quick.forEach((t, n) => out.tablets.push({ key: t.key, t, x: tabletsX + n * step, y: sy, w: CMD_FW, h: CMD_FH, flat: true }));
      return out;
    }
    const b = { ...CMD_BAR };
    const out = {
      seps: [{ x: b.x + 248, y: b.y + 5, h: b.h - 10 }, { x: b.x + 463, y: b.y + 5, h: b.h - 10 }],
      bar:       b,
      portrait:  { x: b.x + 4,   y: b.y + 4, w: 28, h: 28 },
      knowledge: { x: b.x + 124, y: b.y + 20, w: 116, h: 8 },
      specials:  [],
      specialsX: b.x + 256,
      tablets:   [],
      tabletsX:  b.x + 470,
      book:      { x: b.x + 576, y: b.y + 5, w: 35, h: CMD_SB },
    };
    list.forEach((def, n) => {
      out.specials.push({
        key: def.key, def,
        x: out.specialsX + n * (CMD_SB + CMD_SGAP), y: b.y + 6,
        w: CMD_SB, h: CMD_SB,
      });
    });
    /* THE QUICK BAR (update99): his chosen tablets, up to four. */
    quick.forEach((t, n) => {
      out.tablets.push({
        key: t.key, t,
        x: out.tabletsX + n * (CMD_SB + CMD_SGAP), y: b.y + 6,
        w: CMD_SB, h: CMD_SB,
      });
    });
    return out;
  }

  /** Is the bar up? Whenever somebody is in the chair (update104 — it
   *  used to be a fight only, and vanished with the last shot). */
  function _commanderBarShown(state) {
    return typeof Commander !== 'undefined'
      && !!Commander.active && !!Commander.active();
  }

  function _drawCommanderBar(ctx, state) {
    if (_FK()) { FlightKit.captain(ctx, state); return; }
    const cap = Commander.active();
    const R = commanderBarRects();
    const b = R.bar;
    const has = (typeof Game !== 'undefined' && Game.hasCommander) ? Game.hasCommander() : true;

    ctx.fillStyle = 'rgba(13,17,32,0.88)';
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 4); ctx.fill();
    ctx.strokeStyle = '#3a3320'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 4); ctx.stroke();

    // ── who ──
    const p = R.portrait;
    // His own face, gold-framed — the portrait every crew card draws (update112).
    drawCrewPortrait(ctx, cap, p.x, p.y, p.w, '#ffd700');
    ctx.fillStyle = '#ffd700';
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(_clipTo(ctx, String(cap.name || '—'), 50), b.x + 38, b.y + 14);   // the pod sits after it (update104)
    drawRankInsignia(ctx, cap.level ?? 1, b.x + 38, b.y + 19, 10);
    ctx.fillStyle = '#7a90a8';
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText(`L${cap.level ?? 1}`, b.x + 62, b.y + 28);

    // ── knowledge ──
    const k = R.knowledge;
    const have = Commander.knowledge(cap), max = Commander.knowledgeMax(cap);
    ctx.fillStyle = '#9a7fd0';
    ctx.font = '8px Share Tech Mono, monospace';
    drawStatIcon(ctx, 'knowledge', k.x, k.y - 15, 9, '#b98cff');                 // its icon (update283)
    ctx.fillText('KNOWLEDGE', k.x + 11, k.y - 7);
    ctx.textAlign = 'right';
    ctx.fillStyle = have <= 0 ? '#ff7c20' : '#d8c4ff';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText(`${Math.floor(have)}/${max}`, k.x + k.w, k.y - 6);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0a1018';
    ctx.fillRect(k.x, k.y, k.w, k.h);
    ctx.fillStyle = '#9a6bff';
    ctx.fillRect(k.x, k.y, k.w * Utils.clamp(max ? have / max : 0, 0, 1), k.h);
    // One tick per 5 — a bar of 35 should read as "seven fives".
    ctx.fillStyle = 'rgba(13,17,32,0.9)';
    for (let v = 5; v < max; v += 5) ctx.fillRect(k.x + Math.round(k.w * v / max), k.y, 1, k.h);
    /* HIS MA'AT ON THE STRIP (update291, jj 3.12: „jak dajemy na info kapitana, tam też powinna być progress linia z karmą,
       również ikonka Sumer i Egipt"): a small scale under his knowledge — the eye of Egypt, the lit run to him, the star of
       Sumer — the same colours as the big bar in his file. */
    drawMaatMini(ctx, k.x, k.y + k.h + 1, k.w - 18, cap.karma ?? 50);

    // ── the special orders ──
    ctx.fillStyle = '#2a3346';
    (R.seps || []).forEach(sp => sp.horiz ? ctx.fillRect(sp.x, sp.y, sp.w, 1) : ctx.fillRect(sp.x, sp.y, 1, sp.h));
    // the compact panel has no room for nothing: an empty group is not drawn (update138)
    if (!R.specials.length && !R.compact) {
      ctx.fillStyle = '#3a4560';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText('NO SPECIALISATIONS', R.specialsX, b.y + 22);
    }
    const inFight = !!state.enemyShip;
    R.specials.forEach(sp => {
      const used = Commander.orderUsed(sp.key);
      const cost = Commander.orderCost(sp.key);
      const afford = have >= cost;
      // Out of a fight the orders wait — drawn dark, never hidden (update104).
      const live = has && !used && afford && inFight;
      const running = sp.def.effect ? Commander.orderLeft(sp.def.effect) > 0 : 0;
      const col = used ? '#3a4560' : live ? '#4dd8c0' : '#2c5f57';
      ctx.fillStyle = running ? 'rgba(77,216,192,0.22)' : 'rgba(13,17,32,0.9)';
      ctx.beginPath(); ctx.roundRect(sp.x, sp.y, sp.w, sp.h, 3); ctx.fill();
      ctx.strokeStyle = running ? '#4dd8c0' : col; ctx.lineWidth = running ? 2 : 1;
      ctx.beginPath(); ctx.roundRect(sp.x, sp.y, sp.w, sp.h, 3); ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = (sp.flat ? '10px' : '12px') + ' Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      if (sp.flat) ctx.fillText(sp.def.glyph, sp.x + 9, sp.y + sp.h / 2 + 4);         // flat (update308): glyph left, cost right
      else ctx.fillText(sp.def.glyph, sp.x + sp.w / 2, sp.y + sp.h / 2 + 3);
      // What it costs, in the corner — purple like the pool it comes from.
      ctx.font = (sp.flat ? '8px' : '7px') + ' Share Tech Mono, monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = used ? '#3a4560' : afford ? '#b9a0ff' : '#ff7c20';
      ctx.fillText(String(cost), sp.x + sp.w - 3, sp.flat ? sp.y + sp.h - 4 : sp.y + sp.h - 2);
      ctx.textAlign = 'left';
      /* A SPENT ORDER IS STRUCK THROUGH. Grey alone reads as "not yet"
         and this one is never coming back until the next fight. */
      if (used) {
        ctx.strokeStyle = '#5a6478'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sp.x + 4, sp.y + sp.h - 4);
        ctx.lineTo(sp.x + sp.w - 4, sp.y + 4);
        ctx.stroke();
      }
      _powerClickZones.push({ ...sp, specialOrder: sp.key });
    });

    // ── the quick bar: his tablets (update99) ──
    if (!R.tablets.length && !R.compact) {
      ctx.fillStyle = '#3a4560';
      ctx.font = '8px Share Tech Mono, monospace';
      ctx.fillText('NO TABLETS', R.tabletsX, b.y + 22);
    }
    R.tablets.forEach(sl => {
      const t = sl.t, def = t.def;
      const fam = Chips.FAMILIES[def.family] || {};
      const no = Chips.useRefusal(cap, t.key, inFight ? 'combat' : 'map');
      const on = Chips.running(t.key);
      const live = has && !no;
      const col = t.eff <= 0 ? '#3a4560' : live ? fam.col : '#5a5f70';
      ctx.fillStyle = on ? 'rgba(185,166,232,0.25)' : 'rgba(13,17,32,0.9)';
      ctx.beginPath(); ctx.roundRect(sl.x, sl.y, sl.w, sl.h, 3); ctx.fill();
      ctx.strokeStyle = on ? fam.col : col; ctx.lineWidth = on ? 2 : 1;
      ctx.beginPath(); ctx.roundRect(sl.x, sl.y, sl.w, sl.h, 3); ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = (sl.flat || def.glyph.length > 1 ? '9px' : '12px') + ' Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      if (sl.flat) ctx.fillText(def.glyph, sl.x + 8, sl.y + sl.h / 2 + 3);
      else ctx.fillText(def.glyph, sl.x + sl.w / 2, sl.y + sl.h / 2 + 3);
      if (t.eff > 0) {
        ctx.font = (sl.flat ? '8px' : '7px') + ' Share Tech Mono, monospace';
        ctx.textAlign = 'right';
        const cost = Chips.costOf(t.key, t.eff);
        ctx.fillStyle = have >= cost ? '#b9a0ff' : '#ff7c20';
        ctx.fillText(String(cost), sl.x + sl.w - 3, sl.flat ? sl.y + sl.h - 4 : sl.y + sl.h - 2);
        ctx.textAlign = 'left';
        ctx.fillStyle = col;
        if (sl.flat) { ctx.font = '7px Share Tech Mono, monospace'; ctx.fillText(Chips.roman(t.eff), sl.x + 14, sl.y + sl.h - 4); }
        else ctx.fillText(Chips.roman(t.eff), sl.x + 2, sl.y + 8);
      }
      ctx.textAlign = 'left';
      _powerClickZones.push({ ...sl, tablet: t.key });
    });

    // ── THE BOOK ──
    const bk = R.book;
    const bhot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, bk.x, bk.y, bk.w, bk.h);
    ctx.fillStyle = bhot ? 'rgba(185,166,232,0.2)' : 'rgba(13,17,32,0.9)';
    ctx.beginPath(); ctx.roundRect(bk.x, bk.y, bk.w, bk.h, 3); ctx.fill();
    ctx.strokeStyle = '#b9a6e8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bk.x, bk.y, bk.w, bk.h, 3); ctx.stroke();
    ctx.fillStyle = '#d8c4ff';
    ctx.font = '8px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BOOK', bk.x + bk.w / 2, bk.y + 11);
    ctx.fillText('[B]', bk.x + bk.w / 2, bk.y + 20);
    ctx.textAlign = 'left';
    _powerClickZones.push({ ...bk, bookOpen: true });
  }

  /** What the order under the cursor is, drawn LAST so nothing covers it. */
  function _drawCommanderBarTip(ctx, inFight = true) {
    const R = commanderBarRects();
    const tab = R.tablets.find(sl =>
      Utils.pointInRect(Input.mouse.x, Input.mouse.y, sl.x, sl.y, sl.w, sl.h));
    if (tab) { _drawTabletTip(ctx, R, tab, inFight ? 'combat' : 'map'); return; }
    const hov = R.specials.find(sp =>
      Utils.pointInRect(Input.mouse.x, Input.mouse.y, sp.x, sp.y, sp.w, sp.h));
    if (!hov) return;
    const cap = Commander.active();
    const cost = Commander.orderCost(hov.key);
    const used = Commander.orderUsed(hov.key);
    const short = Commander.knowledge(cap) < cost;
    const TW = 250;
    const tx = R.compact ? R.bar.x + R.bar.w + 6 : Utils.clamp(hov.x - 10, 8, _W - TW - 8);
    const ty = R.kit ? R.bar.y + 44 : R.compact ? R.bar.y : R.bar.y + R.bar.h + 4;
    ctx.font = '8px Share Tech Mono, monospace';
    const lines = [];
    let line = '';
    String(hov.def.desc).split(' ').forEach(w => {
      const test = line + w + ' ';
      if (ctx.measureText(test).width > TW - 16) { lines.push(line); line = w + ' '; }
      else line = test;
    });
    if (line) lines.push(line);
    const th = 34 + lines.length * 10 + 14;
    ctx.fillStyle = 'rgba(8,12,22,0.96)';
    ctx.beginPath(); ctx.roundRect(tx, ty, TW, th, 4); ctx.fill();
    ctx.strokeStyle = '#4dd8c0'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(tx, ty, TW, th, 4); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4dd8c0';
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText(hov.def.label, tx + 8, ty + 14);
    /* what it costs, with the knowledge icon (update283) */
    _richLine(ctx, `{knowledge:${cost} KNOWLEDGE} · once per fight`, tx + 8, ty + 27, 9, '#b9a0ff');
    ctx.fillStyle = '#7a90a8';
    ctx.font = '8px Share Tech Mono, monospace';
    lines.forEach((l, i) => ctx.fillText(l, tx + 8, ty + 40 + i * 10));
    const ly = ty + 40 + lines.length * 10;
    ctx.fillStyle = used || short || !inFight ? '#ff7c20' : '#1aff8c';
    ctx.fillText(!inFight ? 'IN A FIGHT ONLY'
               : used ? 'ALREADY GIVEN THIS FIGHT' : short ? 'NOT ENOUGH KNOWLEDGE' : 'READY',
                 tx + 8, ly + 4);
  }

  /** Word-wrap to a width — one helper for the tips and the Book. */
  function _wrap(ctx, text, max) {
    const out = [];
    let line = '';
    String(text).split(' ').forEach(w => {
      const test = line ? line + ' ' + w : w;
      if (line && ctx.measureText(test).width > max) { out.push(line); line = w; }
      else line = test;
    });
    if (line) out.push(line);
    return out;
  }

  /** A quick-bar tablet explains itself (update99). */
  function _drawTabletTip(ctx, R, sl, where = 'combat') {
    const cap = Commander.active();
    const t = sl.t, def = t.def;
    const fam = Chips.FAMILIES[def.family] || {};
    const no = Chips.useRefusal(cap, t.key, where);
    const TW = 260;
    const tx = R.compact ? R.bar.x + R.bar.w + 6 : Utils.clamp(sl.x - 40, 8, _W - TW - 8);
    const ty = R.kit ? R.bar.y + 44 : R.compact ? R.bar.y : R.bar.y + R.bar.h + 4;
    ctx.font = '8px Share Tech Mono, monospace';
    const what = t.eff > 0 ? def.levels[t.eff - 1] : t.why;
    const lines = _wrap(ctx, what, TW - 16);
    const state = no ? _wrap(ctx, no, TW - 16) : ['READY'];
    const th = 30 + (lines.length + state.length) * 10 + 8;
    ctx.fillStyle = 'rgba(8,12,22,0.96)';
    ctx.beginPath(); ctx.roundRect(tx, ty, TW, th, 4); ctx.fill();
    ctx.strokeStyle = fam.col || '#b9a6e8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(tx, ty, TW, th, 4); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = fam.col || '#b9a6e8';
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText(`${def.label} ${Chips.roman(t.eff)}`, tx + 8, ty + 14);
    _richLine(ctx, t.eff > 0 ? `{knowledge:${Chips.costOf(t.key, t.eff)} KNOWLEDGE} · ${fam.label}` : `${fam.label} · dark`,
              tx + 8, ty + 26, 9, '#b9a0ff');
    ctx.font = '8px Share Tech Mono, monospace';
    ctx.fillStyle = '#7a90a8';
    lines.forEach((l, i) => ctx.fillText(l, tx + 8, ty + 38 + i * 10));
    ctx.fillStyle = no ? '#ff7c20' : '#1aff8c';
    state.forEach((l, i) => ctx.fillText(l, tx + 8, ty + 38 + (lines.length + i) * 10));
  }

  /* ══ THE BOOK (update99) ═══════════════════════════════════
   *
   * jj's "Księga jak w Heroes": one window over a paused fight, tabs by
   * family and one for the orders, a card per tablet kind. It DRAWS and
   * hands back its rectangles; game.js hit-tests exactly those (through
   * a context that paints nothing), so a card cannot move without its
   * click moving with it.
   */
  const BOOK_TABS = [
    { key: 'all',     label: 'ALL' },
    { key: 'neutral', label: 'NEUTRAL' },
    { key: 'egypt',   label: 'EGYPTIAN' },
    { key: 'sumer',   label: 'SUMERIAN' },
    { key: 'orders',  label: 'ORDERS' },
    { key: 'records', label: 'RECORDS' },     // update182: papyri and seals
    { key: 'chronicle', label: 'CHRONICLE' }, // update296: the pages of what the moon was
  ];

  /* ══ THE CHRONICLE (update296 — plan v3.3 pkt 14) ══════════════════════════════════════════════
   * The pages found, read where they were kept: the Book's CHRONICLE tab in flight, the café at home. On the
   * left the stages (A open, the rest nameless until their time); on the right the stage's pages in order —
   * a card for each one found (NEW until opened), a blank for each still out there — or one page, read.
   * Pure drawing, like the Book: it hands back the rectangles (`cards` of kind 'page', `back`). */
  const CHRON = { LEFT: 196, GAP: 14, COLS: 4, CARD_H: 132 };
  function _chronData() {
    const B = (typeof Base !== 'undefined' && Base.chronicleIds) ? Base : null;
    const got = B ? B.chronicleIds() : [], unread = B ? B.unreadPages() : [];
    return { got, unread, stages: (typeof Lore !== 'undefined' && Lore.chronicleStages) ? Lore.chronicleStages(got) : [] };
  }
  /* THE PAGES' PICTURES (update361, jj 17.12 — GPT v58 `chronp_<page id>`, `chronp_stage_<a|b>`, 1200×900): a page's
     card shows the middle of its picture over the title, an open page the whole picture beside its words, a stage's
     tab a strip of its cover behind its name. A page without its picture stays as it was. */
  function chronPic(id) {
    if (typeof Assets === 'undefined' || !Assets.has || !Assets.has('chronp_' + id)) return null;
    const im = Assets.get('chronp_' + id);
    return im && im.width > 0 ? im : null;
  }
  /** `img` cut to fill x, y, w, h (its middle kept; `fy` moves the cut up or down, 0.5 the middle). */
  function _coverPic(ctx, img, x, y, w, h, fy = 0.5) {
    const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) * fy, sw, sh, x, y, w, h);
  }
  const CHRON_PIC = { cardH: 64, pageW: 252, pageH: 189 };
  function _drawChronicleBody(ctx, R, st = {}) {
    const out = { cards: [], back: null, stages: [] };
    if (typeof Lore === 'undefined' || !Lore.PAGES) return out;
    /* DOWN TO THE FOOT OF THE WINDOW (update392): the pages and the stages stopped 76 px short of it — taller, the pictures too */
    const tidy = typeof UIKit !== 'undefined' && !!UIKit.SKIN?.on && !!UIKit.V57?.tidy && R.h >= 330;
    const CH = tidy ? Math.floor((R.h - 34) / 2) : CHRON.CARD_H, SP = tidy ? Math.floor((R.h + 8) / Math.max(5, _chronData().stages.length)) : 62, PH = tidy ? CH - 72 : CHRON_PIC.cardH;
    const D = _chronData(), have = new Set(D.got), unread = new Set(D.unread);
    const T = (s, x, y, col, size, al = 'left', font = 'Share Tech Mono') => { ctx.font = `${size}px ${font}, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    // ── the stages: an open one is picked by a click (update301 — with B open, A must still be readable) ──
    const shown = (st.stage && D.stages.find(s => s.key === st.stage && s.open)) || [...D.stages].reverse().find(s => s.open) || D.stages[0];
    D.stages.forEach((s, i) => {
      const r = { x: R.x, y: R.y + i * SP, w: CHRON.LEFT, h: SP - 8 };
      out.stages.push({ ...r, key: s.key, open: s.open });
      const on = s.open && shown && s.key === shown.key;
      ctx.fillStyle = on ? 'rgba(185,166,232,0.22)' : s.open ? 'rgba(185,166,232,0.10)' : 'rgba(10,12,22,0.7)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      const cover = s.open ? chronPic('stage_' + String(s.key).toLowerCase()) : null;   // update361
      if (cover) {
        ctx.save(); ctx.globalAlpha = on ? 0.55 : 0.3; _coverPic(ctx, cover, r.x, r.y, r.w, r.h, 0.55); ctx.restore();
        const g = ctx.createLinearGradient ? ctx.createLinearGradient(r.x, 0, r.x + r.w, 0) : null;
        if (g) { g.addColorStop(0, 'rgba(8,8,18,0.85)'); g.addColorStop(0.75, 'rgba(8,8,18,0.35)'); g.addColorStop(1, 'rgba(8,8,18,0.1)'); ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h); }
      }
      ctx.strokeStyle = on ? '#e8dcff' : s.open ? '#b9a6e8' : '#2a2f44'; ctx.lineWidth = on ? 2 : 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); ctx.lineWidth = 1;
      T(s.key, r.x + 10, r.y + 34, s.open ? '#d8c4ff' : '#3a4058', 22, 'left', 'Orbitron');
      if (s.open) {
        ctx.font = '10px Share Tech Mono, monospace';
        T(_clipTo(ctx, s.label ?? '', r.w - 48), r.x + 40, r.y + 18, '#e8dcff', 10);
        T(s.years ?? '', r.x + 40, r.y + 31, '#7a90a8', 9);
        const k = s.of ? s.have / s.of : 0;
        ctx.fillStyle = '#1a1830'; ctx.fillRect(r.x + 40, r.y + 39, r.w - 80, 4);
        ctx.fillStyle = k >= 1 ? '#1aff8c' : '#b9a6e8'; ctx.fillRect(r.x + 40, r.y + 39, (r.w - 80) * k, 4);
        T(`${s.have}/${s.of}`, r.x + r.w - 10, r.y + 44, k >= 1 ? '#1aff8c' : '#d8c4ff', 10, 'right');
      } else T('\u2014 not yet \u2014', r.x + 40, r.y + 31, '#75849c', 10);
    });
    const A = { x: R.x + CHRON.LEFT + CHRON.GAP, y: R.y, w: R.w - CHRON.LEFT - CHRON.GAP, h: R.h };
    const open = st.page ? Lore.pageById(st.page) : null;
    if (open && have.has(open.id)) {
      // ── one page, read ──
      const K = Lore.CHRONICLE_KINDS[open.kind] ?? { label: 'PAGE', col: '#d8c4ff' };
      ctx.fillStyle = 'rgba(14,12,24,0.96)'; ctx.fillRect(A.x, A.y, A.w, A.h);
      ctx.strokeStyle = K.col + '88'; ctx.strokeRect(A.x + 0.5, A.y + 0.5, A.w - 1, A.h - 1);
      ctx.fillStyle = K.col; ctx.fillRect(A.x, A.y, 3, A.h);
      T(`${K.label}  \u00B7  ${open.date}  \u00B7  STAGE ${open.stage}`, A.x + 20, A.y + 24, K.col, 10);
      T(open.title, A.x + 20, A.y + 52, '#f0e8ff', 18, 'left', 'Orbitron');
      ctx.font = '10px Share Tech Mono, monospace';
      T(_clipTo(ctx, open.by, A.w - 40), A.x + 20, A.y + 72, '#7a90a8', 10);
      ctx.font = '13px Share Tech Mono, monospace'; ctx.fillStyle = '#d8e2f0'; ctx.textAlign = 'left';
      const pic = chronPic(open.id);                                                      // update361
      if (pic) {
        const P = { x: A.x + 20, y: A.y + 88, w: CHRON_PIC.pageW, h: CHRON_PIC.pageH };
        ctx.fillStyle = '#05060c'; ctx.fillRect(P.x - 3, P.y - 3, P.w + 6, P.h + 6);
        ctx.drawImage(pic, P.x, P.y, P.w, P.h);
        ctx.strokeStyle = K.col + 'aa'; ctx.lineWidth = 1; ctx.strokeRect(P.x - 2.5, P.y - 2.5, P.w + 5, P.h + 5);
        out.pic = P;
        const tx = P.x + P.w + 20;
        ctx.font = '13px Share Tech Mono, monospace'; ctx.fillStyle = '#d8e2f0'; ctx.textAlign = 'left';
        _wrap(ctx, open.text, A.x + A.w - 20 - tx).slice(0, 12).forEach((l, n) => ctx.fillText(l, tx, A.y + 104 + n * 20));
      } else
      _wrap(ctx, open.text, A.w - 48).slice(0, 12).forEach((l, n) => ctx.fillText(l, A.x + 20, A.y + 104 + n * 20));
      const b = { x: A.x + 20, y: A.y + A.h - 40, w: 150, h: 26 };
      out.back = b;
      const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, b.x, b.y, b.w, b.h);
      if (tidy) UIKit.button(ctx, b.x, b.y, b.w, b.h, 'ALL PAGES', { accent: '#b9a6e8', icon: 'back', size: 12, state: hot ? 'hover' : 'normal' });
      else {
      ctx.fillStyle = hot ? 'rgba(185,166,232,0.25)' : 'rgba(20,24,40,0.9)'; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#b9a6e8'; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      T('\u25C0 ALL PAGES', b.x + b.w / 2, b.y + 17, '#d8c4ff', 11, 'center');
      }
      ctx.textAlign = 'left';
      return out;
    }
    // ── the stage's pages ──
    const stage = shown;
    const pages = Lore.PAGES.filter(p => p.stage === stage?.key);
    T(stage?.label ? `${stage.key} \u00B7 ${stage.label} \u00B7 ${stage.years}` : '', A.x, A.y + 10, '#d8c4ff', 11);
    const CW = Math.floor((A.w - (CHRON.COLS - 1) * 10) / CHRON.COLS);
    pages.forEach((p, n) => {
      const r = { x: A.x + (n % CHRON.COLS) * (CW + 10), y: A.y + 22 + Math.floor(n / CHRON.COLS) * (CH + 10), w: CW, h: CH };
      if (!have.has(p.id)) {
        ctx.setLineDash?.([4, 4]); ctx.strokeStyle = '#2f3550'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); ctx.setLineDash?.([]);
        T('?', r.x + r.w / 2, r.y + r.h / 2 + 6, '#2f3550', 22, 'center', 'Orbitron');
        T('not found yet', r.x + r.w / 2, r.y + r.h - 14, '#75849c', 10, 'center');
        return;
      }
      const K = Lore.CHRONICLE_KINDS[p.kind] ?? { label: 'PAGE', col: '#d8c4ff' };
      const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
      ctx.fillStyle = hot ? 'rgba(185,166,232,0.16)' : 'rgba(14,12,24,0.95)'; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = K.col + (hot ? 'ff' : '77'); ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      const pic = chronPic(p.id);                                                       // update361
      if (pic) {
        const ph = PH;
        ctx.save(); ctx.globalAlpha = hot ? 1 : 0.88; _coverPic(ctx, pic, r.x + 1, r.y + 1, r.w - 2, ph); ctx.restore();
        ctx.fillStyle = 'rgba(6,6,14,0.72)'; ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, 22);
        ctx.fillStyle = K.col; ctx.fillRect(r.x, r.y, r.w, 2); ctx.fillRect(r.x, r.y + ph + 1, r.w, 1);
        T(K.label, r.x + 8, r.y + 16, K.col, 9);
        T(p.date, r.x + r.w - 8, r.y + 16, '#c8d4e4', 9, 'right');
        ctx.font = '12px Share Tech Mono, monospace'; ctx.fillStyle = '#f0e8ff'; ctx.textAlign = 'left';
        _wrap(ctx, p.title, r.w - 16).slice(0, 2).forEach((l, k) => ctx.fillText(l, r.x + 8, r.y + ph + 20 + k * 15));
      } else {
      ctx.fillStyle = K.col; ctx.fillRect(r.x, r.y, r.w, 2);
      T(K.label, r.x + 8, r.y + 18, K.col, 9);
      T(p.date, r.x + r.w - 8, r.y + 18, '#7a90a8', 9, 'right');
      ctx.font = '12px Share Tech Mono, monospace'; ctx.fillStyle = '#f0e8ff'; ctx.textAlign = 'left';
      _wrap(ctx, p.title, r.w - 16).slice(0, 2).forEach((l, k) => ctx.fillText(l, r.x + 8, r.y + 42 + k * 15));
      ctx.font = '9px Share Tech Mono, monospace'; ctx.fillStyle = '#6a7a90';
      _wrap(ctx, p.by, r.w - 16).slice(0, 2).forEach((l, k) => ctx.fillText(l, r.x + 8, r.y + 84 + k * 11));
      }
      if (unread.has(p.id)) {
        ctx.fillStyle = '#ff9ad8'; ctx.fillRect(r.x + 8, r.y + r.h - 22, 34, 14);
        T('NEW', r.x + 25, r.y + r.h - 11, '#14081a', 9, 'center');
      } else T('read', r.x + 8, r.y + r.h - 11, '#4a5a70', 9);
      out.cards.push({ ...r, kind: 'page', key: p.id });
    });
    ctx.textAlign = 'left';
    return out;
  }
  /** The Chronicle on its own, over the base (the café): a panel with CLOSE. */
  function drawChronicle(ctx, st = {}) {
    const PW = 860, PH = 470;
    const px = Math.round(_W / 2 - PW / 2), py = Math.round(_H / 2 - PH / 2);
    if (typeof UIKit !== 'undefined' && UIKit.V57?.chronicle) {
      /* IN THE v57 KIT (update359, jj's GPT `v57_radio_kronika`): the kit's window, THE CHRONICLE on its plate and the
         line beside it, an amber lamp on the top edge, the pages as before inside, CLOSE in the kit — same rectangles */
      const K = UIKit;
      ctx.fillStyle = 'rgba(4,7,14,0.74)'; ctx.fillRect(0, 0, _W, _H);
      K.panel(ctx, px, py, PW, PH, { accent: '#b9a6e8', glass: 0.94 });
      const td = !!K.SKIN?.on && !!K.V57.tidy;
      if (!td) {                                                // the lamp lay across the winged sun (update392)
      ctx.fillStyle = '#05070a'; ctx.fillRect(px + PW / 2 - 50, py - 3, 100, 6);
      ctx.save(); ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 10; ctx.fillStyle = '#ffb020'; ctx.fillRect(px + PW / 2 - 46, py - 2, 92, 4); ctx.restore();
      }
      const plate = K.titlePlate(ctx, px + 18, py + 8, 'THE CHRONICLE', { accent: '#eef0ff', size: 16 });
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(plate.x + plate.w + 12, py + 12, 1, 20);
      ctx.textAlign = 'left'; ctx.fillStyle = '#c8d4e4'; ctx.font = '12px Share Tech Mono, monospace';
      ctx.fillText('pages of what the moon was, kept at the Moon Dust Caf\u00E9', plate.x + plate.w + 24, py + 27);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(px + 16, py + 44, PW - 32, 1);
      const body = _drawChronicleBody(ctx, { x: px + 20, y: py + 50, w: PW - 40, h: PH - 50 - 48 }, st);
      const close = { x: px + PW - 92, y: py + PH - 36, w: 80, h: 24 };
      const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, close.x, close.y, close.w, close.h);
      K.button(ctx, close.x - 14, close.y - 8, close.w + 14, close.h + 6, 'CLOSE', { accent: '#b9a6e8', state: hot ? 'hover' : 'normal', size: 13, icon: td ? 'cross' : undefined });
      ctx.fillStyle = '#8a9ab0'; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText(CHRON_HOW, px + 20, py + PH - 20);
      return { panel: { x: px, y: py, w: PW, h: PH }, close, cards: body.cards, back: body.back,
               stages: body.back ? [] : body.stages.filter(s => s.open), kit: true, pic: body.pic ?? null };
    }
    ctx.fillStyle = 'rgba(4,7,14,0.72)'; ctx.fillRect(0, 0, _W, _H);
    ctx.fillStyle = 'rgba(16,14,26,0.98)'; ctx.beginPath(); ctx.roundRect(px, py, PW, PH, 8); ctx.fill();
    ctx.strokeStyle = '#b9a6e8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(px, py, PW, PH, 8); ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#d8c4ff'; ctx.font = '16px Orbitron, monospace';
    ctx.fillText('THE CHRONICLE', px + 20, py + 30);
    ctx.fillStyle = '#7a90a8'; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText('pages of what the moon was, kept at the Moon Dust Caf\u00E9', px + 210, py + 28);
    const body = _drawChronicleBody(ctx, { x: px + 20, y: py + 50, w: PW - 40, h: PH - 50 - 48 }, st);
    const close = { x: px + PW - 92, y: py + PH - 36, w: 80, h: 24 };
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, close.x, close.y, close.w, close.h);
    ctx.fillStyle = hot ? 'rgba(185,166,232,0.25)' : 'rgba(20,24,40,0.9)'; ctx.beginPath(); ctx.roundRect(close.x, close.y, close.w, close.h, 4); ctx.fill();
    ctx.strokeStyle = '#b9a6e8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(close.x, close.y, close.w, close.h, 4); ctx.stroke();
    ctx.fillStyle = '#d8c4ff'; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillText('CLOSE', close.x + close.w / 2, close.y + 16);
    ctx.fillStyle = '#5f7893'; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'left';
    ctx.fillText(CHRON_HOW, px + 20, py + PH - 20);
    return { panel: { x: px, y: py, w: PW, h: PH }, close, cards: body.cards, back: body.back,
             stages: body.back ? [] : body.stages.filter(s => s.open), pic: body.pic ?? null };
  }
  /** Where pages come from, in a line under the Chronicle. */
  const CHRON_HOW = 'pages are found: the first contract won, then now and then \u00B7 a body searched \u00B7 a word with Mei (MESS)';
  function drawTabletBook(ctx, cap, st = {}) {
    const PW = 860, PH = 500;
    const px = Math.round(_W / 2 - PW / 2), py = Math.round(_H / 2 - PH / 2);
    const out = { panel: { x: px, y: py, w: PW, h: PH },
                  close: { x: px + PW - 92, y: py + PH - 36, w: 80, h: 24 },
                  tabs: [], cards: [] };
    if (!cap || typeof Chips === 'undefined') return out;
    const tab = st.tab || 'all';
    const where = st.where || 'combat';
    /* IN THE BASE'S FRAME (update391): the window was the last one in the violet of update99 — the Chronicle, which has a tab
       in it, wears the kit since update358. The same places, the same clicks; the small print a size up. */
    const kit = typeof UIKit !== 'undefined' && !!UIKit.V57?.book;
    const px8 = kit ? 9 : 8, step = kit ? 11 : 10;

    ctx.fillStyle = 'rgba(4,7,14,0.72)';
    ctx.fillRect(0, 0, _W, _H);
    let hx = px + 150;
    ctx.textAlign = 'left';
    if (kit) {
      UIKit.panel(ctx, px, py, PW, PH, { accent: '#b9a6e8', glass: 0.95 });
      const plate = UIKit.titlePlate(ctx, px + 18, py + 8, 'THE BOOK', { accent: '#eef0ff', size: 16 });
      hx = plate.x + plate.w + 16;
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = 'rgba(16,14,26,0.98)';
      ctx.beginPath(); ctx.roundRect(px, py, PW, PH, 8); ctx.fill();
      ctx.strokeStyle = '#b9a6e8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(px, py, PW, PH, 8); ctx.stroke();
      ctx.fillStyle = '#d8c4ff';
      ctx.font = '16px Orbitron, monospace';
      ctx.fillText('THE BOOK', px + 20, py + 30);
    }
    ctx.fillStyle = kit ? '#c8d4e4' : '#7a90a8';
    ctx.font = `${kit ? 11 : 10}px Share Tech Mono, monospace`;
    const have = Commander.knowledge(cap), max = Commander.knowledgeMax(cap);
    ctx.fillText(`${cap.name} · INT ${Commander.attr(cap, 'intelligence')} reads up to `
               + `Lv ${Chips.roman(Commander.tabletCap(cap))} · karma ${Math.round(cap.karma ?? 50)}`,
                 hx, py + 28);
    _richLine(ctx, `{knowledge:KNOWLEDGE ${Math.floor(have)}/${max}}`, px + PW - 20, py + 28, 12, '#d8c4ff', 'right');
    if (st.inCombat) {
      ctx.fillStyle = '#ffd700';
      ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'right';      // to the window's edge, not over it (update391)
      ctx.fillText('THE FIGHT IS PAUSED', px + PW - 20, py + 42);
    }
    ctx.textAlign = 'left';

    // ── tabs ──
    BOOK_TABS.forEach((t, i) => {
      const r = { key: t.key, x: px + 20 + i * 116, y: py + 50, w: 110, h: 22 };
      out.tabs.push(r);
      const on = t.key === tab;
      if (kit) {
        const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
        UIKit.button(ctx, r.x, r.y, r.w, r.h, t.label, { accent: '#b9a6e8', on, state: hot ? 'hover' : 'normal', size: 11, icon: null });
      } else {
      ctx.fillStyle = on ? 'rgba(185,166,232,0.22)' : 'rgba(20,24,40,0.9)';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 3); ctx.fill();
      ctx.strokeStyle = on ? '#d8c4ff' : '#3a3f58'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 3); ctx.stroke();
      ctx.fillStyle = on ? '#d8c4ff' : '#7a90a8';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(t.label, r.x + r.w / 2, r.y + 15);
      }
      ctx.textAlign = 'left';
      if (t.key === 'chronicle') {                       // pages not read yet (update296)
        const n = _chronData().unread.length;
        if (n > 0) { ctx.fillStyle = '#ff9ad8'; ctx.beginPath(); ctx.arc(r.x + r.w - 6, r.y + 4, 7, 0, Math.PI * 2); ctx.fill();
                     ctx.fillStyle = '#14081a'; ctx.font = 'bold 9px Share Tech Mono, monospace'; ctx.textAlign = 'center'; ctx.fillText(String(n), r.x + r.w - 6, r.y + 7); ctx.textAlign = 'left'; }
      }
    });

    const COLS = 4, GAP = 12, CX = px + 20, CY = py + 86;
    const CW = Math.floor((PW - 40 - GAP * (COLS - 1)) / COLS);
    const card = (n, h) => ({ x: CX + (n % COLS) * (CW + GAP), y: CY + Math.floor(n / COLS) * (h + 10), w: CW, h });
    /** Nothing under this tab: the words in the middle of the page. */
    const none = (s) => {
      if (!kit) { ctx.fillStyle = '#7a90a8'; ctx.font = '11px Share Tech Mono, monospace'; ctx.fillText(s, CX, CY + 20); return; }
      ctx.fillStyle = '#a8b8cc'; ctx.font = '12px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      _wrap(ctx, s, PW - 160).forEach((l, i) => ctx.fillText(l, px + PW / 2, py + PH / 2 + i * 18));
      ctx.textAlign = 'left';
    };
    const frame = (r, col, hot) => {
      if (kit) {                                             // dark glass, a hair of a border, the family's colour down its left side
        ctx.fillStyle = hot ? 'rgba(40,46,74,0.95)' : 'rgba(9,13,23,0.92)'; ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = Utils.rgba(col, hot ? 0.9 : 0.4); ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        ctx.fillStyle = col; ctx.fillRect(r.x, r.y, 3, r.h);
        return;
      }
      ctx.fillStyle = hot ? 'rgba(185,166,232,0.12)' : 'rgba(10,12,22,0.95)';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.stroke();
    };

    if (tab === 'chronicle') {
      const r = _drawChronicleBody(ctx, { x: CX, y: CY - 4, w: PW - 40, h: PH - 86 - 44 }, { page: st.page ?? null, stage: st.stage ?? null });
      out.cards.push(...r.cards);
      if (!r.back) r.stages.filter(s => s.open).forEach(s => out.cards.push({ ...s, kind: 'stage' }));   // update301
      out.back = r.back;
    } else if (tab === 'records') {
      /* ── THE RECORDS (update182): the recipes live HERE and nowhere
         else — jj: "trzeba znać przepis i mieć zapis". Only what is on
         his board; a record he has not found is a recipe he does not
         know. Not clicked: a record fires by itself when the recipe is
         done at FINISH. */
      const recs = Chips.records ? Chips.records(cap) : [];
      /* HEARD OF (update184): recipes Mei told him, of records he does
         not carry — greyed, so he knows what to look for. */
      const heard = (Array.isArray(cap.heard) ? cap.heard : [])
        .filter(k => RECORD_DEFS[k] && !recs.some(r => r.key === k));
      if (!recs.length && !heard.length) none('No records in his book. A papyrus (ECLIPSE) stands on the evil side of the wall, a seal (QUARTER) on the good side.');
      recs.forEach((rec, n) => {
        const r = card(n, 112);
        const K = Chips.RECORD_KINDS[rec.kind] || {};
        const no = (typeof Finish !== 'undefined') ? Finish.refusal(cap, rec.key) : null;
        out.cards.push({ kind: 'record', key: rec.key, ...r });
        frame(r, rec.on ? K.col : '#3a3f58', false);
        ctx.fillStyle = rec.on ? K.col : '#5a5f70';
        ctx.font = '14px Share Tech Mono, monospace';
        ctx.fillText(K.glyph ?? '', r.x + 8, r.y + 20);
        ctx.font = '11px Share Tech Mono, monospace';
        ctx.fillText(_clipTo(ctx, rec.def.label, r.w - 40), r.x + 34, r.y + 16);
        ctx.fillStyle = '#5f7893';
        ctx.font = `${px8}px Share Tech Mono, monospace`;
        ctx.fillText(_clipTo(ctx, `${K.label} · ${K.word} · karma ${rec.kind === 'fatality' ? '−' : '+'}${Chips.RECORD_KARMA}`, r.w - 44), r.x + 34, r.y + 27);
        ctx.fillStyle = '#c8d8f0';
        ctx.font = '9px Share Tech Mono, monospace';
        { const kn = (typeof Finish !== 'undefined' && Finish.recordCost) ? Finish.recordCost(rec.def) : Chips.RECORD_COST;   // a fatality is free (update254)
          ctx.fillText(rec.on ? `AT FINISH   ${kn ? `${kn} KN` : 'FREE'}` : 'DARK', r.x + 8, r.y + 44); }
        ctx.fillStyle = '#7a90a8';
        ctx.font = `${px8}px Share Tech Mono, monospace`;
        _wrap(ctx, rec.on ? rec.def.recipe : rec.why, r.w - 16).slice(0, 3)
          .forEach((l, i) => ctx.fillText(l, r.x + 8, r.y + 58 + i * step));
        if (rec.on) {
          const fin = typeof Finish !== 'undefined' && Finish.finishing();
          ctx.fillStyle = !no && fin ? '#1aff8c' : '#ff7c20';
          ctx.fillText(_clipTo(ctx, !no ? (fin ? 'FINISH — do it now' : 'READY') : no.replace(/^[^—]*— /, ''), r.w - 16),
                       r.x + 8, r.y + r.h - 8);
        }
      });
      heard.forEach((key, i) => {
        const r = card(recs.length + i, 112);
        const def = RECORD_DEFS[key], K = Chips.RECORD_KINDS[def.kind] || {};
        out.cards.push({ kind: 'heard', key, ...r });
        frame(r, '#3a3f58', false);
        ctx.fillStyle = '#6a6f88';
        ctx.font = '14px Share Tech Mono, monospace';
        ctx.fillText(K.glyph ?? '', r.x + 8, r.y + 20);
        ctx.font = '11px Share Tech Mono, monospace';
        ctx.fillText(_clipTo(ctx, def.label, r.w - 40), r.x + 34, r.y + 16);
        ctx.font = `${px8}px Share Tech Mono, monospace`;
        ctx.fillText(_clipTo(ctx, `HEARD OF · ${K.label} · ${K.word}`, r.w - 44), r.x + 34, r.y + 27);
        ctx.fillStyle = '#7a90a8';
        _wrap(ctx, def.recipe, r.w - 16).slice(0, 3).forEach((l, n) => ctx.fillText(l, r.x + 8, r.y + 50 + n * step));
        ctx.fillStyle = '#ff9ad8';
        ctx.fillText(_clipTo(ctx, `find the ${String(K.label).toLowerCase()} — Mei told you`, r.w - 16), r.x + 8, r.y + r.h - 8);
      });
    } else if (tab !== 'orders') {
      const quickKeys = Chips.quick(cap).map(t => t.key);
      const list = Chips.tablets(cap).filter(t => tab === 'all' || t.def.family === tab);
      if (!list.length) none(tab === 'all' ? 'No Destiny Tablets mounted. Mount them at base: MESS → DESTINY TABLETS.'
                                           : 'None of this family among his Destiny Tablets.');
      list.forEach((t, n) => {
        const r = card(n, 112);
        const fam = Chips.FAMILIES[t.def.family] || {};
        const no = Chips.useRefusal(cap, t.key, where);
        const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
        out.cards.push({ kind: 'tablet', key: t.key, ...r });
        frame(r, t.eff > 0 ? fam.col : '#3a3f58', hot);
        ctx.fillStyle = t.eff > 0 ? fam.col : '#5a5f70';
        ctx.font = '14px Share Tech Mono, monospace';
        ctx.fillText(t.def.glyph, r.x + 8, r.y + 20);
        ctx.font = '11px Share Tech Mono, monospace';
        ctx.fillText(_clipTo(ctx, t.def.label, r.w - 70), r.x + 34, r.y + 16);
        ctx.fillStyle = '#5f7893';
        ctx.font = `${px8}px Share Tech Mono, monospace`;
        ctx.fillText(_clipTo(ctx, `${fam.label} · ${t.def.title}`, r.w - 44), r.x + 34, r.y + 27);
        if (quickKeys.includes(t.key)) {
          ctx.textAlign = 'right'; ctx.fillStyle = '#ffd700';
          ctx.fillText('QUICK', r.x + r.w - 6, r.y + 13);
          ctx.textAlign = 'left';
        }
        // The level it works at, and what caps it.
        const note = Chips.capNote(cap, t);
        ctx.fillStyle = '#c8d8f0';
        ctx.font = '9px Share Tech Mono, monospace';
        ctx.fillText(t.eff > 0
          ? `Lv ${Chips.roman(t.level)}${t.eff < t.level ? ` → ${Chips.roman(t.eff)} (${note})` : ''}`
            + `   ${Chips.costOf(t.key, t.eff)} KN`
          : `Lv ${Chips.roman(t.level)} — DARK`, r.x + 8, r.y + 44);
        ctx.fillStyle = '#7a90a8';
        ctx.font = `${px8}px Share Tech Mono, monospace`;
        if (typeof RichText !== 'undefined') {
          /* WHAT IT DOES, IN THE GAME'S COLOURS (update277, C18 — Dune's research tree: "+7% evasion" in green) */
          const L = RichText.layout(ctx, RichText.auto(t.eff > 0 ? t.def.levels[t.eff - 1] : t.why), r.w - 16,
                                    { size: px8, col: t.eff > 0 ? '#9fb4cc' : '#7a90a8', lineH: step });
          L.lines = L.lines.slice(0, 3); L.h = L.lines.length * L.lh;
          RichText.drawLayout(ctx, L, r.x + 8, r.y + 50);
        } else
        _wrap(ctx, t.eff > 0 ? t.def.levels[t.eff - 1] : t.why, r.w - 16).slice(0, 3)
          .forEach((l, i) => ctx.fillText(l, r.x + 8, r.y + 58 + i * step));
        const pas = t.eff > 0 && Chips.passiveNote ? Chips.passiveNote(cap, t.key) : null;
        if (pas) {                      // update104: Re-Atum says whether the pod is there
          ctx.fillStyle = pas.ready ? '#1aff8c' : '#ff7c20';
          ctx.fillText(_clipTo(ctx, pas.text, r.w - 16), r.x + 8, r.y + r.h - 8);
        } else if (t.eff > 0) {         // a dark one already said why above
          ctx.fillStyle = no ? '#ff7c20' : '#1aff8c';
          ctx.fillText(_clipTo(ctx, no ? no.replace(/^[^—]*— /, '') : 'READY — click to use', r.w - 16),
                       r.x + 8, r.y + r.h - 8);
        }
      });
    } else {
      // ── the orders: what each costs, and whether he can give it ──
      const routine = Object.values(Commander.ROUTINE || {});
      const specials = Commander.ordersFor(cap);
      [...routine.map(d => ({ d, kind: 'routine' })), ...specials.map(d => ({ d, kind: 'order' }))]
        .forEach(({ d, kind }, n) => {
          const r = card(n, 76);
          const hot = kind === 'order' && Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
          if (kind === 'order') out.cards.push({ kind: 'order', key: d.key, ...r });
          const no = kind === 'order' ? Commander.orderRefusal(d.key, cap) : null;
          frame(r, kind === 'order' ? '#4dd8c0' : '#3a4560', hot);
          ctx.fillStyle = kind === 'order' ? '#4dd8c0' : '#c8d8f0';
          ctx.font = '11px Share Tech Mono, monospace';
          ctx.fillText(_clipTo(ctx, `${d.glyph ? d.glyph + ' ' : ''}${d.label}`, r.w - 16), r.x + 8, r.y + 16);
          _richLine(ctx, `{knowledge:${d.cost} KNOWLEDGE}${kind === 'order' ? ' · once per fight' : ' · as often as it lasts'}`,
                    r.x + 8, r.y + 30, 9, '#b9a0ff');
          ctx.fillStyle = '#7a90a8';
          ctx.font = `${px8}px Share Tech Mono, monospace`;
          ctx.fillText(_clipTo(ctx, kind === 'order' ? d.desc : 'from the order panel on the left', r.w - 16),
                       r.x + 8, r.y + 44);
          if (kind === 'order') {
            ctx.fillStyle = no || !st.inCombat ? '#ff7c20' : '#1aff8c';
            ctx.fillText(_clipTo(ctx, !st.inCombat ? 'in a fight only'
                                      : no ? no.replace(/^[^—]*— /, '') : 'READY — click to give', r.w - 16),
                         r.x + 8, r.y + r.h - 8);
          }
        });
    }

    // ── foot ──
    ctx.fillStyle = '#5f7893';
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText(tab === 'records'
                   ? 'a record fires by itself when its recipe is done at FINISH   ·   B or Esc: close'
                   : tab === 'chronicle' ? `${CHRON_HOW}   ·   B or Esc: close`
                   : 'click: use   ·   right click: on/off the quick bar   ·   B or Esc: close',
                 px + 20, py + PH - 20);
    const c = out.close;
    const hotC = Utils.pointInRect(Input.mouse.x, Input.mouse.y, c.x, c.y, c.w, c.h);
    if (kit) { UIKit.button(ctx, c.x - 14, c.y - 8, c.w + 14, c.h + 6, 'CLOSE', { accent: '#b9a6e8', state: hotC ? 'hover' : 'normal', size: 13 }); ctx.textAlign = 'left'; return out; }
    ctx.fillStyle = hotC ? 'rgba(185,166,232,0.25)' : 'rgba(20,24,40,0.9)';
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 4); ctx.fill();
    ctx.strokeStyle = '#b9a6e8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 4); ctx.stroke();
    ctx.fillStyle = '#d8c4ff';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CLOSE', c.x + c.w / 2, c.y + 16);
    ctx.textAlign = 'left';
    return out;
  }

  /* ── THE BODY MENU (update65) ─────────────────────────────
   *
   * ONE function describes it, and both the drawing below and the
   * click test in game.js read this — the rule that came out of the
   * BOARD button and `orderRects` above. A rectangle written out twice
   * is a button that drifts off the thing it is under.
   *
   * Anchored so it never runs off the canvas: a menu that opens half
   * outside the window is a menu the player cannot use, and the body
   * it belongs to can be anywhere on either hull.
   */
  /* NARROWER AND SHORTER (update68). 150x20 rows carried the full
     refusal text and the player's verdict was that the whole thing is
     "za duże za długie ze wszystkimi napisami" — a context menu that
     covers the room you are looking at.
     The reason now goes to the NOTIFICATION line instead of onto the
     row: a greyed row still tells you it is refused, and the sentence
     shows up where every other refusal in this game already shows up
     when you click it. */
  /* AND IT HANGS UNDER HIM (update69). Opening it to the SIDE put it
     on the wall — which is where the doors are — so the click that was
     meant for VENT toggled a hatch instead. Under his feet there is
     nothing but floor: the menu belongs to the man, so it sits on the
     man. Narrower again (50px) now that nothing but four short words
     has ever been drawn on a row. */
  const BODY_MENU_W = 50, BODY_MENU_ROW = 15, BODY_MENU_PAD = 3;
  const BODY_MENU_DROP = 12;              // below his feet, clear of the sprite
  /* ══ THE WHEEL (update381, jj 23.12: „prawym przyciskiem klikniesz, to masz wokoło takie kółeczko i wszystkie funkcje …
     klikamy na niego i wokół niego się otwierają … tam też należałoby dać ikonkę”) ══ What can be done with a man, round
     him: a disc an order, its icon and its word; what can be done now is filled in its colour, what cannot is hollow and
     says why under the pointer. FEED's rim is how full he is, HEAL's how much HP he has. `x, y` as before: his feet. */
  const RADIAL = { on: true, R: 50, D: 21, UP: 16, PAD: 26, OPEN: 0.14, SPREAD: 1.05 };
  const RADIAL_LOOK = {
    treat: ['TREAT', '#1aff8c', 'medbay'], medkit: ['MEDKIT', '#1aff8c', 'medkit'], heal: ['HEAL', '#ff8fa0', 'heart'], feed: ['FEED', '#ffb020', 'ration'],
    freeze: ['FREEZE', '#7fd4ff', 'carbonite'], thaw: ['THAW', '#ffb020', 'fire'], eject: ['EJECT', '#ff5566', 'h_overboard'], bag: ['BAG', '#ffd700', 'bodybag'],
    cell: ['CELL', '#4db8ff', 'handcuffs'], search: ['SEARCH', '#ffd780', 'info'], finish: ['FINISH', '#ff5566', 'skull'],
    board: ['BOARD', '#1aff8c', 'crew'], fout: ['OUT', '#ffb020', 'back'], frecall: ['RECALL', '#4db8ff', 'back'], feject: ['EJECT', '#ff5566', 'h_overboard'],
  };
  function _radialRects(x, y, acts) {
    const Q = RADIAL, n = acts.length, m = Q.R + Q.D + Q.PAD;
    const cx = Utils.clamp(x, m + 4, _W - m - 4), cy = Utils.clamp(y - Q.UP, Q.R + Q.D + 6, _H - m - 10);
    const step = n > 5 ? Math.PI * 2 / n : Q.SPREAD, a0 = n > 5 ? -Math.PI / 2 : -Math.PI / 2 - step * (n - 1) / 2;
    return { panel: { x: cx - m, y: cy - m, w: 2 * m, h: 2 * m }, cx, cy, radial: true,
             items: acts.map((act, i) => { const a = a0 + i * step, ix = cx + Math.cos(a) * Q.R, iy = cy + Math.sin(a) * Q.R;
               return { act, cx: ix, cy: iy, x: ix - Q.D, y: iy - Q.D, w: 2 * Q.D, h: 2 * Q.D }; }) };
  }
  function _drawRadial(ctx, R, name, refusal, o) {
    const Q = RADIAL, k = Math.min(1, 0.35 + 0.65 * (o.age ?? 1) / Q.OPEN), kit = typeof UIKit !== 'undefined';
    const gold = kit && UIKit.SKIN?.on ? '#c79a3f' : '#4db8ff';
    ctx.save();
    ctx.globalAlpha = k;
    ctx.strokeStyle = 'rgba(8,9,16,0.55)'; ctx.lineWidth = 2 * Q.D + 10; ctx.lineCap = 'round';
    if (R.items.length > 1) {                                       // the dark band they stand on
      const A = R.items.map(i => Math.atan2(i.cy - R.cy, i.cx - R.cx));
      ctx.beginPath(); ctx.arc(R.cx, R.cy, Q.R * k, A[0], A[0] + (R.items.length > 5 ? Math.PI * 2 : Q.SPREAD * (R.items.length - 1))); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    if (o.face) o.face(ctx, R.cx, R.cy);
    ctx.strokeStyle = gold; ctx.globalAlpha = 0.7 * k; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(R.cx, R.cy, Q.R - Q.D - 5, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = k; ctx.textAlign = 'center';
    let said = null;
    R.items.forEach(it => {
      const why = refusal ? refusal(it.act) : null, [word, col, ic] = RADIAL_LOOK[it.act] ?? [String(it.act).toUpperCase(), '#c8d8f0', 'pin'];
      const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, it.x, it.y, it.w, it.h);
      const x = R.cx + (it.cx - R.cx) * k, y = R.cy + (it.cy - R.cy) * k, r = Q.D + (hot ? 2 : 0);
      ctx.fillStyle = '#0d0f1b'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (!why) { ctx.save(); ctx.globalAlpha *= hot ? 0.6 : 0.3; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      ctx.strokeStyle = why ? '#56607a' : col; ctx.lineWidth = hot ? 2.5 : 1.5; ctx.beginPath(); ctx.arc(x, y, r - 1, 0, Math.PI * 2); ctx.stroke();
      const lv = o.level?.(it.act);
      if (lv != null) {                                             // how much of it he has: the rim
        ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r - 2, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = lv > 0.5 ? '#1aff8c' : lv > 0.25 ? '#ffb020' : '#ff4a55'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, lv))); ctx.stroke();
      }
      if (kit) { ctx.save(); if (why) ctx.globalAlpha *= 0.4; UIKit.icon(ctx, ic, x, y - 4, 19, col); ctx.restore(); }
      ctx.fillStyle = why ? '#a3afc2' : '#ffffff'; ctx.font = '8px Share Tech Mono, monospace'; ctx.fillText(word, x, y + 13);
      if (hot && why) said = `${word} — ${why}`;
    });
    const line = said ?? name;
    if (line) {
      ctx.font = '10px Share Tech Mono, monospace';
      const w = (ctx.measureText(line)?.width ?? 60) + 14, tx = Utils.clamp(R.cx, w / 2 + 4, _W - w / 2 - 4), ty = R.cy + Q.R - Q.D + 14;
      ctx.fillStyle = 'rgba(8,9,16,0.9)'; ctx.fillRect(tx - w / 2, ty - 11, w, 16);
      ctx.fillStyle = said ? '#ffb0a0' : '#e8f0ff'; ctx.fillText(line, tx, ty + 1);
    }
    ctx.restore();
    return R;
  }
  function bodyMenuRects(x, y, acts = ['treat', 'eject', 'bag']) {
    if (RADIAL.on) return _radialRects(x, y, acts);
    const h = BODY_MENU_PAD * 2 + acts.length * BODY_MENU_ROW;
    const px = Utils.clamp(x - BODY_MENU_W / 2, 4, _W - BODY_MENU_W - 4);
    const py = Utils.clamp(y + BODY_MENU_DROP, 4, _H - h - 4);
    const out = { panel: { x: px, y: py, w: BODY_MENU_W, h }, items: [] };
    acts.forEach((act, i) => {
      out.items.push({
        act,
        x: px + BODY_MENU_PAD,
        y: py + BODY_MENU_PAD + i * BODY_MENU_ROW,
        w: BODY_MENU_W - BODY_MENU_PAD * 2,
        h: BODY_MENU_ROW - 2,
      });
    });
    return out;
  }

  /**
   * Draw it. `refusal(act)` is asked for EVERY row — the same question
   * the click will answer — so a row can never look live and then do
   * nothing, and the reason is printed rather than left to be guessed.
   */
  function drawBodyMenu(ctx, x, y, name, refusal, acts, o = {}) {
    const R = bodyMenuRects(x, y, acts);
    if (RADIAL.on) return _drawRadial(ctx, R, name, refusal, o);
    const p = R.panel;
    ctx.fillStyle = 'rgba(8,12,22,0.96)';
    ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 4); ctx.fill();
    ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 4); ctx.stroke();

    /* EJECT, not VENT (update75). Since update73 the ship has a real
       ventilation duct along every ceiling — fire moves through it,
       vermin live in it, and the player reads "vent" as that. This
       button is the airlock: the body goes out into the black and does
       not come back. Two different things had one word, on one screen.

       EJECT and not JETTISON because the row is 44px of 9px monospace:
       the longer word runs off the end of its own button. */
    const LABEL = { treat: 'TREAT', eject: 'EJECT', bag: 'BAG', feed: 'FEED',
                    cell: 'CELL', freeze: 'FREEZE', thaw: 'THAW', medkit: 'MEDKIT',
                    heal: 'HEAL', search: 'SEARCH', board: 'BOARD', fout: 'OUT', finish: 'FINISH', frecall: 'RECALL', feject: 'EJECT' };   // the fighter's two (update263); a beaten boarder (update287)
    /* HEAL blue, FEED green when they are live (update104, jj): the two
       sat side by side, FEED grey like a dead button and HEAL the same
       green as TREAT. */
    const COL   = { treat: '#1aff8c', eject: '#ff5566', bag: '#ffd700',
                    feed: '#1aff8c', cell: '#4db8ff',
                    freeze: '#7fd4ff', thaw: '#ffb020', medkit: '#1aff8c',
                    heal: '#4db8ff',
                    /* SEARCH had no colour and drew in whatever was left in the brush — the
                       dark of a dead button (update208, jj: "napis był jakby nieaktywny, ciemny") */
                    search: '#ffd780', board: '#1aff8c', fout: '#ffb020', finish: '#ff5566' };
    ctx.textAlign = 'left';
    R.items.forEach(it => {
      const why = refusal ? refusal(it.act) : null;
      const col = why ? '#3a4560' : (COL[it.act] ?? '#c8d8f0');
      ctx.fillStyle = why ? 'rgba(13,17,32,0.6)' : 'rgba(20,30,50,0.9)';
      ctx.fillRect(it.x, it.y, it.w, it.h);
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.strokeRect(it.x + 0.5, it.y + 0.5, it.w - 1, it.h - 1);
      ctx.fillStyle = col;
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(LABEL[it.act] ?? String(it.act).toUpperCase(), it.x + 4, it.y + 10);
    });
    return R;
  }

  /** Trim a string to fit a width — small local helper, no ellipsis
   *  library, and it never returns something wider than asked for. */
  function _clipTo(ctx, text, max) {
    let t = String(text);
    if (ctx.measureText(t).width <= max) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
  }

  function _drawOrderPanel(ctx, top, inCombat) {
    if (top != null) _orderTop = top;
    const R = orderRects();
    const mfd = !!R.inMFD;
    if (mfd && R.retreat === NOWHERE) return;          // another page of the MFD is up
    /* update51: these ARE the commander's orders. Without a commander
       the clicks are refused, so they must not look live — and the
       question asked here is the very one game.js answers when the
       click arrives, not a second guess at it. */
    const has = (typeof Game !== 'undefined' && Game.hasCommander)
      ? (Game.ordersOpen ? Game.ordersOpen() : Game.hasCommander()) : true;
    /* nobody in the chair yet, in a new game (update310): the crew's own word, live and free */
    const crewWord = has && typeof Game !== 'undefined' && Game.hasCommander && !Game.hasCommander();
    /* …only for what the crew does on its own (update333): SAVE POS, RETURN, OPEN / CLOSE ALL wait for a captain */
    const open = (key) => has && (!crewWord || !Game.ordersOpen || Game.ordersOpen(key));
    const DEAD = '#3a4560';

    ctx.fillStyle = has ? '#4a6080' : '#ff7c20';
    ctx.font = '8px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    /* EVERY ORDER COSTS KNOWLEDGE (update98), so the heading says how
       much — a button that greys out with no word why is a riddle. */
    if (!mfd) ctx.fillText(crewWord ? 'ORDERS · NO CAPTAIN YET — THE CREW ONLY RETREATS' : has ? 'ORDERS · 1 KN (BOARD 5)' : 'ORDERS — NO COMMANDER', ORDER_X, top + 8);   // update345

    /* Can he PAY for it? The same question game.js asks on the click. */
    const cap = (typeof Commander !== 'undefined' && Commander.active) ? Commander.active() : null;
    const pays = (key) => !cap || Commander.knowledge(cap) >= Commander.orderCost(key);

    const btn = (rect, label, colour, live) => {
      const col = live ? colour : DEAD;
      ctx.fillStyle = 'rgba(13,17,32,0.9)';
      ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 3); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 3); ctx.stroke();
      ctx.fillStyle = col;
      /* bigger in the MFD (update234, przegląd dema 2: „strona ORDERS ma bardzo drobne napisy, 6,5 px") —
         as large as the button's width lets the label run */
      if (mfd) {
        let px = 8.5;
        do { ctx.font = `bold ${px}px Share Tech Mono, monospace`; px -= 0.5; } while (px > 6.5 && ctx.measureText(label).width > rect.w - 4);
      } else ctx.font = '9px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + (mfd ? rect.h / 2 + 3 : 12));
      ctx.textAlign = 'left';
    };

    btn(R.crewSave,   'SAVE POS',  '#4db8ff', open('save') && pays('save'));
    btn(R.crewReturn, 'RETURN',    '#1aff8c', open('return') && pays('return'));
    btn(R.doorsOpen,  'OPEN ALL',  '#1aff8c', open('doorsOpen') && pays('doorsOpen'));
    btn(R.doorsClose, 'CLOSE ALL', '#ff5566', open('doorsClose') && pays('doorsClose'));
    _powerClickZones.push({ ...R.crewSave,   crewSave: true });
    _powerClickZones.push({ ...R.crewReturn, crewReturn: true });
    _powerClickZones.push({ ...R.doorsOpen,  doorsOpen: true });
    _powerClickZones.push({ ...R.doorsClose, doorsClose: true });

    /* BOARD, RECALL and RETREAT are fight-only, and they are drawn
       DARK rather than hidden out of combat — a panel that changes
       shape between the map and a fight is a panel the player has to
       relearn every jump. game.js owns their clicks, against these
       very rectangles. */
    const boardN = (typeof UI !== 'undefined' && UI.getSelectedCrewAll)
      ? UI.getSelectedCrewAll().filter(c => c.alive).length : 0;
    btn(R.board,   boardN ? `BOARD ${Math.min(boardN, 3)}` : 'BOARD',
        '#ff2d44', open('board') && inCombat && pays('board'));
    btn(R.recall,  'RECALL',  '#4db8ff', open('recall') && inCombat && pays('recall'));
    /* HELD (update171): the beam has us — the button says why it is dead. */
    const held = inCombat && typeof CombatManager !== 'undefined' && CombatManager.tractorLocked?.();
    if (held) btn(R.retreat, 'TRACTOR LOCK', '#5fe8ff', true);
    /* at a hulk the same button lets go of the clamps (update289): no jump, no commander needed */
    else if (inCombat && typeof CombatManager !== 'undefined' && CombatManager.enemyShip?.isDerelict) btn(R.retreat, 'CAST OFF [R]', '#ff7c20', true);
    /* her hold searched, her crew dead: the same button sets off her charges (update351) — no captain needed */
    else if (inCombat && typeof CombatManager !== 'undefined' && CombatManager.enemyShip?._scuttleReady && !CombatManager.enemyShip.destroyed) {
      const left = CombatManager.enemyShip._scuttleT;
      if (left != null) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 90);
        ctx.save(); ctx.globalAlpha = 0.25 + 0.35 * pulse; ctx.fillStyle = '#ff2d44';
        ctx.beginPath(); ctx.roundRect(R.retreat.x - 2, R.retreat.y - 2, R.retreat.w + 4, R.retreat.h + 4, 4); ctx.fill(); ctx.restore();
      }
      btn(R.retreat, left != null ? `SELF-DESTRUCT · ${Math.max(0, Math.ceil(left))}` : 'SELF-DESTRUCT [R]', '#ff2d44', left == null);
    }
    else btn(R.retreat, 'RETREAT [R]', '#ff7c20', has && inCombat);
  }

  /* THE He2 IN LITRES, AS THE GAUGE READS IT (update225, demo review 2: "He2 70L" in the bar by "80 L" on the
     gauge, "0L" by "7 L"). The tank drains on the map now (222), so whole jumps (`run.fuel`, floored) times ten
     ran a jump behind the gauge; the bar reads the tank itself, rounded like the gauge. */
  let _hudShip = null;
  function he2Litres(run, ship) {
    if (ship && typeof Tanks !== 'undefined' && Tanks.capacity?.(ship, 'he2') > 0) return Math.round(Tanks.litres(ship, 'he2'));
    return (run?.fuel ?? 0) * (typeof TANKS !== 'undefined' ? TANKS.HE2_L : 10);
  }
  function drawHUD(state) {
    _hudShip = state?.playerShip ?? _hudShip;
    _enemyStripBottom = 0; _enemyHeatBar = null;
    _chargeStrips = []; _ourPanelRect = null; _enemyPanelRect = null; _hudIcons = [];
    _powerClickZones.length = 0;
    _crewMarkZones.length = 0;
    _rankZones.length = 0;
    if (typeof ShipConsole !== 'undefined') ShipConsole.beginFrame();     // the lamps of this frame (update196)
    if (!state.playerShip) return;
    const ship = state.playerShip;
    const run  = Save.getRun();
    if (!run) return;
    const ctx  = _ctx;
    if (typeof FlightKit !== 'undefined') FlightKit.chart = !!state.chart;      // beside the chart the left column is narrower (update395)

    /* ════ TOP-LEFT: OUR PANEL (update130, jj: "HP, evade, O2, ładowanie
       osłon lepiej") — one plate behind the hull, the two pills and the
       bubbles, and a charge strip under the bubbles that says in words
       what the thin ring only hinted at. */
    if (_reactorLayout !== 'S') {
      const right = Math.max(14 + _heartBarWidth(ship.hullMax, 360), 184 + Math.max(1, ship.shieldMax) * 30) + 8;
      _hudPanel(ctx, 6, 6, right - 6, 94, '#1aff8c');
      _ourPanelRect = { x: 6, y: 6, w: right - 6, h: 94 };
    }
    // ════ Player hull bar (segmented, FTL style) ════
    if (_reactorLayout !== 'S') {        // in the systems panel since update134
    _drawHeartBar(ctx, 14, 14, ship.hull, ship.hullMax, '#1aff8c', '#0a3018', 360);

    // ONE status row under the hull: EVADE → OXYGEN → shield bubbles
    // (the old dark "evasion badge" circle looked like a phantom empty
    //  bubble — gone; pills no longer touch the crew list either)
    const shieldY = 58;
    const o2avg = ship.oxygen.averageO2();
    const o2col = o2avg < 0.25 ? '#ff2d44' : o2avg < 0.6 ? '#ffd700' : '#4db8ff';
    _statPill(ctx, 14, shieldY, 'EVADE',  Math.round(ship.evasion * 100) + '%', '#1aff8c');
    _statPill(ctx, 92, shieldY, 'OXYGEN', Math.round(o2avg * 100) + '%', o2col);
    {
      const ss = ship.getSystem('shields');
      const prog = ss ? ss.shieldChargeProgress : 0;
      for (let i = 0; i < ship.shieldMax; i++) {
        const lit = i < ship.shieldBars;
        _shieldBubble(ctx, 184 + i * 30, shieldY + 12, 11, lit,
                      i === ship.shieldBars ? prog : 0);
      }
      if (ship.shieldMax > 0) {
        _shieldChargeStrip(ctx, ship, 173, shieldY + 27, Math.max(22, ship.shieldMax * 30 - 8));
      }
    }
    }   // end of the top-left readouts (update134)

    /* ════ THE COMMANDER (update43) ════ — the strip above the crew list
       is gone (update104): the commander bar at the top took over his
       face, his name, the dossier click and the pod. */

    /* ── AND THEIRS (update50) ──
       The player is told a corporation and a level, and nothing else:
       no board, no chip list. That is the whole of what the spec
       allows him to see, and it is enough to read a fight — a level 7
       Phoenix commander means their boarders hit harder, and you find
       that out from the badge rather than from a surprise. */
    /* THE BADGE HANGS ON THE HULL, NOT ON A FLAG (update54).
       `Commander.setEnemy(null)` had to be remembered at FIVE exits
       from a fight — win, lose, jump away, evacuate, boss defeated —
       and the boss path forgot, so a beaten commander's badge sat on
       the HUD over empty space until the next battle overwrote it.
       The badge is not a fact of its own: it is "there is an enemy ship
       in front of me and somebody is commanding it". Asking the hull
       cannot go stale, because when the hull is gone so is the badge —
       and no future exit has to remember anything.
       …drawn inside their panel now (update130): see `_drawFoeBadge`. */

    // ════ LEFT: Crew portraits with HP bars & CONDITION tags ════
    let crewY = _reactorLayout === 'S' ? 14 : 108;   // the top-left panel moved into the systems panel (update134)
    // …and the commander's panel is there now (update138): the crew start under it
    if (_compactCmd() && _commanderBarShown(state)) { const cb = commanderBarRects().bar; crewY = cb.y + cb.h + 8 + (_crewPlate() ? 7 : CREW_LOOK.on ? -2 : 0); }   // the plate's tab clear of his bar (update354)
    const roster = crewRoster(state);
    /* HOW MANY CARDS FIT ABOVE THE ORDER PANEL. The panel is anchored
       to the floor rather than trailing the list, which also stops the
       buttons wandering up and down the screen every time somebody is
       recruited or dies — a fixed target for the hand. */
    const FLOOR    = leftColumnFloor(ship);
    const listEnd  = FLOOR - orderPanelHeight();
    const plate    = _crewPlate();
    const FK = _FK(), LY = FK ? FK.crewLayout(roster, ship, _commanderBarShown(state), listEnd) : null, FR = LY?.K ?? null;      // in the finish of the windows (update395)
    if (LY) crewY = LY.top;
    const K        = FR ? { x: 10, w: FR.w, h: FR.h } : !CREW_LOOK.on ? null : plate ? CREW_LOOK : Object.assign(Object.create(CREW_LOOK), CREW_LOOK.bare);   // in her yard's frame (update354), or bare (update390)
    const rowGap   = FR ? FR.gap : K && !plate ? CREW_LOOK.bare.gap : 4, rowH = K?.h ?? CREW_ROW_H, rowPitch = rowH + rowGap;
    const fits     = LY ? LY.fits : Math.max(1, Math.floor((listEnd - crewY - (plate ? K.pad : 0)) / rowPitch));
    /* THE LIST SCROLLS (update97). It used to end at whoever fitted and
       say "+2 MORE" — two men you could see were there and could not
       click. Now the wheel over the list moves a window down it; the
       line under it says how many are above and below. The selected man
       is always kept in the window, so TAB and a click on the deck never
       select somebody you cannot see. */
    const win      = roster.length > fits && !LY ? Math.max(1, fits - 1) : fits;      // (in columns the line under it has its own place)
    const maxScroll = Math.max(0, roster.length - win);
    const selNow   = UI.getSelectedCrew?.();
    const selIdx   = selNow ? roster.indexOf(selNow) : -1;
    if (selIdx >= 0 && selNow !== _rosterSelSeen) {
      if (selIdx < _rosterScroll) _rosterScroll = selIdx;
      if (selIdx >= _rosterScroll + win) _rosterScroll = selIdx - win + 1;
    }
    _rosterSelSeen = selNow;
    _rosterScroll  = Utils.clamp(_rosterScroll, 0, maxScroll);
    _rosterBox     = LY ? { x: 10, y: crewY, w: LY.w, h: LY.rows * rowPitch, max: maxScroll }
                   : K ? { x: K.x, y: crewY, w: K.w, h: win * rowPitch, max: maxScroll }
                       : { x: 14, y: crewY, w: 100, h: win * rowPitch, max: maxScroll };
    const shown    = roster.slice(_rosterScroll, _rosterScroll + win);
    const above    = _rosterScroll;
    const below    = roster.length - shown.length - above;
    const hidden   = above + below;
    /* THE PLATE FIRST (update354): her yard's frame round the rows and the line under them, its tab saying how many
       are aboard of how many listed — the console's frame, so the two read as one instrument. */
    _crewListRect = null; _rosterRects = new Map();
    if (LY && shown.length) _crewListRect = { x: 10, y: crewY, w: LY.w, h: Math.min(LY.rows, shown.length) * rowPitch - rowGap + (hidden > 0 ? 14 : 0) };
    else if (K && !plate && shown.length) _crewListRect = { x: K.x, y: crewY, w: K.w, h: shown.length * rowPitch - rowGap + (hidden > 0 ? 14 : 0) };
    if (plate && shown.length) {
      const top = crewY - K.pad, h = K.pad + shown.length * rowPitch - 4 + (hidden > 0 ? 14 : 0) + K.pad;
      _crewListRect = { x: K.x - 4, y: top, w: K.w + 8, h };
      const Y = typeof ShipConsole !== 'undefined' ? ShipConsole.yard(ship) : null;
      const aboard = roster.filter(c => !c.dead && !c._awayTeam).length;
      if (Y) ShipConsole.drawFrame(ctx, K.x - 4, top, K.w + 8, h, { ...Y, label: `CREW ${aboard}/${roster.length}` });
      else _hudPanel(ctx, K.x - 4, top, K.w + 8, h, '#4db8ff');
    }
    _sideMarks = 0;
    shown.forEach((c, i) => {
      const at = LY?.at(i); if (at) { crewY = at.y; K.x = at.x; }      // its column and its place in it (update395)
      const cx = K ? K.x : 14, cw = K ? K.w : 100, ch = rowH;   // update54: was 120; update354: the plate's row
      _rosterRects.set(c, { x: cx, y: crewY, w: cw, h: ch });   // where his row is, for the drill's finger (update366)
      const away = c._awayTeam;
      // Condition tag (drawn after the row background below)
      /* ── SICK IS NOT A CONDITION THAT HIDES HIS HP (update68) ──
       *
       * The corpse plague used to replace the whole HP row with the
       * word SICK, so the one thing a player needs to decide anything —
       * how close to dead the man is — vanished the moment he caught
       * something. His words: "jak jest sick to zniknęło hp info z
       * listy załogantów".
       *
       * A tag REPLACES the bar only when hit points are meaningless:
       * he is dead, he is rotting, or he is on the floor. Being ill is
       * a mark beside the bar, not instead of it. */
      const tag = c.decaying          ? { t: 'DECAYING', col: DISEASE_COL.plague }
                : c.dead              ? { t: 'DEAD',     col: '#98a0b8' }
                : c.state === 'injured' ? { t: 'INJURED',  col: '#ffd700' }
                : null;
      c._rosterTag = tag;
      const sel = UI.getSelectedCrew && UI.getSelectedCrew() === c;

      if (FR) FK.crewRow(ctx, c, ship, cx, crewY, FR, sel, away);          // with what he does beside it (update395)
      else if (K) _crewRowKit(ctx, c, ship, cx, crewY, cw, ch, sel, away, K);   // the yard's well, a bigger face (update354)
      else {
        ctx.fillStyle = sel ? 'rgba(26,140,255,0.25)' : 'rgba(13,17,32,0.85)';
        ctx.beginPath(); ctx.roundRect(cx, crewY, cw, ch, 3); ctx.fill();
        ctx.strokeStyle = sel ? '#4db8ff' : away ? '#ff7c20' : '#1e2d4a';
        ctx.lineWidth = sel || away ? 1.5 : 1;
        ctx.stroke();

        /* HIS OWN FACE (update112) — the portrait every crew card draws,
           his sprite with the corporation band under it, where a colour
           square and a painted helmet used to stand in for him. */
        drawCrewPortrait(ctx, c, cx + 3, crewY + 3, 20, sel ? '#4db8ff' : null);

        // Name (greyed out for the dead)
        ctx.fillStyle = c.dead ? '#7a8298' : '#c8d8f0';
        ctx.font = '10px Share Tech Mono, monospace';
        ctx.textAlign = 'left';
        /* His house's sign before his name, not on his face (update133b,
           jj: "ikonki korporacji na twarzach słabo wyglądają"). */
        const gx = drawCorpGlyph(ctx, c, cx + 28, crewY + 4, 9) ? 12 : 0;
        ctx.fillStyle = c.dead ? '#7a8298' : '#c8d8f0';
        ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(c.name.slice(0, 7), cx + 28 + gx, crewY + 12);
        /* The away-team chevron used to be painted over the portrait
           here. It is a MARK — it says something is true of the man —
           so it lives with the other marks now, in the strip beside the
           row, and there is one place to look instead of three. */

        // Condition tag OR the HP bar
        if (c._rosterTag) {
          ctx.fillStyle = c._rosterTag.col;
          ctx.font = 'bold 9px Share Tech Mono, monospace';
          ctx.fillText(c._rosterTag.t, cx + 28, crewY + 23);
        } else {
          drawPips(ctx, cx + 28, crewY + 16, cw - 34 - (typeof ShipConsole !== 'undefined' ? 9 : 0), 6, c.hp, c.maxHp,
                   c.hp / c.maxHp > 0.5 ? '#1aff8c'
                     : c.hp / c.maxHp > 0.25 ? '#ffd700' : '#ff2d44');
        }
        /* HIS HEART (update196, jj: "bicie serca, gdzieś malutka ikonka"):
           at the end of the hit points, beating with how he is; the trace
           beside the marks when they leave it room. */
        if (c.isRobot && typeof ShipConsole !== 'undefined' && (!c._rosterTag || c.dead)) {
          /* A ROBOT HAS NO HEART (update291, jj 3.12: „ikonki bicia serca też nie mają — to są roboty"): its CELL
             instead, a little battery filled with its energy, where the heart would beat. */
          c._heart = null;
          drawRobotCell(ctx, c, cx + cw - 12, crewY + 15);
        } else if (typeof ShipConsole !== 'undefined' && (!c._rosterTag || c.dead)) {
          const room = crewMarks(c, ship).length * MARK_STEP + 6 <= cw - 28;
          c._heart = ShipConsole.drawCrewHeart(ctx, c, cx + cw - 7, crewY + 19, undefined,
                                               room ? { x: cx + cw - 25, y: crewY + 34, w: 20 } : null);
        }

        /* HIS RANK, IN THE ROW (update96). It is what he is worth, not
           what is happening to him, so it stays here rather than in the
           mark strip. It used to be one star in two colours for all
           twenty-five ranks; it is his own insignia now, and pointing at
           it says the rank by name and what he is a specialist in —
           the row has no room to spell those out. */
        if (!c.isRobot) {             // a robot has no rank to wear (update285, jj 1.12: „robot nie ma odznaczeń — usuń")
          const IH = RANK_ROW_H, iw = IH * 2;
          const ix = cx + cw - 3 - iw, iy = crewY + 4;
          drawRankInsignia(ctx, c.rankLevel ? c.rankLevel() : 0, ix, iy, IH);
          _rankZones.push({ x: ix - 1, y: iy - 1, w: iw + 2, h: IH + 2, tip: rankTip(c), crew: c });
        }
      }

      /* ── THE MARK STRIP, BESIDE THE ROW (update76) ───────────
       *
       * Everything that is TRUE OF THE MAN rather than part of his
       * identity: both diseases at once, hunger, whether he is off the
       * ship, and which module he is actually working. The list comes
       * from `crewMarks` so the picture and the test read the same
       * sentence.
       *
       * The pulse still means WARNING and nothing else — it is on the
       * two things that get worse if ignored (a disease, and a man who
       * has stopped eating), and off everything that is merely true. */
      const marks = FR ? [] : crewMarks(c, ship);
      /* in the plate (update354): beside the face, a little smaller, so six fit where the face leaves room */
      const side = !!K?.side;                                    // to the right of the row (update391)
      const MS = K ? K.mark : MARK_SIZE, MP = K ? K.markStep : MARK_STEP, mx0 = side ? cx + cw + K.sideX : cx + (K ? K.textX : 4);
      const my = side ? crewY + Math.round((ch - MS) / 2) : crewY + (K ? K.markTop : MARK_TOP);
      if (side) _sideMarks = Math.max(_sideMarks, marks.length);
      marks.forEach((m, mi) => {
        const mx = mx0 + mi * MP;
        if (side) { ctx.fillStyle = 'rgba(6,9,16,0.78)'; ctx.beginPath(); ctx.arc(mx + MS / 2, my + MS / 2, MS / 2 + 1.5, 0, Math.PI * 2); ctx.fill(); }      // a disc of its own: the hull may be behind it
        const pulse = m.pulse
          ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((c._rosterPulse = (c._rosterPulse ?? 0) + 0.02)))
          : 1;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = m.col;
        /* A KEY INTO ONE ICON SET, with the glyph as the fallback.
           The module mark has no icon — "which module" is SYSTEM_GLYPHS
           and that is already one table — so the two live side by side
           rather than one of them being reinvented as a shape. */
        if (m.icon) {
          ctx.strokeStyle = m.col;
          drawStatIcon(ctx, m.icon, mx, my, MS, m.col);
        } else if (m.sysType) {
          drawSystemIcon(ctx, m.sysType, mx + MS / 2, my + MS / 2, MS + 2, m.col);
        } else {
          ctx.font = `bold ${MS}px monospace`;
          ctx.textAlign = 'left';
          ctx.fillText(m.glyph, mx, my + MS - 2);
        }
        ctx.globalAlpha = 1;
        _crewMarkZones.push({ x: mx - 1, y: my - 1, w: MP, h: MS + 2,
                              tip: m.tip });
      });
      /* HIS WEAPON, AFTER THE MARKS (update210, jj: "na liście w walce ikonka, jaką broń ma — tam,
         gdzie są ikonki, co dany załogant robi"): the sidearm in its rarity's colour; pointing says which */
      if (!side && !FR && typeof CrewArms !== 'undefined' && CrewArms.of(c) && !c.isPet) {      // …or over his face (update391)
        const key = CrewArms.of(c), rar = CrewArms.rarityOf(c), wx = mx0 + marks.length * MP, ww = K ? 20 : 22;
        if (wx + ww <= cx + cw - 4) {
          ctx.save();
          ctx.strokeStyle = Utils.rgba(CrewArms.RARITY[rar].col, 0.7); ctx.lineWidth = 1; ctx.strokeRect(wx + 0.5, my - 0.5, ww - 1, MS + 1);
          try { CrewArms.icon(ctx, key, wx + ww / 2, my + MS / 2, CrewArms.iconScale(key, ww - 4, MS - 2), { w: ww - 4, h: MS - 2 }, rar); } catch (e) { /* a picture */ }
          ctx.restore();
          _crewMarkZones.push({ x: wx, y: my - 1, w: ww, h: MS + 2, tip: CrewArms.labelOf(key, rar), arm: key });
        }
      }

      // Click zone — select crew member. `crewRef` is the crew member
      // himself: the row used to carry only an index into
      // _playerShip.crew, which stopped being the roster the moment
      // boarders started appearing in it from the enemy hull.
      _powerClickZones.push({ x: cx, y: crewY, w: cw, h: ch, crewIndex: i, crewRef: c });

      crewY += ch + rowGap;
    });

    /* ════ THE ORDER PANEL (rebuilt in update53) ═══════════
     *
     * EVERY order the commander can give, in ONE place, under the
     * crew he is giving them to. Until update53 the doors and the
     * saved stations were here while BOARD, RECALL and RETREAT sat
     * across the top of the screen — three buttons that were orders
     * in every sense except where they were drawn. The player had to
     * know two places to look, and the two drifted: the BOARD
     * rectangle was written out by hand at the draw site AND at the
     * click site, which is a bug waiting for the first time somebody
     * moves one of them.
     *
     * `orderRects()` is now the single source of that geometry and
     * both the picture and the hit test read it.
     */
    /* AND WHOEVER DID NOT FIT IS COUNTED, not silently dropped. A
       roster that quietly ends at six is a roster the player cannot
       trust; a line that says "+2 MORE" is one he can. */
    if (LY) crewY = LY.top + Math.min(LY.rows, shown.length) * rowPitch;
    if (hidden > 0) {
      ctx.fillStyle = '#7a8298';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.textAlign = 'left';
      if (FR) { ctx.fillStyle = '#b4c2d6'; ctx.font = 'bold 10px Share Tech Mono, monospace'; }
      ctx.fillText(`▲${above} ▼${below} · WHEEL`, K ? K.x + 4 : 14, crewY + 9);
      crewY += 14;
    }
    if (_crewListRect) crewY = _crewListRect.y + _crewListRect.h + 2;   // below the plate's foot (update354)
    /* NO `Math.min(crewY + 2, listEnd)` HERE, and that is deliberate.
       The first version clamped the panel as a belt to the braces
       above — and the breaking run could not break it, because the
       clamp can never bind: `fits` is derived from `listEnd`, so the
       last card plus the "+N MORE" line always stop short of it by the
       remainder of that division. A second guard that cannot fire is a
       line the next reader has to disprove. The list is what keeps the
       panel on screen; it is tested, and it is enough. */
    _hudInCombat = !!state.enemyShip;
    if (roster.length && !_ordersInMFD()) {
      _drawOrderPanel(ctx, crewY + 2, !!state.enemyShip);
    }

    /* WHAT THAT LITTLE SYMBOL MEANS. Drawn after the whole left column,
       so the tip is never painted under the next row. A mark that needs
       a legend elsewhere on the screen is a mark the player will ignore
       — this one explains itself where his hand already is. */
    /* The rank zones are NOT hovered (update97): his rank is in the
       crew panel that opens beside the roster, and a second box over
       it was the overlap jj reported. */
    const hov = _crewMarkZones.find(z => z.tip &&
      Utils.pointInRect(Input.mouse.x, Input.mouse.y, z.x, z.y, z.w, z.h));
    if (hov) {
      ctx.font = '10px Share Tech Mono, monospace';
      const tw = ctx.measureText(hov.tip).width + 12;
      const tx = Math.min(hov.x + 14, _W - tw - 4);
      const ty = hov.y - 2;
      ctx.fillStyle = 'rgba(8,12,22,0.96)';
      ctx.beginPath(); ctx.roundRect(tx, ty, tw, 16, 3); ctx.fill();
      ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(tx, ty, tw, 16, 3); ctx.stroke();
      ctx.fillStyle = '#c8d8f0';
      ctx.textAlign = 'left';
      ctx.fillText(hov.tip, tx + 6, ty + 11);
    }

    // The reactor used to have its own tall column over here, wired to
    // every module with an orange rail. It is a module like any other
    // now and lives in the bottom row with the rest — see _drawPowerBar.

    // ════ BOTTOM BAR: power management (FTL style) ════
    _drawPowerBar(ctx, ship, run);

    // ════ TOP-RIGHT: Enemy hull (if combat) ════
    // The whole enemy readout disappears the moment the ship is destroyed.
    if (state.enemyShip && state.enemyShip.hull > 0 && !state.enemyShip.destroyed && _reactorLayout === 'S') {
      _drawFoeSystemsPanel(ctx, state, state.enemyShip);       // update135
    } else if (state.enemyShip && state.enemyShip.hull > 0 && !state.enemyShip.destroyed) {
      const e = state.enemyShip;
      /* RIGHT-ANCHORED (update40). A fixed left edge at _W − 320 sent a
         big enemy hull bar straight off the canvas; measure it and hang
         it off the right margin instead, so it always ends on screen
         whatever the hull. The status row below follows the bar. */
      const eBarW = _heartBarWidth(e.hullMax, 300);
      const eX    = Math.min(_W - 14 - eBarW, _W - 320);
      /* ONE PANEL FOR THEM (update130, jj: "panel wroga: HP, evade, O2,
         kapitan, pipy razem"). Their hull, the pills, the bubbles and
         their charge, the commander's badge, and the module strip that
         used to hang under their hull — all on one plate, top right. */
      const modTop = 108 + 16;                    // room for the status icons
      const panelH = modTop + _enemyModulesH(e) - 6;
      _hudPanel(ctx, eX - 10, 6, _W - 6 - (eX - 10), panelH, '#ff7c20');
      _enemyPanelRect = { x: eX - 10, y: 6, w: _W - 6 - (eX - 10), h: panelH };
      _drawHeartBar(ctx, eX, 14, e.hull, e.hullMax, '#ff7c20', '#301505', 300);

      // Enemy status: ONE row — EVADE → OXYGEN → bubbles (same style)
      const eo2  = e.oxygen.averageO2();
      const eCol = eo2 < 0.25 ? '#ff2d44' : eo2 < 0.6 ? '#ffd700' : '#4db8ff';
      _statPill(ctx, eX, 52, 'EVADE',  Math.round(e.evasion * 100) + '%', '#ff7c20');
      _statPill(ctx, eX + 78, 52, 'OXYGEN', Math.round(eo2 * 100) + '%', eCol);
      /* ARMOUR (update94): a third pill, only on what wears it — where
         shield bubbles would be, since a bunker has none. */
      if ((e.armor ?? 0) > 0) _statPill(ctx, eX + 156, 52, 'ARMOUR', `-${e.armor} / hit`, '#c8d8f0');
      {
        const es = e.getSystem('shields');
        const eprog = es ? es.shieldChargeProgress : 0;
        /* THE LAST BUBBLE WAS BEING SHAVED OFF (update42). The row hung
           off a hardcoded `_W - 150` while everything around it is
           right-anchored off eX, so the pips grew RIGHTWARD into the
           canvas edge: the 6th one started at x=1270 on a 1280 canvas
           and the charge ring on the partly-charged pip clipped even
           earlier. Anchor the row's RIGHT edge instead and it grows
           leftward, staying on screen at any shield count. */
        const R = 10, PITCH = 28;
        const edge = R + 5;                   // stroke + 2.5px charge ring at r+3
        const lastCx = _W - 14 - edge;
        for (let i = 0; i < e.shieldMax; i++) {
          const lit = i < e.shieldBars;
          const cx  = lastCx - (e.shieldMax - 1 - i) * PITCH;
          _shieldBubble(ctx, cx, 64, R, lit,
                        i === e.shieldBars ? eprog : 0);
        }
        if (e.shieldMax > 0) {
          const w = Math.max(20, e.shieldMax * PITCH - 8);
          _shieldChargeStrip(ctx, e, lastCx + R - w, 82, w, true);
        }
      }

      _drawFoeBadge(ctx, state, eX, 86);

      // ── Their module strip, inside the panel (update130) ──
      _drawEnemyModules(ctx, e, { x: eX + 14, y: modTop });
    }

    // ════ Resources row (scrap/fuel/missiles/sector) top-center ════
    const resX = 430;      // was 470: clear of their wider console (update201)
    /* A PLATE, NOT A STRIP (update130, jj: "górny pasek surowców
       słaby"). Same slots as before, so nothing that lines up with it
       moves — but a lit top edge, a pictogram for every number and a
       thin rule between the groups: money | fuel | ordnance | ore |
       what keeps the crew alive | where you are. */
    _topPlate = null; _slabPlate = null;
    if (FK) { _topPlate = FK.top(ctx, ship, run, FK.houseOf(ship)); _drawHuntChips(ctx); }      // the slabs and the hunted are wells of it (update395)
    else {
    if (HUD_LOOK.on && typeof ShipConsole !== 'undefined') {
      /* her yard's frame round the plate, and every group in a well of its own (update356) */
      const Y = ShipConsole.yard(ship), cuts = HUD_LOOK.cuts;
      ShipConsole.drawFrame(ctx, resX - 4, 4, 474, 38, Y, { label: false });
      _topPlate = { x: resX - 4, y: 4, w: 474, h: 38, wells: [] };
      for (let k = 0; k < cuts.length - 1; k++) {
        const wx = resX + cuts[k] + 3, ww = cuts[k + 1] - cuts[k] - 6;
        ctx.fillStyle = Utils.rgba(Y.well ?? '#080c14', 0.92); ctx.fillRect(wx, 11, ww, 24);
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(wx, 11, ww, 1); ctx.fillRect(wx, 11, 1, 24);
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(wx, 34, ww, 1); ctx.fillRect(wx + ww - 1, 11, 1, 24);
        _topPlate.wells.push({ x: wx, y: 11, w: ww, h: 24 });
      }
    } else {
      const g = ctx.createLinearGradient(0, 8, 0, 38);
      g.addColorStop(0, 'rgba(26,36,62,0.95)'); g.addColorStop(1, 'rgba(10,13,26,0.95)');
      ctx.fillStyle = g;
      // Widened in update58 for the ore readout, and again in update80
      // for the doses and the rations.
      ctx.beginPath(); ctx.roundRect(resX, 8, 466, 30, 5); ctx.fill();
      ctx.strokeStyle = '#2a3d63'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(resX + 0.5, 8.5, 465, 29, 5); ctx.stroke();
      ctx.fillStyle = 'rgba(120,170,255,0.35)';
      ctx.fillRect(resX + 6, 8, 454, 1);
      ctx.fillStyle = '#22304f';
      [76, 160, 226, 296, 390].forEach(dx => ctx.fillRect(resX + dx, 13, 1, 20));
    }
    ctx.font = 'bold 12px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    // CC green (money), He2 red (the thing that strands you)
    drawStatIcon(ctx, 'credits', resX + 9, 17, 12, '#1aff8c');
    ctx.fillStyle = '#1aff8c';
    if (ctx.measureText(`${run.scrap} CC`).width > 47) ctx.font = 'bold 10px Share Tech Mono, monospace';      // five figures stay in their well (update391)
    ctx.fillText(`${run.scrap} CC`, resX + 25, 28);
    ctx.font = 'bold 12px Share Tech Mono, monospace';
    {
      const low = run.fuel <= 2;
      const p = low ? 0.6 + 0.4 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.008) : 1;
      const fc = low ? `rgba(255,45,68,${p})` : '#ff5566';
      drawStatIcon(ctx, 'fuel', resX + 84, 17, 12, fc);
      ctx.fillStyle = low ? '#ff2d44' : '#ff5566';
      /* litres, like the gauge (update216, jj's review: "He2 16" by "160 L" — two units for one thing) */
      const s = `He2 ${he2Litres(run, ship)}L`, f0 = ctx.font;
      if (ctx.measureText(s).width > 60) ctx.font = f0.replace(/\d+px/, '11px');
      ctx.fillText(s, resX + 100, 28);
      ctx.font = f0;
    }
    // A WARHEAD, not just the letters MSL. The pictogram already
    // existed (STAT_ICONS.ammo) and had exactly one caller in the whole
    // game — the base armoury — so the readout the player watches in a
    // fight was the one place it never appeared.
    const mslCol = run.missiles <= 0 ? '#7a5030' : '#ff7c20';
    drawStatIcon(ctx, 'ammo', resX + 168, 17, 12, mslCol);
    ctx.fillStyle = mslCol;
    ctx.fillText(`${run.missiles}`, resX + 184, 28);
    /* TORPEDOES (update94), beside the warheads — only once there is a
       tube or a rack aboard, so the bar does not grow for nothing. */
    {
      const trp = ship.cargo?.countOf ? ship.cargo.countOf('torpedoes') : 0;
      const tube = (ship.weapons ?? []).some(w => w && w.def?.torpedoUse);
      if (trp > 0 || tube) {
        ctx.fillStyle = trp > 0 ? '#4dd8c0' : '#2f5a54';
        ctx.fillText(`T${trp}`, resX + 204, 28);
      }
    }
    /* He-3 ORE (update58). The player asked why the mineral he is
       carrying is invisible, and he was right: it lived in the hold and
       nowhere else on screen. Read STRAIGHT OFF THE HOLD — the cells
       ARE the amount, exactly like the He2 cells and the missile racks,
       so there is no second number to keep in step.
       Drawn dim at zero rather than hidden: a readout that appears and
       disappears is a readout the player never learns to look at. */
    {
      const ore = ship.cargo?.countOfTag ? ship.cargo.countOfTag('he3') : 0;
      const oreCol = ore > 0 ? '#cfe4ff' : '#3d4a63';
      drawStatIcon(ctx, 'he3', resX + 233, 17, 12, oreCol);
      ctx.fillStyle = oreCol;
      ctx.fillText(`He3 ${ore}`, resX + 249, 28);
    }
    /* ── WHAT IS IN THE HOLD THAT KEEPS PEOPLE ALIVE (update80) ──
     *
     * The bar has always carried the two things that strand you —
     * fuel and warheads — and not the two things that kill your crew:
     * doses and rations. The player's words: "dobrze bylo by dodac na
     * gorze rowniez info ile jest opatrunkow i jedzenia, tak jak mamy
     * info ile rakiet i paliwa, aby gracz nie musial wchodzic do
     * inwentory aby to sprawdzic."
     *
     * Read STRAIGHT OFF THE HOLD, like the ore readout since update58
     * and for the same reason: the cells ARE the amount, so there is
     * no second number to keep in step. Doses come from the ship's own
     * `doseCount`, which is the function the bandage and the medkit
     * spend against — the readout and the rule cannot disagree.
     *
     * Dim at zero rather than hidden. A readout that appears and
     * disappears is a readout the player never learns to look at, and
     * "no doses aboard" is exactly the moment he needs to see it.
     */
    {
      const doses = typeof ship.doseCount === 'function' ? ship.doseCount() : 0;
      const dCol  = doses > 0 ? '#7fe08a' : '#3d4a63';
      drawStatIcon(ctx, 'medical', resX + 303, 17, 12, dCol);
      ctx.fillStyle = dCol;
      ctx.fillText(`${doses}`, resX + 319, 28);

      const food = ship.cargo?.countOfTag ? ship.cargo.countOfTag('food') : 0;
      const fCol = food > 0 ? '#ffb020' : '#3d4a63';
      drawStatIcon(ctx, 'ration', resX + 346, 17, 12, fCol);
      ctx.fillStyle = fCol;
      ctx.fillText(`${food}`, resX + 362, 28);
    }
    ctx.fillStyle = '#4db8ff';
    ctx.fillText(`SEC ${run.sector}`, resX + 400, 28);
    /* THE DAY, under the plate's right end (update294) — clear of the goals line (RUN_GOALS_BOX ends at +390). */
    drawLunarClock(ctx, resX + 462, RUN_GOALS_BOX.y + 12, { align: 'right', size: 11 });      // on the jobs' line
    ctx.font = 'bold 12px Share Tech Mono, monospace'; ctx.textAlign = 'left';
    _drawHuntChips(ctx);                 // the hunts, beside the plate (update160)
    ctx.font = '12px Share Tech Mono, monospace';

    /* THE CELLS, ONLY WHEN THERE ARE ANY (update63).
     *
     * Unlike the ore readout above, this one DOES appear and vanish —
     * and for the opposite reason: a permanent 0/0 on a hull with no
     * brig would be noise on every run for a feature most runs never
     * touch. What must never be silent is a man about to walk, so the
     * moment the brig loses power the readout goes red and counts the
     * clock down in seconds the player can act on.
     */
    _slabPlate = null;
    const cells = ship.carboniteCapacity ? ship.carboniteCapacity() : 0;
    /* BOTH KINDS OF OCCUPANT (update77). A slab is a slab whether the
       man in it is a convict you are hauling in or your own gunner
       with a bite. Counting only prisoners would have shown 0/3 on a
       bay with three of your own crew in it. */
    const held  = (ship.prisoners ? ship.prisoners.length : 0)
                + (ship.frozenCrew ? ship.frozenCrew().length : 0);
    if (cells > 0 || held > 0) {
      const brig    = ship.getSystem('carbonite');
      // Only a PRISONER works a lock. A frozen man whose slab goes
      // cold simply wakes up, which is `carboniteTick`, not an escape.
      const locks    = ship.prisoners ? ship.prisoners.length : 0;
      const slipping = locks > 0 && (!brig || brig.isDisabled());
      const worst   = slipping
        ? Math.max(...ship.prisoners.map(p => p.escapeT ?? 0)) : 0;
      const left    = Math.max(0, Math.ceil(Ship.ESCAPE_SECONDS - worst));
      const col     = slipping ? '#ff2d44' : held > 0 ? '#ffd700' : '#5f7893';
      /* A SMALL PLATE OF ITS OWN, AFTER THE BIG ONE (update391): it was drawn over SEC and past the plate's end */
      const cbx = resX + 474, cbw = 92;
      if (HUD_LOOK.on && typeof ShipConsole !== 'undefined') {
        const Y = ShipConsole.yard(ship);
        ShipConsole.drawFrame(ctx, cbx, 4, cbw, 38, { ...Y, screws: false, rivets: null, stripe: null, hazard: false }, { label: false });
        ctx.fillStyle = slipping ? 'rgba(90,10,20,0.92)' : Utils.rgba(Y.well ?? '#080c14', 0.92); ctx.fillRect(cbx + 6, 11, cbw - 12, 24);
      } else {
        ctx.fillStyle = 'rgba(13,17,32,0.85)';
        ctx.beginPath(); ctx.roundRect(cbx, 10, cbw, 26, 4); ctx.fill();
        ctx.strokeStyle = slipping ? '#ff2d44' : '#1e2d4a'; ctx.lineWidth = 1; ctx.stroke();
      }
      drawStatIcon(ctx, 'frozen', cbx + 10, 17, 12, col);
      ctx.fillStyle = col; ctx.textAlign = 'left';
      ctx.font = 'bold 11px Share Tech Mono, monospace';
      ctx.fillText(slipping ? `CARB ${left}s!` : `CARB ${held}/${cells}`, cbx + 26, 27);
      _slabPlate = { x: cbx, y: 4, w: cbw, h: 38 };
    }
    }   // end of the yard's plate (update395)

    /* THE COMMANDER BAR (update98) — always, with a commander aboard
       (update104). The objective line lives where the bar now is, so
       it drops under it. */
    const barUp = _commanderBarShown(state);
    if (barUp) _drawCommanderBar(ctx, state);
    _jobShip = ship;
    _drawRunGoals(ctx, resX, barUp && !_compactCmd() ? CMD_BAR.y + CMD_BAR.h + 4 : RUN_GOALS_BOX.y);
    if (barUp) _drawCommanderBarTip(ctx, !!state.enemyShip);
  }

  /* ── WHAT ELSE THIS RUN IS BEING ASKED FOR (update71) ────────
   *
   * ONE LINE, under the resources row, and it is the whole of the
   * side-objective UI — the design says so in as many words: "jedna
   * linia na HUD… nie robimy z tego drugiego ekranu". A goal is a
   * counter with a price on it; a screen would make it look like a
   * system.
   *
   * It draws nothing at all when the contract carries no goals, so a
   * player who never looks at it never has it in the way.
   */
  /* WHERE THAT LINE LIVES, as a rectangle anybody can ask for
     (update74). The map/cargo buttons sit in the same strip of screen
     and were drawn straight through it — the player's report was
     "OBJ nachodzi na SHOW MAP i CARGO". Giving the line a published
     box means the buttons can be placed BELOW it and a test can say
     so, instead of two sets of coordinates being nudged past each
     other by eye until they happen to miss. */
  const RUN_GOALS_BOX = { y: 46, h: 17, w: 390 };      // clear of the plate over it (its frame ends at 42) and of the chart (72) since update391
  /** WHERE the line lives, always — whether or not this contract has
   *  anything to put on it. Anything laid out AROUND the line wants
   *  this one, so that the layout does not move when a contract
   *  happens to carry no objectives. */
  function runGoalsBox() { return _FK() ? { y: 54, h: 17, w: 610 } : { ...RUN_GOALS_BOX }; }      // the plate is taller now, and the day is in it (update395)
  /** The line as drawn RIGHT NOW, or null when there is nothing on it. */
  /* ── THE WANTED POSTER AND THE HUNT (update160) ──────────────────────
   *
   * ONE poster, drawn the same on the marshal's board and over a hunt's
   * chip: paper, WANTED, his face (bare — a mugshot, not a man in his
   * helmet), name, house and level, the contract he is on, where he was
   * seen, and the two prices from the one figure. HUNTED wears the
   * crosshair, SIGHTED the red stamp.
   *
   * The chips: a hunt is a face in a crosshair beside the resource plate,
   * on the map and in a fight (jj: "w grze, na mapie itd. powinna być
   * ikonka, że go ścigasz, i jak najedziesz na ikonkę, to reszta info").
   */
  const POSTER = { W: 250, H: 172 };
  function drawWantedPoster(ctx, w, x, y, o = {}) {
    if (!w) return;
    /* In the screen's own coordinates, no transform: every word lands where
       a test that reads `fillText` thinks it does (the board's overlap check). */
    const PW = o.w ?? POSTER.W, PH = o.h ?? POSTER.H;
    const F = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + a), Math.round(y + b), Math.round(c), Math.round(d)); };
    const T = (s, a, b, col, size, al = 'left', bold = false, font = 'Share Tech Mono') => {
      ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x + a, y + b); };
    const fit = (s, mw) => { if (ctx.measureText(s).width <= mw) return s; while (s.length > 1 && ctx.measureText(s + '…').width > mw) s = s.slice(0, -1); return s + '…'; };
    const hunted = typeof Save !== 'undefined' && Save.isHunted?.(w.id), sighted = w.state === 'sighted';
    F(4, 5, PW, PH, 'rgba(0,0,0,0.45)');
    F(0, 0, PW, PH, '#d8c8a0'); F(0, 0, PW, 3, '#e8dcb8');
    for (let k = 0; k < 6; k++) F(0, 20 + k * 26, PW, 1, 'rgba(120,90,50,0.12)');
    T(hunted ? 'HUNTED' : 'WANTED', PW / 2, 26, hunted ? '#c0400a' : '#7a1a14', 20, 'center', true, 'Orbitron');
    F(10, 34, 92, 92, '#2a2018');
    const face = (typeof CrewArt !== 'undefined' && CrewArt.portraitCanvas) ? CrewArt.portraitCanvas({ name: w.name, race: w.race }, { bare: true }) : null;
    if (face) { ctx.save(); ctx.imageSmoothingEnabled = false; F(12, 36, 88, 88, '#9a8a70'); ctx.drawImage(face, x + 12, y + 36, 88, 88); ctx.restore(); }
    const corp = (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[w.race]) || {};
    ctx.font = 'bold 13px Share Tech Mono, monospace';
    T(fit(w.name.toUpperCase(), PW - 120), 112, 50, '#2a1a10', 13, 'left', true);
    const crime = typeof Commander !== 'undefined' && !!Commander.skull?.(ctx, x + 118, y + 64, 17, { col: '#a01c18' });      // update383
    if (!crime && typeof drawCorpGlyph === 'function') drawCorpGlyph(ctx, { race: w.race, name: w.name }, x + 112, y + 58, 12);
    ctx.font = '10px Share Tech Mono, monospace';
    T(fit(`${crime ? 'Syndicate' : corp.label || w.race} · lvl ${w.level}`, PW - 136), 128, 68, '#5a4030', 10);
    const job = (typeof MISSIONS !== 'undefined' && MISSIONS[w.mission]?.label) || 'any contract';
    ctx.font = 'bold 10px Share Tech Mono, monospace';
    T(fit(`on ${job}`, PW - 120), 112, 86, '#1a4a7a', 10, 'left', true);
    const reg = (typeof Save !== 'undefined' && Save.REGIONS?.[w.region]?.label) || '';
    ctx.font = '10px Share Tech Mono, monospace';
    T(fit(sighted ? `seen: ${reg}${w.sector ? ', sector ' + w.sector : ''}` : 'no sighting yet', PW - 120), 112, 100, sighted ? '#7a5a00' : '#8a7a60', 10);
    if (sighted) {                                                   // the red stamp, under the line it vouches for
      ctx.strokeStyle = 'rgba(200,40,30,0.75)'; ctx.lineWidth = 2; ctx.strokeRect(x + 112.5, y + 106.5, 72, 20);
      T('SIGHTED', 148, 121, 'rgba(200,40,30,0.85)', 12, 'center', true);
    }
    F(10, 134, PW - 20, 30, 'rgba(40,90,40,0.18)');
    /* the warlord (update316): never taken alive — his body is the price */
    if (w.boss) T(`${Math.round(w.bounty / 2)} CC · DEAD`, 18, 155, '#7a1a14', 15, 'left', true);
    else { T(`${w.bounty} CC ALIVE`, 18, 155, '#1a5a2a', 15, 'left', true); T(`${Math.round(w.bounty / 2)} body`, PW - 18, 155, '#5a4030', 11, 'right'); }
    if (hunted && typeof MapNode !== 'undefined') MapNode.drawCrosshair(ctx, x + 56, y + 80, 50, 'rgba(255,124,32,0.9)');
    if (!o.noPin) { F(PW / 2 - 4, 3, 8, 8, '#c03030'); F(PW / 2 - 2, 4, 3, 3, '#ff8080'); }
    ctx.textAlign = 'left';
  }

  const HUNT_CHIP = { x: 390, y: 8, s: 30, gap: 4 };      // the first one's place; the next go LEFT of it (update391: the second lay on the plate)
  /** Where each hunt's chip is (beside the resource plate). */
  function huntChipRects() {
    const hs = (typeof Save !== 'undefined' && Save.hunts) ? Save.hunts() : [];
    if (_FK()) { const at = FlightKit.huntRects(hs.length); return hs.map((w, i) => ({ w, ...at[i] })); }
    return hs.map((w, i) => ({ w, x: HUNT_CHIP.x - i * (HUNT_CHIP.s + HUNT_CHIP.gap), y: HUNT_CHIP.y, size: HUNT_CHIP.s }));
  }
  function _drawHuntChips(ctx) {
    const run = Save.getRun?.();
    huntChipRects().forEach(c => {
      const here = run?.mission === c.w.mission;
      ctx.save();
      ctx.globalAlpha = here ? 1 : 0.5;
      ctx.fillStyle = '#1a120a'; ctx.fillRect(c.x, c.y, c.size, c.size);
      const face = CrewArt?.portraitCanvas?.({ name: c.w.name, race: c.w.race }, { bare: true });
      if (face) { ctx.imageSmoothingEnabled = false; ctx.drawImage(face, c.x + 1, c.y + 1, c.size - 2, c.size - 2); }
      ctx.strokeStyle = here ? '#ff7c20' : '#6a4a2a'; ctx.lineWidth = 1.5; ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.size - 1, c.size - 1);
      MapNode.drawCrosshair?.(ctx, c.x + c.size / 2, c.y + c.size / 2, c.size / 2 - 3, here ? 'rgba(255,124,32,0.85)' : 'rgba(150,110,70,0.6)');
      ctx.restore();
    });
  }
  /** What the hunt means here, in one line, for the chip's tip. */
  function huntStatus(w, sectorMap = null) {
    const run = Save.getRun?.();
    const job = (typeof MISSIONS !== 'undefined' && MISSIONS[w.mission]?.label) || 'another contract';
    if (!run || run.mission !== w.mission) return { text: `not here — he flies the ${job}`, col: '#7a90a8' };
    const node = sectorMap?.wantedNode?.();
    if (node && node.wantedId === w.id) {
      if (node.id === sectorMap.currentId) return { text: 'HE IS HERE', col: '#ff2d44' };
      if (sectorMap.visibilityOf?.(node) === 'known') return { text: 'ON THIS MAP — follow the crosshair', col: '#ff9a4d' };
    }
    return { text: 'on this contract — not found yet', col: '#ffd780' };
  }
  /** Over everything, last: the poster of the chip under the pointer. */
  function drawHuntTip(ctx, sectorMap = null) {
    const mx = Input.mouse.x, my = Input.mouse.y;
    const c = huntChipRects().find(r => mx >= r.x && mx < r.x + r.size && my >= r.y && my < r.y + r.size);
    if (!c) return null;
    const x = Math.max(8, Math.min(c.x - 20, _W - POSTER.W - 12)), y = c.y + c.size + 8;
    drawWantedPoster(ctx, c.w, x, y, { noPin: true });
    const st = huntStatus(c.w, sectorMap);
    ctx.fillStyle = 'rgba(8,12,20,0.95)'; ctx.fillRect(x, y + POSTER.H + 2, POSTER.W, 22);
    ctx.font = '11px Share Tech Mono, monospace'; ctx.fillStyle = st.col; ctx.textAlign = 'left';
    ctx.fillText(st.text.length > 40 ? st.text.slice(0, 39) + '…' : st.text, x + 8, y + POSTER.H + 17);
    return c.w.id;
  }

  /* ── THE JOBS LINE (update161) ───────────────────────────────
     Where the side objectives (OBJ) were: the jobs taken at DISPATCH, one
     chip each — what, where to, and how it stands (aboard / ✓ delivered /
     ✗ failed). The pointer on a chip: the job in full (`drawJobTip`). The
     box is the same box, so nothing laid out around it moves. */
  let _jobChips = [];
  const _runJobs = () => ((typeof Save !== 'undefined' && Save.getRun?.()?.jobs) || []);
  function runGoalsRect(resX = 470) {
    if (!_runJobs().length) return null;
    return { x: resX, y: RUN_GOALS_BOX.y, w: RUN_GOALS_BOX.w, h: RUN_GOALS_BOX.h };
  }
  let _jobShip = null;                     // the ship the line is drawn for — a passenger's HP is read off her
  function _jobPassenger(j) { return (_jobShip?.crew ?? []).find(c => c.isPassenger && c.jobId === j.id) ?? null; }
  function _jobChipText(j) {
    const port = j.port === 'any' ? 'any port' : ((typeof PORT_KIND_LABEL !== 'undefined' && PORT_KIND_LABEL[j.port]) || j.port);
    let what = `▣×${j.crates} → ${port} · s${j.sector}`;
    if (j.kind === 'convict') {                 // update163: men in your slabs, for the prison
      const n = j.convicts?.length ?? 0, held = (_jobShip?.prisoners ?? []).filter(p => p.jobId === j.id).length;
      what = `⛓×${j.state === 'aboard' ? `${held}/${n}` : n} → prison · s${j.sector}`;
    }
    if (j.kind === 'vip') {
      const man = _jobPassenger(j), last = (j.client ?? '').split(' ').pop();
      what = `☺ ${last} → ${port} · s${j.sector}${man && man.alive && j.state === 'aboard' ? ` · ${Math.round(man.hp)}hp` : ''}`;
    }
    return j.state === 'delivered' ? `✓ ${what}` : j.state === 'failed' ? `✗ ${what}` : what;
  }
  /* A PICTURE FOR THE KIND OF JOB (update391): a crate, a passenger, a pair of cuffs — in a box s high, drawn in the chip's
     colour. */
  function _drawJobIcon(ctx, kind, x, y, s, col) {
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1; ctx.lineCap = 'round';
    if (kind === 'vip') {
      ctx.beginPath(); ctx.arc(x + s / 2, y + s * 0.28, s * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + s / 2, y + s, s * 0.42, Math.PI, Math.PI * 2); ctx.fill();
    } else if (kind === 'convict') {
      const r = s * 0.27;
      ctx.beginPath(); ctx.arc(x + r + 0.5, y + s * 0.62, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + s - r - 0.5, y + s * 0.62, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + r + 0.5, y + s * 0.62 - r); ctx.quadraticCurveTo(x + s / 2, y - s * 0.12, x + s - r - 0.5, y + s * 0.62 - r); ctx.stroke();
    } else {
      ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.beginPath(); ctx.moveTo(x + 1, y + s * 0.34); ctx.lineTo(x + s - 1, y + s * 0.34); ctx.stroke();
      ctx.fillRect(x + s / 2 - 1, y + s * 0.34, 2, s * 0.24);
    }
    ctx.restore();
  }
  /** What a chip says beside its picture: `lean` 1 leaves the HP out, 2 the sector too (the tip has it all). */
  function _jobChipWords(j, lean = 0) {
    const s = _jobChipText(j).replace(/[▣☺⛓] ?/, '');
    return lean > 1 ? s.replace(/ · s\d+.*$/, '') : lean ? s.replace(/ · \d+hp$/, '') : s;
  }
  /* THE JOBS UNDER THE PLATE (update391): no strip behind them — a chip each, its picture and its words; clear of the plate
     over them, of the chart under them and of the day beside them (three long ones say less, the tip says the rest). */
  function _drawRunGoals(ctx, resX, y = RUN_GOALS_BOX.y) {
    const across = runGoalsBox().w;
    if (_FK()) { resX = FlightKit.plateX() + 4; y = runGoalsBox().y; }      // under the plate, as long as it is (update395)
    _jobChips = [];
    const jobs = _runJobs();
    if (!jobs.length) return;
    const h = RUN_GOALS_BOX.h, ICON = 9;
    ctx.save();
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7ad0ff';
    ctx.fillText('JOBS', resX, y + 12);
    const x0 = resX + 28, room = resX + across - x0;
    const row = (lean) => jobs.map(j => { const txt = _jobChipWords(j, lean); return { j, txt, w: Math.ceil(ctx.measureText(txt).width) + ICON + 14 }; });
    const wide = (r) => r.reduce((s, c) => s + c.w + 6, -6);
    let chips = row(0);
    for (let lean = 1; lean < 3 && wide(chips) > room; lean++) chips = row(lean);
    let x = x0;
    chips.forEach(({ j, txt, w }) => {
      const man = j.kind === 'vip' ? _jobPassenger(j) : null, hurt = man && man.alive && man.hp < (man.maxHp ?? 100) * 0.5;
      const loose = j.kind === 'convict' && (_jobShip?.prisoners ?? []).some(p => p.jobId === j.id && p.escapeT > 0);
      const col = j.state === 'delivered' ? '#5f7893' : j.state === 'failed' ? '#ff5566' : hurt || loose ? '#ffb020'
                : j.kind === 'vip' ? '#4db8ff' : j.kind === 'convict' ? '#c9a6ff' : '#7ad0ff';
      ctx.fillStyle = 'rgba(8,12,22,0.8)'; ctx.beginPath(); ctx.roundRect(x, y + 1, w, h - 2, 4); ctx.fill();
      ctx.strokeStyle = Utils.rgba(col, 0.6); ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x + 0.5, y + 1.5, w - 1, h - 3, 4); ctx.stroke();
      _drawJobIcon(ctx, j.kind, x + 5, y + 4, ICON, col);
      ctx.fillStyle = col; ctx.fillText(txt, x + ICON + 9, y + 12);
      _jobChips.push({ j, x, y: y + 1, w, h: h - 2, txt });
      x += w + 6;
    });
    ctx.restore();
  }
  function jobChipRects() { return _jobChips.map(c => ({ ...c })); }
  /** The job under the pointer, in full, under its chip. */
  function drawJobTip(ctx) {
    const mx = Input.mouse.x, my = Input.mouse.y;
    const c = _jobChips.find(r => mx >= r.x && mx < r.x + r.w && my >= r.y && my < r.y + r.h);
    if (!c) return null;
    const j = c.j, W = 330, H = 112, x = Math.max(8, Math.min(c.x, _W - W - 8)), y = c.y + c.h + 6;
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,22,0.96)'; ctx.fillRect(x, y, W, H);
    ctx.strokeStyle = '#7ad0ff'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, W - 1, H - 1);
    ctx.fillStyle = '#7ad0ff'; ctx.fillRect(x, y, 3, H);
    const T = (s, a, b, col, size, bold = false) => { ctx.font = `${bold ? 'bold ' : ''}${size}px Share Tech Mono, monospace`; ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(s, x + a, y + b); };
    const where = (typeof Base !== 'undefined' && Base.jobWhere) ? Base.jobWhere(j) : `sector ${j.sector}`;
    if (j.kind === 'vip') {
      const man = _jobPassenger(j);
      T(`PASSENGER · ${j.client}`, 12, 18, '#e8f4ff', 11, true);
      T(man && man.alive ? `on the bridge → ${where} · HP ${Math.round(man.hp)}/${Math.round(man.maxHp ?? 100)} · fed ${Math.round(man.hunger ?? 100)}%`
                         : `→ ${where}`, 12, 38, '#c8d8f0', 11);
    } else if (j.kind === 'convict') {
      const held = (_jobShip?.prisoners ?? []).filter(p => p.jobId === j.id), n = j.convicts?.length ?? 0;
      T(`PRISONERS · ${j.client}`, 12, 18, '#e8f4ff', 11, true);
      T(`${held.length} of ${n} in your slabs → ${where}`, 12, 38, '#c8d8f0', 11);
    } else {
      T(`SEALED CARGO · ${j.client}`, 12, 18, '#e8f4ff', 11, true);
      T(`${j.crates} sealed crate${j.crates > 1 ? 's' : ''} → ${where}`, 12, 38, '#c8d8f0', 11);
    }
    T(`pays ${j.pay} CC on delivery${j.depositPaid ? ` + your ${j.depositPaid} CC deposit back` : ''} · ${j.depositPaid != null ? 'the deposit is lost' : `fine ${j.fine} CC`} if it fails`, 12, 58, '#a8b8cc', 10);
    const st = j.state === 'delivered' ? ['DELIVERED — paid', '#1aff8c'] : j.state === 'failed' ? [`FAILED — ${j.why ?? 'not delivered'}`, '#ff5566']
             : [j.kind === 'convict' ? `aboard — hand them in at ${where}` : `aboard — dock at ${where}`, '#ffd780'];
    T(st[0], 12, 82, st[1], 11, true);
    T(j.kind === 'vip' ? 'he eats with the crew; if he dies, the job has failed'
      : j.kind === 'convict' ? 'no power in the slabs and he works the door — out, he is WANTED'
      : 'a crate left behind or sold is a failed job', 12, 100, '#5f7893', 9);
    ctx.restore();
    return j.id;
  }

  /* ── PANELS (update130) ─────────────────────────────────────
     A plate behind a group of readouts, so they read as one thing:
     dark glass, a 1-px rim in the side's colour and a brighter top edge. */
  let _ourPanelRect = null, _enemyPanelRect = null;
  function _hudPanel(ctx, x, y, w, h, col) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,11,22,0.78)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = col; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 6); ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = col;
    ctx.fillRect(x + 8, y, Math.min(60, w - 16), 2);
    ctx.restore();
  }

  /* THE SHIELD CHARGE IN WORDS (update130). The ring round the next
     bubble was the only sign a layer was coming back, and it is two
     pixels wide. A strip under the bubbles fills as the layer charges
     and says CHARGING 62% / SHIELDS UP / NO POWER. */
  let _chargeStrips = [];
  function _shieldChargeStrip(ctx, ship, x, y, w, rightAlign = false) {
    const ss = ship.getSystem('shields');
    const prog = ss ? Utils.clamp(ss.shieldChargeProgress ?? 0, 0, 1) : 0;
    const full = ship.shieldBars >= ship.shieldMax;
    const dead = !ss || ss.effectivePower() <= 0;
    const col = dead ? '#4a5568' : full ? '#9fdcff' : '#4db8ff';
    ctx.fillStyle = 'rgba(16,30,52,0.9)';
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, full ? w : w * prog, 4);
    const txt = dead ? 'NO POWER' : full ? 'SHIELDS UP' : `CHARGING ${Math.round(prog * 100)}%`;
    ctx.font = '8px Share Tech Mono, monospace';
    ctx.textAlign = rightAlign ? 'right' : 'left';
    ctx.fillStyle = col;
    ctx.fillText(txt, rightAlign ? x + w : x, y + 12);
    ctx.textAlign = 'left';
    _chargeStrips.push({ x, y, w, h: 4, prog: full ? 1 : prog, txt, isPlayer: !!ship.isPlayer });
  }

  /* THEIR COMMANDER, ON THEIR PANEL (update130; the badge itself is
     update50/54 — see the notes kept below). */
  function _drawFoeBadge(ctx, state, x2, y2) {
    /* THE BADGE HANGS ON THE HULL, NOT ON A FLAG (update54) — asking the
       hull cannot go stale: when the hull is gone so is the badge. */
    const foeShip = state.enemyShip;
    // A wreck has no commander, whatever was left set (update90b).
    const foeAlive = !!foeShip && !foeShip.destroyed && foeShip.hull > 0 && !foeShip.isDerelict;
    if (foeAlive && typeof Commander !== 'undefined' && Commander.enemy && Commander.enemy()) {
      const foe = Commander.enemy();
      const w2 = 118;
      ctx.fillStyle = 'rgba(28,10,14,0.85)';
      ctx.beginPath(); ctx.roundRect(x2, y2, w2, 20, 3); ctx.fill();
      ctx.strokeStyle = '#ff5566'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x2, y2, w2, 20, 3); ctx.stroke();
      ctx.fillStyle = crewColor(foe);
      ctx.fillRect(x2 + 3, y2 + 3, 14, 14);
      const crime = Commander.isSyndicate?.(foe) || Commander.isSyndicate?.(foeShip);      // the skull instead of a house (update383)
      if (crime) { ctx.fillStyle = '#12080a'; ctx.fillRect(x2 + 3, y2 + 3, 14, 14); Commander.skull(ctx, x2 + 10, y2 + 10, 17); }
      else {
        /* ON A DARK PLATE (update389): the drawn logo is in the house's own colour, and so was the square under it —
           one plain blue square where his house should be */
        if (typeof UIKit !== 'undefined' && UIKit.SKIN?.on) { ctx.fillStyle = '#0b1120'; ctx.fillRect(x2 + 3, y2 + 3, 14, 14); }
        drawCorpGlyph(ctx, foe, x2 + 3, y2 + 3, 14);      // his house's sign (update133)
      }
      ctx.fillStyle = '#ff8a95';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.textAlign = 'left';
      const corp = crime ? 'SYNDICATE' : (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[foe.race]?.label)
        || foe.race || '?';
      ctx.fillText(`${String(corp).slice(0, 9)} L${foe.level}`, x2 + 21, y2 + 13);
    }

  }

  /** How tall their module strip is inside the panel (update130). */
  function _enemyModulesH(ship) {
    const es = ship.systems.filter(s => s.maxPower > 0 && (s.type !== 'reactor' || _reactorLayout === 'column'));
    const maxPips = es.length ? Math.max(...es.map(s => s.maxPower)) : 0;
    return maxPips * 7 + (_reactorLayout === 'column' ? 34 : 46);
  }

  /** One shield bubble — shared style for player AND enemy.
   *  `chargeProg` (0-1) draws a progress arc while this layer charges. */
  function _shieldBubble(ctx, x, y, r, lit, chargeProg = 0) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (lit) {
      const g = ctx.createRadialGradient(x - r*0.3, y - r*0.3, 1, x, y, r);
      g.addColorStop(0, '#d8f2ff');
      g.addColorStop(0.45, '#4db8ff');
      g.addColorStop(1, '#134a80');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = 'rgba(16,30,52,0.75)';
    }
    ctx.fill();
    ctx.strokeStyle = lit ? '#9fdcff' : '#28486e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (lit) {   // inner glint
      ctx.beginPath();
      ctx.arc(x - r*0.35, y - r*0.35, r*0.22, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fill();
    }
    // Recharge progress ring (like the crew repair ring)
    if (!lit && chargeProg > 0) {
      ctx.beginPath();
      ctx.arc(x, y, r + 3, -Math.PI/2, -Math.PI/2 + chargeProg * Math.PI * 2);
      ctx.strokeStyle = '#8fd4ff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  /** Readable stat pill: dark rounded badge, label + colored value */
  function _statPill(ctx, x, y, label, value, color) {
    const w = 74, h = 24;
    ctx.fillStyle = 'rgba(13,17,32,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = '8px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7a90a8';
    ctx.fillText(label, x + 7, y + 9);
    ctx.font = 'bold 12px Share Tech Mono, monospace';
    ctx.fillStyle = color;
    ctx.fillText(value, x + 7, y + 20);
    return w;
  }

  /** FTL-style segmented health bar with heart icon */
  /**
   * How wide a heart bar actually comes out, for a given pip count.
   *
   * `Math.max(7, …)` is a FLOOR on the segment width, so the bar does
   * NOT in fact "never exceed 360px" the way the old comment claimed:
   * a 28-pip gunship hull came out 376px wide, and the enemy copy is
   * anchored at _W − 320, so the last five pips were drawn off the
   * right-hand edge of the canvas. Callers ask for the width now and
   * place the bar accordingly.
   */
  function _heartBarWidth(max, budget = 360) {
    const gap  = 2;
    const segW = Math.max(5, Math.min(15, Math.floor(budget / Math.max(1, max)) - gap));
    return 40 + max * (segW + gap);
  }

  function _drawHeartBar(ctx, x, y, val, max, color, dimColor, budget = 360) {
    // Heart circle
    ctx.fillStyle = '#0d1120';
    ctx.beginPath(); ctx.arc(x + 16, y + 16, 17, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('♥', x + 16, y + 22);

    // Segments — sized to the budget the caller gave us.
    const gap  = 2;
    const segW = Math.max(5, Math.min(15, Math.floor(budget / Math.max(1, max)) - gap));
    const segH = 18;
    const startX = x + 40;
    for (let i = 0; i < max; i++) {
      const sx  = startX + i * (segW + gap);
      const lit = i < val;
      ctx.fillStyle = lit ? color : dimColor;
      ctx.beginPath();
      ctx.roundRect(sx, y + 7, segW, segH, 2);
      ctx.fill();
      if (lit && segW > 9) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(sx + 2, y + 9, segW - 4, 3);
      }
    }
  }

  /**
   * FTL-style bottom power bar.
   * Icons in circles, clickable power pips above each icon,
   * weapons with charge segments, all connected by power line.
   * Click zones stored in _powerClickZones for game.js to consume.
   */

  /**
   * Compact FTL-style enemy systems readout, drawn BELOW the enemy ship.
   * Per column (one per system): status icons on top, power pips
   * (growing upward from a common baseline), system icon underneath.
   */
  /* WHERE THE ENEMY'S MODULE STRIP ENDS, this frame (update91). The log
     window in the bottom-right corner (update88) was drawn over it when
     the enemy hull sat low — a screenshot showed their reactor and guns
     under the log. drawHUD resets it; UI reads it after. */
  let _enemyStripBottom = 0;
  /* Where the enemy's heat bar was drawn last frame (update97) — for the
     tests, which ask the picture rather than the number. */
  let _enemyHeatBar = null;
  let _enemyReactorBar = null;   // their core's lying bar (update130)
  function enemyHeatBar() { return _enemyHeatBar; }
  function enemyStripBottom() { return _enemyStripBottom; }

  function _drawEnemyModules(ctx, ship, at = null) {
    const _es = ship.systems.filter(s => s.maxPower > 0);
    // Reactor FIRST (leftmost): its tall stack no longer climbs over
    // the hull of tall ships like the Apophis station.
    const lying = _reactorLayout !== 'column';     // update130
    const systems = [...(lying ? [] : _es.filter(s => s.type === 'reactor')),
                     ..._es.filter(s => s.type !== 'reactor')];
    _enemyReactorBar = null;
    if (!systems.length) return;
    const glyphs = {
      shields: '◙', weapons: '▲', engines: '≋',
      oxygen: 'O₂', medbay: '+', piloting: '◎', artillery: '✦',
      reactor: '⚡', hangar: '✈',
    };

    const colW = 34;
    const pw = 12, ph = 5, pg = 2;
    const step = ph + pg;                       // 7px per pip
    const maxPips = Math.max(...systems.map(s => s.maxPower));

    // Anchor: centered under the ship hull, below the plate (+14) and
    // weapon mounts; clamped to stay above the bottom power bar.
    /* IN THEIR PANEL (update130) when the caller says where; under
       their hull, as before, when it does not. */
    const b  = ship.roomBounds();
    const x  = at ? at.x : Utils.clamp(b.x + b.w / 2 - (systems.length * colW) / 2,
                           10, _W - systems.length * colW - 10);
    let  y   = at ? at.y : b.y + b.h + 34;      // top of the tallest pip stack
    const panelH = maxPips * step + 30;         // pips + icon circle
    if (!at) y = Math.min(y, _H - 110 - panelH);  // keep clear of the bottom bar

    const baseline = y + maxPips * step;        // bottom edge of every stack
    // Published for the log window, which must start below it (update91)
    // — only while the strip hangs under their hull.
    if (!at) _enemyStripBottom = Math.max(_enemyStripBottom, baseline + 34);
    // In the panel the strip clears the hull by itself; the log still
    // must not sit on a hull that hangs low (update130).
    else _enemyStripBottom = Math.max(_enemyStripBottom, _hullFoot(ship));

    let ix = x + colW / 2;
    systems.forEach(sys => {
      /* THEIR REACTOR READS LIKE OURS (update97). jj watched an enemy
         hand stop at a gun in a nebula and could not see why: the cloud
         was holding two of their units back, and their column drew those
         as plain dark pips. Bottom to top, the same grammar as our own
         bar: their working units, then the nebula's share in violet, then
         what is shot out in red. */
      const reactorCol = sys.type === 'reactor' && ship.reactor;
      const capR  = reactorCol ? (ship.reactor.capacity ?? sys.maxPower) : 0;
      const dmgR  = reactorCol ? Math.min(capR, sys.damagedLevels) : 0;
      const penR  = reactorCol ? Math.min(capR - dmgR, ship.reactor.penalty ?? 0) : 0;
      const ownR  = capR - dmgR - penR;
      /* THEIR CORE, PIP FOR PIP AS OURS (update127, jj: "reaktor u
         przeciwnika — w module jest OK, ale tam gdzie mamy pipy energii
         ikona jest na szaro, a pipy wszystkie pomarańczowe"). The column
         lit every working unit whether it was spent or not. It now draws
         `reactorPips` — the list our bar and the core in the room draw —
         so FREE units glow and SPENT ones are dark, in their colour. */
      if (reactorCol) {
        reactorPips(ship).forEach((pp, p) => {
          const py = baseline - (p + 1) * step;
          ctx.fillStyle = pp.kind === 'free' ? '#ff9040' : pp.fill;
          ctx.fillRect(ix - pw/2, py, pw, ph);
          if (pp.repairing) repairFill(ctx, ix - pw/2, py, pw, ph, sys.repairProgress);
          ctx.strokeStyle = pp.edge; ctx.lineWidth = 0.5;
          ctx.strokeRect(ix - pw/2, py, pw, ph);
        });
      }
      // Mini power pips — p=0 sits on the baseline, stack grows upward
      for (let p = 0; p < (reactorCol ? 0 : sys.maxPower); p++) {
        const py      = baseline - (p + 1) * step;
        const nebula  = reactorCol && p >= ownR && p < ownR + penR;
        const damaged = reactorCol ? p >= ownR + penR : p >= sys.maxPower - sys.damagedLevels;
        const lit     = !damaged && !nebula && (reactorCol ? !ship.reactor.offline : p < sys.power);
        ctx.fillStyle = damaged ? '#cc2233'
                      : nebula  ? '#8a3fbf'
                      : lit     ? '#ff9040'
                      : 'rgba(50,40,40,0.85)';
        ctx.fillRect(ix - pw/2, py, pw, ph);
        if (damaged && p === (reactorCol ? ownR + penR : sys.maxPower - sys.damagedLevels)) {
          repairFill(ctx, ix - pw/2, py, pw, ph, sys.repairProgress);
        }
        if (!reactorCol && !damaged && p === sys.maxPower - sys.damagedLevels - 1) sabotageFill(ctx, ix - pw/2, py, pw, ph, sabotageOf(ship, sys));   // ours at theirs (update318)
        ctx.strokeStyle = damaged ? '#ff5566' : nebula ? '#cc44ff' : '#07080f';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(ix - pw/2, py, pw, ph);
      }
      /* …and the heat bar beside it (update97), the player's bar in
         small: it fills from the bottom and changes colour at the same
         lines, so "their core is about to blow" reads the same way. */
      if (reactorCol) {
        const H = (typeof REACTOR_HEAT_CONFIG !== 'undefined') ? REACTOR_HEAT_CONFIG : null;
        const heat = Utils.clamp(ship.reactorHeat ?? 0, 0, 100);
        const crit = H ? H.criticalHeat : 90, warn = H ? H.warnHeat : 70;
        const col = heat >= crit ? '#ff2d44' : heat >= 80 ? '#ff7c20' : heat >= warn ? '#ffb020' : '#4d8fbf';
        const bx = ix + pw / 2 + 2, bw = 3;
        const bTop = baseline - sys.maxPower * step, bh = baseline - bTop;
        ctx.fillStyle = 'rgba(20,24,36,0.95)';
        ctx.fillRect(bx, bTop, bw, bh);
        ctx.fillStyle = col;
        ctx.fillRect(bx, baseline - bh * heat / 100, bw, bh * heat / 100);
        _enemyHeatBar = { x: bx, y: bTop, w: bw, h: bh, heat };
      }

      // Status icons (crew / fire / no-O2) just ABOVE this stack's top pip
      const topPipTop = baseline - sys.maxPower * step;
      const status = _roomStatus(ship, sys);
      status.forEach((st, si) => {
        _statusIcon(ctx, ix, topPipTop - 9 - si * 14, st);
      });

      // Icon below the baseline
      // Same three states as the player's bar (update90a): red is broken,
      // not merely off.
      const st = moduleIconState(sys);
      const broken = st === 'broken', running = st === 'running';
      const iy = baseline + 15;
      ctx.fillStyle = '#0d1120';
      ctx.beginPath(); ctx.arc(ix, iy, 11, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = broken ? '#663333' : running ? '#aa5522' : '#4a6080';
      ctx.lineWidth = 1.5; ctx.stroke();
      drawSystemIcon(ctx, sys.type, ix, iy, 18, broken ? '#884444' : running ? '#ffb080' : '#7a90a8');
      // Their reactor running hot (update92): from 80%, in its colour.
      /* Their core's temperature under the icon, always (update97) —
         in degrees, like ours; it turns hot colours from the warn line. */
      if (sys.type === 'reactor') {
        const h = ship.reactorHeat ?? 0;
        const warn = (typeof REACTOR_HEAT_CONFIG !== 'undefined') ? REACTOR_HEAT_CONFIG.warnHeat : 70;
        ctx.fillStyle = h >= 90 ? '#ff2d44' : h >= 80 ? '#ff7c20' : h >= warn ? '#ffb020' : '#7a90a8';
        ctx.font = '8px Share Tech Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${heatCelsius(h)}°C`, ix, iy + 20);
        if ((ship.reactor?.penalty ?? 0) > 0) {
          ctx.fillStyle = '#cc44ff';
          ctx.fillText(`NEB −${ship.reactor.penalty}`, ix, iy + 29);
        }
      }
      // Their gravity too (update91): only when it is gone — that is the news.
      if (sys.type === 'engines' && ship.zeroG) {
        ctx.fillStyle = '#ff7c20';
        ctx.font = '8px Share Tech Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('0-G', ix, iy + 20);
      }

      ix += colW;
    });

    /* THEIR CORE LIES DOWN TOO (update130): its icon left of the row,
       its pips a horizontal bar under the module icons, heat under it. */
    const rsys = lying ? ship.getSystem('reactor') : null;
    if (rsys && ship.reactor) {
      const iy = baseline + 15;
      const rx = x - 4;
      const st = moduleIconState(rsys);
      ctx.fillStyle = '#0d1120';
      ctx.beginPath(); ctx.arc(rx, iy + 22, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = st === 'broken' ? '#663333' : st === 'running' ? '#aa5522' : '#4a6080';
      ctx.lineWidth = 1.5; ctx.stroke();
      drawSystemIcon(ctx, 'reactor', rx, iy + 22, 16, st === 'broken' ? '#884444' : '#ffb080');
      const bx = rx + 14, by = iy + 16;
      const bar = _drawReactorHBar(ctx, ship, bx, by, Math.max(60, systems.length * colW - 18), 6, 2, false);
      _enemyReactorBar = bar;
      _enemyHeatBar = { ...bar.track, heat: bar.heat, filled: bar.filled, lying: true };
      ctx.font = '8px Share Tech Mono, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = bar.heat >= bar.warn ? bar.col : '#7a90a8';
      ctx.fillText(`${heatCelsius(bar.heat)}°C`, bar.x + bar.w + 5, by + 7);
      if ((ship.reactor.penalty ?? 0) > 0) {
        ctx.fillStyle = '#cc44ff';
        ctx.fillText(`NEB −${ship.reactor.penalty}`, bar.x + bar.w + 5, by + 16);
      }
      ctx.textAlign = 'center';
      if (!at) _enemyStripBottom = Math.max(_enemyStripBottom, by + 14);
    }
  }

  /** Violet nebula clouds drifting behind the battle */
  function drawNebula(ctx, t) {
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 231 + t * 18 * (1 + i * 0.13)) % (_W + 400)) - 200;
      const cy = 90 + ((i * 173) % (_H - 220));
      const r  = 140 + (i % 3) * 70;
      const g  = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(150,60,210,0.10)');
      g.addColorStop(1, 'rgba(150,60,210,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  /** The rocks of an asteroid field drifting behind the battle (update100). */
  function drawAsteroidField(ctx, t) {
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const sp = 10 + (i % 5) * 6;
      const x = ((i * 157 + t * sp) % (_W + 120)) - 60;
      const y = 70 + ((i * 211) % (_H - 160));
      const r = 3 + (i % 4) * 2.5;
      ctx.fillStyle = i % 3 ? 'rgba(122,100,72,0.55)' : 'rgba(160,130,90,0.45)';
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + r * 0.4, y + r * 0.9);
      ctx.lineTo(x - r * 0.8, y + r * 0.5);
      ctx.lineTo(x - r, y - r * 0.3);
      ctx.lineTo(x - r * 0.2, y - r);
      ctx.lineTo(x + r * 0.7, y - r * 0.6);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /** A module's icon colour on the power bars (update90a), ONE rule for
   *  ours and theirs: 'broken' (no working level, or ion-locked) is red,
   *  'running' (any effective power — a cyborg's +1 counts) is orange,
   *  'off' is grey. */
  function moduleIconState(sys) {
    if (sys.workingLevels <= 0 || (sys.ionDamage > 0 && sys.effectivePower() <= 0)) return 'broken';
    /* The reactor is not FED power, it GIVES it: running whenever it is
       online (update127 — their core's icon read grey all fight). */
    if (sys.type === 'reactor') return sys._offline ? 'off' : 'running';
    return sys.effectivePower() > 0 ? 'running' : 'off';
  }

  /**
   * THE REACTOR'S PIPS, ONE LIST FOR TWO PLACES (update122). The column
   * on the power bar and the core in the reactor's own room (jj: "w
   * module reaktora na środku będzie pokazywało to samo co na dole")
   * both draw from here, bottom pip first, so they can never disagree.
   * Each is { kind, fill, edge, repairing }: kind is 'free', 'lift'
   * (a spare a lit lift is drawing), 'spent', 'cyborg', 'nebula' or
   * 'broken'; `repairing` marks the broken pip being worked on.
   */
  /* WHERE THE REACTOR'S PIPS LIE (update130, jj 14.10: "reaktor i pipy
     poziomo, pod innymi modułami"). 'column' is the old stack in the row;
     'A' is jj's sketch — the core's icon in the bottom-left corner and its
     pips a horizontal bar under the module row, which rises to make room;
     'B' keeps the row where it was and lays the bar where the names were
     (a module's name then shows only under the cursor). */
  let _reactorLayout = 'S';        // jj 15.10 wieczór: panel jak w Starfieldzie (update134); A/B/column za przełącznikiem
  function setReactorLayout(v) { if (['column', 'A', 'B', 'S'].includes(v)) _reactorLayout = v; return _reactorLayout; }
  function reactorLayout() { return _reactorLayout; }


  /* ══ THE SYSTEMS PANEL (update134) ═══════════════════════════════
   * jj sent two Starfield screenshots: "czytelne i mało zajmuje miejsca"
   * — and then: "a jakbyśmy do tego panelu dodali HP statku, evade i
   * oxygen". So, bottom left, one plate:
   *
   *   ♥ HULL ▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮                    30/30
   *   EVD 12%   O₂ 100%   ◉◉○  CHARGING 43%
   *   [icon] [icon] [icon] …           ← square icons, click = on/off
   *   ║▮▮║  ║▮▮║  ║  ║ …               ← a framed column per module,
   *   ║▮▮║  ║▮▮║  ║▮ ║                    pips fill from the bottom,
   *   ENG    SHD    O₂                     click a pip = power
   *   ⚡ ▮▮▮▮▮▮▯▯▯▯▯▯  REACTOR 3/8  ·  412°C   ← the core, under them all
   *
   * The same colours as everywhere: lit orange, broken red, ion blue,
   * a cyborg's unit cyan; status marks above a column; the cloak's
   * timer where its name would be. The top-left panel and the old row
   * are not drawn in this layout — the crew list moves up instead.
   */
  /* update318b (jj 8.12: his GPT mock-up, „zmniejsz wielkość, jak się da… czytelne i dobrze wyglądało"): 132 tall (was 180,
     192 before update318; now 136), the columns narrower (26, gap 5), the pips 18 × 5, the icon 16 with its switch lamp under it */
  const SYS_PANEL = { x: 8, h: 136, colW: 26, gap: 5, pipW: 18, pipH: 5, pipGap: 2, maxPips: 8, icon: 16 };
  /* NO SWITCH UNDER THE ICON (update350, jj 16.12: „dodałeś pipa nad ikonką modułów, po co — działa jako włącznik
     i wyłącznik w konsoli, nie powinno tego być”): the lamp is gone; the icon itself still switches its module. */
  const SWITCH_LAMP = { on: false };
  let _sysPanelRect = null;
  function sysPanelRect() { return _sysPanelRect; }
  /** Where the instruments sit on our console, and what they read (update196). */
  let _consoleBlock = null;
  function consoleBlock() { return _consoleBlock; }
  /** Where each gun card was drawn this frame (update197): {i,x,y,w,h,row,compact}. */
  let _weaponCards = [];
  function weaponCards() { return _weaponCards.map(c => ({ ...c })); }
  /** A line cut to a width by measure, with an ellipsis when it was cut. */
  function _fitText(ctx, txt, maxW) {
    const m = (t) => ctx.measureText?.(t)?.width ?? t.length * 6;
    if (m(txt) <= maxW) return txt;
    let t = txt;
    while (t.length > 1 && m(t + '…') > maxW) t = t.slice(0, -1);
    return t.trimEnd() + '…';
  }
  /** The size of a module's power pip in the layout on screen — the
   *  tests ask this instead of hard-coding one layout's numbers. */
  function modulePip() { return _reactorLayout === 'S' ? { w: SYS_PANEL.pipW, h: SYS_PANEL.pipH } : { w: 22, h: 9 }; }

  /* COCKPIT, NOT HELM (update333, jj 15.12: „Helm zrób na Kokpit nazwę, bo tak myląca jest”) — the module is the Cockpit
     everywhere else (SYSTEM_DEFS); the column's word shrinks to fit (`_sysColumn`) */
  const SYS_SHORT = { engines: 'ENG', shields: 'SHD', oxygen: 'O₂', piloting: 'COCKPIT', medbay: 'MED',
    weapons: 'WPN', cloaking: 'CLK', artillery: 'ART', autorepair: 'REP', carbonite: 'CRB', hangar: 'HGR',
    sensors: 'SNS', doors: 'DOOR', teleporter: 'TEL', drones: 'DRN', mind: 'MND', hacking: 'HCK' };

  /* The panel is drawn in rows by the helpers below — ours (bottom left,
     clickable) and theirs (top right, smaller, update135) use the SAME
     rows, so a pip or a shield block cannot mean one thing on our side
     and another on theirs. `g` is the geometry (SYS_PANEL or SYS_PANEL_FOE). */
  const SYS_PANEL_FOE = { colW: 22, gap: 5, pipW: 14, pipH: 4, pipGap: 2, maxPips: 8, icon: 14 };
  /** Her console (update333): `mini` — the hull, the stats, the columns and the core, nothing more. */
  const FOE_CONSOLE = { mini: true };

  function drawHullGlyph(ctx, x, y, col) {
    ctx.save();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y + 1); ctx.lineTo(x + 7, y + 1); ctx.lineTo(x + 11, y + 4); ctx.lineTo(x + 7, y + 7); ctx.lineTo(x, y + 7); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x + 1, y + 3.5, 8, 1);                                      // the belt
    ctx.fillRect(x + 2, y + 2, 1, 1); ctx.fillRect(x + 5, y + 2, 1, 1);     // rivets
    ctx.fillRect(x + 2, y + 5, 1, 1); ctx.fillRect(x + 5, y + 5, 1, 1);
    ctx.fillStyle = col; ctx.fillRect(x - 1, y, 1, 8);                       // the stern block
    ctx.restore();
  }
  function _sysHullRow(ctx, ship, x0, y, W, lit, dim, bh = 8) {
    const hx = x0 + 10, hy = y;
    /* A HULL, NOT A HEART (update223, jj: "zmień ikonkę HP serca na jakiś hull"): her plating in profile —
       a pointed bow, the riveted belt, the stern block */
    drawHullGlyph(ctx, hx, hy, lit);
    ctx.textAlign = 'left';
    const bx = hx + 14, bw = W - 20 - 14 - 44, max = Math.max(1, ship.hullMax);
    const seg = Math.max(2, (bw - (max - 1)) / max);
    const low = ship.hull <= max * 0.3;
    for (let i = 0; i < max; i++) {
      ctx.fillStyle = i < ship.hull ? (low ? '#ff2d44' : lit) : dim;
      ctx.fillRect(bx + i * (seg + 1), hy + (8 - bh) / 2, seg, bh);
    }
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = low ? '#ff2d44' : lit;
    ctx.fillText(`${ship.hull}/${max}`, x0 + W - 10, hy + 8);
    ctx.textAlign = 'left';
    return { x: bx, y: hy, w: bw, h: 8 };
  }

  /* THE TANKS ON THE PANEL (update191, jj: "info o paliwie i powietrzu
     na panelu energii — kokpit, wszystko o statku"): AIR and He2, five
     pips each, the litres after them; amber when low, red LEAK when the
     module they hang on is damaged. */
  function _sysTankRow(ctx, ship, x0, ry, W) {
    /* GAUGES, NOT PIPS (update194, jj: "jak w samochodach — wskazówka"):
       the air a pressure dial with its needle, the He2 a sight glass of
       liquid; the litres beside each, red LEAK when the module leaks. */
    if (typeof Tanks === 'undefined' || !ship) return;
    const half = Math.floor((W - 20) / 2), t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    ['air', 'he2'].forEach((kind, i) => {
      if (Tanks.capacity(ship, kind) <= 0) return;
      const x = x0 + 10 + i * half;
      const f = Tanks.frac(ship, kind), low = f < TANKS.LOW, leak = Tanks.leakRate(ship, kind) > 0;
      ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = '#7a90a8'; ctx.fillText(kind === 'air' ? 'AIR' : 'He2', x, ry + 3);
      if (kind === 'air') Tanks.drawDial(ctx, x + 32, ry - 1, 9, f, { leak });
      else Tanks.drawSight(ctx, x + 22, ry - 6, 22, 11, f, t, { leak });
      ctx.fillStyle = leak ? '#ff3a4a' : low ? '#ffb020' : '#c8d8f0';
      ctx.font = 'bold 9px Share Tech Mono, monospace';
      /* THE AIR ALARM (update278): an orange LOW under a quarter; under a tenth a red one that flashes — in the place
         of the litres (the half of the row is narrow: the He2 starts 80 px on), every other second the litres back */
      const al = kind === 'air' && ship.isPlayer && !leak && Tanks.airAlarm ? Tanks.airAlarm(ship) : null;
      const badge = al && (al === 'crit' || Math.floor(t / 1.5) % 2 === 0);
      if (!badge) ctx.fillText(leak ? 'LEAK' : `${Math.round(Tanks.litres(ship, kind))}L`, x + 48, ry + 3);
      if (badge) {
        const on = al !== 'crit' || Math.floor(t * 3) % 2 === 0, lx = x + 47;
        ctx.fillStyle = al === 'crit' ? (on ? '#ff2d44' : '#5a1020') : '#ffb020';
        ctx.fillRect(lx, ry - 6, 22, 11);
        ctx.fillStyle = al === 'crit' ? (on ? '#ffffff' : '#ff8090') : '#1a1000';
        ctx.fillText('LOW', lx + 3, ry + 3);
      }
    });
  }

  /* THE MODULE BEHIND EACH NUMBER (update223, jj: "przed EVD ikonka kokpitu, O₂ ikonka modułu O₂, SHD ikonka
     shield, GRAV ON ikonka silników; jak są zepsute, świecą na czerwono, jak nie są włączone — na szaro"):
     a small icon in the module's colour; red with any damage, grey without power, dark grey with no module. */
  function statIconCol(ship, type) {
    const sys = ship.getSystem?.(type);
    if (!sys) return '#3a4252';
    if (sys.workingLevels <= 0 || (sys.damagedLevels ?? 0) > 0) return '#ff3a4a';
    if (sys.effectivePower() <= 0) return '#6a7488';
    return (typeof ShipConsole !== 'undefined') ? ShipConsole.modColor(type) : '#c8d8f0';
  }
  let _statIcons = [];
  function statIcons() { return _statIcons.map(i => ({ ...i })); }
  function _statIcon(ctx, ship, type, x, ry) {
    const col = statIconCol(ship, type);
    /* the icon centres its text and left it so: „O₂” and „SHD” were written half under their own icons (update372) */
    const al = ctx.textAlign;
    drawSystemIcon(ctx, type, x + 4.5, ry - 3.5, 11, col);
    ctx.textAlign = al;
    _statIcons.push({ type, col, x, y: ry - 9, w: 9, h: 9, isPlayer: !!ship.isPlayer });
  }
  function _sysStatsRow(ctx, ship, x0, ry, W, evdCol, opts = {}) {
    const o2 = ship.oxygen.averageO2();
    const o2col = o2 < 0.25 ? '#ff2d44' : o2 < 0.6 ? '#ffd700' : '#4db8ff';
    if (ship.isPlayer) _statIcons = _statIcons.filter(i => !i.isPlayer); else _statIcons = _statIcons.filter(i => i.isPlayer);
    _statIcon(ctx, ship, 'piloting', x0 + 9, ry);
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7a90a8'; ctx.fillText('EVD', x0 + 21, ry);
    ctx.fillStyle = evdCol; ctx.font = 'bold 10px Share Tech Mono, monospace';
    ctx.fillText(`${Math.round(ship.evasion * 100)}%`, x0 + 41, ry);
    _statIcon(ctx, ship, 'oxygen', x0 + 74, ry);
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillStyle = '#7a90a8'; ctx.fillText('O₂', x0 + 86, ry);
    ctx.fillStyle = o2col; ctx.font = 'bold 10px Share Tech Mono, monospace';
    ctx.fillText(`${Math.round(o2 * 100)}%`, x0 + 101, ry);
    /* SHIELDS AS BLOCKS, Starfield-style: one per layer, the one
       coming back filling as it charges, and the word after them. */
    const ss = ship.getSystem('shields');
    const prog = ss ? Utils.clamp(ss.shieldChargeProgress ?? 0, 0, 1) : 0;
    _statIcon(ctx, ship, 'shields', x0 + 133, ry);
    const sx = x0 + 145;
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillStyle = '#7a90a8'; ctx.fillText('SHD', sx, ry);
    const dead = !ss || ss.effectivePower() <= 0;
    for (let i = 0; i < ship.shieldMax; i++) {
      const bx = sx + 22 + i * 15, by = ry - 7;
      ctx.fillStyle = 'rgba(16,30,52,0.9)'; ctx.fillRect(bx, by, 12, 7);
      const f = i < ship.shieldBars ? 1 : i === ship.shieldBars ? prog : 0;
      ctx.fillStyle = i < ship.shieldBars ? '#4db8ff' : '#2f6f9f';
      ctx.fillRect(bx, by, 12 * f, 7);
      ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 0.5; ctx.strokeRect(bx + 0.5, by + 0.5, 11, 6);
    }
    if (ship.shieldMax > 0) {
      const full = ship.shieldBars >= ship.shieldMax;
      const txt = dead ? 'NO POWER' : full ? 'UP' : `${Math.round(prog * 100)}%`;
      ctx.fillStyle = dead ? '#4a5568' : full ? '#9fdcff' : '#4db8ff';
      ctx.fillText(txt, sx + 26 + ship.shieldMax * 15, ry);
      _chargeStrips.push({ x: sx + 22, y: ry - 7, w: ship.shieldMax * 15, h: 7, prog: full ? 1 : prog,
                           txt: dead ? 'NO POWER' : full ? 'SHIELDS UP' : `CHARGING ${Math.round(prog * 100)}%`, isPlayer: !!ship.isPlayer });
    } else {
      ctx.fillStyle = '#4a5568'; ctx.fillText('—', sx + 22, ry);
    }
    /* GRAVITY rides on the engines (update91) — said at the end of the
       row: a quiet GRAV ON, or a pulsing ⚠ ZERO-G (theirs: 0-G). */
    ctx.textAlign = 'right';
    /* THE SPEED, in the chase (update188, jj: "na panelu, gdzie zarządzamy
       energią, info o prędkości"): ours green when we are the faster (we
       close in), red when they are (they pull away); theirs on their panel. */
    const ch = (typeof CombatManager !== 'undefined') ? CombatManager.chase : null;
    const inChase = ch && ch.on && (ship === CombatManager.playerShip || ship === CombatManager.enemyShip);
    if (opts.noGrav) { ctx.textAlign = 'left'; return; }    // ours (update318b): the speed and the gravity are in the instruments
    if (inChase && ship.gravityActive) {
      const mine = ship === CombatManager.playerShip, v = mine ? ch.vPlayer : ch.vEnemy, o = mine ? ch.vEnemy : ch.vPlayer;
      const col = Math.abs(v - o) < 0.5 ? '#c8d8f0' : (v > o) === mine ? '#1aff8c' : '#ff5566';
      ctx.fillStyle = '#7a90a8'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText('SPD', x0 + W - 34, ry);
      ctx.fillStyle = col; ctx.font = 'bold 10px Share Tech Mono, monospace';
      ctx.fillText(`${Math.round(v)}${mine ? (v > o + 0.5 ? '▲' : v < o - 0.5 ? '▼' : '') : ''}`, x0 + W - 10, ry);
      ctx.font = '9px Share Tech Mono, monospace';
    } else if (ship.gravityActive) {
      if (ship.isPlayer) {
        ctx.fillStyle = '#4a8a6a'; ctx.fillText('GRAV ON', x0 + W - 10, ry);
        _statIcon(ctx, ship, 'engines', x0 + W - 10 - (ctx.measureText?.('GRAV ON')?.width ?? 36) - 12, ry);   // gravity rides on the drive
      }
    }
    else {
      const pl = 0.6 + 0.4 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.008);
      const zt = ship.isPlayer ? '⚠ ZERO-G' : '0-G';
      ctx.fillStyle = `rgba(255,124,32,${pl})`; ctx.fillText(zt, x0 + W - 10, ry);
      if (ship.isPlayer) _statIcon(ctx, ship, 'engines', x0 + W - 10 - (ctx.measureText?.(zt)?.width ?? 40) - 12, ry);
    }
    ctx.textAlign = 'left';
  }

  /** One module's column: icon, framed pips, status marks, short name. */
  function _sysColumn(ctx, ship, sys, cx, cTop, g, clickable, label) {
    const mid = cx + g.colW / 2;
    /* THE SWITCH UNDER THE ICON (update318b, jj's mock-up): ours only — a lamp the width of the bay, lit as the module runs */
    const sw = SWITCH_LAMP.on && clickable && typeof ShipConsole !== 'undefined';
    const fTop = cTop + g.icon + (sw ? 13 : 4);
    const fH = g.maxPips * (g.pipH + g.pipGap) + 4;
    const fBot = fTop + fH;
    const st = moduleIconState(sys);
    const broken = st === 'broken', running = st === 'running';
    if (sw) {                                                     // its bay, sunk in the plate
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.roundRect(cx - 2, cTop - 3, g.colW + 4, fBot + 11 - cTop, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1; ctx.stroke();
      const lamp = switchLamp(sys), lx = cx + 3, ly = cTop + g.icon + 3, lw = g.colW - 6;
      ctx.fillStyle = '#05070a'; ctx.fillRect(lx - 1, ly - 1, lw + 2, 8);
      ctx.save();
      if (lamp.glow) { ctx.shadowColor = lamp.col; ctx.shadowBlur = 6; }
      ctx.fillStyle = lamp.col; ctx.fillRect(lx, ly, lw, 6);
      ctx.restore();
      if (lamp.glow) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(lx + 1, ly, lw - 2, 1); }
    }
    ctx.fillStyle = '#0d1120';
    ctx.beginPath(); ctx.roundRect(mid - g.icon / 2, cTop, g.icon, g.icon, 3); ctx.fill();
    ctx.strokeStyle = broken ? '#663333' : running ? (ship.isPlayer ? '#ffb020' : '#aa5522') : '#4a6080';
    ctx.lineWidth = clickable ? 2 : 1.5; ctx.stroke();
    drawSystemIcon(ctx, sys.type, mid, cTop + g.icon / 2, g.icon * 1.25,
                   broken ? '#884444' : running ? (ship.isPlayer ? '#ffd780' : '#ffb080') : '#7a90a8');
    if (clickable) {
      _powerClickZones.push({
        x: sw ? cx : mid - g.icon / 2, y: cTop, w: sw ? g.colW : g.icon, h: g.icon + (sw ? 11 : 0),     // the icon and its switch (update318b)
        ...(sys.type === 'cloaking' || (sys.type === 'hangar' && ship.isPlayer && typeof Fighters !== 'undefined')   // the hangar's icon is her order (update263)
          ? { sysActivateIndex: ship.systems.indexOf(sys) }
          : { sysToggleIndex: ship.systems.indexOf(sys) }),
      });
    }
    ctx.fillStyle = 'rgba(6,9,16,0.85)';
    ctx.fillRect(cx, fTop, g.colW, fH);
    ctx.strokeStyle = '#2a3d5c'; ctx.lineWidth = 1;
    ctx.strokeRect(cx + 0.5, fTop + 0.5, g.colW - 1, fH - 1);
    ctx.fillStyle = '#3a4f70';
    ctx.fillRect(cx + 2, fTop, g.colW - 4, 2);          // the lit lip, as in Starfield
    const alloc = Math.min(sys.power, sys.workingLevels);
    const fromReactor = sys.reactorDraw(alloc);
    const hisUnit = sys.ionDamage <= 0 && sys.effectivePower() > fromReactor;
    const px = mid - g.pipW / 2;
    /* ONE COLOUR OF POWER AGAIN (update220, jj: "wracamy do kolorów paipów od energii w systemach, jak było
       wcześniej — teraz jest za bardzo kolorowo i różnorodnie; główny jeden kolor energii wszystkich paipów,
       dodatkowa energia z załoganta inna"): the reactor's amber in every module (theirs a warmer orange), as
       before update196. Broken stays red, ion (a nebula, an ion hit) blue, a crewman's own unit cyan. The
       modules keep their colours on their icons and names — not on the power. */
    const litCol = ship.isPlayer ? '#ffb020' : '#ff9040';
    for (let p = 0; p < sys.maxPower; p++) {
      const py = fBot - 3 - (p + 1) * (g.pipH + g.pipGap) + g.pipGap;
      const damaged = p >= sys.maxPower - sys.damagedLevels;
      const lit = !damaged && p < fromReactor;
      const cyb = !damaged && hisUnit && p === fromReactor;
      const ion = sys.ionDamage > 0 && !damaged && p < alloc && p >= alloc - sys.ionDamage;
      ctx.fillStyle = damaged ? '#cc2233' : ion ? '#4db8ff' : cyb ? '#4dffd8' : lit ? litCol : 'rgba(40,44,60,0.9)';
      ctx.fillRect(px, py, g.pipW, g.pipH);
      if (ion) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(px + 2, py + 1, 2, Math.max(1, g.pipH - 2)); ctx.fillRect(px + g.pipW - 4, py + 1, 2, Math.max(1, g.pipH - 2)); }
      if (lit && !ion && !cyb) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(px, py, g.pipW, 1); }
      if (damaged && p === sys.maxPower - sys.damagedLevels) repairFill(ctx, px, py, g.pipW, g.pipH, sys.repairProgress);
      if (!damaged && p === sys.maxPower - sys.damagedLevels - 1) sabotageFill(ctx, px, py, g.pipW, g.pipH, sabotageOf(ship, sys));   // update318
      if (clickable && !damaged) _powerClickZones.push({ x: px - 3, y: py - 1, w: g.pipW + 6, h: g.pipH + 2, sysIndex: ship.systems.indexOf(sys), pip: p });
    }
    /* THE MAN LAMP AND THE FADER (update196): a lamp left of the icon lit
       while a hand of hers works the console; on ours, a fader knob down
       the right of the frame at the power it is set to. */
    if (typeof ShipConsole !== 'undefined') {
      const hand = sys.roomId && ship.consoleOperator ? ship.consoleOperator(sys.roomId) : null;
      const manned = !!hand && hand.isPlayer === ship.isPlayer && !hand.isPrisoner && !hand.isPet;
      const lr = g.icon > 16 ? 2.2 : 1.6, Y = ShipConsole.yard(ship);
      ctx.fillStyle = manned ? (Y.manCol ?? '#1aff8c') : '#1a1f28';
      ctx.beginPath(); ctx.arc(cx + lr + 0.5, cTop + lr + 1, lr, 0, Math.PI * 2); ctx.fill();
      if (clickable) {
        const sx = cx + g.colW - 3, top = fTop + 4, bot = fBot - 4;
        ctx.fillStyle = '#05070a'; ctx.fillRect(sx, top, 1.5, bot - top);
        const ky = bot - (bot - top) * Math.min(1, alloc / Math.max(1, g.maxPips));
        ctx.fillStyle = '#c8d0dc'; ctx.fillRect(sx - 2, ky - 1.5, 5.5, 3);
      }
    }
    // status marks inside the top of the frame, over the empty pips
    _roomStatus(ship, sys).forEach((m, si) => _statusIcon(ctx, mid, fTop + 9 + si * 13, m));
    ctx.font = label.text.length > 5 ? '7px Share Tech Mono, monospace' : '8px Share Tech Mono, monospace';
    /* in the narrow bays (update318b) a long word goes smaller rather than over its neighbour */
    for (let px = label.text.length > 5 ? 7 : 8; px > 5 && (ctx.measureText?.(label.text)?.width ?? 0) > g.colW + 1; px -= 0.5) ctx.font = `${px - 0.5}px Share Tech Mono, monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = label.col;
    ctx.fillText(label.text, mid, fBot + (sw ? 8 : 9));
    /* THE WORD UNDER THE HANGAR IS A BUTTON TOO (update268, jj 27.11: „przycisk czy napis pod modułem energii hangaru —
       LAUNCH nie odpala windy"): LAUNCH · RECALL · HOLD there does what the icon does; the cloak's READY likewise */
    if (clickable && (sys.type === 'cloaking' || (sys.type === 'hangar' && ship.isPlayer && typeof Fighters !== 'undefined'))) {
      ctx.strokeStyle = label.col; ctx.globalAlpha = 0.45; ctx.lineWidth = 1;
      ctx.strokeRect(cx + 1.5, fBot + 1.5, g.colW - 3, 10); ctx.globalAlpha = 1;
      _powerClickZones.push({ x: cx, y: fBot, w: g.colW, h: 13, sysActivateIndex: ship.systems.indexOf(sys), label: true });
    }
    return fBot;
  }

  /** A module's switch lamp (update318b): green running full, amber on part of its power, blue ionised, red with a level
   *  broken (pulsing when it is out altogether), dark when off. */
  function switchLamp(sys) {
    const eff = sys.effectivePower?.() ?? 0, work = sys.workingLevels ?? 0;
    if (work <= 0) return { col: Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.008) > 0 ? '#ff3a4a' : '#7a1a22', glow: true, state: 'out' };
    if (sys.ionDamage > 0) return { col: '#4db8ff', glow: true, state: 'ion' };
    if (eff <= 0) return { col: '#2a303c', glow: false, state: 'off' };
    if ((sys.damagedLevels ?? 0) > 0) return { col: '#ff5a3a', glow: true, state: 'hurt' };
    if (eff < work) return { col: '#ffb020', glow: true, state: 'part' };
    return { col: '#1aff8c', glow: true, state: 'full' };
  }
  /** A module's short name — or what the cloak has to say instead. */
  function _sysLabel(sys, wsys, ship = null) {
    let text = SYS_SHORT[sys.type] ?? sys.label.slice(0, 4).toUpperCase();
    let col = '#7a90a8';
    /* THE HANGAR SAYS WHAT A CLICK ON IT DOES (update263): LAUNCH · RECALL · HOLD — or why not (NO PILOT, 2 PWR, NO OP) */
    if (sys.type === 'hangar' && ship?.isPlayer && typeof Fighters !== 'undefined') {
      const a = Fighters.iconAct(ship, sys);
      if (a) return { text: a.text, col: a.col };
    }
    if (sys.type === 'weapons' && wsys.length > 1) text = `W${wsys.indexOf(sys) + 1}`;
    if (sys.type === 'cloaking') {
      if (sys.cloakActive) { text = `${Math.ceil(sys.cloakTimer)}s`; col = '#cc44ff'; }
      else if (sys.isDisabled()) { text = 'NO PWR'; col = '#884444'; }
      else if (sys.cloakCd > 0) { text = `${Math.ceil(sys.cloakCd)}s`; col = '#4a6080'; }
      else { text = 'READY [C]'; col = '#cc44ff'; }
    }
    return { text, col };
  }

  /** The core: its icon and the horizontal bar under every column. */
  function _sysReactorRow(ctx, ship, x0, ry, barEnd, W, clickable) {
    const r = ship.reactor, off = !!r.offline;
    const rr = clickable ? 8 : 6;
    const rx = x0 + 12 + rr;
    ctx.fillStyle = '#0d1120';
    ctx.beginPath(); ctx.roundRect(rx - rr, ry - 2, rr * 2, rr * 2, 3); ctx.fill();
    ctx.strokeStyle = off ? '#663333' : (ship.isPlayer ? '#ffb020' : '#aa5522'); ctx.lineWidth = 1.5; ctx.stroke();
    drawSystemIcon(ctx, 'reactor', rx, ry - 2 + rr, rr * 1.9, off ? '#884444' : (ship.isPlayer ? '#ffd780' : '#ffb080'));
    if (clickable) _powerClickZones.push({ x: rx - rr, y: ry - 2, w: rr * 2, h: rr * 2, reactorToggle: true });
    const bx = rx + rr + 6;
    /* THE CORE'S PIPS THE SIZE OF A MODULE'S (update350, jj 16.12: „pipy energii w reaktorze powinny być tej samej wielkości
       wszędzie — moduły prostokątne, reaktor prawie kwadratowe… mylące”): the column's pip, in as many rows as they take */
    const G = clickable ? SYS_PANEL : SYS_PANEL_FOE;
    const bar = _drawReactorHBar(ctx, ship, bx, ry, Math.max(80, barEnd - bx), G.pipH, clickable ? 3 : 2, !!ship.isPlayer, { w: G.pipW, gap: G.pipGap });
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = off ? '#ff5566' : (ship.isPlayer ? '#ffb020' : '#ff9040');
    const rated = r.ratedPower ?? r.totalPower;
    if (ship.isPlayer) ctx.fillText(off ? 'SCRAMMED' : `${ship.availablePower()}/${rated}`, x0 + W - 10, ry + 7);
    /* ours: no degrees here (update223, jj: "obok zegary, które już podają tę info") — the °C dial on the console
       says it; theirs keep the number, they have no dial for it */
    ctx.fillStyle = bar.heat >= bar.warn ? bar.col : '#5f7893';
    if (!ship.isPlayer || typeof ShipConsole === 'undefined') ctx.fillText(`${heatCelsius(bar.heat)}°C`, x0 + W - 10, ry + (ship.isPlayer ? 17 : 7));
    if ((r.penalty ?? 0) > 0) {
      ctx.fillStyle = '#cc44ff'; ctx.textAlign = 'left';
      ctx.fillText(ship.isPlayer ? `NEBULA −${r.penalty}` : `NEB −${r.penalty}`, bx, ry + (ship.isPlayer ? 22 : 18));
    }
    ctx.textAlign = 'center';
    return bar;
  }

  /** OUR GRAVITY, IN THE INSTRUMENTS (update318b): the drive's icon and GRAV ON — or a pulsing ⚠ ZERO-G — where the
   *  console left room for it (`at`: {x, y} the baseline's left end). */
  function _sysGravLine(ctx, ship, at) {
    const zt = ship.gravityActive ? 'GRAV ON' : '⚠ ZERO-G';
    _statIcon(ctx, ship, 'engines', at.x, at.y);
    ctx.font = '8px Share Tech Mono, monospace'; ctx.textAlign = 'left';
    if (ship.gravityActive) ctx.fillStyle = '#4a8a6a';
    else ctx.fillStyle = `rgba(255,124,32,${0.6 + 0.4 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.008)})`;
    ctx.fillText(zt, at.x + 13, at.y);
  }

  function _drawSystemsPanel(ctx, ship, systems) {
    if (_FK()) {                                                              // the same instrument in the windows' finish (update395)
      const foe = (typeof CombatManager !== 'undefined' && CombatManager.playerShip === ship) ? CombatManager.enemyShip : null, R = FlightKit.console(ctx, ship, systems, foe);
      _sysPanelRect = { x: R.x, y: R.y, w: R.w, h: R.h }; _reactorBarRect = R.core; _consoleBlock = { x: R.right, y: R.y + 14, w: R.x + R.w - R.right - 14, h: R.h - 28, R: R.readings };
      return R.x + R.w;
    }
    const P = SYS_PANEL;
    const n = systems.length;
    const colsW = n * P.colW + Math.max(0, n - 1) * P.gap;
    /* THE CONSOLE OF HER YARD (update196): the same rows, in the frame of
       the yard that built her, and the instruments to the right of the
       columns — each tank with its gauge, the warning lamps, the yard's
       own animated piece (console.js). */
    const C = typeof ShipConsole !== 'undefined' ? ShipConsole : null;
    /* ONE CONSOLE OF TWO HALVES (update318b, jj's GPT mock-up): the module bays on the left from the top of the plate down;
       on the right the hull and the stats over the instruments; a pipe in her yard's metal along the foot, a flange under
       every bay and every gauge. As small as it reads. */
    const LW = Math.max(150, colsW + 24);   // no dead plate before the instruments on a small hull (update197; was 250)
    const BW = C ? C.BLOCK.w : 240, W = LW + BW + 10;
    const x0 = P.x, y0 = _H - 8 - P.h;
    _sysPanelRect = { x: x0, y: y0, w: W, h: P.h };
    const Y = C ? C.yard(ship) : null;
    const bx = x0 + LW + 4;                                                   // the instruments' left edge
    const colX = (k) => x0 + 10 + k * (P.colW + P.gap);
    const flanges = [...systems.map((s, k) => colX(k) + P.colW / 2), ...(C ? C.GAUGE.xs.map(gx => bx + gx) : []), bx + BW - 53];
    const lit = !(ship.reactor?.offline);
    if (Y) C.drawFrame(ctx, x0, y0, W, P.h, Y, { pipe: true, split: bx - 5, flanges, lit, lamps: [x0 + LW * 0.3, x0 + LW * 0.75, bx + BW * 0.3, bx + BW * 0.8] });
    else _hudPanel(ctx, x0, y0, W, P.h, '#4db8ff');
    _sysPanelHull = _sysHullRow(ctx, ship, bx - 10, y0 + 9, BW + 20, '#1aff8c', '#0a3018', 6);
    _sysStatsRow(ctx, ship, bx - 9, y0 + 27, BW + 18, '#1aff8c', { noGrav: !!C });
    const foe = (typeof CombatManager !== 'undefined' && CombatManager.playerShip === ship) ? CombatManager.enemyShip : null;
    if (C) _consoleBlock = { x: bx, y: y0 + 33, w: C.BLOCK.w, h: C.BLOCK.h, R: C.drawInstruments(ctx, ship, foe, bx, y0 + 33, Y) };
    if (C && _consoleBlock.R?.gravAt) _sysGravLine(ctx, ship, _consoleBlock.R.gravAt);
    /* the tank levers (update242) */
    if (C?.feeds && ship.isPlayer) Object.entries(C.feeds()).forEach(([kind, r]) => r && _powerClickZones.push({ ...r, tankFeed: kind }));
    /* THE MFD (update223): its arrows page it; its ORDERS page carries the commander's buttons */
    const M = C?.mfd?.();
    if (M) {
      _powerClickZones.push({ ...M.left, mfdStep: -1 }, { ...M.right, mfdStep: 1 });
      if (M.page === 'orders' && _ordersInMFD()) _drawOrderPanel(ctx, null, _hudInCombat || !!foe);
    }
    else _sysTankRow(ctx, ship, bx - 10, y0 + 40, BW + 20);      // the tanks (update191; gauges update194)
    const cTop = y0 + 10;
    const wsys = systems.filter(s => s.type === 'weapons');
    let fBot = cTop + P.icon + (SWITCH_LAMP.on ? 13 : 4) + P.maxPips * (P.pipH + P.pipGap) + 4;
    systems.forEach((sys, k) => {
      fBot = _sysColumn(ctx, ship, sys, colX(k), cTop, P, true, _sysLabel(sys, wsys, ship));
    });
    const bar = _sysReactorRow(ctx, ship, x0 - 2, fBot + 14, x0 + 10 + colsW, LW, true);   // its numbers at the columns' edge (update196)
    _reactorBarRect = bar;
    if ((ship._overheatFlashT ?? 0) > 0) {
      const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
      ctx.fillStyle = `rgba(255,45,68,${0.6 + 0.4 * Math.sin(t * 14)})`;
      ctx.font = 'bold 10px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText('REACTOR OVERHEAT', x0 + 10, y0 - 4);
      ctx.textAlign = 'center';
    }
    return x0 + W;
  }

  /* ══ THEIR SYSTEMS PANEL (update135, jj: "taki panel teraz trzeba też
     zrobić dla przeciwnika") ═══════════════════════════════════════
     The same rows, smaller, top right, nothing clickable: their hull,
     EVD / O₂ / SHD (and their 0-G), their commander's badge and ARMOUR
     when they have them, a framed column per module, their core under
     them all. The log still keeps clear of a low hull. */
  function _drawFoeSystemsPanel(ctx, state, e) {
    if (_FK()) {
      const R = FlightKit.foe(ctx, state, e);
      _enemyPanelRect = { x: R.x, y: R.y, w: R.w, h: R.h }; _foeStrip = null; _enemyReactorBar = null; _enemyHeatBar = null;
      _enemyStripBottom = Math.max(_hullFoot(e), _enemyStripBottom);
      return;
    }
    const g = SYS_PANEL_FOE;
    const systems = e.systems.filter(s => s.maxPower > 0 && s.type !== 'reactor');
    const n = systems.length;
    const colsW = n * g.colW + Math.max(0, n - 1) * g.gap;
    const foeCap = !!(typeof Commander !== 'undefined' && Commander.enemy && Commander.enemy()) && !e.isDerelict;
    const extra = (foeCap || (e.armor ?? 0) > 0) ? 24 : 0;
    /* THEIR YARD'S CONSOLE (update196): their frame and the same
       instruments, small. WIDER, NOT TALLER (update201, jj: "konsola wroga
       za wysoka — rozciągnij ją"): the instruments stand BESIDE their
       columns, the way ours do, not over them — the panel lost ~50 px. */
    const C = typeof ShipConsole !== 'undefined' ? ShipConsole : null;
    /* THE MINIMAL ONE (update333, jj 15.12: „zrób minimalną info konsolę dla przeciwnika — teraz za duża, brzydka; dla gracza
       poprawialiśmy, dla przeciwnika nie”): her yard's frame round what a gunner reads off her — the hull, EVD / O₂ / SHD,
       a column per module, her core. No tanks, no dials, no lamps, no radar (`FOE_CONSOLE.mini`; off: the old block). */
    const mini = FOE_CONSOLE.mini || !C;
    /* …as wide as her stats row needs: EVD, O₂, SHD with a box per layer, and SPD in a chase */
    const LW = Math.max(mini ? Math.max(240, 205 + (e.shieldMax ?? 0) * 15 + 36) : 200, colsW + 24);
    const W = LW + (!mini ? C.FOE_BLOCK.w + 6 : 0);
    const grow = C ? -14 : 0;                     // no tank row over the columns any more
    const cTop = 6 + 64 + grow + extra - (mini ? 8 : 0);   // their tanks (update191; gauges update194; the strip update196; beside update201); closer, minimal (update333)
    const fH = g.maxPips * (g.pipH + g.pipGap) + 4;
    const h = (cTop - 6) + g.icon + 4 + fH + 15 + 22;
    const x0 = _W - 6 - W, y0 = 6;
    _enemyPanelRect = { x: x0, y: y0, w: W, h };
    const Y = C ? C.yard(e) : null;
    if (Y) C.drawFrame(ctx, x0, y0, W, h, Y); else _hudPanel(ctx, x0, y0, W, h, '#ff7c20');
    _sysHullRow(ctx, e, x0, y0 + 9, W, '#ff7c20', '#301505');
    _sysStatsRow(ctx, e, x0, y0 + 31, W, '#ff7c20');
    if (C && !mini) {
      const bx = x0 + LW - 2, by = y0 + 40;
      _foeStrip = { x: bx, y: by, w: C.FOE_BLOCK.w, h: C.FOE_BLOCK.h };
      C.drawFoeBlock(ctx, e, state.playerShip ?? null, bx, by, Y);
    }
    else if (!C) _sysTankRow(ctx, e, x0, y0 + 48, W);
    else _foeStrip = null;
    if (extra) {
      if (foeCap) _drawFoeBadge(ctx, state, x0 + 10, y0 + 54 + grow);      // clear of the icons under it (update391, was 60)
      if ((e.armor ?? 0) > 0) {
        ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'right'; ctx.fillStyle = '#c8d8f0';
        ctx.fillText(`−${e.armor} / hit`, x0 + W - 10, y0 + 68 + grow);
        ctx.fillStyle = '#7a90a8';
        ctx.fillText('ARMOUR', x0 + W - 66, y0 + 68 + grow);
        ctx.textAlign = 'left';
      }
    }
    const wsys = systems.filter(s => s.type === 'weapons');
    let fBot = cTop + g.icon + 4 + fH;
    systems.forEach((sys, k) => {
      fBot = _sysColumn(ctx, e, sys, x0 + 12 + k * (g.colW + g.gap), cTop, g, false, _sysLabel(sys, wsys));
    });
    const bar = _sysReactorRow(ctx, e, x0, fBot + 15, x0 + 12 + colsW, C ? LW : W, false);
    _enemyReactorBar = bar;
    _enemyHeatBar = { ...bar.track, heat: bar.heat, filled: bar.filled, lying: true };
    _enemyStripBottom = Math.max(_enemyStripBottom, _hullFoot(e));
  }
  /** Just under a hull, on the screen (update391: through the fight's lens). */
  function _hullFoot(ship) {
    const b = ship.roomBounds(), r = typeof Lens !== 'undefined' ? Lens.rect(b) : b;
    return r.y + r.h + 12;
  }
  let _sysPanelHull = null;
  let _foeStrip = null;

  /* A horizontal run of the core's pips, left to right (update130), with
     the heat as a thin strip under it. Returns the rectangle it took. */
  function _drawReactorHBar(ctx, ship, x, y, w, pipH, heatH, big, size = null) {
    const pips = reactorPips(ship);
    const n = Math.max(1, pips.length), gap = size ? size.gap : big ? 3 : 2;
    /* `size` (update350): a module's pip, as many to a row as fit, the rest in rows under them */
    const pw = size ? size.w : Math.min(big ? 24 : 12, Math.floor((w - gap * (n - 1)) / n));
    const fit = size ? Math.max(1, Math.min(n, Math.floor((w + gap) / (pw + gap)))) : n;
    const rows = Math.ceil(n / fit), per = Math.ceil(n / rows);          // the rows evened out: 9 is 5 + 4, not 8 + 1
    const fills = [];
    pips.forEach((pp, p) => {
      const px = x + (p % per) * (pw + gap), py = y + Math.floor(p / per) * (pipH + gap);
      ctx.fillStyle = pp.kind === 'free' && !big ? '#ff9040' : pp.fill;
      fills.push(ctx.fillStyle);
      ctx.fillRect(px, py, pw, pipH);
      if (pp.repairing) repairFill(ctx, px, py, pw, pipH, ship.reactor?.sys?.repairProgress);
      ctx.strokeStyle = pp.edge; ctx.lineWidth = big ? 1 : 0.5;
      ctx.strokeRect(px, py, pw, pipH);
    });
    const bw = per * (pw + gap) - gap;
    const pipsH = rows * (pipH + gap) - gap;
    const H = (typeof REACTOR_HEAT_CONFIG !== 'undefined') ? REACTOR_HEAT_CONFIG : null;
    const heat = Utils.clamp(ship.reactorHeat ?? 0, 0, 100);
    const crit = H ? H.criticalHeat : 90, warn = H ? H.warnHeat : 70;
    const col = heat >= crit ? '#ff2d44' : heat >= 80 ? '#ff7c20' : heat >= warn ? '#ffb020' : '#4d8fbf';
    const hy = y + pipsH + 2;
    ctx.fillStyle = 'rgba(20,24,36,0.95)';
    ctx.fillRect(x, hy, bw, heatH);
    ctx.fillStyle = col;
    ctx.fillRect(x, hy, bw * heat / 100, heatH);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    [warn, crit].forEach(v => ctx.fillRect(x + bw * v / 100, hy - 1, 1, heatH + 2));
    /* What was painted, for the tests to ask the picture: every pip's
       colour left to right, the heat track and how far it is filled. */
    return { x, y, w: bw, h: pipsH + 2 + heatH, heat, col, warn, pipW: pw, pipH, rows, per, fills,
             track: { x, y: hy, w: bw, h: heatH }, filled: bw * heat / 100 };
  }

  function reactorPips(ship) {
    const r = ship?.reactor;
    if (!r) return [];
    const off = !!r.offline;
    const rated = r.ratedPower ?? r.totalPower;
    const free  = r.totalPower - (r.totalPower - ship.availablePower());
    /* WHAT EACH PIP IS (update93a), bottom to top:
         the core's own working units — lit while unspent (lift blue
           for the spares a lit lift is drawing, update90);
         a Terra cyborg's unit at the console — always cyan;
         units the NEBULA is holding back — violet, the nebula's colour;
         broken levels — red, and they stay red until a level is
           actually repaired.
       The cyborg's unit used to be folded into `rated`, so the red pip
       turned orange the moment a Terra walked in to repair it — "as if
       it were fixed, and it is not" — and the nebula's units were drawn
       as broken. */
    const capBase = r.capacity ?? rated;
    const dmgN  = r.sys ? Math.min(capBase, r.sys.damagedLevels) : 0;
    const penN  = Math.min(capBase - dmgN, r.penalty ?? 0);
    const own   = Math.max(0, capBase - dmgN - penN);
    const bonus = r.cyborgBonus ?? 0;
    const cap   = capBase + bonus;
    const lifts = off ? 0 : Math.min(free, (ship.liftsPowered?.() ?? 0) * (Ship.LIFT_POWER ?? 1));
    const units = own + bonus;                   // what can be spent, in this order
    /* His unit is spent first in the picture (it is the one that came
       last), so the core's own units read lit for what is left. */
    const ownFree = Math.max(0, free - bonus);
    const out = [];
    for (let p = 0; p < cap; p++) {
      const unit    = p < units;
      const cyb     = unit && bonus > 0 && p === units - 1;
      const nebula  = !unit && p < units + penN;
      const damaged = !unit && !nebula;
      const lit     = !off && unit && !cyb && p < ownFree;
      const lift    = lit && p >= ownFree - lifts;
      out.push({
        kind: damaged ? 'broken' : nebula ? 'nebula' : cyb ? 'cyborg' : lift ? 'lift' : lit ? 'free' : 'spent',
        fill: damaged ? '#cc2233' : nebula ? '#8a3fbf'
            : cyb ? (off ? '#1f6f63' : '#4dffd8')
            : lift ? '#4db8ff' : lit ? '#ffb020' : 'rgba(40,44,60,0.9)',
        edge: damaged ? '#ff5566' : nebula ? '#cc44ff' : cyb ? '#0affc8' : '#07080f',
        repairing: damaged && p === units + penN,
      });
    }
    return out;
  }

  function _drawPowerBar(ctx, ship, run) {

    const barY   = _H - 96;
    const iconR  = 20;
    let   ix     = 44;
    // Reactor is excluded — it's the SOURCE (shown as the left column),
    // not a power consumer you can allocate bars to.
    // Weapon modules are grouped at the END of the row, adjacent to
    // each other and to the gun cards on the right.
    const _all    = ship.systems.filter(s => s.maxPower > 0 && s.type !== 'reactor');
    const systems = [..._all.filter(s => s.type !== 'weapons'),
                     ..._all.filter(s => s.type === 'weapons')];

    // No plumbing. The orange rail that snaked from the reactor to every
    // module added nothing but clutter — the pips already say who is
    // drawing power.
    const iconGlyphs = SYSTEM_GLYPHS;

    /* THE SYSTEMS PANEL (update134, jj: Starfield's "SHIP SYSTEMS") —
       one plate, a column per module, the reactor under them all, and
       the hull, evasion, air and shields on its top edge. It draws the
       modules and hands back where the gun cards start. */
    if (_reactorLayout === 'S') {
      ix = _drawSystemsPanel(ctx, ship, systems);
    } else {
    /* ROW GEOMETRY (update130): 'A' lifts the row to make room for the
       reactor bar under it; 'B' keeps it and drops the names. */
    const rowCy = _H - 52 - (_reactorLayout === 'A' ? 36 : 0);
    const names = _reactorLayout !== 'B';
    _reactorBarRect = null;

    // ── The reactor sits IN the row, on the same baseline as every
    //    other module: same circle, same pips, same click-to-toggle.
    if (_reactorLayout === 'column') {
      const r  = ship.reactor;
      const cy = _H - 52;
      const off = !!r.offline;
      const rated = r.ratedPower ?? r.totalPower;
      const free  = r.totalPower - (r.totalPower - ship.availablePower());

      ctx.fillStyle = '#0d1120';
      ctx.beginPath(); ctx.arc(ix, cy, iconR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = off ? '#663333' : '#ffb020';
      ctx.lineWidth = 2; ctx.stroke();
      drawSystemIcon(ctx, 'reactor', ix, cy, iconR * 1.7, off ? '#884444' : '#ffd780');

      // Pips = capacity. Lit = still unspent, dark = handed out,
      // red = knocked out. Same visual grammar as the modules.
      const pipW = 22, pipH = 9, pipGap = 3;
      // what each pip is: reactorPips (shared with the reactor's own core)
      const pips = reactorPips(ship);
      const cap  = pips.length;
      pips.forEach((pip, p) => {
        const py = cy - iconR - 12 - p * (pipH + pipGap);
        ctx.fillStyle = pip.fill;
        ctx.fillRect(ix - pipW / 2, py, pipW, pipH);
        if (pip.repairing) repairFill(ctx, ix - pipW / 2, py, pipW, pipH, r.sys?.repairProgress);
        ctx.strokeStyle = pip.edge;
        ctx.lineWidth = 1;
        ctx.strokeRect(ix - pipW / 2, py, pipW, pipH);
      });

      ctx.fillStyle = off ? '#ff5566' : '#7a90a8';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(off ? 'SCRAMMED' : 'REACTOR', ix, cy + iconR + 12);
      ctx.fillStyle = off ? '#884444' : '#ffb020';
      ctx.fillText(`${free}/${rated}`, ix, cy + iconR + 23);
      if ((r.penalty ?? 0) > 0) {
        ctx.fillStyle = '#cc44ff';
        ctx.fillText(`NEBULA −${r.penalty}`, ix, cy + iconR + 34);
      }

      /* ── THE HEAT BAR (update92) ─────────────────────────────
         A thin bar to the right of the pips, as tall as the stack, filling
         from the bottom. Colour and pulse say how close the core is to an
         overheat; at 100% the word itself. */
      {
        const H = (typeof REACTOR_HEAT_CONFIG !== 'undefined') ? REACTOR_HEAT_CONFIG : null;
        const heat = Utils.clamp(ship.reactorHeat ?? 0, 0, 100);
        const pipW = 22, pitch = 12;
        const bx = ix + pipW / 2 + 3, bw = 5;
        const bBot = cy - iconR - 12 + 9;
        const bTop = cy - iconR - 12 - (Math.max(1, cap) - 1) * pitch;
        const bh = bBot - bTop;
        const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
        const crit = H ? H.criticalHeat : 90, warn = H ? H.warnHeat : 70;
        const col = heat >= crit ? '#ff2d44' : heat >= 80 ? '#ff7c20' : heat >= warn ? '#ffb020' : '#4d8fbf';
        const pulse = heat >= crit ? 0.55 + 0.45 * Math.sin(t * 10)
                    : heat >= 80   ? 0.7 + 0.3 * Math.sin(t * 6)
                    : heat >= warn ? 0.85 + 0.15 * Math.sin(t * 3) : 1;
        ctx.fillStyle = 'rgba(20,24,36,0.95)';
        ctx.fillRect(bx, bTop, bw, bh);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = col;
        const fh = bh * heat / 100;
        ctx.fillRect(bx, bBot - fh, bw, fh);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = heat >= warn ? col : '#2a3550';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, bTop + 0.5, bw - 1, bh - 1);
        // The 70 / 90 lines on the bar.
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        [warn, crit].forEach(v => ctx.fillRect(bx - 1, bBot - bh * v / 100, bw + 2, 1));
        ctx.font = '8px Share Tech Mono, monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = heat >= warn ? col : '#5f7893';
        ctx.fillText(`${heatCelsius(heat)}°C`, bx - 1, bTop - 3);
        ctx.textAlign = 'center';
        if ((ship._overheatFlashT ?? 0) > 0) {
          ctx.fillStyle = `rgba(255,45,68,${0.6 + 0.4 * Math.sin(t * 14)})`;
          ctx.font = 'bold 10px Share Tech Mono, monospace';
          ctx.textAlign = 'left';
          ctx.fillText('REACTOR OVERHEAT', ix - iconR, bTop - 14);
          ctx.textAlign = 'center';
        }
      }

      _powerClickZones.push({
        x: ix - iconR, y: cy - iconR, w: iconR * 2, h: iconR * 2,
        reactorToggle: true,
      });
      ix += 62;
    } else {
      /* THE CORE LIES DOWN (update130). Its icon (same click: SCRAM) and
         a horizontal bar of its pips under the whole row, heat beneath. */
      const r = ship.reactor, off = !!r.offline;
      const rated = r.ratedPower ?? r.totalPower;
      const free  = ship.availablePower();
      const A = _reactorLayout === 'A';
      const rr = A ? 15 : iconR;
      const rx = A ? 24 : ix, rcy = A ? _H - 24 : rowCy;
      ctx.fillStyle = '#0d1120';
      ctx.beginPath(); ctx.arc(rx, rcy, rr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = off ? '#663333' : '#ffb020';
      ctx.lineWidth = 2; ctx.stroke();
      drawSystemIcon(ctx, 'reactor', rx, rcy, rr * 1.7, off ? '#884444' : '#ffd780');
      _powerClickZones.push({ x: rx - rr, y: rcy - rr, w: rr * 2, h: rr * 2, reactorToggle: true });
      if (!A) ix += 62;
      const rowL = A ? ix - iconR : rx - iconR;
      const rowR = (A ? ix : ix) + 62 * Math.max(0, systems.length - 1) + iconR;
      const bx = A ? rx + rr + 10 : rowL;
      const by = A ? _H - 32 : rowCy + iconR + 7;
      const bar = _drawReactorHBar(ctx, ship, bx, by, Math.max(120, rowR - bx), A ? 11 : 9, A ? 4 : 3, true);
      _reactorBarRect = bar;
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = off ? '#ff5566' : '#ffb020';
      const tx = bar.x + bar.w + 8;
      ctx.fillText(off ? 'SCRAMMED' : `REACTOR ${free}/${rated}`, tx, by + 8);
      ctx.fillStyle = bar.heat >= bar.warn ? bar.col : '#5f7893';
      ctx.fillText(`${heatCelsius(bar.heat)}°C`, tx, by + 19);
      if ((r.penalty ?? 0) > 0) {
        ctx.fillStyle = '#cc44ff';
        ctx.fillText(`NEBULA −${r.penalty}`, tx + 48, by + 19);
      }
      if ((ship._overheatFlashT ?? 0) > 0) {
        const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
        ctx.fillStyle = `rgba(255,45,68,${0.6 + 0.4 * Math.sin(t * 14)})`;
        ctx.font = 'bold 10px Share Tech Mono, monospace';
        ctx.fillText('REACTOR OVERHEAT', tx, by - 4);
      }
      ctx.textAlign = 'center';
    }

    systems.forEach(sys => {
      const cy = rowCy;

      /* THREE STATES, THREE COLOURS (update90a). Red was used for
         "no power" as well as "broken", so a module simply switched off
         looked wrecked; and a module running on a Terra cyborg's +1 with
         no reactor units looked switched off, because the colour asked
         the reactor allocation and not the module's real output.
           broken (no working level) or ion-locked → red
           running (any effective power, a cyborg's counts) → orange
           off → grey */
      const disabled = sys.isDisabled();      // the cloak button below still asks this
      const st = moduleIconState(sys);
      const broken = st === 'broken', running = st === 'running';
      ctx.fillStyle = '#0d1120';
      ctx.beginPath(); ctx.arc(ix, cy, iconR, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = broken ? '#663333' : running ? '#ffb020' : '#4a6080';
      ctx.lineWidth = 2;
      ctx.stroke();

      drawSystemIcon(ctx, sys.type, ix, cy, iconR * 1.7,
                     broken ? '#884444' : running ? '#ffd780' : '#7a90a8');

      // ── CLOAK: the module icon IS the activate button (FTL style) ──
      // Ring around the icon = active countdown, then recharge. The
      // seconds sit right under it, so the whole ability lives with the
      // module it belongs to instead of a stray button at the top.
      if (sys.type === 'cloaking') {
        const dur = sys.cloakSecs ? sys.cloakSecs() : (sys.def.cloakDuration ?? 6);
        const cd  = sys.cloakRecharge ? sys.cloakRecharge() : (sys.def.cloakCooldown ?? 22);
        let ringCol = null, ringProg = 0, subLabel = '';
        if (sys.cloakActive) {
          ringCol = '#cc44ff'; ringProg = Utils.clamp(sys.cloakTimer / dur, 0, 1);
          subLabel = `${Math.ceil(sys.cloakTimer)}s`;
        } else if (disabled) {
          subLabel = 'NO PWR';          // dark: its charge is lost (update105)
        } else if (sys.cloakCd > 0) {
          ringCol = '#4a6080'; ringProg = Utils.clamp(1 - sys.cloakCd / cd, 0, 1);
          subLabel = `${Math.ceil(sys.cloakCd)}s`;
        } else {
          ringCol = '#cc44ff'; ringProg = 1; subLabel = 'READY [C]';
        }
        if (ringCol && ringProg > 0) {
          ctx.strokeStyle = ringCol;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ix, cy, iconR + 4, -Math.PI / 2, -Math.PI / 2 + ringProg * Math.PI * 2);
          ctx.stroke();
        }
        if (sys.cloakActive) {
          ctx.fillStyle = 'rgba(204,68,255,0.18)';
          ctx.beginPath(); ctx.arc(ix, cy, iconR, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = sys.cloakActive ? '#cc44ff' : (sys.cloakCd > 0 ? '#4a6080' : (disabled ? '#884444' : '#cc44ff'));
        ctx.font = '8px Share Tech Mono, monospace';
        ctx.fillText(subLabel, ix, cy + iconR + 22);
      }
      if (sys.type === 'hangar' && ship.isPlayer && typeof Fighters !== 'undefined') {   // her order, like the cloak's (update263)
        const a = Fighters.iconAct(ship, sys);
        if (a) { ctx.fillStyle = a.col; ctx.font = '8px Share Tech Mono, monospace'; ctx.fillText(a.text, ix, cy + iconR + 22); }
      }

      // Power pips ABOVE icon (click to add/remove)
      // Damaged levels render as RED squares at the top of the stack.
      const pipW = 22, pipH = 9, pipGap = 3;
      /* THE CYBORG'S UNIT IS ALWAYS HIS COLOUR (update93a). The pips
         used to be "power allocated", so on a FULL module — where his +1
         stands in for a reactor unit — every pip was orange, and on a
         module one short there was an extra cyan one; clicking the top
         pip flipped between the two pictures of the same state. Now the
         stack is what actually runs it: reactor units orange, then his
         unit cyan, whatever the allocation says. */
      const alloc = Math.min(sys.power, sys.workingLevels);
      const fromReactor = sys.reactorDraw(alloc);
      const hisUnit = sys.ionDamage <= 0 && sys.effectivePower() > fromReactor;
      for (let p = 0; p < sys.maxPower; p++) {
        const py       = cy - iconR - 12 - p * (pipH + pipGap);
        const damaged  = p >= sys.maxPower - sys.damagedLevels;   // top slots break first
        const lit      = !damaged && p < fromReactor;
        const cyb      = !damaged && hisUnit && p === fromReactor;
        // ion locks the TOP units it hit, one per bolt (update93c)
        const ion      = sys.ionDamage > 0 && !damaged && p < alloc && p >= alloc - sys.ionDamage;

        ctx.fillStyle = damaged ? '#cc2233'
                      : ion     ? '#4db8ff'
                      : cyb     ? '#4dffd8'
                      : lit     ? '#ffb020'
                      : 'rgba(40,44,60,0.9)';
        ctx.fillRect(ix - pipW/2, py, pipW, pipH);
        if (damaged && p === sys.maxPower - sys.damagedLevels) repairFill(ctx, ix - pipW/2, py, pipW, pipH, sys.repairProgress);
        if (!damaged && p === sys.maxPower - sys.damagedLevels - 1) sabotageFill(ctx, ix - pipW/2, py, pipW, pipH, sabotageOf(ship, sys));   // update318
        ctx.strokeStyle = damaged ? '#ff5566' : cyb ? '#0affc8' : '#07080f';
        ctx.lineWidth = 1;
        ctx.strokeRect(ix - pipW/2, py, pipW, pipH);

        if (!damaged) {
          _powerClickZones.push({
            x: ix - pipW/2 - 2, y: py - 2, w: pipW + 4, h: pipH + 4,
            sysIndex: ship.systems.indexOf(sys), pip: p,
          });
        }
      }

      // System label below icon (weapon modules are numbered)
      let label = sys.label;
      if (sys.type === 'weapons') {
        const wsysArr = systems.filter(s => s.type === 'weapons');
        if (wsysArr.length > 1) label = `WPN ${wsysArr.indexOf(sys) + 1}`;
      }
      ctx.fillStyle = '#7a90a8';
      ctx.font = '9px Share Tech Mono, monospace';
      if (names) ctx.fillText(label, ix, cy + iconR + 12);
      /* GRAVITY RIDES ON THE ENGINES (update91) — said under their icon,
         compact: a quiet "GRAV ON", or a pulsing "⚠ ZERO-G". */
      if (names && sys.type === 'engines' && sys === ship.getSystem('engines')) {
        ctx.font = '8px Share Tech Mono, monospace';
        if (ship.gravityActive) {
          ctx.fillStyle = '#4a8a6a';
          ctx.fillText('GRAV ON', ix, cy + iconR + 22);
        } else {
          const p = 0.6 + 0.4 * Math.sin((typeof performance !== 'undefined' ? performance.now() : 0) * 0.008);
          ctx.fillStyle = `rgba(255,124,32,${p})`;
          ctx.fillText('⚠ ZERO-G', ix, cy + iconR + 22);
        }
      }


      // Status icons just ABOVE the topmost pip (crew manning / fire / no O2)
      {
        const topPipTop = cy - iconR - 12 - (sys.maxPower - 1) * (pipH + pipGap);
        const status = _roomStatus(ship, sys);
        status.forEach((st, si) => {
          _statusIcon(ctx, ix, topPipTop - 10 - si * 14, st);
        });
      }

      // Icon click = toggle whole module on/off (power returns to
      // reactor) — EXCEPT the cloak, whose icon fires the ability
      // (its power is still set with the pips above it).
      _powerClickZones.push({
        x: ix - iconR, y: cy - iconR, w: iconR * 2, h: iconR * 2,
        ...(sys.type === 'cloaking' || (sys.type === 'hangar' && ship.isPlayer && typeof Fighters !== 'undefined')   // the hangar's icon is her order (update263)
          ? { sysActivateIndex: ship.systems.indexOf(sys) }
          : { sysToggleIndex: ship.systems.indexOf(sys) }),
      });

      ix += 62;
    });

    }   // end of the row layouts (update134)

    // ── Weapons section (right of systems) ──
    ix += 20;
    /* THE GUN CARDS FIT THEIR SHELF (update197). The shelf runs from the
       console to the log (or to the log's button when it is shut). Too
       many guns for it: first the second-boxes get narrower, and if that
       is still too wide the cards that do not fit go up a row, above
       the first — never under the log, never off the screen. */
    const _secsOf = (w) => (typeof w.chargeSeconds === 'function')
      ? w.chargeSeconds() : Math.max(1, Math.round(w.def.chargeTime ?? 1));
    const _shelfEnd = (() => {
      if (typeof UI === 'undefined') return _W - 8;
      const open = UI.isLogOpen?.();
      const r = open ? UI.logRect?.() : UI.logButtonRect?.();
      return r ? r.x - 8 : _W - 8;
    })();
    const _guns = ship.weapons.map((w, i) => (w ? i : -1)).filter(i => i >= 0);
    // a card is as wide as its boxes — and as its name, when the shelf has the room (update197)
    ctx.font = '10px Share Tech Mono, monospace';
    const _mw = (t) => ctx.measureText?.(t)?.width ?? String(t).length * 6;
    const _natW = (w) => Math.max(140, 16 + _secsOf(w) * 12,
      Math.ceil(54 + _mw(`${ship.weapons.indexOf(w) + 1}· ${w.label}`) + 5 + _mw(`⚡${w.powerCost}`) + 6));
    const _shelf = _shelfEnd - ix;
    const _compact = _guns.reduce((a, i) => a + _natW(ship.weapons[i]), 0) + Math.max(0, _guns.length - 1) * 12 > _shelf;
    // compact: every card the same width, at most two rows, as wide as the shelf allows
    const _perRow = _compact ? Math.ceil(_guns.length / Math.min(2, Math.ceil(_guns.length / Math.max(1, Math.floor((_shelf + 12) / 144))))) : _guns.length;
    const _cardW = _compact ? Math.max(96, Math.min(Math.max(140, ..._guns.map(i => _natW(ship.weapons[i]))), Math.floor((_shelf - (_perRow - 1) * 12) / _perRow))) : 0;
    const _rowStart = ix;
    _weaponCards = [];
    /* THE PLATE FIRST (update355): where the cards will stand, worked out the way the loop below places them, and her
       yard's frame round all of them — the pipe along its foot, a flange under every card. */
    const CL = CONSOLE_LOOK.on && _guns.length ? CONSOLE_LOOK : null;
    _weaponPlate = null;
    if (CL?.stack && _reactorLayout === 'S' && _sysPanelRect) { _drawGunBars(ctx, ship, _guns, _shelfEnd, _secsOf); return; }
    const _plateY = CL ? (typeof ShipConsole !== 'undefined' ? ShipConsole.yard(ship) : null) : null;
    if (CL) {
      const pre = [];
      let px = ix;
      _guns.forEach((gi, k) => {
        if (_compact && k % _perRow === 0) px = _rowStart;
        const w0 = _compact ? _cardW : _natW(ship.weapons[gi]);
        pre.push({ x: px, w: w0, row: _compact ? Math.floor(k / _perRow) : 0 });
        px += w0 + 12;
      });
      const rows = Math.max(...pre.map(q => q.row)) + 1;
      const x0 = Math.min(...pre.map(q => q.x)) - CL.pad, x1 = Math.max(...pre.map(q => q.x + q.w)) + CL.pad;
      const y0 = _H - 84 - CL.lift - (rows - 1) * 76 - CL.top, y1 = _H - 8;
      _weaponPlate = { x: x0, y: y0, w: x1 - x0, h: y1 - y0, rows };
      const flanges = pre.filter(q => q.row === 0).map(q => q.x + q.w / 2);
      const lit = !(ship.reactor?.offline);
      if (_plateY) ShipConsole.drawFrame(ctx, x0, y0, x1 - x0, y1 - y0, { ..._plateY, label: `WEAPONS ${_guns.length}` }, { pipe: true, flanges, lit });
      else _hudPanel(ctx, x0, y0, x1 - x0, y1 - y0, '#ff7c20');
      /* …and the console's pipe runs across the gap into it: one instrument, two plates */
      const cR = _reactorLayout === 'S' && _sysPanelRect ? _sysPanelRect.x + _sysPanelRect.w : null;
      if (_plateY && cR !== null && x0 > cR) {
        ShipConsole.drawPipe(ctx, cR, y1 - 8, x0 - cR, _plateY, [], lit);
        _weaponPlate.bridge = { x: cR, y: y1 - 8, w: x0 - cR };
      }
    }
    ship.weapons.forEach((w, i) => {
      if (!w) return;
      const _k = _guns.indexOf(i), _row = _compact ? Math.floor(_k / _perRow) : 0;
      if (_compact && _k % _perRow === 0) ix = _rowStart;
      const _ww0 = _compact ? _cardW : _natW(w);
      const _slim = _ww0 < 130;            // a narrow card: a smaller gun, more room for its name
      const wy = _H - 84 - (CL ? CL.lift : 0) - _row * 76;
      const wcol = weaponStyleColor(w.defKey, w.def.type);
      // The card is as wide as its charge strip needs — a nine-second
      // gun simply gets a wider card than a six-second one.
      // The count comes from the CREW-ADJUSTED time: put a good gunner
      // on a 10s laser and it shows eight boxes and says 8s, instead of
      // ten boxes that mysteriously filled in eight seconds.
      const secs = (typeof w.chargeSeconds === 'function')
        ? w.chargeSeconds()
        : Math.max(1, Math.round(w.def.chargeTime ?? 1));
      const boosted = !!w.chargeBoosted;
      const ww = _ww0;
      const segGap = _compact ? 2 : 3;
      const segW = _compact ? Math.max(2, (ww - 16) / secs - segGap) : 9;
      const wh = 52;
      _weaponCards.push({ i, x: ix, y: wy, w: ww, h: wh, row: _row, compact: _compact, slim: _slim });

      // Weapon card
      const armed = w.armed;
      if (CL) {                            // a well sunk in the plate, like a crew row (update355)
        ctx.fillStyle = Utils.rgba(_plateY?.well ?? '#080c14', 0.94); ctx.fillRect(ix, wy, ww, wh);
        if (armed) { ctx.fillStyle = 'rgba(26,255,140,0.12)'; ctx.fillRect(ix, wy, ww, wh); }
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(ix, wy, ww, 1); ctx.fillRect(ix, wy, 1, wh);
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(ix, wy + wh - 1, ww, 1); ctx.fillRect(ix + ww - 1, wy, 1, wh);
        ctx.strokeStyle = armed ? '#1aff8c' : (w.powered ? Utils.rgba(wcol, 0.75) : '#2a3442');
        ctx.lineWidth = armed ? 2 : 1;
        ctx.strokeRect(ix + 0.5, wy + 0.5, ww - 1, wh - 1);
      } else {
      ctx.fillStyle = armed ? 'rgba(26,255,140,0.10)' : 'rgba(13,17,32,0.92)';
      ctx.beginPath(); ctx.roundRect(ix, wy, ww, wh, 4); ctx.fill();
      ctx.strokeStyle = armed ? '#1aff8c' : (w.powered ? wcol : '#3a4455');
      ctx.lineWidth = armed ? 2 : 1;
      ctx.stroke();
      }
      /* THE WEAPON CARD'S FRAME (update112): the colour rail on the left
         and the dark plate under the icon — what the rack, the mounts and
         the loadout draw, so the gun reads as the same object here. */
      ctx.fillStyle = w.powered ? wcol : '#3a4455';
      ctx.fillRect(ix + 1, wy + 6, 2, wh - 12);
      ctx.fillStyle = 'rgba(4,8,16,0.8)';
      const _iconW = _slim ? 28 : 46, _nameX = ix + _iconW + (_slim ? 4 : 8);      // clear of the gun's well (update372)
      ctx.beginPath(); ctx.roundRect(ix + 4, wy + 3, _iconW, 20, 3); ctx.fill();

      // THE GUN ITSELF, in its own colour — you pick weapons by shape
      // here, not by reading four truncated words.
      drawWeaponIcon(ctx, w.defKey, ix + 6, wy + 5, _iconW - 6, 16,
                     { dir: 1, powered: w.powered, type: w.def.type });

      /* OUT OF AMMO IS A STATE OF THE GUN, and it belongs on the gun's
         own card (update59). A weapon that eats warheads and has none
         left is charged, powered, manned — and completely inert, which
         is indistinguishable from "ready" unless the card says so. The
         card asks CombatManager, the same voice that refuses the shot,
         so the label and the refusal can never disagree. */
      const dry = (() => {
        // `ship` is the hull this bar belongs to — _drawPowerBar's own
        // argument. `state` is drawHUD's and does not reach in here.
        const a = weaponAmmo(w.def);
        if (!a) return false;
        const hold = ship?.cargo;
        const have = hold ? hold.countOf(a.kind) : (a.kind === 'missiles' ? (run?.missiles ?? 0) : 0);
        return have < a.use;
      })();

      // Number + name + power requirement
      ctx.fillStyle = w.unmanned ? '#ff5566' : dry ? '#ff7c20'
                    : armed ? '#1aff8c' : (w.powered ? wcol : '#7a8298');
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.textAlign = 'left';
      /* The name stops before the power cost (update197): "Heavy Laser"
         ran into its own ⚡2. Cut by its measured width, with an ellipsis. */
      const _cost = `⚡${w.powerCost}`;
      const _room = ix + ww - 6 - (ctx.measureText?.(_cost)?.width ?? 12) - 5 - _nameX;
      const _state = w.unmanned ? 'NO CREW!' : dry ? 'NO AMMO!' : null;
      // a warning is never cut: on a narrow card it drops the gun's number instead
      const _line = _state
        ? ((ctx.measureText?.(`${i+1}· ${_state}`)?.width ?? 60) <= _room ? `${i+1}· ${_state}` : _state)
        : _fitText(ctx, `${i+1}· ${w.label}`, _room);
      ctx.fillText(_line, _nameX, wy + 16);
      ctx.textAlign = 'right';
      ctx.fillStyle = w.powered ? '#ffb020' : '#4a6080';
      ctx.fillText(_cost, ix + ww - 6, wy + 16);
      ctx.textAlign = 'left';

      // ── Charge in SECONDS, in the gun's colour ──
      const done = (w.powered ? Math.max(0, Math.min(1, w.charge)) : 0) * secs;
      for (let sI = 0; sI < secs; sI++) {
        const sx = ix + 8 + sI * (segW + segGap);
        const full = sI < Math.floor(done);
        const part = !full && sI === Math.floor(done) ? done - Math.floor(done) : 0;
        ctx.fillStyle = 'rgba(6,9,16,0.9)';
        ctx.fillRect(sx, wy + 28, segW, 13);
        if (full || part > 0) {
          ctx.fillStyle = armed ? '#c8ffe0' : wcol;
          ctx.fillRect(sx, wy + 28, full ? segW : Math.max(1, segW * part), 13);
        }
        ctx.strokeStyle = armed ? '#1aff8c' : 'rgba(120,140,170,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 0.5, wy + 28.5, segW - 1, 12);
      }
      // Green when the gunner is shortening the wait, with the factory
      // figure struck through beside it so the gain is legible.
      ctx.font = '8px Share Tech Mono, monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = boosted ? '#1aff8c' : '#5f7893';
      ctx.fillText(`${secs}s`, ix + ww - 6, wy + 49);
      if (boosted) {
        const base = `${Math.max(1, Math.round(w.def.chargeTime ?? 1))}s`;
        const sw = ctx.measureText?.(`${secs}s`)?.width ?? 12;
        const bw = ctx.measureText?.(base)?.width ?? 12;
        const bx = ix + ww - 10 - sw;
        ctx.fillStyle = '#4a6080';
        ctx.fillText(base, bx, wy + 49);
        ctx.strokeStyle = '#4a6080'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx - bw, wy + 46.5); ctx.lineTo(bx, wy + 46.5);
        ctx.stroke();
      }
      ctx.textAlign = 'left';

      // Click zone to select/fire
      _powerClickZones.push({
        x: ix, y: wy, w: ww, h: wh,
        weapon: i,
      });

      // AUTO toggle button under the card
      const abW = CL ? 60 : 52, abH = 16;            // update372: room for the lamp beside its words
      const abX = ix + ww/2 - abW/2, abY = wy + wh + 3;
      if (CL) {                            // a switch with its lamp, in the plate (update355)
        ctx.fillStyle = '#05080e'; ctx.fillRect(abX, abY, abW, abH);
        ctx.strokeStyle = w.autoFire ? '#1aff8c' : (_plateY?.edge ?? '#3a4455'); ctx.lineWidth = 1;
        ctx.strokeRect(abX + 0.5, abY + 0.5, abW - 1, abH - 1);
        ctx.fillStyle = w.autoFire ? '#1aff8c' : '#1a2a20'; ctx.fillRect(abX + 4, abY + 5, 6, 6);
        if (w.autoFire) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(abX + 4, abY + 5, 6, 1); }
        ctx.fillStyle = w.autoFire ? '#1aff8c' : '#7a90a8';
        ctx.font = '9px Share Tech Mono, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(w.autoFire ? 'AUTO ON' : 'AUTO OFF', abX + 15, abY + 12);
      } else {
      ctx.fillStyle = w.autoFire ? 'rgba(26,255,140,0.25)' : 'rgba(13,17,32,0.9)';
      ctx.beginPath(); ctx.roundRect(abX, abY, abW, abH, 3); ctx.fill();
      ctx.strokeStyle = w.autoFire ? '#1aff8c' : '#3a4455';
      ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = w.autoFire ? '#1aff8c' : '#7a90a8';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(w.autoFire ? 'AUTO ON' : 'AUTO OFF', abX + abW/2, abY + 12);
      }

      _powerClickZones.push({
        x: abX, y: abY, w: abW, h: abH,
        weaponAuto: i,
      });

      ix += ww + 12;
    });
  }

  /** THE GUNS, ONE UNDER ANOTHER (update390): a low bar each, beside the console and never taller than it. One or two
   *  guns stand at the foot; more than three make the bars lower. The numbers come from the same gun the plate read:
   *  `chargeSeconds`, `armed`, `unmanned`.
   *  SHORT AND SLIM (update391, jj 26.12: „broń jest już lepiej, ale za długie — skróć i zmniejsz jeszcze, musi być sexy"):
   *  two thirds of the length, three quarters of the height, no rim — glass in the gun's own colour that thins out to the
   *  right, one corner cut; the gun large over it, its name, what it draws and its seconds; the charge is the bar's own
   *  lower edge, a box a second with a spark where it stands; AUTO a small switch with a knob. */
  function _drawGunBars(ctx, ship, guns, shelfEnd, secsOf) {
    const P = _sysPanelRect, G = GUN_BAR, t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    const n = Math.max(G.most, guns.length), bh = Math.min(G.h, Math.floor((P.h - (n - 1) * G.gap) / n));
    const bw = Math.min(G.w, Math.max(150, shelfEnd - P.x - P.w - G.side)), bx = P.x + P.w + G.side;
    const font = (z, b) => { ctx.font = `${b ? 'bold ' : ''}${z}px Share Tech Mono, monospace`; };
    const mw = (s) => ctx.measureText?.(s)?.width ?? String(s).length * 6;
    guns.forEach((i, k) => {
      const w = ship.weapons[i], y = P.y + P.h - (guns.length - k) * bh - (guns.length - k - 1) * G.gap;
      const armed = w.armed, wcol = weaponStyleColor(w.defKey, w.def.type), col = armed ? '#1aff8c' : wcol, secs = secsOf(w);
      const beat = armed ? 0.75 + 0.25 * Math.sin(t * 6) : 1, cut = 9, top = bh - 7;      // `top`: the bar over its charge
      _weaponCards.push({ i, x: bx, y, w: bw, h: bh, row: guns.length - 1 - k, compact: false, slim: false, bar: true });
      ctx.save();
      const shape = () => { ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + bw - cut, y); ctx.lineTo(bx + bw, y + cut); ctx.lineTo(bx + bw, y + bh); ctx.lineTo(bx, y + bh); ctx.closePath(); };
      // the glass: dark, her colour poured in from the left while she is fed
      ctx.fillStyle = 'rgba(7,10,18,0.80)'; shape(); ctx.fill();
      const glow = ctx.createLinearGradient(bx, y, bx + bw, y), lit = armed ? 0.34 * beat : w.powered ? 0.26 : 0.05;
      glow.addColorStop(0, Utils.rgba(col, lit)); glow.addColorStop(0.55, Utils.rgba(col, lit * 0.35)); glow.addColorStop(1, Utils.rgba(col, 0));
      ctx.fillStyle = glow; shape(); ctx.fill();
      ctx.fillStyle = armed || w.powered ? col : '#3a4455'; ctx.fillRect(bx, y, 2, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(bx + 2, y, bw - cut - 2, 1);
      // the gun itself, and its number in the corner
      const gh = top - 1;
      if (w.powered) { ctx.shadowColor = Utils.rgba(col, armed ? 0.9 * beat : 0.55); ctx.shadowBlur = armed ? 9 : 5; }
      drawWeaponIcon(ctx, w.defKey, bx + 13, y + 1, G.art, gh, { dir: 1, powered: w.powered, type: w.def.type });
      ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
      font(9, true); ctx.textAlign = 'center'; ctx.fillStyle = armed ? '#1aff8c' : w.powered ? '#e2ecf8' : '#6f7c92';
      ctx.fillText(String(i + 1), bx + 8, y + 10);
      // its name, and under it what it draws from the core and its seconds — or what stops it
      const a = weaponAmmo(w.def), have = !a ? 0 : ship?.cargo ? ship.cargo.countOf(a.kind) : (a.kind === 'missiles' ? (Save.getRun?.()?.missiles ?? 0) : 0);
      const dry = !!a && have < a.use, state = w.unmanned ? 'NO CREW!' : dry ? 'NO AMMO!' : null;
      const tx = bx + 13 + G.art + 6, ax = bx + bw - G.auto - 5, y1 = y + Math.round(top * 0.44), y2 = y + top - 3;
      ctx.textAlign = 'left'; font(11, true);
      ctx.fillStyle = armed ? '#c8ffe0' : w.powered ? '#f0f5fc' : '#8a93a8';
      ctx.fillText(_fitText(ctx, w.label, ax - 4 - tx), tx, y1);
      font(9, true);
      if (state) { ctx.fillStyle = w.unmanned ? '#ff5566' : '#ff7c20'; ctx.fillText(state, tx, y2); }
      else {
        ctx.fillStyle = w.powered ? '#ffb020' : '#5a6f8c'; ctx.fillText(`⚡${w.powerCost}`, tx, y2);
        ctx.fillStyle = armed ? '#1aff8c' : w.chargeBoosted ? '#1aff8c' : w.powered ? '#a9bdd6' : '#6f7c92';
        ctx.fillText(armed ? 'READY' : `${secs}s`, tx + mw(`⚡${w.powerCost}`) + 6, y2);
      }
      // the charge: the bar's own lower edge, a box a second, a spark where it stands
      const cx = bx + 4, cw = bw - 7, cy = y + bh - 5, gap = secs > 16 ? 1 : 2, sw = (cw - (secs - 1) * gap) / secs;
      const done = (w.powered ? Math.max(0, Math.min(1, w.charge)) : 0) * secs;
      for (let q = 0; q < secs; q++) {
        const sx = cx + q * (sw + gap), f = Utils.clamp(done - q, 0, 1);
        ctx.fillStyle = w.powered ? Utils.rgba(col, 0.20) : 'rgba(120,140,170,0.20)'; ctx.fillRect(sx, cy, sw, 3);
        if (f > 0) { ctx.fillStyle = armed ? `rgba(120,255,190,${beat})` : col; ctx.fillRect(sx, cy, Math.max(1, sw * f), 3); }
        if (f > 0 && f < 1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(sx + Math.max(0, sw * f - 1.5), cy - 1, 2, 5); }
      }
      // AUTO: a switch with a knob, the word under it
      const on = !!w.autoFire, kw = 22, kh = 9, kx = ax + (G.auto - kw) / 2, ky = y + Math.round(top * 0.44) - 9;
      ctx.fillStyle = on ? 'rgba(26,255,140,0.30)' : 'rgba(4,7,13,0.75)'; ctx.beginPath(); ctx.roundRect(kx, ky, kw, kh, kh / 2); ctx.fill();
      ctx.strokeStyle = on ? '#1aff8c' : '#5a6f8c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(kx + 0.5, ky + 0.5, kw - 1, kh - 1, kh / 2); ctx.stroke();
      ctx.fillStyle = on ? '#c8ffe0' : '#7a90a8'; ctx.beginPath(); ctx.arc(on ? kx + kw - kh / 2 : kx + kh / 2, ky + kh / 2, 3, 0, Math.PI * 2); ctx.fill();
      font(8, true); ctx.textAlign = 'center'; ctx.fillStyle = on ? '#1aff8c' : '#7a90a8';
      ctx.fillText('AUTO', ax + G.auto / 2, y2);
      ctx.restore();
      _powerClickZones.push({ x: bx, y, w: ax - 2 - bx, h: bh, weapon: i });
      _powerClickZones.push({ x: ax, y, w: G.auto + 5, h: bh, weaponAuto: i });
    });
  }

  // ── Panel (dark rounded rect) ─────────────────────────

  function _drawPanel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(13,17,32,0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,45,74,0.8)';
    ctx.lineWidth   = 1;
    ctx.stroke();
  }

  function _drawLabelBar(ctx, x, y, w, label, val, max, barColor, labelColor) {
    ctx.fillStyle = labelColor ?? '#4db8ff';
    ctx.font      = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y + 10);

    const barX = x + 44, bw = w - 50, bh = 8;
    ctx.fillStyle = '#0a1020';
    ctx.fillRect(barX, y + 2, bw, bh);
    ctx.fillStyle = barColor;
    ctx.fillRect(barX, y + 2, bw * Utils.clamp(val / max, 0, 1), bh);
    ctx.strokeStyle = '#1e2d4a';
    ctx.lineWidth   = 0.5;
    ctx.strokeRect(barX, y + 2, bw, bh);

    // Value text
    ctx.fillStyle = '#c8d8f0';
    ctx.fillText(`${Math.ceil(val)}/${max}`, barX + bw + 4, y + 10);
  }

  function _drawShieldBars(ctx, x, y, bars, max) {
    ctx.fillStyle = '#4a6080';
    ctx.font      = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SHIELDS', x, y + 9);

    for (let i = 0; i < max; i++) {
      const lit = i < bars;
      ctx.fillStyle = lit ? '#4db8ff' : '#0a1828';
      ctx.beginPath();
      ctx.arc(x + 55 + i * 18, y + 5, 6, 0, Math.PI * 2);
      ctx.fill();
      if (lit) {
        ctx.strokeStyle = '#1a8cff';
        ctx.lineWidth   = 1;
        ctx.stroke();
      }
    }
  }

  // ── Main menu screen ─────────────────────────────────────

  function drawMainMenu(hoverBtn) {
    clear();
    drawBackground(Date.now() * 0.015);

    const ctx = _ctx;
    const cx  = _W / 2, cy = _H / 2;

    // Logo
    ctx.save();
    ctx.shadowBlur  = 24;
    ctx.shadowColor = '#1a8cff';
    ctx.fillStyle   = '#4db8ff';
    ctx.font        = '72px Orbitron, monospace';
    ctx.textAlign   = 'center';
    ctx.fillText('MOON WARS', cx, cy - 140);
    ctx.shadowColor = '#ff9a20'; ctx.shadowBlur = 16;       // the full title (update216)
    ctx.fillStyle = '#ffb020'; ctx.font = '26px Orbitron, monospace';
    ctx.fillText('MMHe3:', cx, cy - 212);
    ctx.restore();

    // Subtitle
    ctx.fillStyle = '#4a6080';
    ctx.font      = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('A TACTICAL SPACE SURVIVAL GAME', cx, cy - 108);

    // Buttons
    /* TWO DOORS (update57). CONTINUE moved into the base — see the note
       on MENU_ITEMS in game.js. The ids and the order here must match
       MENU_ITEMS, because game.js dispatches on the INDEX. */
    const buttons = [
      { id: 'new_game',  label: 'ENTER BASE' },
      { id: 'settings',  label: 'SETTINGS' },
    ];

    buttons.forEach((b, i) => {
      const bx = cx - 100, by = cy - 40 + i * 50, bw = 200, bh = 36;
      const hover = hoverBtn === b.id;

      ctx.fillStyle = hover ? 'rgba(26,140,255,0.25)' : 'rgba(13,17,32,0.85)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 4); ctx.fill();

      ctx.strokeStyle = hover ? '#4db8ff' : '#1e2d4a';
      ctx.lineWidth   = hover ? 1.5 : 1;
      ctx.stroke();

      ctx.fillStyle = hover ? '#4db8ff' : '#c8d8f0';
      ctx.font      = '14px Orbitron, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, cx, by + 24);

      // Click regions registered by game.js _registerMenuButtons()
    });

    // Version
    ctx.fillStyle = '#1a2a3a';
    ctx.font      = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'right';
    ctx.fillText('v0.1.0 — MOON WARS', _W - 10, _H - 10);
  }

  const _menuCallbacks = {};
  function onMenuButton(id, cb) { _menuCallbacks[id] = cb; }

  // ── Map screen ───────────────────────────────────────────

  /* The map screen is handed the ship's hold so the ore readout can be
     read off the cells rather than off a mirrored number (update58).
     Optional, so an old call site still draws. */
  let _mapHold = null;
  const _mapT = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  /** The painted chart (update393, js/mapart.js): on, and its pictures there. */
  const _photo = () => typeof MapArt !== 'undefined' && MapArt.ready();
  /** The chart's ground (update167): terrain, the cool wash, the fog, the frame and the title band. */
  function _drawChart(ctx, sectorMap, P, ox, oy) {
    const at = (n) => ({ x: n.x + ox - P.x, y: n.y + oy - P.y });
    ctx.save();
    ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, 6); ctx.clip();
    if (!(_photo() && MapArt.chart(ctx, sectorMap, P, at))) {          // a photograph of the Moon (update393); the painted sheet of update167 without its pictures
    const ground = typeof MapTerrain !== 'undefined' ? MapTerrain.ground(sectorMap, P, at) : null;
    if (ground) ctx.drawImage(ground, P.x, P.y);
    else { ctx.fillStyle = '#2e3036'; ctx.fillRect(P.x, P.y, P.w, P.h); }
    ctx.fillStyle = typeof MapTerrain !== 'undefined' ? MapTerrain.WASH : 'rgba(10,16,30,0.28)';
    ctx.fillRect(P.x, P.y, P.w, P.h);
    const fog = typeof MapTerrain !== 'undefined' ? MapTerrain.fog(sectorMap, P, at, sectorMap.visibilityMap()) : null;
    if (fog) ctx.drawImage(fog, P.x, P.y);
    }
    ctx.fillStyle = 'rgba(6,9,16,0.88)'; ctx.fillRect(P.x, P.y, P.w, 34);
    ctx.restore();
    ctx.strokeStyle = '#2a3a5a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 6); ctx.stroke();
  }

  function drawMapScreen(sectorMap, hoverNodeId = null, hold = null) {
    _mapHold = hold;
    clear();
    drawBackground(0);

    const ctx = _ctx;
    /* The size and place of the map come from SectorMap (update132) —
       the generator, this screen and the click all read one rectangle. */
    const G   = SectorMap.GRID;
    const org = SectorMap.origin(_W, _H);
    const ox  = org.x;            // centered — ship view is separate
    const oy0 = org.y;
    const oy  = org.y;

    /* THE CHART OF THE MOON'S SURFACE (update167, jj: „coś à la mapa księżyca,
       kratery”) — the ground painted by MapTerrain, a cool wash over it, the fog
       where the sensors do not reach; the title band, the caption, a compass and
       a scale on top, as on a survey chart. */
    const P = SectorMap.panelOf(org);
    _drawChart(ctx, sectorMap, P, ox, oy);

    if (typeof UIKit !== 'undefined' && UIKit.V57?.hold) UIKit.panel(ctx, P.x, P.y, P.w, P.h, { accent: '#4db8ff', glass: 0 });      // update375: the chart in the kit's steel
    // Title
    ctx.fillStyle = '#c8d8f0';
    ctx.font      = '14px Orbitron, monospace';
    ctx.textAlign = 'left';
    /* THE MOON'S NAME ABOVE THE SECTOR (update56). One region exists,
       and saying so is the point: a player who reads "LUNA · SECTOR 2"
       knows there is somewhere else to be, which is what the Moon Gate
       is for. Reads Save's region table — no second copy of the name. */
    const regionLabel = (typeof Save !== 'undefined' && Save.currentRegion)
      ? (Save.currentRegion()?.label ?? '') : '';
    const ty = P.y + 22;
    ctx.fillText(regionLabel ? `${regionLabel} · SECTOR ${sectorMap.sector} MAP`
                             : `SECTOR ${sectorMap.sector} MAP`, P.x + 14, ty);
    /* Say WHY the map is half empty, so a player who has not found a
       probe yet does not read the fog as a rendering bug. */
    ctx.font      = '10px Share Tech Mono, monospace';
    ctx.fillStyle = sectorMap.revealed ? '#4dffd0' : '#5f7893';
    ctx.fillText(sectorMap.revealed ? '● SURVEYED' : '◌ UNSURVEYED', P.x + 210, ty);

    /* THE MONEY, THE FUEL AND THE ORE ARE ON THE PLATE OVER THE CHART (update391): they were here a second time, and their
       place in the row is the buttons' now (game.js `_mapToggleRect`). */
    // where on the moon (down in the corner since update391: the row is the buttons'), a compass, a scale
    ctx.fillStyle = _photo() ? '#aeb8c6' : '#7a90a8'; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'left';
    if (typeof MapTerrain !== 'undefined') ctx.fillText(MapTerrain.placeOf(sectorMap.sector), P.x + 14, P.y + P.h - 8);
    ctx.textAlign = 'center';
    ctx.fillText('N', P.x + P.w - 22, P.y + 16); ctx.fillRect(P.x + P.w - 22.5, P.y + 19, 1, 9);
    ctx.fillStyle = _photo() ? '#98a4b4' : '#5f7893'; ctx.fillRect(P.x + P.w - 160, P.y + P.h - 12, 100, 2);
    ctx.textAlign = 'left'; ctx.fillText('100 km', P.x + P.w - 54, P.y + P.h - 8);

    if (_photo()) { ctx.save(); ctx.translate(ox, oy); MapArt.draw(ctx, sectorMap, _mapT(), hoverNodeId); ctx.restore(); }
    else sectorMap.draw(ctx, ox, oy);

    if (sectorMap && sectorMap.awaitingStartPick) {
      ctx.fillStyle = 'rgba(13,17,32,0.92)';
      /* INSIDE THE PANEL (update104): above it, the objective line now
         sits under the commander bar where this banner was. Between the
         title row and the first nodes there is a free band for it. */
      /* under the chart, where JUMP — PICK YOUR DESTINATION stands (update391): in the band over the nodes it met the
         chapter's objective */
      const ly = P.y + P.h + 6;
      const lx = Math.round(P.x + P.w / 2);
      ctx.beginPath(); ctx.roundRect(lx - 170, ly, 340, 28, 4); ctx.fill();
      ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#1aff8c';
      ctx.font = '12px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⟨ CHOOSE YOUR STARTING LANE ⟩', lx, ly + 18);
    }

    if (!sectorMap.revealed) {
      ctx.font      = '11px Share Tech Mono, monospace';
      ctx.fillStyle = _photo() ? '#aeb8c6' : '#4a6080';
      ctx.textAlign = 'center';
      const probe = (hold?.items ?? []).some(it => it.def?.kind === 'scan' && !it.damaged);      // update220: a button for it
      ctx.fillText(probe ? 'Sensors reach one jump ahead — launch a probe to resolve the whole sector.'
                         : 'Sensors reach one jump ahead. Buy a Survey Probe to resolve the whole sector.', ox + G.w / 2, oy + G.h + 14);
      ctx.textAlign = 'left';
    }

    /* THE NODE'S CARD (update139) — a living picture of what is out there,
       what the jump brings and what it costs: NodeView. The old 120 x 48
       box with "Click to travel" is the fallback for a page without it. */
    _nodeCard = null;
    if (hoverNodeId) {
      const node = sectorMap.getNode(hoverNodeId);
      /* the painted chart tells of any place the sensors know (update393): „Out of reach from here” is the foot of its card */
      const seat = _photo() ? MapArt.seat(sectorMap, node ?? { x: 0, y: 0 }) : node;
      if (node && (!node.locked || _photo()) && sectorMap.visibilityOf?.(node) === 'known') {
        if (typeof NodeView !== 'undefined') {
          _nodeCard = NodeView.draw(ctx, node, {
            sectorMap, at: { x: seat.x + ox, y: seat.y + oy }, ...(_photo() ? { gap: MapArt.SIGHT.w + 12 } : {}),
            bounds: SectorMap.panelOf(org),
            t: (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000,
            /* THE TANK, NOT THE BOTTLES (update208, the demo review: "the tanks are dry" over
               160 L) — run.fuel mirrors her He2 tank in jumps (game.js _syncFuel) */
            fuel: (typeof Save !== 'undefined' && Save.getRun?.()?.fuel != null) ? Save.getRun().fuel : (hold?.countOf ? hold.countOf('fuel') : null),
          });
        } else {
          const tx = node.x + ox + 24, ty = node.y + oy - 24;
          _drawPanel(ctx, tx, ty, 120, 48);
          ctx.fillStyle = node.color;
          ctx.font      = '14px Orbitron, monospace';
          ctx.textAlign = 'left';
          ctx.fillText(node.label, tx + 8, ty + 16);
          ctx.fillStyle = '#4a6080';
          ctx.font      = '11px Share Tech Mono, monospace';
          ctx.fillText('Click to travel', tx + 8, ty + 32);
        }
      }
    }
  }
  let _nodeCard = null;

  // ── Combat screen layout ─────────────────────────────────

  function drawCombatLayout(playerShip, enemyShip) {
    // Both ships are drawn by their own draw() method;
    // this just handles the "combat arena" background line

    const ctx = _ctx;
    ctx.strokeStyle = 'rgba(30,45,70,0.3)';
    ctx.lineWidth   = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(_W / 2, 20);
    ctx.lineTo(_W / 2, _H - 20);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ── Retreat progress ─────────────────────────────────────

  function drawRetreatBar(progress) {
    const w  = 200, h = 20;
    const x  = _W / 2 - w / 2, y = _H - 50;
    _drawPanel(_ctx, x - 4, y - 4, w + 8, h + 8);
    _ctx.fillStyle = '#ff7c20';
    _ctx.fillRect(x, y, w * progress, h);
    _ctx.fillStyle = '#c8d8f0';
    _ctx.font      = '12px Share Tech Mono, monospace';
    _ctx.textAlign = 'center';
    _ctx.fillText('RETREATING…', _W / 2, y + 14);
  }

  // ── Event popup ──────────────────────────────────────────

  function drawEventPopup(event, hoverChoice = -1) {
    const ctx = _ctx;
    const W   = 480, H = 240;
    const x   = _W/2 - W/2, y = _H/2 - H/2;

    _drawPanel(ctx, x, y, W, H);

    ctx.fillStyle = '#4db8ff';
    ctx.font      = '15px Orbitron, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(event.title, x + 20, y + 30);

    ctx.fillStyle = '#c8d8f0';
    ctx.font      = '12px Share Tech Mono, monospace';
    // Word-wrap text (simple)
    const words  = event.text.split(' ');
    let line     = '', cy2 = y + 55;
    words.forEach(w => {
      const test = line + w + ' ';
      if (ctx.measureText(test).width > W - 40) {
        ctx.fillText(line, x + 20, cy2); cy2 += 14; line = w + ' ';
      } else { line = test; }
    });
    if (line) { ctx.fillText(line, x + 20, cy2); }

    // Choices
    event.choices.forEach((c, i) => {
      const bx = x + 20, by = y + 150 + i * 36, bw = W - 40, bh = 28;
      const hover = hoverChoice === i;

      ctx.fillStyle = hover ? 'rgba(26,140,255,0.3)' : 'rgba(20,30,50,0.8)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 4); ctx.fill();
      ctx.strokeStyle = hover ? '#4db8ff' : '#1e2d4a';
      ctx.lineWidth   = 1;
      ctx.stroke();

      ctx.fillStyle = hover ? '#4db8ff' : '#c8d8f0';
      ctx.font      = '12px Share Tech Mono, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(c.label, bx + 10, by + 18);

      /* ── WHAT IT COSTS HIM, BEFORE HE CLICKS (update50) ────
         The spec is explicit: show the karma change AND the chips it
         will switch off BEFORE the choice, not in a notification
         afterwards. A moral decision the player only understands in
         hindsight is not a decision. */
      const km = c.result?.karma;
      const cap = (typeof Commander !== 'undefined' && Commander.active)
        ? Commander.active() : null;
      if (km && cap) {
        const pv = Commander.preview ? Commander.preview(cap, km) : null;
        const bits = [`KARMA ${km > 0 ? '+' : ''}${km}`];
        if (pv?.killed) bits.push(`${pv.killed} tablet(s) go dark`);
        else if (pv?.wallMoved) bits.push('the tablet wall moves');   // update320: it was in Polish on an English screen
        ctx.textAlign = 'right';
        ctx.fillStyle = km > 0 ? '#1aff8c' : '#ff5566';
        ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(bits.join(' · '), bx + bw - 10, by + 18);
        ctx.textAlign = 'left';
      }

      // Click regions registered by game.js _registerEventChoices()
    });
  }

  const _eventCallbacks = {};
  function onEventChoice(idx, cb) { _eventCallbacks[idx] = cb; }

  // ── Victory / defeat splash ───────────────────────────────

  /** Mini blueprint of a hull, drawn from its REAL room layout.
   *  Used by the hangar, the shipyard and anywhere else the player is
   *  choosing between ships — a wall of text does not tell you that a
   *  hull has three free bays, but a picture does.
   *  @param {string} layoutKey  key into SHIP_LAYOUTS
   *  @param {object} opts       { rooms: [{id,type}] } to override the
   *                             stock layout with a ship's real state */
  /** ONE glyph table for the whole game: power bar, thumbnails, panels. */
  const SYSTEM_GLYPHS = {
    shields: '◙', weapons: '▲', engines: '≋', reactor: '⌁',
    oxygen: 'O₂', medbay: '+', piloting: '◎', artillery: '✦',
    cloaking: '◈', autorepair: '⚙', empty: '·',
    /* The brig had no glyph and drew '?' — on the power bar, on the
       thumbnails, and now on the mark strip. A module that cannot say
       what it is is worse than one that is not drawn at all. */
    carbonite: '▣',
    tractor: '⊃',          // update171: the beam's emitter
    hangar: '✈',           // update250: the fighter hangar
  };

  function systemGlyph(type) { return SYSTEM_GLYPHS[type] ?? '?'; }

  /**
   * ONE MODULE ICON, EVERYWHERE (update88).
   *
   * The player: "wszędzie muszą być jednolite ikony reprezentujące dany
   * moduł". There were two: a drawn picture in the middle of the room
   * (hidden as soon as somebody stood on it) and a text glyph in its
   * corner, on the power bar and on the crew marks. Now there is one
   * call. It draws the module's ART when the file is there (the art/
   * PNGs — white, so they tint to the same colour the glyph would have
   * had) and the glyph when it is not, centred on (cx, cy).
   */
  const _tinted = new Map();
  /* `bare` (update394): the picture without the dashed ring round it — `size` is then the width of what is inside the ring */
  const ICON_RING = 0.405;
  function drawSystemIcon(ctx, type, cx, cy, size, col = '#c8e8ff', alpha = 1, bare = false) {
    /* the icon is tinted on a canvas of its own, which the screen's
       colour filter never sees — so the colour goes through it here */
    if (typeof Palette !== 'undefined') col = Palette.remap(col);
    const key = SYSTEM_DEFS?.[systemType ? systemType(type) : type]?.icon ?? `icon_${type}`;
    const art = (typeof Assets !== 'undefined' && Assets.source?.(key) === 'file') ? Assets.get(key) : null;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    if (art && typeof document !== 'undefined' && document.createElement) {
      const tk = key + '|' + col + (bare ? '|bare' : '');
      let img = _tinted.get(tk);
      if (!img) {
        img = document.createElement('canvas');
        img.width = art.width || 64; img.height = art.height || 64;
        const g = img.getContext('2d');
        if (g) {
          g.drawImage(art, 0, 0, img.width, img.height);
          g.globalCompositeOperation = 'source-in';
          g.fillStyle = col;
          g.fillRect(0, 0, img.width, img.height);
          if (bare) { g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.arc(img.width / 2, img.height / 2, img.width * ICON_RING, 0, Math.PI * 2); g.fill(); }
        }
        _tinted.set(tk, img);
      }
      if (bare) {
        const d = img.width * ICON_RING * 2, o = (img.width - d) / 2, sm = ctx.imageSmoothingEnabled, q = ctx.imageSmoothingQuality;
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, o, o, d, d, cx - size / 2, cy - size / 2, size, size);
        ctx.imageSmoothingEnabled = sm; if (q) ctx.imageSmoothingQuality = q;
      } else ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
    } else {
      ctx.fillStyle = col;
      ctx.font = `${Math.round(size * 0.72)}px Share Tech Mono, monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(systemGlyph(type), cx, cy + size * 0.26);
    }
    ctx.globalAlpha = prev;
    /* The glyph used to leave the text alignment CENTRED behind it, and
       the power bar's labels under the icons were written relying on
       that. Left as it was found by the art path, they slid half a word
       to the right — the first screenshot of this package. Centred, as
       before, on both paths. */
    ctx.textAlign = 'center';
  }

  /* ── Weapon graphics ──────────────────────────────────────
     One drawing routine for every gun in the game, so a Burst Laser
     looks like a Burst Laser on the hull, in the shop, in the armoury
     and on a crate. Everything is drawn into a w x h box pointing
     RIGHT by default; pass dir:-1 to face left. */

  const WEAPON_COLORS = {
    laser:   '#4db8ff',
    missile: '#ffb347',
    ion:     '#8a7dff',
    cannon:  '#ff7c20',
    flak:    '#ffd780',
    beam:    '#ff5566',
  };

  function weaponColor(type) { return WEAPON_COLORS[type] || '#4db8ff'; }

  /**
   * Every gun in the game gets its OWN silhouette — not one per damage
   * type. A Burst Laser has three short emitters, a Heavy Laser one fat
   * one; you can tell them apart on the hull without reading a label.
   * `key` is the WEAPON_DEFS key; a bare type still works as a fallback.
   */
  const WEAPON_STYLE = {
    laser_basic:   { col: '#ff5566', form: 'rail',    barrels: 1 },
    laser_burst:   { col: '#ff7a88', form: 'rail',    barrels: 3 },
    laser_heavy:   { col: '#ff3344', form: 'heavy',   barrels: 1 },
    missile_basic: { col: '#ffb347', form: 'pods',    barrels: 2 },
    ion_basic:     { col: '#8a7dff', form: 'coil',    barrels: 1 },
    cannon_basic:  { col: '#ff7c20', form: 'howitzer',barrels: 1 },
    flak_basic:    { col: '#ffd780', form: 'drum',    barrels: 4 },
    torpedo_launcher: { col: '#4dd8c0', form: 'howitzer', barrels: 1 },
    beam_basic:    { col: '#ff2d6a', form: 'emitter', barrels: 1 },
  };

  /** Just the colour a given gun should wear. */
  function weaponStyleColor(key, type) { return weaponStyle(key, type).col; }

  function weaponStyle(key, type) {
    return WEAPON_STYLE[key]
        || WEAPON_STYLE[Object.keys(WEAPON_STYLE).find(k => k.startsWith(type + '_'))]
        || { col: weaponColor(type), form: 'rail', barrels: 1 };
  }

  /** GPT's gun picture in a box: the whole of it, its proportions kept, mirrored for `dir` < 0, dull when off or dim. */
  function _drawGunPicture(ctx, art, x, y, w, h, opts = {}) {
    const { img, A } = art, k = Math.min(w / A.w, h / A.h), dw = A.w * k, dh = A.h * k;
    const dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if (opts.dim) ctx.globalAlpha *= 0.42;
    if (opts.dir < 0) { ctx.translate(dx + dw, dy); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, dw, dh); }
    else ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    if (opts.powered === false) { ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#05070b'; ctx.fillRect(dx, dy, dw, dh); ctx.restore(); }
  }

  function drawWeaponIcon(ctx, key, x, y, w, h, opts = {}) {
    const type = opts.type
      || (typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[key]?.type)
      || key;
    /* GPT'S GUN, NOT A DRAWN ONE (update351, jj 16.12: „trzeba podmienić grafikę broni z tej, co robiłeś, na grafikę
       od GPT — mamy ją w statkach; wszędzie, gdzie jest grafika broni do statku, powinna być z GPT, nie rysowana"):
       the picture the hull mounts (`art/gun_<key>.png`, Weapon.hullArt), fitted into the box and centred — in a card,
       a rack, the loot, the console. A gun with no picture keeps WeaponArt's. */
    if (!opts.onHull && typeof Weapon !== 'undefined' && Weapon.hullArt) {
      const art = Weapon.hullArt(key, opts.yard ?? null);
      if (art) { _drawGunPicture(ctx, art, x, y, w, h, opts); return; }
    }
    /* THE GUNS ARE MACHINES NOW (update126): WeaponArt paints each one
       — steel on the hull, the UI's dark blue on a card. What follows
       is the old badge, kept only for a WeaponArt that failed to load. */
    if (typeof WeaponArt !== 'undefined') {
      WeaponArt.turret(ctx, key, x, y, w, h, { ...opts, type, card: !opts.onHull });
      return;
    }
    const st   = weaponStyle(key, type);
    const { dir = 1, powered = true, dim = false, onHull = false } = opts;
    const col  = dim ? '#4a5568' : st.col;
    /* ON THE HULL (update121) the housing is gun-metal steel with a
       dark outline — a machine bolted to the ship, not a UI badge. */
    const body = dim ? '#161d2b' : onHull ? '#6c7586' : 'rgba(20,30,50,0.95)';

    ctx.save();
    ctx.translate(x + (dir < 0 ? w : 0), y);
    ctx.scale(dir < 0 ? -1 : 1, 1);

    const midY = h / 2;
    const hb   = Math.max(4, h * 0.55);
    const bx   = w * 0.50;

    // Housing — shaped by the family, so even the base reads differently.
    ctx.fillStyle = body;
    ctx.beginPath();
    if (st.form === 'howitzer')      ctx.roundRect(0, midY - hb * 0.75, w * 0.50, hb * 1.5, 3);
    else if (st.form === 'emitter')  ctx.roundRect(0, midY - hb * 0.45, w * 0.50, hb * 0.9, 6);
    else if (st.form === 'pods')     ctx.roundRect(0, midY - hb * 0.65, w * 0.48, hb * 1.3, 1);
    else                             ctx.roundRect(0, midY - hb / 2, w * 0.50, hb, 2);
    ctx.fill();
    ctx.strokeStyle = onHull ? '#232a36' : col; ctx.lineWidth = 1; ctx.stroke();
    if (onHull) {                       // light from above on the housing
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(1, midY - hb / 2 + 1, w * 0.48, 1);
    }

    ctx.fillStyle = dim ? '#232c3d' : onHull ? '#434b5a' : '#2a3a55';
    ctx.fillRect(w * 0.10, midY + hb * 0.62, w * 0.20, Math.max(2, h * 0.14));

    ctx.fillStyle = col;
    ctx.strokeStyle = col;

    switch (st.form) {
      case 'pods': {                    // missile launcher: stacked tubes
        for (let i = 0; i < st.barrels; i++) {
          const oy = midY + (i - (st.barrels - 1) / 2) * (hb * 0.62);
          ctx.fillRect(bx, oy - hb * 0.20, w * 0.42, hb * 0.40);
          ctx.fillStyle = dim ? '#2a3346' : '#07080f';
          ctx.fillRect(bx + w * 0.36, oy - hb * 0.20, w * 0.06, hb * 0.40);
          ctx.fillStyle = col;
        }
        break;
      }
      case 'drum': {                    // flak: short barrels round a drum
        ctx.beginPath();
        ctx.ellipse(bx + w * 0.06, midY, w * 0.07, h * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < st.barrels; i++) {
          const oy = midY + (i - (st.barrels - 1) / 2) * (h * 0.17);
          ctx.fillRect(bx + w * 0.10, oy - 1.2, w * 0.28, 2.4);
        }
        break;
      }
      case 'howitzer': {                // hull cannon: one fat barrel
        ctx.fillRect(bx, midY - h * 0.17, w * 0.34, h * 0.34);
        ctx.fillRect(bx + w * 0.30, midY - h * 0.26, w * 0.12, h * 0.52);
        ctx.fillStyle = dim ? '#2a3346' : '#07080f';
        ctx.fillRect(bx + w * 0.40, midY - h * 0.10, w * 0.03, h * 0.20);
        break;
      }
      case 'coil': {                    // ion: rod through coils
        ctx.fillRect(bx, midY - 1.5, w * 0.44, 3);
        for (let i = 0; i < 4; i++) {
          const cx2 = bx + w * (0.05 + i * 0.11);
          ctx.beginPath();
          ctx.ellipse(cx2, midY, Math.max(1.5, w * 0.022), h * 0.26, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
      case 'emitter': {                 // beam: focusing dish
        ctx.fillRect(bx, midY - 2, w * 0.22, 4);
        ctx.beginPath();
        ctx.moveTo(bx + w * 0.22, midY - h * 0.34);
        ctx.lineTo(bx + w * 0.48, midY);
        ctx.lineTo(bx + w * 0.22, midY + h * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = dim ? '#2a3346' : '#fff2f5';
        ctx.beginPath();
        ctx.arc(bx + w * 0.30, midY, Math.max(1.5, h * 0.09), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'heavy': {                   // heavy laser: one thick emitter
        ctx.fillRect(bx, midY - h * 0.13, w * 0.40, h * 0.26);
        ctx.fillRect(bx + w * 0.34, midY - h * 0.24, w * 0.08, h * 0.48);
        break;
      }
      default: {                        // rail: 1..3 slim emitters
        const n = st.barrels;
        for (let i = 0; i < n; i++) {
          const oy = midY + (i - (n - 1) / 2) * (h * 0.24);
          ctx.fillRect(bx, oy - 1.5, w * 0.42, 3);
        }
        ctx.fillRect(bx + w * 0.38, midY - h * 0.20, w * 0.06, h * 0.40);
        break;
      }
    }

    if (!powered && !dim) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#0b0f18';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /** Same icon as a data URL, for the DOM station panels. Cached. */
  const _wIconCache = new Map();
  function weaponIconURL(type, w = 44, h = 18) {
    const key = `${type}_${w}x${h}`;
    if (_wIconCache.has(key)) return _wIconCache.get(key);
    let url = '';
    try {
      const cv = document.createElement('canvas');
      cv.width = w * 2; cv.height = h * 2;
      const c2 = cv.getContext('2d');
      c2.scale(2, 2);
      drawWeaponIcon(c2, type, 1, 1, w - 2, h - 2, {});
      url = cv.toDataURL('image/png');
    } catch (e) { url = ''; }
    _wIconCache.set(key, url);
    return url;
  }

  /** The drawn hull for a thumbnail, cut to the LAYOUT's coordinates —
   *  or null (no file, or a file that no longer fits the layout). */
  function shipThumbArt(layoutKey, isPlayer = true) {
    if (typeof hullFacesRight === 'function') isPlayer = hullFacesRight(layoutKey, isPlayer);   // which way she points (update215)
    const L = (typeof layoutFor === 'function') ? layoutFor(layoutKey, isPlayer)     // mirrored with a shaped enemy (update175)
            : (typeof SHIP_LAYOUTS !== 'undefined') ? SHIP_LAYOUTS[layoutKey] : null;
    if (!L || typeof Assets === 'undefined' || !Assets.source
        || typeof hullArtGeometry !== 'function') return null;
    const name = HULL_ART.name(layoutKey, isPlayer);
    if (Assets.source(name) !== 'file') return null;
    const img = Assets.get(name);
    const g0 = hullArtGeometry(L.rooms, (L.elevators ?? []).map(e => e.x), isPlayer, !!L.isStation);
    const g = HULL_ART.withPicture ? HULL_ART.withPicture(g0, layoutKey, isPlayer) : g0;   // shaped (update175)
    if (g?.shaped) return HULL_ART.fits(img, g) ? { img, box: g.box, geom: g } : null;
    if (!img || !g || img.width !== g.box.w || img.height !== g.box.h) return null;
    return { img, box: g.box };
  }

  function drawShipThumb(ctx, layoutKey, x, y, w, h, opts = {}) {
    const L = (typeof layoutFor === 'function') ? layoutFor(layoutKey, !opts.enemy)   // update175
            : (typeof SHIP_LAYOUTS !== 'undefined') ? SHIP_LAYOUTS[layoutKey] : null;
    if (!L) return;

    // save/restore — this helper centres its bay labels, and leaking
    // that textAlign threw the CALLER's next line of text half a width
    // to the left (the hangar stats ended up outside the card).
    ctx.save();
    /* A YARD'S HULL AS YOU GET IT (update279, A10 — jj 30.11: „pokazuje tam, gdzie jest info, mały statek do kupienia —
       tam są jeszcze ikonki tych modułów; na głównym statku jest ok"): the carrier comes from the yard with two free
       bays (`playerStrip`, update253) — the ship and the big picture had them empty, the thumbnail on the shelf still
       showed the medbay and the repair drones. Ours is stripped the same way here. */
    const strip = !opts.enemy ? (L.playerStrip ?? []) : [];
    const R0 = (!opts.enemy && L.playerRooms) || L.rooms;                 // update333: ours laid out as the yard sells her
    const rooms = strip.length ? R0.map(r => strip.includes(r.type) ? { ...r, type: 'empty' } : r) : R0;
    /* THE DRAWN HULL UNDER THE PLAN (update116). When the hull has its
       picture the thumbnail fits the PICTURE in the box (nacelles and
       bow included) and lays the rooms over it where they really sit;
       without one it fits the rooms, as it always did. */
    const art = shipThumbArt(layoutKey, opts.enemy ? false : true);
    let minX = Math.min(...rooms.map(r => r.x));
    let minY = Math.min(...rooms.map(r => r.y));
    let maxX = Math.max(...rooms.map(r => r.x + r.w));
    let maxY = Math.max(...rooms.map(r => r.y + r.h));
    if (art) {
      minX = art.box.x; minY = art.box.y;
      maxX = art.box.x + art.box.w; maxY = art.box.y + art.box.h;
    }
    const scale = Math.min(w / (maxX - minX), h / (maxY - minY));
    const ox = x + (w - (maxX - minX) * scale) / 2;
    const oy = y + (h - (maxY - minY) * scale) / 2;
    /* her thrusters burn on the card too (update176, jj: "na małych też") */
    if (art?.geom?.thrusters && typeof drawThrusterFlames === 'function') {
      const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
      drawThrusterFlames(ctx, art.geom.thrusters.map(f => ({ ...f, x: ox + (f.x - minX) * scale, y: oy + (f.y - minY) * scale })),
                         opts.engines !== false, t, scale,
                         typeof thrusterFlameFor === 'function' ? thrusterFlameFor(SHIP_LAYOUTS?.[layoutKey]?.builder) : undefined);
    }
    if (art) ctx.drawImage(art.img, ox, oy, art.box.w * scale, art.box.h * scale);

    // Room colours echo the power bar so the same module reads the same
    // everywhere in the game.
    const COL = {
      engines:'#1aff8c', weapons:'#ff5566', shields:'#4db8ff', piloting:'#9fdcff',
      oxygen:'#4dd8ff',  medbay:'#3aff6a',  reactor:'#ffb020', cloaking:'#cc44ff',
      autorepair:'#ffd700', artillery:'#ff7c20', empty:'#39445c', hangar:'#9fb8ff',
    };
    // Icons, not letter codes: buying a hull you can SEE what is in it
    // without learning that "SHD" means shields.
    const SHORT = {
      engines:'ENG', weapons:'WPN', shields:'SHD', piloting:'PIL', oxygen:'O₂',
      medbay:'MED', reactor:'RCT', cloaking:'CLK', autorepair:'REP', artillery:'ART',
      hangar:'HGR', empty:'—',
    };
    const levels = new Map((opts.levels ?? []).map(l => [l.id, l.level]));

    const override = new Map((opts.rooms ?? []).map(r => [r.id, r.type]));

    rooms.forEach(r => {
      const type = override.get(r.id) ?? r.type;
      const rx = ox + (r.x - minX) * scale;
      const ry = oy + (r.y - minY) * scale;
      const rw = r.w * scale, rh = r.h * scale;
      const col = COL[type] || '#39445c';
      const bare = type === 'empty';

      ctx.fillStyle = bare ? 'rgba(30,38,58,0.5)' : col + '22';
      ctx.fillRect(rx, ry, rw - 1, rh - 1);
      ctx.strokeStyle = bare ? '#39445c' : col + '99';
      ctx.lineWidth = 1;
      if (bare) ctx.setLineDash([3, 3]);
      ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 2, rh - 2);
      ctx.setLineDash([]);

      // The GLYPH always fits; the word only goes in when there is room
      // for it underneath. An empty bay gets a dashed box and nothing else.
      ctx.textAlign = 'center';
      if (!bare) {
        const gs = Utils.clamp(Math.min(rw, rh) * 0.55, 8, 17);
        ctx.fillStyle = col;
        ctx.font = `${gs}px Share Tech Mono, monospace`;
        const wordFits = rw > 30 && rh > 22;
        /* THE NEW ICONS (update176, jj: "w mikro img statków w hangarze powinny
           być nowe ikonki modułów, a są stare"): the module's own icon, the
           one on the card and the power bar — not the old text glyph */
        drawSystemIcon(ctx, type, rx + rw / 2, ry + rh / 2 + (wordFits ? -4 : 0), gs * 1.1, col);
        if (wordFits) {
          ctx.fillStyle = col + 'cc';
          ctx.font = `${Math.max(6, Math.min(8, rw / 5))}px Share Tech Mono, monospace`;
          ctx.fillText(SHORT[type] ?? '?', rx + rw / 2, ry + rh / 2 + 11);
        }
        // Level pips along the bottom edge — how good the module is.
        const lvl = levels.get(r.id);
        if (lvl > 0 && rw > 18) {
          const pw = Math.min(4, (rw - 6) / Math.max(1, lvl) - 1);
          for (let i = 0; i < lvl; i++) {
            ctx.fillStyle = col;
            ctx.fillRect(rx + 3 + i * (pw + 1), ry + rh - 4, pw, 2);
          }
        }
      } else if (rw > 14 && rh > 12) {
        ctx.fillStyle = '#5a6a86';
        ctx.font = `${Math.max(8, Math.min(12, rw / 3))}px Share Tech Mono, monospace`;
        ctx.fillText('+', rx + rw / 2, ry + rh / 2 + 4);
      }
    });

    /* THE ROOF (update118): a card shows the ship CLOSED, the way she
       sits in the yard; the caller fades `opts.roof` to 0 under the
       pointer and the plan above comes through. Only over a drawn
       hull — a roof is cut to the picture's box. */
    const roof = art && (opts.roof ?? 0) > 0 ? shipThumbRoof(layoutKey, opts.enemy ? false : true) : null;
    if (roof) {
      const was = ctx.globalAlpha;
      ctx.globalAlpha = was * Math.min(1, opts.roof);
      ctx.drawImage(roof.img, ox, oy, roof.box.w * scale, roof.box.h * scale);
      ctx.globalAlpha = was;
    }

    // Hull outline, so it reads as ONE ship rather than loose boxes — not in the town's hangar (update361: `noFrame`)
    if (!opts.noFrame) {
      ctx.strokeStyle = 'rgba(77,184,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox - 2.5, oy - 2.5, (maxX - minX) * scale + 4, (maxY - minY) * scale + 4);
    }
    ctx.restore();
  }

  /** The roof picture for a thumbnail (update118), on the same terms as
   *  `shipThumbArt`: a file, cut to the layout's box, or null. */
  function shipThumbRoof(layoutKey, isPlayer = true) {
    const hull = shipThumbArt(layoutKey, isPlayer);
    if (!hull || typeof HULL_ART.roofName !== 'function') return null;
    const name = HULL_ART.roofName(layoutKey, isPlayer);
    if (Assets.source(name) !== 'file') return null;
    const img = Assets.get(name);
    if (hull.geom?.shaped) return HULL_ART.fits(img, hull.geom) ? { img, box: hull.box } : null;   // update175
    if (!img || img.width !== hull.box.w || img.height !== hull.box.h) return null;
    return { img, box: hull.box };
  }

  function drawOutcome(type, scrap = 0, tally = null, t = 99) {
    const ctx = _ctx;
    const cx  = _W / 2;
    if (tally) { _drawRunSummary(ctx, type === 'victory', scrap, tally, t); return; }

    ctx.fillStyle = 'rgba(7,8,15,0.75)';
    ctx.fillRect(0, 0, _W, _H);

    const isVictory = type === 'victory';
    ctx.fillStyle = isVictory ? '#1aff8c' : '#ff2d44';
    ctx.font      = '48px Orbitron, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(isVictory ? 'VICTORY' : 'SHIP DESTROYED', cx, _H/2 - 40);

    if (isVictory && scrap > 0) {
      ctx.fillStyle = '#ffd700';
      ctx.font      = '16px Share Tech Mono, monospace';
      ctx.fillText(`+${scrap} CC COLLECTED`, cx, _H/2 + 10);
    }

    ctx.fillStyle = '#4a6080';
    ctx.font      = '12px Share Tech Mono, monospace';
    ctx.fillText('Press [ENTER] to continue', cx, _H/2 + 50);
  }

  /* ── THE RUN IN ONE WINDOW (update180, jj 30.10: "na końcu rajdu okno
     podsumowania — jakie kombo, jakie misje wykonane, poległych,
     uratowanych, ile expa") ── Four cards: the fighting, the combos, the
     jobs, the crew; the numbers count up as it opens. */
  /* ══ THE REPORT IN THE v57 KIT (update359, jj's GPT `v57_raport`) ═══════════════════════════════════════════
     CONTRACT COMPLETE on a long plate, the mission and the money on a thin one under it; the four cards as the kit's
     panels, each with its icon and its colour, the numbers on ruled rows; the crew who came home as small faces, the
     fallen under them; SCORE and the GRADE in its own framed box; the biggest parts on a strip; the motto; CONTINUE. */
  /* ══ THE REPORT WITH ROOM IN IT (update384, jj 23.12: „ciemne niebieskie tła są fajne, ale te ramki pomarańczowe … za blisko
     siebie, kontrakt +500 i grade D strasznie blisko się stykają … żeby ładniej i czytelniej”) ══ The dark blue stays, the
     gold frames go: a card is a quiet plate with its colour along the top; the title has no box; the score, what made it
     and the grade share one wide bar, each in its own third. */
  const REPORT = { on: true, CW: 278, CH: 300, GAP: 22, Y: 54 };      // under the strip the notices take (update394, jj's picture: one lay over CONTRACT COMPLETE)
  function _drawReport(ctx, won, T, t) {
    const W = _W, H = _H, cx = W / 2, K = UIKit, G = REPORT, F = (s, b) => `${b ? 'bold ' : ''}${s}px Share Tech Mono, monospace`;
    const up = (v) => Math.round((v ?? 0) * Math.min(1, Math.max(0, (t - 0.3) / 1.2)));
    const tone = won ? '#1aff8c' : '#ff4a5a', full = G.CW * 4 + G.GAP * 3, x0 = cx - full / 2;
    const width = (s) => ctx.measureText?.(s)?.width ?? String(s).length * 7;
    const plate = (x, y, w, h, col) => {
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(24,34,62,0.96)'); g.addColorStop(1, 'rgba(10,14,30,0.96)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(120,150,200,0.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 8); ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(x + 14, y, w - 28, 2);
    };
    ctx.save();
    ctx.fillStyle = 'rgba(5,7,14,0.88)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.save(); ctx.shadowColor = tone; ctx.shadowBlur = 16; ctx.fillStyle = tone; ctx.font = '34px Orbitron, monospace';
    ctx.fillText(won ? 'CONTRACT COMPLETE' : 'SHIP DESTROYED', cx, G.Y + 38); ctx.restore();
    ctx.fillStyle = '#d8e2f0'; ctx.font = F(15);
    ctx.fillText([T.missionLabel, `sector ${T.sector}`, !won && T.lostShip ? `${T.lostShip} lost` : null].filter(Boolean).join('   ·   '), cx, G.Y + 66);
    const y0 = G.Y + 90;
    const card = (i, title, col, icon) => {
      const x = x0 + i * (G.CW + G.GAP); plate(x, y0, G.CW, G.CH, col);
      K.icon(ctx, icon, x + 30, y0 + 30, 22, col);
      ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.font = '17px Orbitron, monospace'; ctx.fillText(title, x + 50, y0 + 36);
      return x;
    };
    const row = (x, y, label, val, col = '#ffffff') => {
      ctx.textAlign = 'left'; ctx.fillStyle = '#aebdd2'; ctx.font = F(14); ctx.fillText(label, x + 20, y);
      ctx.textAlign = 'right'; ctx.fillStyle = col; ctx.font = F(17, true); ctx.fillText(String(val), x + G.CW - 20, y);
    };
    const list = (x, y, items, max, empty) => {
      ctx.textAlign = 'left'; ctx.font = F(13);
      if (!items.length) { ctx.fillStyle = '#6a7e98'; ctx.fillText(empty, x + 20, y); return; }
      items.slice(0, max).forEach(([txt, col, right], i) => {
        ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.fillText(txt, x + 20, y + i * 24);
        if (right == null) return;
        ctx.textAlign = 'right'; let rt = String(right); const room = G.CW - 52 - width(txt);
        while (width(rt) > room && rt.length > 4) rt = rt.replace(/.\u2026?$/, '') + '\u2026';
        ctx.fillText(rt, x + G.CW - 20, y + i * 24);
      });
      if (items.length > max) { ctx.textAlign = 'left'; ctx.fillStyle = '#6a7e98'; ctx.fillText(`+${items.length - max} more`, x + 20, y + max * 24); }
    };
    let x = card(0, 'COMBAT', '#ff9a4d', 'weapon');
    row(x, y0 + 80, 'fights won', up(T.wins)); row(x, y0 + 114, 'enemies killed', up(T.kills)); row(x, y0 + 148, 'modules wrecked', up(T.wrecked));
    if (won) { row(x, y0 + 182, 'prisoners handed over', up(T.prisoners)); row(x, y0 + 216, 'bounties', `${up(T.bounty)} CC`, '#ffd700'); }
    x = card(1, 'COMBOS', '#ff6a7a', 'power');
    const combos = Object.entries(T.combos ?? {}).sort((a, b) => b[1] - a[1]), hot = (k) => /MASSACRE|TRIPLE/.test(k) ? '#ff7a86' : /OVERKILL/.test(k) ? '#ffb060' : '#9fd8ff';
    row(x, y0 + 80, 'combos landed', up(combos.reduce((a, c) => a + c[1], 0)));
    list(x, y0 + 116, combos.map(([k, n]) => [k, hot(k), `×${n}`]), 6, 'none this time');
    x = card(2, 'JOBS', '#4db8ff', 'cargo');
    const jobs = T.jobs ?? [], done = jobs.filter(j => j.state === 'delivered'), failed = jobs.filter(j => j.state === 'failed');
    row(x, y0 + 80, 'delivered', `${done.length} / ${jobs.length}`, done.length === jobs.length && jobs.length ? '#1aff8c' : '#ffffff');
    list(x, y0 + 116, [...done.map(j => [`✓ ${j.client}`, '#5dff9e', `${j.pay} CC`]), ...failed.map(j => [`✗ ${j.client}`, '#ff7a86', j.why ? String(j.why) : 'failed'])], 6, 'no jobs taken');
    x = card(3, 'CREW', '#1aff8c', 'crew');
    row(x, y0 + 80, 'XP earned', `+${up(T.xp)}`, '#1aff8c'); row(x, y0 + 114, 'rescued', up(T.rescued)); if (won) row(x, y0 + 148, 'came home', up(T.crewHome));
    const home = won ? ((_hudShip?.crew ?? []).filter(c => c && c.isPlayer && !c.dead && !c.isPet && !c.isPrisoner && !c.isPassenger)).slice(0, 4) : [];
    _reportFaces = [];
    home.forEach((c, i) => {
      const fx = x + 20 + i * 62, fy = y0 + 168;
      ctx.fillStyle = '#0a1220'; ctx.beginPath(); ctx.roundRect(fx, fy, 50, 50, 5); ctx.fill();
      drawCrewPortrait(ctx, c, fx + 1, fy + 1, 48); _reportFaces.push(c);
    });
    const dead = [...new Set(T.fallen ?? [])];
    const fallen = [...dead.map(n => [`✝ ${n}`, '#ff7a86', null]), ...[...new Set(T.lostWith ?? [])].filter(n => dead.indexOf(n) < 0).map(n => [`✝ ${n} — with the ship`, '#ff7a86', null])];
    const fy0 = home.length ? y0 + 246 : y0 + 186;
    if (fallen.length) { ctx.textAlign = 'left'; ctx.fillStyle = '#ff7a86'; ctx.font = F(14, true); ctx.fillText(`FALLEN  ${fallen.length}`, x + 20, fy0); list(x, fy0 + 24, fallen, home.length ? 1 : 3, ''); }
    else { ctx.textAlign = 'left'; ctx.fillStyle = '#8fb8a4'; ctx.font = F(13); ctx.fillText('nobody lost', x + 20, fy0); }
    /* the bar: the money and the score | what made it | the grade */
    const S = T.score ?? (typeof RunTally !== 'undefined' && RunTally.score ? RunTally.score(T) : null);
    let y = y0 + G.CH + 24;
    const bar = { x: x0, y, w: full, h: 96 };
    if (S) {
      const gc = { S: '#ffd700', A: '#1aff8c', B: '#4db8ff', C: '#c8d8f0', D: '#ff7a6a' }[S.grade] ?? '#c8d8f0';
      plate(bar.x, y, bar.w, bar.h, gc);
      const cell = (px, label, val, col, size = 28) => { ctx.textAlign = 'left'; ctx.fillStyle = '#8ea4bd'; ctx.font = F(12); ctx.fillText(label, px, y + 32); ctx.fillStyle = col; ctx.font = `${size}px Orbitron, monospace`; ctx.fillText(val, px, y + 68); };
      if (won) cell(bar.x + 28, 'BANKED', `${up(T.banked ?? 0)} CC`, '#ffd27a');
      cell(bar.x + (won ? 218 : 28), 'SCORE', up(S.total).toLocaleString('en'), '#ffffff');
      const sep = (px) => { ctx.fillStyle = 'rgba(140,170,210,0.22)'; ctx.fillRect(px, y + 18, 1, bar.h - 36); };
      sep(bar.x + 400); sep(bar.x + bar.w - 210);
      const parts = S.parts.slice().sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6), pw = (bar.w - 210 - 400 - 40) / 3;
      parts.forEach(([k, v], i) => {
        const px = bar.x + 424 + (i % 3) * pw, py = y + 40 + Math.floor(i / 3) * 30;
        ctx.textAlign = 'left'; ctx.fillStyle = '#aebdd2'; ctx.font = F(13); ctx.fillText(k, px, py);
        ctx.textAlign = 'right'; ctx.fillStyle = v < 0 ? '#ff7a86' : '#ffffff'; ctx.font = F(14, true); ctx.fillText(`${v > 0 ? '+' : ''}${v}`, px + pw - 26, py);
      });
      ctx.textAlign = 'left'; ctx.fillStyle = '#8ea4bd'; ctx.font = F(12); ctx.fillText('GRADE', bar.x + bar.w - 178, y + 53);
      ctx.save(); ctx.shadowColor = gc; ctx.shadowBlur = 14; ctx.textAlign = 'center'; ctx.fillStyle = gc; ctx.font = 'bold 54px Orbitron, monospace'; ctx.fillText(S.grade, bar.x + bar.w - 66, y + 68); ctx.restore();
      y += bar.h;
    }
    y += 30;
    if (T.motto && T.motto.text) {
      ctx.globalAlpha = Math.min(1, Math.max(0, (t - 1.2) / 0.8)); ctx.textAlign = 'center'; ctx.fillStyle = '#aebdd2'; ctx.font = F(14);
      ctx.fillText(`\u201C${T.motto.text}\u201D${T.motto.by ? `  \u2014 ${T.motto.by}` : ''}`, cx, y); ctx.globalAlpha = 1;
    }
    K.button(ctx, cx - 130, Math.min(H - 56, y + 20), 260, 42, 'CONTINUE [ENTER]', { accent: '#ffb020', main: true, size: 15 });
    ctx.restore();
    _reportBox = { cards: { x: x0, y: y0, w: full, h: G.CH }, bar: S ? bar : null, foot: y };
  }
  let _reportBox = null;
  function _drawRunSummaryKit(ctx, won, scrap, T, t) {
    if (REPORT.on) return _drawReport(ctx, won, T, t);      // update384
    const W = _W, H = _H, cx = W / 2, K = UIKit;
    const up = (v) => Math.round((v ?? 0) * Math.min(1, Math.max(0, (t - 0.3) / 1.2)));
    const F = (s, b) => `${b ? 'bold ' : ''}${s}px Share Tech Mono, monospace`;
    const tone = won ? '#1aff8c' : '#ff2d44';
    ctx.save();
    ctx.fillStyle = 'rgba(7,8,15,0.84)'; ctx.fillRect(0, 0, W, H);
    // the title on its long plate, and the line under it
    K.panel(ctx, cx - 330, 50, 660, 52, { accent: tone, glass: 0.92 });   // clear of the notices along the top
    ctx.save(); ctx.shadowColor = tone; ctx.shadowBlur = 14;
    ctx.textAlign = 'center'; ctx.fillStyle = tone; ctx.font = '30px Orbitron, monospace';      // update374: smaller, in the middle of its plate
    ctx.fillText(won ? 'CONTRACT COMPLETE' : 'SHIP DESTROYED', cx, 87);
    ctx.restore();
    const sub = [T.missionLabel, `sector ${T.sector}`, won ? `${T.banked ?? 0} CC banked` : (T.lostShip ? `${T.lostShip} lost` : null)].filter(Boolean).join('  ·  ');
    K.panel(ctx, cx - 240, 110, 480, 28, { accent: '#ffb020', glass: 0.9 });
    ctx.fillStyle = '#ffb020'; ctx.fillRect(cx - 222, 123, 22, 2); ctx.fillRect(cx + 200, 123, 22, 2);
    ctx.textAlign = 'center'; ctx.fillStyle = '#e8f0ff'; ctx.font = F(13); ctx.fillText(sub, cx, 128);

    const cw = 286, ch = 306, gap = 14, x0 = cx - (cw * 4 + gap * 3) / 2, y0 = 150;
    const card = (i, title, col, icon) => {
      const x = x0 + i * (cw + gap);
      K.panel(ctx, x, y0, cw, ch, { accent: col, glass: 0.92 });
      K.icon(ctx, icon, x + 26, y0 + 24, 22, col);
      ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.font = '17px Orbitron, monospace';
      ctx.fillText(title, x + 46, y0 + 31);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 10, y0 + 44, cw - 20, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 10, y0 + 45, cw - 20, 1);
      return x;
    };
    const row = (x, y, label, val, col = '#e8f0ff') => {
      ctx.textAlign = 'left'; ctx.fillStyle = '#c8d4e4'; ctx.font = F(13); ctx.fillText(label, x + 16, y);
      ctx.textAlign = 'right'; ctx.fillStyle = col; ctx.font = F(16, true); ctx.fillText(String(val), x + cw - 16, y);
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x + 12, y + 12, cw - 24, 1);
    };
    const list = (x, y, items, max, empty) => {
      ctx.textAlign = 'left'; ctx.font = F(12);
      if (!items.length) { ctx.fillStyle = '#6a7e98'; ctx.fillText(empty, x + 16, y); return y + 20; }
      items.slice(0, max).forEach(([txt, col, right], i) => {
        ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.fillText(txt, x + 16, y + i * 20);
        if (right != null) { ctx.textAlign = 'right'; 
          const room = cw - 44 - (ctx.measureText?.(txt)?.width ?? txt.length * 7);         // what the name leaves (update374: a reason was cut at 14 letters)
          let rt = String(right); const wide = () => (ctx.measureText?.(rt)?.width ?? rt.length * 7) > room;
          while (wide() && rt.length > 4) rt = rt.replace(/.\u2026?$/, '') + '\u2026';
          ctx.fillText(rt, x + cw - 16, y + i * 20); }
      });
      if (items.length > max) { ctx.textAlign = 'left'; ctx.fillStyle = '#6a7e98'; ctx.fillText(`+${items.length - max} more`, x + 16, y + max * 20); }
      return y + Math.min(items.length, max + 1) * 20;
    };
    let x = card(0, 'COMBAT', '#ff7a1a', 'weapon');
    row(x, y0 + 72, 'fights won', up(T.wins));
    row(x, y0 + 104, 'enemies killed', up(T.kills));
    row(x, y0 + 136, 'modules wrecked', up(T.wrecked));
    if (won) {
      row(x, y0 + 168, 'prisoners handed over', up(T.prisoners));
      row(x, y0 + 200, 'bounties', `${up(T.bounty)} CC`, '#ffd700');
    }
    x = card(1, 'COMBOS', '#ff3048', 'power');
    const combos = Object.entries(T.combos ?? {}).sort((a, b) => b[1] - a[1]);
    row(x, y0 + 72, 'combos landed', up(combos.reduce((a, c) => a + c[1], 0)), '#ffd0d0');
    const hot = (k) => /MASSACRE|TRIPLE/.test(k) ? '#ff5a6a' : /OVERKILL/.test(k) ? '#ffa040' : '#9fd8ff';
    list(x, y0 + 106, combos.map(([k, n]) => [k, hot(k), `×${n}`]), 10, 'none this time');
    x = card(2, 'JOBS', '#4db8ff', 'cargo');
    const jobs = T.jobs ?? [];
    const done = jobs.filter(j => j.state === 'delivered'), failed = jobs.filter(j => j.state === 'failed');
    row(x, y0 + 72, 'delivered', `${done.length} / ${jobs.length}`, done.length === jobs.length && jobs.length ? '#1aff8c' : '#e8f0ff');
    list(x, y0 + 106, [
      ...done.map(j => [`✓ ${j.client}`, '#5dff9e', `${j.pay} CC`]),
      ...failed.map(j => [`✗ ${j.client}`, '#ff6a6a', j.why ? String(j.why) : 'failed']),
    ], 10, 'no jobs taken');
    x = card(3, 'CREW', '#1aff8c', 'crew');
    row(x, y0 + 72, 'XP earned', `+${up(T.xp)}`, '#1aff8c');
    row(x, y0 + 104, 'rescued', up(T.rescued), '#9fd8ff');
    if (won) row(x, y0 + 136, 'came home', up(T.crewHome));
    /* the ones who came home, as faces (the ship the HUD last showed) */
    const home = won ? ((_hudShip?.crew ?? []).filter(c => c && c.isPlayer && !c.dead && !c.isPet && !c.isPrisoner && !c.isPassenger)).slice(0, 4) : [];
    _reportFaces = [];
    home.forEach((c, i) => {
      const fx = x + 16 + i * 64, fy = y0 + 158;
      K.portraitFrame(ctx, fx + 4, fy + 4, 48, 48, { accent: '#1aff8c' });
      drawCrewPortrait(ctx, c, fx + 4, fy + 4, 48);
      _reportFaces.push(c);
    });
    const dead = [...new Set(T.fallen ?? [])];
    const fallen = [...dead.map(n => [`✝ ${n}`, '#ff6a6a', null]),
                    ...[...new Set(T.lostWith ?? [])].filter(n => dead.indexOf(n) < 0).map(n => [`✝ ${n} — with the ship`, '#ff6a6a', null])];
    const fy0 = home.length ? y0 + 234 : y0 + 176;
    ctx.textAlign = 'left'; ctx.fillStyle = '#ff6a6a'; ctx.font = F(14, true);
    ctx.fillText(`FALLEN  ${fallen.length}`, x + 16, fy0);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x + 12, fy0 + 10, cw - 24, 1);
    list(x, fy0 + 27, fallen, home.length ? 2 : 4, 'nobody — all came back');
    // the score, the grade in its box
    const S = T.score ?? (typeof RunTally !== 'undefined' && RunTally.score ? RunTally.score(T) : null);
    let by = y0 + ch + 18;
    if (S) {
      const gc = { S: '#ffd700', A: '#1aff8c', B: '#4db8ff', C: '#c8d8f0', D: '#ff7a6a' }[S.grade] ?? '#c8d8f0';
      K.panel(ctx, cx - 190, by, 380, 58, { accent: gc, glass: 0.92 });
      ctx.textAlign = 'left'; ctx.fillStyle = '#c8d4e4'; ctx.font = F(16); ctx.fillText('SCORE', cx - 166, by + 35);
      ctx.fillStyle = '#ffffff'; ctx.font = '28px Orbitron, monospace'; ctx.fillText(up(S.total).toLocaleString('en'), cx - 96, by + 40);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(cx + 52, by + 12, 1, 34);
      ctx.fillStyle = '#ffb020'; ctx.font = F(16); ctx.fillText('GRADE', cx + 66, by + 35);
      K.card(ctx, cx + 130, by + 5, 48, 48, { accent: gc, sel: true });
      ctx.save(); ctx.shadowColor = gc; ctx.shadowBlur = 10; ctx.textAlign = 'center'; ctx.fillStyle = gc; ctx.font = 'bold 32px Orbitron, monospace'; ctx.fillText(S.grade, cx + 154, by + 42); ctx.restore();
      const top = S.parts.slice().sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6)
        .map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join('   ·   ');
      by += 68;
      K.panel(ctx, cx - 420, by, 840, 28, { accent: '#9fb4cc', glass: 0.88 });
      ctx.textAlign = 'center'; ctx.fillStyle = '#d8e2f0'; ctx.font = F(12); ctx.fillText(top, cx, by + 18);
      by += 38;
    }
    if (T.motto && T.motto.text) {
      const a = Math.min(1, Math.max(0, (t - 1.2) / 0.8));
      ctx.globalAlpha = a;
      ctx.textAlign = 'center'; ctx.fillStyle = '#c8d4e4'; ctx.font = F(13);
      ctx.fillText(`\u201C${T.motto.text}\u201D${T.motto.by ? `  \u2014 ${T.motto.by}` : ''}`, cx, by + 14);
      ctx.globalAlpha = 1;
      by += 24;
    }
    K.button(ctx, cx - 120, Math.min(H - 52, by + 4), 240, 40, 'CONTINUE [ENTER]', { accent: '#ffb020', main: true, size: 15 });
    ctx.restore();
  }
  let _reportFaces = [];
  function _drawRunSummary(ctx, won, scrap, T, t) {
    if (typeof UIKit !== 'undefined' && UIKit.V57?.report) return _drawRunSummaryKit(ctx, won, scrap, T, t);   // update359
    const W = _W, H = _H, cx = W / 2;
    const up = (v) => Math.round((v ?? 0) * Math.min(1, Math.max(0, (t - 0.3) / 1.2)));
    const F = (s, b) => `${b ? 'bold ' : ''}${s}px Share Tech Mono, monospace`;
    ctx.save();
    ctx.fillStyle = 'rgba(7,8,15,0.82)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#1aff8c' : '#ff2d44'; ctx.font = '40px Orbitron, monospace';
    ctx.fillText(won ? 'CONTRACT COMPLETE' : 'SHIP DESTROYED', cx, 78);
    ctx.fillStyle = '#8ba0b8'; ctx.font = F(13);
    ctx.fillText([T.missionLabel, `sector ${T.sector}`, won ? `${T.banked ?? 0} CC banked` : (T.lostShip ? `${T.lostShip} lost` : null)].filter(Boolean).join('  ·  '), cx, 104);

    const cw = 286, ch = 410, gap = 14, x0 = cx - (cw * 4 + gap * 3) / 2, y0 = 132;
    const card = (i, title, col) => {
      const x = x0 + i * (cw + gap);
      ctx.fillStyle = 'rgba(10,16,30,0.94)'; ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x + 0.5, y0 + 0.5, cw, ch, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(x + 1, y0 + 1, cw - 1, 3);
      ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.font = F(14, true);
      ctx.fillText(title, x + 16, y0 + 28);
      return x;
    };
    const row = (x, y, label, val, col = '#e8f0ff') => {
      ctx.textAlign = 'left'; ctx.fillStyle = '#7f93ad'; ctx.font = F(12); ctx.fillText(label, x + 16, y);
      ctx.textAlign = 'right'; ctx.fillStyle = col; ctx.font = F(16, true); ctx.fillText(String(val), x + cw - 16, y);
    };
    const list = (x, y, items, max, empty) => {
      ctx.textAlign = 'left'; ctx.font = F(12);
      if (!items.length) { ctx.fillStyle = '#4a6080'; ctx.fillText(empty, x + 16, y); return y + 20; }
      items.slice(0, max).forEach(([txt, col, right], i) => {
        ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.fillText(txt, x + 16, y + i * 20);
        if (right != null) { ctx.textAlign = 'right'; ctx.font = F(12, true); ctx.fillText(String(right), x + cw - 16, y + i * 20); ctx.font = F(12); }
      });
      if (items.length > max) { ctx.textAlign = 'left'; ctx.fillStyle = '#4a6080'; ctx.fillText(`+${items.length - max} more`, x + 16, y + max * 20); }
      return y + Math.min(items.length, max + 1) * 20;
    };

    // 1. THE FIGHTING
    let x = card(0, 'COMBAT', '#ff7a1a');
    row(x, y0 + 66, 'fights won', up(T.wins));
    row(x, y0 + 98, 'enemies killed', up(T.kills));
    row(x, y0 + 130, 'modules wrecked', up(T.wrecked));
    if (won) {
      row(x, y0 + 162, 'prisoners handed over', up(T.prisoners));
      row(x, y0 + 194, 'bounties', `${up(T.bounty)} CC`, '#ffd700');
    }
    // 2. THE COMBOS
    x = card(1, 'COMBOS', '#ff3048');
    const combos = Object.entries(T.combos ?? {}).sort((a, b) => b[1] - a[1]);
    const total = combos.reduce((a, c) => a + c[1], 0);
    row(x, y0 + 66, 'combos landed', up(total), '#ffd0d0');
    const hot = (k) => /MASSACRE|TRIPLE/.test(k) ? '#ff5a6a' : /OVERKILL/.test(k) ? '#ffa040' : '#9fd8ff';
    list(x, y0 + 100, combos.map(([k, n]) => [k, hot(k), `×${n}`]), 14, 'none this time');
    // 3. THE JOBS
    x = card(2, 'JOBS', '#4db8ff');
    const jobs = T.jobs ?? [];
    const done = jobs.filter(j => j.state === 'delivered'), failed = jobs.filter(j => j.state === 'failed');
    row(x, y0 + 66, 'delivered', `${done.length} / ${jobs.length}`, done.length === jobs.length && jobs.length ? '#1aff8c' : '#e8f0ff');
    list(x, y0 + 100, [
      ...done.map(j => [`✓ ${j.client}`, '#5dff9e', `${j.pay} CC`]),
      ...failed.map(j => [`✗ ${j.client}`, '#ff6a6a', j.why ? String(j.why).slice(0, 14) : 'failed']),
    ], 14, 'no jobs taken');
    // 4. THE CREW
    x = card(3, 'CREW', '#1aff8c');
    row(x, y0 + 66, 'XP earned', `+${up(T.xp)}`, '#1aff8c');
    if (T.best) { ctx.textAlign = 'left'; ctx.fillStyle = '#7f93ad'; ctx.font = F(12);
      ctx.fillText(`best: ${T.best.name} +${T.best.xp}`, x + 16, y0 + 90); }
    row(x, y0 + 122, 'rescued', up(T.rescued), '#9fd8ff');
    if (won) row(x, y0 + 154, 'came home', up(T.crewHome));
    /* each name once (update216, jj's review: "FALLEN 3 — Cora, Dune, Dune"): a man who died aboard
       before she went down is on the list already — not again "with the ship" */
    const dead = [...new Set(T.fallen ?? [])];
    const fallen = [...dead.map(n => [`✝ ${n}`, '#ff6a6a', null]),
                    ...[...new Set(T.lostWith ?? [])].filter(n => !dead.includes(n)).map(n => [`✝ ${n} — with the ship`, '#ff6a6a', null])];
    ctx.textAlign = 'left'; ctx.fillStyle = '#ff6a6a'; ctx.font = F(13, true);
    ctx.fillText(`FALLEN  ${fallen.length}`, x + 16, y0 + 196);
    list(x, y0 + 220, fallen, 8, 'nobody — all came back');

    /* THE SCORE (update253): the total counting up, its grade, and the biggest parts of it */
    const S = T.score ?? (typeof RunTally !== 'undefined' && RunTally.score ? RunTally.score(T) : null);
    if (S) {
      const gy = y0 + ch + 34, gc = { S: '#ffd700', A: '#1aff8c', B: '#4db8ff', C: '#c8d8f0', D: '#ff7a6a' }[S.grade] ?? '#c8d8f0';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8ba0b8'; ctx.font = F(13); ctx.fillText('SCORE', cx - 150, gy);
      ctx.fillStyle = '#ffffff'; ctx.font = '30px Orbitron, monospace'; ctx.fillText(up(S.total).toLocaleString('en'), cx - 30, gy + 4);
      ctx.fillStyle = gc; ctx.font = '34px Orbitron, monospace'; ctx.fillText(S.grade, cx + 120, gy + 6);
      ctx.font = F(10); ctx.fillStyle = gc; ctx.fillText('GRADE', cx + 120, gy + 20);
      const top = S.parts.slice().sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6)
        .map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join('   ·   ');
      ctx.fillStyle = '#5f7893'; ctx.font = F(11); ctx.fillText(top, cx, gy + 40);
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#4a6080'; ctx.font = F(12);
    ctx.fillText('Press [ENTER] to continue', cx, y0 + ch + (S ? 100 : 40));
    /* A MOTTO UNDER IT ALL (update294) — won or lost, the world has a word for it (`T.motto`, rolled at close). */
    if (T.motto?.text) {
      const a = Math.min(1, Math.max(0, (t - 1.2) / 0.8));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#8fa0b4'; ctx.font = F(13);
      ctx.fillText(`\u201C${T.motto.text}\u201D`, cx, H - 40);
      if (T.motto.by) { ctx.fillStyle = '#5f7893'; ctx.font = F(11); ctx.fillText(`\u2014 ${T.motto.by}`, cx, H - 22); }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* ── Weapon stat icons ────────────────────────────────────
     ONE definition, TWO renderers.

     The station shop is DOM and the base armoury is canvas, so the same
     little DMG/CHARGE/POWER pictograms had to exist twice. Rather than
     draw them twice and let them drift apart, each icon is a tiny list
     of primitives in a 0..10 box, and there is one interpreter per
     surface. Change the shape once and both surfaces move together. */

  const STAT_ICONS = {
    /* A CUT CRYSTAL OF ORE (update58) — the mineral readout needed a
       pictogram of its own, and this set is where the game's pictograms
       live. Not a canister (that is He2, the fuel) and not a crate: a
       rough hexagonal stone with a facet, so it reads as something dug
       up rather than something poured. */
    ore: [['poly', [5,0, 9.4,3, 8,8.6, 2,8.6, 0.6,3], true],
          ['line', 5, 0, 5, 8.6], ['line', 0.6, 3, 9.4, 3]],
    /* He-3, THE ISOTOPE (update130, jj: "ikony He3 i jedzenia do
       zmiany"). The cut stone read as a gem. Helium-3 is a NUCLEUS —
       two protons and a neutron — so: three balls in a ring of orbit,
       which nothing else in this set looks like. */
    he3: [['circle', 5, 5, 4.6, false],
          ['circle', 5, 2.9, 1.1, true], ['circle', 3.1, 6.2, 1.1, true],
          ['circle', 6.9, 6.2, 1.1, true]],
    /* A RATION TIN (update130). The mess tin is the crewman's "eating"
       mark over his head; the stock in the hold is a sealed can with a
       pull-tab and a label band, so the two never read as one thing. */
    ration: [['rect', 1.6, 2.4, 6.8, 7, false],
             ['line', 1.6, 4.6, 8.4, 4.6], ['line', 1.6, 7.2, 8.4, 7.2],
             ['line', 3.4, 2.4, 3.4, 0.8], ['line', 3.4, 0.8, 6.2, 0.8]],
    // A fuel canister with its handle and spout (update130), for He2.
    fuel: [['rect', 1.4, 2.6, 7.2, 7, false],
           ['line', 3.2, 2.6, 3.2, 0.8], ['line', 3.2, 0.8, 6, 0.8],
           ['line', 6.8, 2.6, 8.6, 0.8], ['line', 2.8, 4.6, 7.2, 8.4]],
    // A credit chip (update130): a coin with a bar through it.
    credits: [['circle', 5, 5, 4.4, false], ['line', 5, 1.8, 5, 8.2],
              ['line', 3.4, 3.6, 6.6, 3.6], ['line', 3.4, 6.4, 6.6, 6.4]],
    /* ── A SIGN FOR EACH CORPORATION (update133; brief §2.4, jj: "zrób
       to") ── The six colours ran into each other, and do not exist at
       all for a colour-blind player. Each house gets a SHAPE as unlike
       the others as ten pixels allow: a ring, a chevron, two bars, three
       dots. Drawn on every portrait, in the corporation's colour. */
    /* SIGNS THAT SAY THE NAME (update138, jj: "ikonki korporacji powinny
       być lepsze, aby się kojarzyły"). Aquarius — a drop of water; Pegasus
       — a wing; Terra — ⊕, the old sign for the Earth; Phoenix — a flame. */
    corp_aquarius: [['poly', [5,0.4, 7.4,4, 8.4,6.2, 7.6,8.4, 5,9.6, 2.4,8.4, 1.6,6.2, 2.6,4], true]],
    corp_pegasus:  [['poly', [0.6,8.6, 2,4.6, 4.6,1.8, 9.4,0.6, 7.8,2.8, 9.4,3.2, 7.4,5, 8.8,5.6, 5.8,7.4, 3,8], true]],
    corp_terra:    [['circle', 5, 5, 4.1, false], ['line', 5, 0.9, 5, 9.1], ['line', 0.9, 5, 9.1, 5]],
    corp_phoenix:  [['poly', [5,0.2, 6.6,2.8, 8.2,5.2, 8.4,7.2, 6.8,9.4, 5,9.8, 3.2,9.4, 1.6,7.2, 1.8,5, 3.2,6.6, 3.6,4, 4.4,2.6], true]],
    // A shell bursting on impact.
    dmg: [['poly', [5,0, 6.4,3.6, 10,5, 6.4,6.4, 5,10, 3.6,6.4, 0,5, 3.6,3.6], true]],
    // A stopwatch: dial plus a hand pointing at one o'clock.
    charge: [['circle', 5, 5.4, 4.2, false],
             ['line', 5, 5.4, 5, 2.4], ['line', 5, 5.4, 7.2, 6.4],
             ['line', 3.6, 0.4, 6.4, 0.4]],
    // The mains bolt, the same shape the ⚡ chip always meant.
    power: [['poly', [5.8,0, 1.6,5.6, 4.4,5.6, 3.8,10, 8.4,4.2, 5.4,4.2], true]],
    // Rounds in flight — three tracers, biggest in front.
    shots: [['poly', [10,5, 6.6,3.2, 6.6,6.8], true],
            ['line', 4.6, 5, 1.6, 5], ['line', 3.0, 2.6, 0.6, 2.6],
            ['line', 3.0, 7.4, 0.6, 7.4]],
    // A warhead: cone, body, fins.
    ammo: [['poly', [10,5, 6.4,2.4, 6.4,7.6], true],
           ['rect', 2.2, 3.4, 4.4, 3.2, true],
           ['poly', [2.2,3.4, 0.2,1.4, 0.2,4.0, 2.2,4.0], true],
           ['poly', [2.2,6.6, 0.2,8.6, 0.2,6.0, 2.2,6.0], true]],
    // A shield: flat top, pointed foot.
    shield: [['poly', [5,0.2, 9.4,2.0, 9.4,5.4, 5,9.8, 0.6,5.4, 0.6,2.0], false]],
    // Hull plating: a riveted plate.
    hull: [['rect', 0.6, 1.6, 8.8, 6.8, false],
           ['circle', 2.4, 5, 0.7, true], ['circle', 7.6, 5, 0.7, true]],

    /* ══ WHAT IS HAPPENING TO A CREWMAN (update80) ══════════════
     *
     * These used to exist TWICE, in two languages, in two files. Over
     * a man's head on the deck `crew.js` drew a mess tin out of an
     * ellipse and two lines, and an air bottle out of a rect and a
     * fill; in his row on the roster `renderer.js` printed the text
     * characters `▼` and a biohazard glyph. Two pictures of one fact,
     * and every future change to either meant remembering the other.
     *
     * The player asked for exactly this: "uzyj tych samych co sa nad
     * zalogantami w statku, ta sama ikonka glodu i brak powietrza".
     * One set, drawn by one function, called from both places — and
     * this set already had a canvas renderer AND an SVG renderer, so
     * the shop gets them for free too.
     *
     * Everything is on the same 10 x 10 grid as the rest of the file.
     */
    /* THE FOOD TUBE (update272, jj 28.11: „ikonka z tubek dobra jako ikona jedzenia i głodu"): the cap, the shoulders,
       the body, the crimped end — an EMPTY outline is hunger, a FULL one is eating. */
    hunger: [['rect', 3.8, 0.3, 2.4, 1.5, false],
             ['poly', [3.4, 1.9, 6.6, 1.9, 7.4, 3, 7, 8.6, 3, 8.6, 2.6, 3], false],
             ['line', 2.8, 9.5, 7.2, 9.5]],
    eating: [['rect', 3.8, 0.3, 2.4, 1.5, true],
             ['poly', [3.4, 1.9, 6.6, 1.9, 7.4, 3, 7, 8.6, 3, 8.6, 2.6, 3], true],
             ['line', 2.8, 9.5, 7.2, 9.5]],
    // A suit bottle with its last inch of air at the bottom.
    air: [['rect', 3, 2.2, 4, 7.2, false],
          ['line', 3.8, 1.2, 6.2, 1.2], ['line', 5, 1.2, 5, 2.2],
          ['rect', 3.6, 7, 2.8, 2, true]],
    /* A HAMMER, not a spanner. The spanner's open jaw came out of the
       icon sheet as a lollipop — a jaw is a shape you cannot draw in
       four units. A solid head on a diagonal handle is the one
       silhouette in this set that is a block on a bar. */
    repair: [['rect', 0.8, 0.8, 5.4, 2.8, true],
             ['line', 3.2, 3.6, 8.8, 9.4]],
    /* A flame with a lick. The first version was a symmetric teardrop
       and the screenshot showed it reading as an orange DIAMOND —
       symmetry is what kills a flame at 14px. This one leans and has
       a notch out of one side, which is what the eye looks for. */
    fire: [['poly', [5.4, 0.2, 6.6, 3.0, 8.2, 4.4, 8.4, 7.0, 6.2, 9.4,
                     3.2, 9.4, 1.6, 7.2, 2.4, 4.6, 4.0, 5.8, 3.6, 2.6], true]],
    /* A CRACK THROUGH THE PLATING. A filled blob inside a frame read
       as "a box with something in it" on the icon sheet, which is the
       opposite of a hole. A zigzag splitting the plate is damage and
       reads as nothing else. */
    breach: [['rect', 0.6, 1.6, 8.8, 6.8, false],
             ['poly', [4.4, 1.6, 5.8, 3.6, 3.8, 5.0, 6.0, 6.4, 4.6, 8.4], false]],
    /* TWO SIDES MEETING. Crossed blades came out of the screenshot as
       a plain red X — which every interface in the world reads as
       "cancel", and it was the loudest thing on the panel because an
       X fills its whole box corner to corner. Two arrowheads closing
       on each other say "clash" and say nothing else. */
    fight: [['poly', [0.6, 1.4, 4.3, 5, 0.6, 8.6], true],
            ['poly', [9.4, 1.4, 5.7, 5, 9.4, 8.6], true]],
    /* A VIRION: solid core, eight spikes. The first try was a trefoil
       of three buds round a ring and the screenshot showed it reading
       as a little stick figure — three big circles at 14px merge into
       limbs. A filled core with radial spikes survives the size,
       because none of it has to be told apart from the rest of it. */
    plague: [['circle', 5, 5, 2.5, true],
             ['line', 5, 2.5, 5, 0.4], ['line', 5, 7.5, 5, 9.6],
             ['line', 2.5, 5, 0.4, 5], ['line', 7.5, 5, 9.6, 5],
             ['line', 3.2, 3.2, 1.7, 1.7], ['line', 6.8, 6.8, 8.3, 8.3],
             ['line', 6.8, 3.2, 8.3, 1.7], ['line', 3.2, 6.8, 1.7, 8.3]],
    // A medical cross — aid given, or aid needed.
    medical: [['rect', 4, 0.8, 2, 8.4, true], ['rect', 0.8, 4, 8.4, 2, true]],
    // A snowflake: every clock stopped.
    frozen: [['line', 5, 0.4, 5, 9.6], ['line', 1, 2.7, 9, 7.3],
             ['line', 1, 7.3, 9, 2.7],
             ['line', 5, 0.4, 3.4, 2], ['line', 5, 0.4, 6.6, 2]],
    // A chevron: he is not on this hull.
    away: [['poly', [2.6, 0.8, 7.4, 5, 2.6, 9.2], false],
           ['line', 6.2, 0.8, 9.4, 5], ['line', 6.2, 9.2, 9.4, 5]],

    /* ── THREE SKILLS THAT HAD NO PICTURE (update96) ─────────
       Five of the eight skills already had one here (repair, fire,
       breach, shield, fight). These are the other three, and two of
       them are the pair a player confuses — PILOTING vs ENGINES — so
       they are as unlike in silhouette as ten pixels allow: a round
       yoke you hold, against a nozzle with fire coming out of it. */
    // A control yoke: the wheel, its spokes and the column under it.
    sk_pilot: [['circle', 5, 4.4, 3.8, false],
               ['line', 1.2, 4.4, 8.8, 4.4], ['line', 5, 4.4, 5, 9.6]],
    // A gunsight: ring, four ticks, a dot.
    sk_gun: [['circle', 5, 5, 3.4, false], ['circle', 5, 5, 0.9, true],
             ['line', 5, 0.2, 5, 2.2], ['line', 5, 7.8, 5, 9.8],
             ['line', 0.2, 5, 2.2, 5], ['line', 7.8, 5, 9.8, 5]],
    // A drive nozzle, wide end out, and the exhaust behind it.
    sk_engine: [['poly', [0.4, 2.6, 5.2, 3.8, 5.2, 6.2, 0.4, 7.4], true],
                ['line', 6.4, 5, 9.8, 5], ['line', 6.6, 3.2, 9.2, 2.2],
                ['line', 6.6, 6.8, 9.2, 7.8]],
    /* AN ANVIL (update230): CRAFTING took the row the old breach skill had, and its
       icon cannot be another hammer — `repair` is already a hammer, and two hammers
       on one sheet are one skill drawn twice. An anvil is a block with a horn, which
       survives ten pixels and means "things are made here", not "things are fixed". */
    sk_craft: [['poly', [0.6, 2.6, 9.4, 2.6, 8.0, 4.6, 2.0, 4.6], true],
               ['rect', 4.0, 4.6, 2.0, 2.6, true],
               ['rect', 2.2, 7.2, 5.6, 1.8, true]],
  };

  /** A corporation's sign on a small dark plate (update133). Nothing for
   *  an animal or a race with no sign. Returns true if it drew. */
  /** A robot's cell (update291): a battery 10×7 at (x, y), filled with its energy — yellow, amber when low, red empty. */
  function drawRobotCell(ctx, c, x, y) {
    const e = (typeof Robots !== 'undefined' && Robots.energyFrac) ? Robots.energyFrac(c) : 1;
    ctx.save();
    ctx.strokeStyle = c.dead ? '#4a5262' : '#9fb4d0'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, 9, 6);
    ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(x + 10, y + 2, 1.5, 3);
    ctx.fillStyle = c.dead ? '#2a303a' : e < 0.2 ? '#ff2d44' : e < 0.5 ? '#ffb020' : '#ffd84a';
    ctx.fillRect(x + 2, y + 2, Math.max(0, Math.round(6 * e)), 3);
    ctx.restore();
  }

  function drawCorpGlyph(ctx, rec, x, y, size) {
    const race = rec?.race;
    const key = race ? `corp_${race}` : null;
    if (!key || !STAT_ICONS[key]) return false;
    if (typeof UIKit !== 'undefined' && UIKit.SKIN?.on && UIKit.logo?.(ctx, race, x + size / 2, y + size / 2, size * 1.35)) { if (_hudIcons.length < 400) _hudIcons.push(key); return true; }      // the logo fills its place, no plate under it (update382)
    ctx.save();
    ctx.fillStyle = 'rgba(6,9,16,0.88)';
    ctx.beginPath(); ctx.roundRect(x, y, size, size, Math.max(1, size / 5)); ctx.fill();
    const col = (typeof crewColor === 'function') ? crewColor(rec) : '#c8d8f0';
    drawStatIcon(ctx, key, x + size * 0.12, y + size * 0.12, size * 0.76, col);
    ctx.restore();
    return true;
  }

  /** Which icon stands for which skill — one table (update96). */
  const SKILL_ICON = {
    piloting: 'sk_pilot', weapons: 'sk_gun', engines: 'sk_engine',
    repair: 'repair', firefight: 'fire', crafting: 'sk_craft',
    shields: 'shield', combat: 'fight',
  };
  /* THREE LETTERS THAT SAY IT (update141). The cards cut the names at
     five — "Repai", "Weapo", "Firef" — which reads as a typo. */
  const SKILL_SHORT = {
    piloting: 'PIL', weapons: 'WPN', engines: 'ENG', repair: 'REP',
    firefight: 'FIR', crafting: 'CRF', shields: 'SHD', combat: 'CMB',
  };
  function skillShort(k) { return SKILL_SHORT[k] ?? String(k).slice(0, 3).toUpperCase(); }

  /** Paint one stat icon onto a canvas, fitted into `size` pixels. */
  /* Which pictograms the HUD drew this frame (update130) — so a test can
     ask the plate whether it shows the isotope, not just whether the
     isotope exists. drawHUD empties it. */
  let _hudIcons = [];
  /** One line of rich text where a fillText stood (update283): `y` its baseline, as fillText's; `align` 'left'|'right'.
   *  The markup's icons drawn in (RichText), the rest in `col`. Without RichText — the plain text. Returns its width. */
  function _richLine(ctx, src, x, y, size, col, align = 'left') {
    if (typeof RichText === 'undefined' || !RichText.layout) {
      const plain = String(src).replace(/\{[a-z0-9]+:([^}]*)\}/g, '$1');
      ctx.save(); ctx.font = `${size}px Share Tech Mono, monospace`; ctx.fillStyle = col; ctx.textAlign = align;
      ctx.fillText(plain, x, y); const w = ctx.measureText(plain).width; ctx.restore(); return w;
    }
    const L = RichText.layout(ctx, src, 99999, { size, col });
    RichText.drawLayout(ctx, L, align === 'right' ? x - L.w : x, y - size);
    return L.w;
  }

  /* THE DRAWN ICON SET (update280, prompty v29): `art/stat_<kind>.png`, a white silhouette from GPT, recoloured in the
     colour of what it means (cached per colour). Without the picture — the suites, a page without art — the strokes. */
  const _statTint = new Map();
  function statArt(kind, col) {
    if (typeof Assets === 'undefined' || !Assets.source || Assets.source(`stat_${kind}`) !== 'file') return null;
    const id = `${kind}|${col}`;
    if (_statTint.has(id)) return _statTint.get(id);
    let c = null;
    try {
      const img = Assets.get(`stat_${kind}`);
      c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0);
    } catch (e) { c = null; }
    if (_statTint.size > 600) _statTint.clear();
    _statTint.set(id, c);
    return c;
  }
  /* GLYPHS THE ICON SET HAS NO FILE FOR YET (update288): drawn by the same code as STAT_ICONS, kept out of that set
     (the set is the thirty drawn files of v29). A `stat_<kind>.png` in art/ takes over the moment it is listed. */
  const GLYPHS = {
    /* MA'AT (update288, jj 2.12: karma becomes Ma'at — the weighing of a man's deeds): her FEATHER, the mark of the
       bar; the EYE of Horus at its Egyptian end (the dark side of the tablet wall); the STAR of Anu at its Sumerian end
       (the light side). */
    maat:  [['poly', [8.8,0.4, 9.4,2.2, 8,4.6, 5.6,7, 3,8.8, 2.4,7.8, 3.8,5.4, 6,3, 7.6,1.2], true],
            ['line', 1.2, 9.6, 8.6, 0.8]],
    egypt: [['poly', [0.4,4.6, 3,2.8, 6.2,2.6, 9.6,4.4, 6.4,6.4, 3,6.4], false],
            ['circle', 5, 4.5, 1.4, true], ['line', 1, 1.4, 9, 1.6],
            ['line', 4.6, 6.4, 3.8, 9.4], ['line', 6.8, 6.2, 8.8, 8.2], ['line', 8.8, 8.2, 7.6, 9.4]],
    sumer: [['poly', [5.0, 0.2, 5.73, 3.24, 8.39, 1.61, 6.76, 4.27, 9.8, 5.0, 6.76, 5.73, 8.39, 8.39, 5.73, 6.76, 5.0, 9.8, 4.27, 6.76, 1.61, 8.39, 3.24, 5.73, 0.2, 5.0, 3.24, 4.27, 1.61, 1.61, 4.27, 3.24], true]],
    /* THE COMMANDER'S ATTRIBUTES, THE ROBOT, THE FIGHTER, THE EJECTION (update291, jj 3.12: „atrybuty kapitana też info
       ikonek wszędzie powinny być"): kreski until GPT v31 sends stat_intelligence/leadership/endurance/robot/fighter/eject */
    intelligence: [['circle', 5, 4.6, 3.8, false], ['line', 5, 1, 5, 8.2], ['line', 2.2, 3.6, 4, 4.4], ['line', 7.8, 3.6, 6, 4.4],
                   ['line', 2.4, 6, 4, 5.8], ['line', 7.6, 6, 6, 5.8], ['line', 4, 8.6, 6, 8.6]],
    leadership:   [['poly', [1, 6.2, 2.2, 3, 5, 1.6, 8, 3, 9.2, 6.2], true], ['rect', 0.6, 6.2, 8.8, 1.4, true],
                   ['poly', [1.4, 7.6, 8.6, 7.6, 9.6, 9.2, 0.4, 9.2], false]],
    endurance:    [['poly', [1, 9.4, 1.4, 6, 3.4, 4.6, 5.4, 5.2, 6.4, 3.4, 5.6, 1.2, 7.6, 0.6, 9.4, 2.2, 9, 4.8, 7, 7.4, 4.4, 8.2, 3.6, 9.4], true]],
    robot:        [['rect', 1.4, 2.4, 7.2, 6.2, false], ['rect', 2.8, 4.2, 4.4, 1.6, true], ['line', 5, 2.4, 5, 0.6],
                   ['circle', 5, 0.6, 0.6, true], ['line', 3.2, 7.2, 6.8, 7.2]],
    fighter:      [['poly', [0.4, 4.4, 2, 3.2, 6.4, 3.2, 8, 3.8, 9.8, 5, 8, 6.2, 2, 6.2, 0.4, 5.6], true],
                   ['poly', [5.4, 3.2, 6.4, 1.8, 7.8, 1.8, 8.4, 3.6], true], ['poly', [0.6, 3.6, 1.4, 1.4, 2.6, 1.4, 3, 3.2], true]],
    eject:        [['rect', 3, 5.2, 4, 1.4, true], ['line', 3.4, 5.2, 3.4, 2], ['line', 3.4, 2, 6.4, 2],
                   ['line', 2.4, 7.8, 2.4, 9.8], ['line', 5, 7.8, 5, 9.8], ['line', 7.6, 7.8, 7.6, 9.8], ['poly', [5, 0, 6.6, 1.6, 3.4, 1.6], true]],
  };
  /* ── THE LUNAR CLOCK (update294) ──────────────────────────
   * DAY n under a small sun, NIGHT n under a crescent — read off Base.clock(). `o.sub` adds how long until it
   * turns („4 to night"); `o.align` left | right | center; returns the box it took. The HUD, the base and the
   * tests all draw it with this one function. */
  function lunarClockText(c) {
    if (!c) return null;
    const sub = c.night ? (c.toDay > 0 ? `${c.toDay} to dawn` : 'dawn next') : (c.toNight > 0 ? `${c.toNight} to night` : 'dusk');
    return { label: c.label, sub, col: c.night ? '#9fbcff' : '#ffd37a' };
  }
  function drawLunarClock(ctx, x, y, o = {}) {
    const c = (typeof Base !== 'undefined' && Base.clock) ? Base.clock() : null;
    const L = lunarClockText(c);
    if (!L) return null;
    const size = o.size ?? 12;
    ctx.save();
    ctx.font = `bold ${size}px Share Tech Mono, monospace`;
    const lw = ctx.measureText(L.label).width;
    ctx.font = `${size - 1}px Share Tech Mono, monospace`;
    const sw = o.sub ? ctx.measureText('  ' + L.sub).width : 0;
    const total = 18 + lw + sw;
    const x0 = o.align === 'right' ? x - total : o.align === 'center' ? x - total / 2 : x;
    const gx = x0 + 7, gy = y - size * 0.36;
    if (c.night) {                                   // a crescent: the lit side of a moon over the Moon
      ctx.fillStyle = L.col;
      ctx.beginPath();
      ctx.arc(gx, gy, 5, Math.PI * 0.35, Math.PI * 1.65, false);
      ctx.arc(gx + 2.6, gy - 0.6, 4.2, Math.PI * 1.45, Math.PI * 0.55, true);
      ctx.closePath(); ctx.fill();
    } else {                                         // a sun: a disc and eight short rays
      ctx.fillStyle = L.col; ctx.strokeStyle = L.col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(gx, gy, 3.2, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.beginPath(); ctx.moveTo(gx + Math.cos(a) * 4.6, gy + Math.sin(a) * 4.6); ctx.lineTo(gx + Math.cos(a) * 6.4, gy + Math.sin(a) * 6.4); ctx.stroke();
      }
    }
    ctx.textAlign = 'left';
    ctx.font = `bold ${size}px Share Tech Mono, monospace`; ctx.fillStyle = L.col;
    ctx.fillText(L.label, x0 + 16, y);
    if (o.sub) { ctx.font = `${size - 1}px Share Tech Mono, monospace`; ctx.fillStyle = '#7a90a8'; ctx.fillText('  ' + L.sub, x0 + 16 + lw, y); }
    ctx.restore();
    return { x: x0, y: y - size, w: total, h: size + 4, label: L.label, sub: L.sub, night: !!c.night };
  }

  function drawStatIcon(ctx, kind, x, y, size, col) {
    if (kind === 'spec') { drawSpecStar(ctx, x, y, size); return; }      // the specialist's star (update392)
    /* a house's mark: one picture everywhere (update381) */
    if (typeof UIKit !== 'undefined' && UIKit.SKIN?.on && UIKit.logo && String(kind).startsWith('corp_')) { if (_hudIcons.length < 400) _hudIcons.push(kind); UIKit.logo(ctx, kind.slice(5), x + size / 2, y + size / 2, size); return; }
    const art = statArt(kind, col);
    if (art) {
      if (_hudIcons.length < 400) _hudIcons.push(kind);
      const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
      ctx.drawImage(art, x, y, size, size);
      ctx.imageSmoothingEnabled = sm;
      return;
    }
    const ops = STAT_ICONS[kind] ?? GLYPHS[kind];
    if (!ops) return;
    if (_hudIcons.length < 400) _hudIcons.push(kind);
    const s = size / 10;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = col; ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1, size / 10);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ops.forEach(op => {
      const [kindOp] = op;
      if (kindOp === 'poly') {
        const [, pts, fill] = op;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 2) {
          const px = pts[i] * s, py = pts[i + 1] * s;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if (fill) ctx.fill(); else ctx.stroke();
      } else if (kindOp === 'circle') {
        const [, cxx, cyy, r, fill] = op;
        ctx.beginPath(); ctx.arc(cxx * s, cyy * s, r * s, 0, Math.PI * 2);
        if (fill) ctx.fill(); else ctx.stroke();
      } else if (kindOp === 'line') {
        const [, x1, y1, x2, y2] = op;
        ctx.beginPath(); ctx.moveTo(x1 * s, y1 * s); ctx.lineTo(x2 * s, y2 * s); ctx.stroke();
      } else if (kindOp === 'rect') {
        const [, rx, ry, rw, rh, fill] = op;
        if (fill) ctx.fillRect(rx * s, ry * s, rw * s, rh * s);
        else ctx.strokeRect(rx * s, ry * s, rw * s, rh * s);
      }
    });
    ctx.restore();
  }

  /* ══ MA'AT — THE WEIGHING (update288, jj 2.12: „karma powinna być paskiem… jak w Red Dead Redemption 2, żeby od razu
     było wiadomo, o co chodzi; samo słowo karma słabe — Egipt albo Sumer") ══ One bar from EGYPT (the dark side of the
     tablet wall: the Egyptian tablets work there) to SUMER (the light side: the Sumerian ones), cut where the wall's
     five columns are (Chips.wallColumn: 14 · 34 · 65 · 85); the part from the middle to where he stands is lit in that
     side's colour; her feather marks the place. `opts.from` — where it stood a moment ago: a ghost there and the lit
     part running from it (the HUD's slide when it moves). */
  const MAAT_SEGS = [[0, 14, '#a8262e'], [14, 34, '#d84a3a'], [34, 65, '#6a7488'], [65, 85, '#2a78c8'], [85, 100, '#4ab0ff']];   // update320: red evil, blue good
  const MAAT_EGYPT = '#ff5a4a', MAAT_SUMER = '#4ab0ff';   // update320 (jj 12.12): Egypt red, Sumer blue
  function maatCol(k) { const s = MAAT_SEGS.find(([a, b]) => k <= b) ?? MAAT_SEGS[4]; return s[2]; }
  /** What the weighing says of him, in a word (update288). */
  function maatWord(k) {
    return k <= 14 ? 'devoured by Ammit' : k <= 34 ? 'heavy heart' : k < 66 ? 'in balance' : k <= 85 ? 'light heart' : 'true of voice';
  }
  /** A small Ma'at scale (update291): the eye at the left end, the star at the right, the run from the middle to him and
   *  a white tick where he stands — `w` the bar between the two icons, the icons 7 px, `y` the top of the icons. */
  /* SUMER ON THE LEFT, EGYPT ON THE RIGHT (update318, jj 8.12) — as the tablet board has them: the scale is the line
     between the two, and Sumer's share is his Ma'at — the left of his tick in Sumer's colour, the right in Egypt's. */
  function drawMaatMini(ctx, x, y, w, karma) {
    const k = Utils.clamp(karma ?? 50, 0, 100), bx = x + 9, by = y + 2.5, h = 3, X = (v) => bx + w * v / 100;
    ctx.save();
    drawStatIcon(ctx, 'sumer', x, y, 7, MAAT_SUMER);
    drawStatIcon(ctx, 'egypt', bx + w + 2, y, 7, MAAT_EGYPT);
    ctx.fillStyle = 'rgba(7,9,18,0.92)'; ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
    const px = X(k);
    ctx.globalAlpha = 0.8; ctx.fillStyle = MAAT_SUMER; ctx.fillRect(bx, by, px - bx, h);
    ctx.fillStyle = MAAT_EGYPT; ctx.fillRect(px, by, bx + w - px, h); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff0c8'; ctx.fillRect(px - 0.5, by - 2, 1.5, h + 4);
    ctx.restore();
  }
  function drawMaatBar(ctx, x, y, w, karma, opts = {}) {
    const h = opts.h ?? 8, k = Utils.clamp(karma ?? 50, 0, 100), X = (v) => x + w * v / 100;
    ctx.save();
    ctx.fillStyle = 'rgba(7,9,18,0.92)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    const mid = X(50), px = X(k);
    /* Sumer's share on the left, Egypt's on the right (update318): the line between them is his Ma'at — as on his board */
    ctx.globalAlpha = 0.78; ctx.fillStyle = MAAT_SUMER; ctx.fillRect(x, y + 1, px - x, h - 2);
    ctx.fillStyle = MAAT_EGYPT; ctx.fillRect(px, y + 1, x + w - px, h - 2); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y + 1, w, 1);
    ctx.fillStyle = 'rgba(7,9,18,0.9)';
    MAAT_SEGS.slice(1).forEach(([a]) => ctx.fillRect(X(a) - 0.5, y, 1, h));    // where the wall steps a column
    ctx.fillStyle = '#c8d8f0'; ctx.fillRect(mid - 0.5, y - 3, 1, h + 6);    // the balance point
    if (opts.from != null && Math.abs(opts.from - k) > 0.5) {             // where he stood
      const gx = X(Utils.clamp(opts.from, 0, 100));
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#c8d8f0'; ctx.fillRect(gx - 1, y - 2, 2, h + 4); ctx.globalAlpha = 1;
    }
    /* the feather on the scale, over the bar, a pointer down to the place */
    const fs = Math.max(10, h + 6);
    ctx.fillStyle = '#fff0c8';
    ctx.beginPath(); ctx.moveTo(px, y + h); ctx.lineTo(px - 3, y - 2); ctx.lineTo(px + 3, y - 2); ctx.closePath(); ctx.fill();
    drawStatIcon(ctx, 'maat', px - fs / 2, y - fs - 1, fs, '#fff0c8');
    if (opts.ends) {
      drawStatIcon(ctx, 'sumer', x - 15, y + h / 2 - 6, 12, MAAT_SUMER);      // update318: Sumer left, Egypt right
      drawStatIcon(ctx, 'egypt', x + w + 4, y + h / 2 - 6, 12, MAAT_EGYPT);
      if (opts.labels) {
        ctx.font = '8px Share Tech Mono, monospace';
        ctx.fillStyle = MAAT_SUMER; ctx.textAlign = 'left'; ctx.fillText('SUMER', x, y + h + 10);
        ctx.fillStyle = MAAT_EGYPT; ctx.textAlign = 'right'; ctx.fillText('EGYPT', x + w, y + h + 10);
        ctx.textAlign = 'left';
      }
    }
    ctx.restore();
  }

  /* MA'AT LAID ALONG THE TABLET BOARD (update318, jj 8.12: „Sumer po lewej, Egipt po prawej, dobrze nakładać się na
     miejsce, gdzie są tablety — żeby było wiadomo, że to wspólna mechanika Ma'at"). Five pieces under the board's five
     columns, each one stretch of the weighing (MAAT_SEGS = Chips.wallColumn's 14 · 34 · 65 · 85), so his feather stands
     under the very column the wall is in: left of it Sumer's colour — where Sumerian tablets work — right of it Egypt's,
     the wall's own piece dark. `bx` the board's left edge, `y` the bar's top, `cell`/`gap` the board's. */
  function maatBoardX(bx, cell, gap, karma) {
    const k = Utils.clamp(karma ?? 50, 0, 100);
    const i = Math.max(0, MAAT_SEGS.findIndex(([a, b]) => k <= b));
    const [a, b] = MAAT_SEGS[i];
    const lo = i === 0 ? 0 : a + 0.5, t = b > lo ? (k - lo) / (b - lo) : 0.5;
    return { i, x: bx + i * (cell + gap) + cell * Utils.clamp(t, 0, 1) };
  }
  function drawMaatBoardBar(ctx, bx, y, cell, gap, karma, opts = {}) {
    const h = opts.h ?? 7, n = MAAT_SEGS.length, W = n * cell + (n - 1) * gap, k = Math.round(Utils.clamp(karma ?? 50, 0, 100));
    const F = maatBoardX(bx, cell, gap, k);
    ctx.save();
    ctx.fillStyle = 'rgba(7,9,18,0.92)'; ctx.fillRect(bx - 2, y - 2, W + 4, h + 4);
    for (let i = 0; i < n; i++) {
      const x = bx + i * (cell + gap);
      ctx.fillStyle = i < F.i ? MAAT_SUMER : i > F.i ? MAAT_EGYPT : '#4a3324';
      ctx.globalAlpha = i === F.i ? 1 : 0.75;
      ctx.fillRect(x, y, cell, h);
      if (i === F.i) {                                                    // the wall's piece: hatched, as on the board
        ctx.globalAlpha = 0.5; ctx.strokeStyle = 'rgba(255,150,90,0.6)'; ctx.lineWidth = 1;
        for (let q = -h; q < cell; q += 5) { ctx.beginPath(); ctx.moveTo(x + Math.max(0, q), y + h - Math.max(0, -q)); ctx.lineTo(x + Math.min(cell, q + h), y + Math.max(0, h - (Math.min(cell, q + h) - q))); ctx.stroke(); }
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(bx, y, W, 1);
    /* his feather, a pointer down to his place */
    const fs = Math.max(10, h + 6);
    ctx.fillStyle = '#fff0c8';
    ctx.beginPath(); ctx.moveTo(F.x, y + h); ctx.lineTo(F.x - 3, y - 2); ctx.lineTo(F.x + 3, y - 2); ctx.closePath(); ctx.fill();
    drawStatIcon(ctx, 'maat', F.x - fs / 2, y - fs - 1, fs, '#fff0c8');
    drawStatIcon(ctx, 'sumer', bx - 15, y + h / 2 - 6, 12, MAAT_SUMER);
    drawStatIcon(ctx, 'egypt', bx + W + 4, y + h / 2 - 6, 12, MAAT_EGYPT);
    if (opts.labels) {
      ctx.font = '8px Share Tech Mono, monospace';
      ctx.fillStyle = MAAT_SUMER; ctx.textAlign = 'left'; ctx.fillText('SUMER', bx, y + h + 10);
      ctx.fillStyle = MAAT_EGYPT; ctx.textAlign = 'right'; ctx.fillText('EGYPT', bx + W, y + h + 10);
      ctx.fillStyle = '#fff0c8'; ctx.textAlign = 'center'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(`${k} / 100 · ${maatWord(k)}`, bx + W / 2, y + h + 22);
      ctx.textAlign = 'left';
    }
    ctx.restore();
    return F;
  }

  /** The SAME icon as inline SVG markup, for the DOM station shop. */
  function statIconSVG(kind, col, size = 10) {
    const ops = STAT_ICONS[kind];
    if (!ops) return '';
    const body = ops.map(op => {
      const [k] = op;
      if (k === 'poly') {
        const [, pts, fill] = op;
        const d = [];
        for (let i = 0; i < pts.length; i += 2) d.push(`${pts[i]},${pts[i + 1]}`);
        return `<polygon points="${d.join(' ')}" fill="${fill ? col : 'none'}"` +
               `${fill ? '' : ` stroke="${col}" stroke-width="1"`}/>`;
      }
      if (k === 'circle') {
        const [, cxx, cyy, r, fill] = op;
        return `<circle cx="${cxx}" cy="${cyy}" r="${r}" fill="${fill ? col : 'none'}"` +
               `${fill ? '' : ` stroke="${col}" stroke-width="1"`}/>`;
      }
      if (k === 'line') {
        const [, x1, y1, x2, y2] = op;
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" ` +
               `stroke-width="1" stroke-linecap="round"/>`;
      }
      const [, rx, ry, rw, rh, fill] = op;
      return `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" ` +
             `fill="${fill ? col : 'none'}"${fill ? '' : ` stroke="${col}" stroke-width="1"`}/>`;
    }).join('');
    return `<svg viewBox="0 0 10 10" width="${size}" height="${size}" ` +
           `style="vertical-align:-1px;flex:none">${body}</svg>`;
  }

  /* ══ RANK INSIGNIA (update96, jj's point 14) ════════════════
   *
   * The roster used to carry ONE star, in two colours, for twenty-five
   * ranks: nothing up to Corporal, silver to Lieutenant, gold from
   * Captain. Three looks for twenty-five steps, so a Sergeant and a
   * Lieutenant wore the same thing. Now every rank has its own mark,
   * drawn in code ("rysować w kodzie na razie"), in five families a
   * player learns once:
   *
   *     (redrawn in update125 — dots, bars and stars; see below)
   *
   * Each mark is a list of the same primitives the stat icons use, in a
   * 20x10 box (twice as wide as tall — four stars need the room), built
   * once below. The rank NUMBER still comes from `rankLevelOf` and
   * nothing else; this only decides what it looks like.
   */
  /* ══ THE LADDER, REDRAWN (update125, jj) ═══════════════════
   *
   * "1 ranga kropka, 2 — 2 kropki, 3 — 3, 4 — 4, 5 kreska pozioma, nad
   * nią kropka, i schemat się powtarza … do 2 lub 3 kresek max; rangi
   * lepsze zaczniemy od gwiazdek zamiast kropek, ten sam schemat;
   * zwykłe srebrne, a lepsze złote od gwiazdek."
   *
   *     0        Recruit        an empty tab
   *     1–4      silver         1–4 dots
   *     5–8      silver         a bar, 1–4 dots over it
   *     9–12     silver         two bars, 1–4 dots
   *     13–16    silver         three bars, 1–4 dots
   *     17–20    gold           1–4 stars
   *     21–24    gold           a bar, 1–4 stars over it
   *
   * Count the marks, count the bars: that is the whole of it. Same 20x10
   * box and op painter as before.
   */
  const INSIGNIA_TIERS = [
    { from: 0,  to: 16, key: 'silver', col: '#c8d0dc' },
    { from: 17, to: 25, key: 'gold',   col: '#ffd24a' },        // 25: a captain's alone (update317)
  ];
  function insigniaTier(level) {
    const l = Math.max(0, Math.min(25, Math.round(level ?? 0)));
    return INSIGNIA_TIERS.find(t => l >= t.from && l <= t.to);
  }
  /** How a rank is built: { marks: 1..4, bars: 0..3, star } — or null for the Recruit. */
  function insigniaParts(level) {
    const l = Math.max(0, Math.min(25, Math.round(level ?? 0)));       // 25 (update317): two bars under one star
    if (l === 0) return null;
    const star = l >= 17, n = star ? l - 17 : l - 1;
    return { marks: (n % 4) + 1, bars: Math.floor(n / 4), star };
  }

  const RANK_INSIGNIA = (() => {
    const star = (cx, cy, r) => {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
        pts.push(+(cx + Math.cos(a) * rr).toFixed(2), +(cy + Math.sin(a) * rr).toFixed(2));
      }
      return [['poly', pts, true]];
    };
    const L = [[['rect', 6, 3, 8, 4, false]]];                     // Recruit: a blank tab
    for (let l = 1; l <= 25; l++) {
      const { marks, bars, star: isStar } = insigniaParts(l);
      const ops = [];
      // the marks in a row along the top (centred in the box when there
      // are no bars), the bars under them, one below the other
      const BAR_H = 1.1, BAR_GAP = 0.7, BAR_TOP = 5.2;
      for (let k = 0; k < bars; k++) ops.push(['rect', 3, +(BAR_TOP + k * (BAR_H + BAR_GAP)).toFixed(2), 14, BAR_H, true]);
      const cy = bars ? (isStar ? 2.5 : 2.4) : 5;
      const r = isStar ? (bars ? 2.3 : 2.8) : (bars ? 1.6 : 1.9);
      const step = isStar ? 4.6 : 4.2, x0 = 10 - (marks - 1) * step / 2;
      for (let i = 0; i < marks; i++) {
        const x = +(x0 + i * step).toFixed(2);
        if (isStar) ops.push(...star(x, cy, r));
        else ops.push(['circle', x, cy, r, true]);
      }
      L[l] = ops;
    }
    return L;
  })();

  /** The same op painter the stat icons use, for a box `s` px per unit. */
  function _paintOps(ctx, ops, s) {
    ops.forEach(op => {
      const [k] = op;
      if (k === 'col') { ctx.fillStyle = op[1]; ctx.strokeStyle = op[1]; return; }
      if (k === 'poly') {
        const [, pts, fill] = op;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 2) {
          if (i === 0) ctx.moveTo(pts[i] * s, pts[i + 1] * s); else ctx.lineTo(pts[i] * s, pts[i + 1] * s);
        }
        ctx.closePath();
        if (fill) ctx.fill(); else ctx.stroke();
      } else if (k === 'circle') {
        const [, cx, cy, r, fill] = op;
        ctx.beginPath(); ctx.arc(cx * s, cy * s, r * s, 0, Math.PI * 2);
        if (fill) ctx.fill(); else ctx.stroke();
      } else if (k === 'line') {
        const [, x1, y1, x2, y2] = op;
        ctx.beginPath(); ctx.moveTo(x1 * s, y1 * s); ctx.lineTo(x2 * s, y2 * s); ctx.stroke();
      } else if (k === 'rect') {
        const [, rx, ry, rw, rh, fill] = op;
        if (fill) ctx.fillRect(rx * s, ry * s, rw * s, rh * s);
        else ctx.strokeRect(rx * s, ry * s, rw * s, rh * s);
      }
    });
  }

  /**
   * Paint a rank's insignia with its top-left at (x, y), `h` pixels
   * tall and twice that wide. Returns the width it took, so a caller
   * laying out a line can carry on after it.
   */
  function drawRankInsignia(ctx, level, x, y, h = 12) {
    const l = Math.max(0, Math.min(25, Math.round(level ?? 0)));     // a captain's 25 has its own (update317)
    const ops = RANK_INSIGNIA[l];
    const tier = insigniaTier(l);
    const s = h / 10;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = tier.col; ctx.strokeStyle = tier.col;
    ctx.lineWidth = Math.max(1, h / 8);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    _paintOps(ctx, ops, s);
    ctx.restore();
    return h * 2;
  }

  /** The skills a man has at 3/3 — what a specialisation IS. */
  function specialtiesOf(rec) {
    if (typeof Commander !== 'undefined' && Commander.masteredOf) return Commander.masteredOf(rec);
    const max = (typeof MAX_SKILL_LEVEL !== 'undefined') ? MAX_SKILL_LEVEL : 3;
    return Object.entries(rec?.skills || {}).filter(([, v]) => (v?.level ?? 0) >= max).map(([k]) => k);
  }

  /**
   * One icon per specialisation, each in its skill's colour, left to
   * right from (x, y). Returns the width it took (0 for none).
   */
  function drawSpecialties(ctx, rec, x, y, size = 10, gap = 3) {
    const keys = Array.isArray(rec) ? rec : specialtiesOf(rec);
    keys.forEach((k, i) => {
      const col = (typeof SKILL_DEFS !== 'undefined' && SKILL_DEFS[k]?.color) || '#c8d8f0';
      drawStatIcon(ctx, SKILL_ICON[k], x + i * (size + gap), y, size, col);
    });
    return keys.length ? keys.length * (size + gap) - gap : 0;
  }

  /* ══ THE SPECIALIST'S STAR (update392, jj 26.12: „jak jakiś załogant ma 3 paipy, powinno gdzieś obok być, że jest
     specjalistą … dodałbym ikonkę specjalności, żeby gracz wiedział, że ta umiejętność jest wymaksowana”) ══
     One sign wherever a skill's squares are shown: a faceted gold star between its name and its three full squares, and a
     thin gold line round the three. `on` false: the squares alone (the suites written before it). */
  const SPEC = { on: true, gold: '#ffd24a', STRIP: 11 };
  const skillMax = () => (typeof MAX_SKILL_LEVEL !== 'undefined') ? MAX_SKILL_LEVEL : 3;
  /** Is this skill at its top — a specialisation? */
  const isMaxed = (lv) => SPEC.on && (lv ?? 0) >= skillMax();
  function drawSpecStar(ctx, x, y, s, o = {}) {
    if (_hudIcons.length < 400) _hudIcons.push('spec');
    const cx = x + s / 2, cy = y + s / 2 + s * 0.03, R = s / 2, r = R * 0.46;
    const at = (i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; };
    const P = Array.from({ length: 10 }, (_, i) => at(i));
    const star = () => { ctx.beginPath(); P.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.closePath(); };
    ctx.save();
    ctx.lineJoin = 'round';
    if (o.glow !== false) { ctx.shadowColor = 'rgba(255,196,60,0.75)'; ctx.shadowBlur = s * 0.45; }
    star(); ctx.strokeStyle = '#3d2706'; ctx.lineWidth = Math.max(1, s * 0.13); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e9a92c'; ctx.fill();
    for (let i = 0; i < 10; i++) {                               // cut like a stone: every other facet in the light
      const a = P[i], b = P[(i + 1) % 10];
      ctx.fillStyle = i % 2 ? '#fff0b4' : i > 2 && i < 8 ? '#b9761a' : '#ffcf4d';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  /** The gold line round a full row of squares. */
  function drawSpecRing(ctx, x, y, w, h, a = 0.95) {
    ctx.save(); ctx.strokeStyle = `rgba(255,210,74,${a})`; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); ctx.restore();
  }

  /* WHAT HE CAN DO, IN ONE ROW (update154, jj: "w mess są ikonki umiejętności dla
     załogantów — wszędzie powinno być to info, loadout też, aby gracz widział
     umiejętności zanim da kogoś do statku, tak samo w liście na mapie kontraktów").
     Every skill he has at all, best first: the barracks' icon in the skill's colour
     and its level in pips. `skillStripKeys` is what fits in `maxW`; `drawSkillStrip`
     paints it from `x` (or ending at `x` with { right: true }) and returns its width. */
  const STRIP_ICON = 9, STRIP_STEP = 25;
  /* the cards go through the public name, so whoever wraps it (a test) sees every strip */
  const _skillStrip = (...a) => ((typeof Renderer !== 'undefined' && Renderer.drawSkillStrip) || drawSkillStrip)(...a);
  function skillStripKeys(rec, maxW = Infinity) {
    if (typeof SKILL_DEFS === 'undefined') return [];
    const order = Object.keys(SKILL_DEFS);
    const keys = order.filter(k => (rec?.skills?.[k]?.level ?? 0) > 0)
      .sort((a, b) => (rec.skills[b].level - rec.skills[a].level) || (order.indexOf(a) - order.indexOf(b)));
    return keys.slice(0, Math.max(0, Math.floor((maxW + 4) / STRIP_STEP)));
  }
  /** Is there room in `maxW` for a star after each full skill too? If not, the gold line round its ticks says it alone. */
  function _stripStars(rec, keys, maxW) {
    const n = keys.filter(k => isMaxed(rec.skills[k].level)).length;
    return n > 0 && keys.length * STRIP_STEP - 4 + n * SPEC.STRIP <= maxW;
  }
  /* where each skill was drawn this frame — a screen clears it, draws, and asks what is under the cursor (update210) */
  let _stripHits = [];
  function skillStripHits() { return _stripHits.slice(); }
  function clearSkillStripHits() { _stripHits = []; }
  function drawSkillStrip(ctx, rec, x, y, maxW, opts = {}) {
    const keys = skillStripKeys(rec, maxW);
    const max = skillMax(), stars = _stripStars(rec, keys, maxW);
    const wide = (k) => stars && isMaxed(rec.skills[k].level) ? SPEC.STRIP : 0;
    const w = keys.length ? keys.reduce((n, k) => n + STRIP_STEP + wide(k), -4) : 0;
    let bx = opts.right ? x - w : x;
    keys.forEach((k) => {
      const col = SKILL_DEFS[k]?.color ?? '#c8d8f0', lv = rec.skills[k].level, more = wide(k);
      if (_stripHits.length < 400) _stripHits.push({ rec, key: k, level: lv, x: bx, y: y - 1, w: STRIP_STEP - 2 + more, h: STRIP_ICON + 2 });   // for a hover (update210)
      if (SKILL_ICON[k] && STAT_ICONS[SKILL_ICON[k]]) drawStatIcon(ctx, SKILL_ICON[k], bx, y, STRIP_ICON, col);
      for (let l = 0; l < max; l++) { ctx.fillStyle = l < lv ? col : 'rgba(80,96,128,0.35)'; ctx.fillRect(bx + STRIP_ICON + 2 + l * 4, y + 1, 3, STRIP_ICON - 2); }
      if (isMaxed(lv)) {                                         // a specialist (update392): the three ticks in gold, the star after them
        drawSpecRing(ctx, bx + STRIP_ICON + 0.5, y - 0.5, max * 4 + 2, STRIP_ICON + 1, 0.85);
        if (more) drawSpecStar(ctx, bx + STRIP_ICON + 3 + max * 4, y - 0.5, STRIP_ICON + 1, { glow: false });
      }
      bx += STRIP_STEP + more;
    });
    return w;
  }

  /** "Sergeant (6) · specialist: Repair, Weapons" — the roster's tooltip. */
  function rankTip(rec) {
    if (rec?.isRobot) return 'A robot — no rank';                           // update285
    const lvl  = (typeof rankLevelOf !== 'undefined') ? rankLevelOf(rec) : 0;
    const name = (typeof rankName !== 'undefined') ? rankName(lvl) : `rank ${lvl}`;
    const spec = specialtiesOf(rec).map(k => (typeof SKILL_DEFS !== 'undefined' && SKILL_DEFS[k]?.label) || k);
    return `${name} (${lvl})` + (spec.length ? ` · specialist: ${spec.join(', ')}` : ' · no specialisation');
  }

  /* ══ ONE CREW CARD, ONE WEAPON CARD (update112) ═══════════════════════
   *
   * jj: "info załogantów — na mapie, w bazie, w mesie, przy dowódcy —
   * są różne, powinny być jednolite wszędzie; broń tak samo". Five
   * screens drew one man five ways (a colour square here, a helmet
   * there, the skills as words on one card and as pips on the next),
   * and a gun was a line of text in one place and a row of chips in
   * another. One drawer each now, in three sizes, and every screen
   * calls it:
   *
   *   CREW   portrait (his own sprite) · name · insignia · specialisations
   *          · corp · rank · HP boxes · status tags — always that order.
   *          A commander is the same card in gold with CMDR n.
   *   WEAPON icon · name · type · the armoury's stat chips · charge.
   *
   *   S — tight spaces (the combat roster, the deck, the weapon bar)
   *   M — lists with room (barracks, mess, rack, mounts, offers)
   *   L — the file (hover, dossier, loot detail)
   */
  /* The cards call the insignia, specialisation and pip drawers through
     the PUBLIC object, so whoever wraps them (the tests do) sees every
     card ask for them — the same door the screens used to open by hand. */
  let _pub = null;
  const _ins  = (...a) => (_pub?.drawRankInsignia ?? drawRankInsignia)(...a);
  const _spec = (...a) => (_pub?.drawSpecialties ?? drawSpecialties)(...a);
  const _pips = (...a) => (_pub?.drawPips ?? drawPips)(...a);
  const CARD_SIZES = {
    crew:   { S: { w: 196, h: 34, p: 26 }, M: { w: 300, h: 60, p: 48 }, L: { w: 340, h: 150, p: 64 } },
    weapon: { S: { w: 196, h: 38 },        M: { w: 300, h: 64 },        L: { w: 340, h: 132 } },
  };
  const CARD_GOLD = '#ffd060';

  /** His animation, for a live CrewMember or a saved record (cached by id). */
  const _portraitAnim = new Map();
  function _animOf(rec) {
    if (!rec) return null;
    if (rec.anim && typeof rec.anim.draw === 'function') return rec.anim;
    if (typeof CrewMember === 'undefined') return null;
    const key = `${rec.id ?? rec.name}|${rec.race ?? ''}|${rec.isPet ? 'p' : ''}`;
    if (_portraitAnim.has(key)) return _portraitAnim.get(key);
    let a = null;
    try { a = new CrewMember({ ...rec })?.anim ?? null; } catch (e) { a = null; }
    if (_portraitAnim.size > 96) _portraitAnim.clear();
    _portraitAnim.set(key, a);
    return a;
  }

  /** A framed portrait: his own sprite, nearest-neighbour, corp band under it. */
  function drawCrewPortrait(ctx, rec, x, y, s, frameCol = null, whole = false) {
    if (typeof Iso !== 'undefined' && Iso.on() && Iso.face(ctx, rec, x, y, s, frameCol)) return;      // the 3D fight: the face of the man on the deck (update398)
    ctx.save();
    const g = ctx.createLinearGradient ? ctx.createLinearGradient(x, y, x, y + s) : null;
    if (g) { g.addColorStop(0, '#16233a'); g.addColorStop(1, '#0a0f1c'); }
    ctx.fillStyle = g || '#101a2c';
    ctx.beginPath(); ctx.roundRect(x, y, s, s, Math.max(2, s / 12)); ctx.fill();
    ctx.fillStyle = (typeof crewColor === 'function') ? crewColor(rec) : '#4db8ff';
    ctx.fillRect(x + 2, y + s - 3, s - 4, 2);
    ctx.beginPath(); ctx.roundRect(x, y, s, s, Math.max(2, s / 12)); ctx.clip();
    /* HIS FACE (update124, jj: "różne twarze … tam, gdzie jest info o
       załogantach"): a man gets his portrait from crewart.js — the same
       face on every card and in the fight's crew list. A cat keeps her
       sprite. */
    const face = (typeof CrewArt !== 'undefined' && CrewArt.isPerson(rec)) ? CrewArt.portraitCanvas(rec) : null;
    const a = face ? null : _animOf(rec);
    if (face) {
      const sm = ctx.imageSmoothingEnabled;
      /* a layered face (96 px, update250) is a picture — smoothed; the pixel one stays sharp */
      const k = (face.width || 48) / 48;
      ctx.imageSmoothingEnabled = k > 1;
      /* Small (the fight's crew list is 20 px): just the face, so it
         still reads as somebody. The crop scales with the picture (update251, jj 21.11: „grafiki załogantów przy
         liście są za duże, nie widzę ich poprawnie" — the 48 px crop of a 96 px face was its top-left corner).
         `whole` (update391): the low row of the fight's list, 28 px, keeps his shoulders — his gun lies over one. */
      try {
        if (s < 32 && !whole) ctx.drawImage(face, 9 * k, 6 * k, 30 * k, 30 * k, x, y, s, s);
        else ctx.drawImage(face, x, y, s, s);
      } catch (e) { /* a picture never kills a screen */ }
      ctx.imageSmoothingEnabled = sm;
      ctx.fillStyle = (typeof crewColor === 'function') ? crewColor(rec) : '#4db8ff';
      ctx.fillRect(x + 2, y + s - 3, s - 4, 2);
    } else if (a) {
      const sm = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      try { a.draw(ctx, x + s / 2, y + s * 0.58, s * 1.25, s * 1.25); } catch (e) { /* a picture never kills a screen */ }
      ctx.imageSmoothingEnabled = sm;
    }
    ctx.restore();
    ctx.strokeStyle = frameCol || '#2a3d5c'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, s - 1, s - 1, Math.max(2, s / 12)); ctx.stroke();

  }

  const _hpCol = hpCol;                    // the base's cards too (update391)
  function _clipText(ctx, t, maxW) {
    t = String(t ?? '');
    if (!ctx.measureText || (ctx.measureText(t)?.width ?? 0) <= maxW) return t;
    while (t.length > 1 && (ctx.measureText(t + '…')?.width ?? 0) > maxW) t = t.slice(0, -1);
    return t + '…';
  }
  function _cardTag(ctx, x, y, s, col) {
    ctx.font = '8px Share Tech Mono, monospace';
    const w = (ctx.measureText?.(s)?.width ?? s.length * 5) + 8;
    ctx.fillStyle = col + '22';
    ctx.beginPath(); ctx.roundRect(x, y, w, 12, 3); ctx.fill();
    ctx.strokeStyle = col + '88'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, 11, 3); ctx.stroke();
    ctx.fillStyle = col; ctx.textAlign = 'left';
    ctx.fillText(s, x + 4, y + 9);
    return w;
  }

  /** The facts a crew card shows, read the same way for a live man, a
   *  barracks record and a commander. */
  function crewCardFacts(rec, commander = false) {
    const max = Math.max(1, Math.round(rec?.maxHp ?? 100));
    const hp  = Math.max(0, Math.round(rec?.hp ?? max));
    const lvl = commander ? Math.max(1, rec?.level ?? 1)
              : (typeof rankLevelOf === 'function' ? rankLevelOf(rec) : 0);
    const tags = [];
    if (rec?.dead) tags.push(['DEAD', '#98a0b8']);
    else if (hp / max <= 0.3) tags.push(['WOUNDED', '#ff2d44']);
    if (rec?.virus) tags.push(['VIRUS', DISEASE_COL.virus]);
    else if (rec?.infected) tags.push(['INFECTED', DISEASE_COL.plague]);
    return {
      name: rec?.name || 'Crew', hp, max, pct: hp / max, lvl,
      rank: rec?.isRobot ? 'ROBOT' : (typeof rankName === 'function') ? rankName(lvl) : '',   // no rank for a robot (update285)
      corp: (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[rec?.race]?.label) || rec?.race || '—',
      spec: commander ? (Array.isArray(rec?.specialties) ? rec.specialties : []) : specialtiesOf(rec || {}),
      tags,
    };
  }

  /**
   * THE crew card. `opts`:
   *   commander  gold, CMDR n, XP line (M)
   *   on         picked / aboard (green)     sel  selected (blue)
   *   w, h       override the size's box     reserve  px kept free on the right (buttons)
   *   task       a short word for S when he has no status tag
   *   tags       extra [text, colour] tags
   *   dim        greyed (away, dead)
   * Returns { w, h, textX } — textX is where the text column starts.
   */
  function drawCrewCard(ctx, rec, x, y, size = 'M', opts = {}) {
    const D = CARD_SIZES.crew[size] || CARD_SIZES.crew.M;
    const W = opts.w ?? D.w, H = opts.h ?? D.h;
    const P = Math.min(D.p, H - 8);
    const cmd = !!opts.commander;
    const F = crewCardFacts(rec, cmd);
    const frame = opts.frameCol ? opts.frameCol : opts.sel ? '#4db8ff' : cmd ? CARD_GOLD : opts.on ? '#1aff8c' : opts.away ? '#ff7c20' : '#22324f';
    ctx.save();
    ctx.globalAlpha = opts.dim ? 0.55 : 1;
    ctx.fillStyle = opts.fill ? opts.fill : opts.sel ? 'rgba(26,140,255,0.22)' : cmd ? 'rgba(40,32,10,0.88)'
                  : opts.on ? 'rgba(14,40,30,0.88)' : 'rgba(13,18,32,0.95)';
    ctx.beginPath(); ctx.roundRect(x, y, W, H, 5); ctx.fill();
    ctx.strokeStyle = frame; ctx.lineWidth = (opts.sel || cmd || opts.on || opts.away) ? 1.5 : 1;
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, W - 1, H - 1, 5); ctx.stroke();

    const pad = size === 'S' ? 3 : 4;
    drawCrewPortrait(ctx, rec, x + pad, y + pad, P, cmd ? CARD_GOLD : null);
    const tx = x + pad + P + (size === 'S' ? 5 : 10);
    const right = x + W - 6 - (opts.reserve ?? 0);
    const nameS = size === 'S' ? (W < 140 ? 10 : 12) : size === 'M' ? 13 : 15;
    const insH = size === 'S' ? 9 : 11;
    const nameY = y + (size === 'S' ? 12 : 18);
    ctx.textAlign = 'left';
    ctx.font = `${nameS}px Share Tech Mono, monospace`;
    ctx.fillStyle = rec?.dead ? '#7a8298' : cmd ? '#ffe9a8' : '#e2ecf8';
    // S cards narrower than a full row keep the insignia at the right edge.
    const tight = size === 'S' && W < 160;
    // his house's sign before the name (update133b — off the face)
    const gs = Math.round(nameS * 0.85);
    const gx = drawCorpGlyph(ctx, rec, tx, nameY - gs + 1, gs) ? gs + 4 : 0;
    ctx.font = `${nameS}px Share Tech Mono, monospace`;
    ctx.fillStyle = rec?.dead ? '#7a8298' : cmd ? '#ffe9a8' : '#e2ecf8';
    const nameMax = Math.max(20, (tight ? right - insH * 2 - 4 : right) - tx - gx - (cmd ? 50 : 0));
    const nm = _clipText(ctx, F.name, nameMax);
    ctx.fillText(nm, tx + gx, nameY);
    if (rec?.isRobot) {
      /* a robot wears no rank (update291, jj 3.12: „roboty nie mają odznaczeń") — the card drew it all the same */
    } else if (tight) {
      _ins(ctx, F.lvl, right - insH * 2, y + 3, insH);
    } else {
      // after the NAME, which starts after his house's sign (update141 — the
      // insignia used to sit on the last letters of the name)
      let mx = tx + gx + (ctx.measureText?.(nm)?.width ?? 40) + 6;
      const iy = nameY - insH + (size === 'S' ? 1 : 0);
      mx += _ins(ctx, F.lvl, mx, iy, insH) + 4;
      // The record itself for a crewman (whoever wraps the drawer reads
      // his specialisations off it); a commander carries them as a list.
      if (mx < right - insH) _spec(ctx, cmd ? F.spec : rec, mx, iy, insH, 2);
    }
    if (cmd) {
      const bw = 46, bx = right - bw;
      ctx.fillStyle = 'rgba(255,208,96,0.15)';
      ctx.beginPath(); ctx.roundRect(bx, y + 5, bw, 14, 3); ctx.fill();
      ctx.fillStyle = CARD_GOLD; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText(`CMDR ${F.lvl}`, bx + bw / 2, y + 15);
      ctx.textAlign = 'left';
    }
    const tags = [...(opts.tags || []), ...F.tags];
    if (size === 'S') {
      const py = y + H - 11;
      const pw = Math.min(64, right - tx);
      if (rec?.dead) { ctx.fillStyle = '#98a0b8'; ctx.font = 'bold 9px Share Tech Mono, monospace'; ctx.fillText('DEAD', tx, py + 6); }
      else _pips(ctx, tx, py, pw, 6, F.hp, F.max, _hpCol(F.pct));
      // his skills at the end of the HP row (update154), before any tag
      const sw = (opts.skillStrip && !tight) ? _skillStrip(ctx, rec, right, py - 2, right - (tx + pw + 8), { right: true }) : 0;
      const room = right - (sw ? sw + 8 : 0) - (tx + pw + 6);
      if (!tight && room >= 40) {
        if (tags.length && !rec?.dead) _cardTag(ctx, tx + pw + 6, py - 3, tags[0][0], tags[0][1]);
        else if (opts.task) { ctx.fillStyle = '#5f7893'; ctx.font = '9px Share Tech Mono, monospace'; ctx.fillText(_clipText(ctx, opts.task, room - 2), tx + pw + 8, py + 6); }
      }
    } else {
      /* THE SKILLS, on the right of an M card that asks for them
         (barracks, mess candidates): 3 columns of name + 3 boxes, the
         layout the barracks card always had. Text on the left is
         clipped against them. */
      let textRight = right;
      if (opts.skills && typeof SKILL_DEFS !== 'undefined') {
        const keys = Object.keys(SKILL_DEFS);
        const COLW = 50, sx0 = right - COLW * 3 + 4;
        textRight = sx0 - 8;
        keys.forEach((k, si) => {
          const lv = rec?.skills?.[k]?.level ?? 0;
          const row = si % 3, colI = Math.floor(si / 3);
          const bx = sx0 + colI * COLW, by = y + 12 + row * 16;
          // its icon and three letters (update141), then the boxes
          const ic = lv > 0 ? SKILL_DEFS[k].color : '#39445c';
          if (SKILL_ICON[k] && STAT_ICONS[SKILL_ICON[k]]) drawStatIcon(ctx, SKILL_ICON[k], bx, by, 8, ic);
          ctx.fillStyle = ic;
          ctx.font = '9px Share Tech Mono, monospace';
          ctx.fillText(skillShort(k), bx + 10, by + 8);
          for (let l = 0; l < (typeof MAX_SKILL_LEVEL !== 'undefined' ? MAX_SKILL_LEVEL : 3); l++) {
            ctx.fillStyle = l < lv ? SKILL_DEFS[k].color : '#1a2030';
            ctx.fillRect(bx + 29 + l * 6, by + 1, 5, 7);
          }
          if (isMaxed(lv)) drawSpecRing(ctx, bx + 27.5, by - 0.5, 20, 10);
        });
      }
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillStyle = '#7a90a8';
      // "Staff Sergeant · 8 · Pegasus": the rank by name and number, then the corp.
      // A `hint` (e.g. "click for file") sits right-aligned on the same line.
      let hintW = 0;
      if (opts.hint) {
        ctx.font = '9px Share Tech Mono, monospace';
        hintW = (ctx.measureText?.(opts.hint)?.width ?? 60) + 8;
        ctx.fillStyle = '#4a6080'; ctx.textAlign = 'right';
        ctx.fillText(opts.hint, textRight, y + 33);
        ctx.textAlign = 'left';
        ctx.font = '10px Share Tech Mono, monospace'; ctx.fillStyle = '#7a90a8';
      }
      /* the house is the sign before his name: when the line is short of
         room it goes first, before the rank is cut (update141) */
      /* HIS BUILD (update260): THIN or HEAVY after the house; the middle says nothing */
      const bld = (typeof CrewMember !== 'undefined' && CrewMember.buildOf && !rec?.isPet && !rec?.isRobot) ? CrewMember.buildOf(rec) : 'average';
      const fullRank = rec?.isRobot ? `ROBOT · ${F.corp}` : `${F.rank} · ${F.lvl} · ${F.corp}${bld !== 'average' ? ` · ${bld.toUpperCase()}` : ''}`;
      const rankLine = (ctx.measureText?.(fullRank)?.width ?? 0) <= textRight - tx - hintW ? fullRank : rec?.isRobot ? 'ROBOT' : `${F.rank} · ${F.lvl}`;
      const rk = _clipText(ctx, rankLine, textRight - tx - hintW);
      if (rk === rankLine || rk.length > 8) ctx.fillText(rk, tx, y + 33);      // never a stub — „Ma…” beside the hint (update391); his insignia says it
      ctx.fillStyle = '#5f7893'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText('HP', tx, y + 47);
      _pips(ctx, tx + 16, y + 40, 68, 7, F.hp, F.max, _hpCol(F.pct));
      ctx.fillStyle = _hpCol(F.pct); ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(rec?.dead ? 'DEAD' : `${F.hp}/${F.max}`, tx + 90, y + 47);
      /* STATUS TAGS: beside the HP when there is room, otherwise on the
         line under it (a card with skills, or a footer) — never dropped. */
      // his skills at the end of the HP row (update154), and the tags kept clear of them
      let stripW = 0;
      if (opts.skillStrip) stripW = _skillStrip(ctx, rec, textRight, y + 39, textRight - (tx + 132), { right: true });
      const tagRight = textRight - (stripW ? stripW + 8 : 0);
      const tagRowLow = (tx + 132 + 50 >= tagRight) || !!opts.footer;
      let gx = tagRowLow ? tx : tx + 132;
      const ty = tagRowLow ? y + H - 15 : y + 38;
      tags.forEach(([t, col]) => {
        if (gx + 30 >= (tagRowLow ? textRight : tagRight)) return;
        // A disease carries its glyph too — the mark the ship uses.
        if (t === 'VIRUS' || t === 'INFECTED') {
          ctx.fillStyle = col; ctx.font = '11px Share Tech Mono, monospace';
          ctx.fillText('☣', gx, ty + 10); gx += 12;
        }
        gx += _cardTag(ctx, gx, ty, t, col) + 4;
      });
      if (opts.footer) {
        ctx.fillStyle = opts.footerCol || '#4a6080'; ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(_clipText(ctx, opts.footer, textRight - gx), gx, y + H - 5);
      }
      if (cmd && size === 'M' && typeof Commander !== 'undefined' && Commander.xpToNext) {
        const need = Commander.xpToNext(rec) || 1;
        const maxL = Commander.MAX_LEVEL ?? 24;
        const frac = (rec.level ?? 1) >= maxL ? 1 : Utils.clamp((rec.xp || 0) / need, 0, 1);
        const bw = right - tx;
        ctx.fillStyle = '#1a1405'; ctx.fillRect(tx, y + H - 7, bw, 3);
        ctx.fillStyle = CARD_GOLD; ctx.fillRect(tx, y + H - 7, bw * frac, 3);
      }
    }
    if (size === 'L' && typeof SKILL_DEFS !== 'undefined') {
      Object.keys(SKILL_DEFS).forEach((k, i) => {
        const col = i % 3, row = Math.floor(i / 3);
        const sx = x + 10 + col * Math.floor((W - 20) / 3), sy = y + P + 16 + row * 18;
        const lv = rec?.skills?.[k]?.level ?? 0;
        ctx.fillStyle = lv ? SKILL_DEFS[k].color : '#4a5a74';
        ctx.font = '9px Share Tech Mono, monospace';
        ctx.fillText(SKILL_DEFS[k].label, sx, sy + 8);
        for (let d = 0; d < 3; d++) {
          ctx.fillStyle = d < lv ? SKILL_DEFS[k].color : 'rgba(74,96,128,0.3)';
          ctx.fillRect(sx + 66 + d * 9, sy, 7, 8);
        }
        if (isMaxed(lv)) { drawSpecStar(ctx, sx + 52, sy - 1, 11); drawSpecRing(ctx, sx + 64, sy - 2, 29, 12); }
      });
    }
    ctx.restore();
    return { w: W, h: H, textX: tx };
  }

  /** The armoury's stat chips, wrapping inside `w`, at most `maxRows` rows.
   *  Returns the height used. (Was BaseScreen._statChips — one drawer now.) */
  function drawWeaponChips(ctx, x, y, w, def, maxRows = 9, chipOpts = {}) {
    const chips = (typeof weaponStatChips === 'function') ? weaponStatChips(def, chipOpts) : [];
    if (!chips.length) return 0;
    const H = 14, PAD = 5, ICON = 9, GAP = 4, ROWGAP = 3;
    let cx = x, cy = y, used = H, rows = 1;
    for (const ch of chips) {
      ctx.font = '8px Share Tech Mono, monospace';
      const lw = ctx.measureText?.(ch.label)?.width ?? 20;
      ctx.font = '9px Share Tech Mono, monospace';
      const vw = ctx.measureText?.(ch.value)?.width ?? 10;
      const cw = PAD + lw + GAP + ICON + GAP + vw + PAD;
      if (cx > x && cx + cw > x + w) {
        if (rows >= maxRows) break;
        cx = x; cy += H + ROWGAP; used += H + ROWGAP; rows++;
      }
      ctx.fillStyle = ch.col + '14';
      ctx.beginPath(); ctx.roundRect(cx, cy, cw, H, 3); ctx.fill();
      ctx.strokeStyle = ch.col + '55'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(cx + 0.5, cy + 0.5, cw - 1, H - 1, 3); ctx.stroke();
      ctx.textAlign = 'left';
      ctx.globalAlpha = 0.7; ctx.fillStyle = ch.col; ctx.font = '8px Share Tech Mono, monospace';
      ctx.fillText(ch.label, cx + PAD, cy + H - 4);
      ctx.globalAlpha = 1;
      drawStatIcon(ctx, ch.icon, cx + PAD + lw + GAP, cy + (H - ICON) / 2, ICON, ch.col);
      ctx.fillStyle = ch.col; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(ch.value, cx + PAD + lw + GAP + ICON + GAP, cy + H - 4);
      cx += cw + GAP;
    }
    return used;
  }

  /** A weapon's colour, by its type — the rail on its card and its name. */
  const WEAPON_TYPE_COL = { laser: '#ff5566', missile: '#ffb347', ion: '#4db8ff', beam: '#ff7c20',
                            flak: '#c8d8f0', cannon: '#d0b080', torpedo: '#ffb347' };
  function weaponCol(key) {
    const def = (typeof WEAPON_DEFS !== 'undefined') ? WEAPON_DEFS[key] : null;
    // The gun's own colour — the one its icon and its shots are drawn in.
    try { const st = weaponStyle(key, def?.type || key); if (st?.col) return st.col; } catch (e) {}
    return WEAPON_TYPE_COL[def?.type] || '#c8d8f0';
  }

  /**
   * THE weapon card. `opts`:
   *   w            override width          on / sel   fitted / selected
   *   dim          unpowered or unusable   prefix     "1·" before the name (the bar's hotkey)
   *   charge       0..1 — S draws it as five boxes (the weapon bar's look)
   *   chargeText   right of the boxes (e.g. "5s")
   *   badge        small text bottom-right (e.g. "MOUNT 1", "on the rack")
   *   chipRows     M: how many chip rows (default 2)
   * Returns { w, h, textX }.
   */
  function drawWeaponCard(ctx, key, x, y, size = 'M', opts = {}) {
    const def = (typeof WEAPON_DEFS !== 'undefined') ? WEAPON_DEFS[key] : null;
    const D = CARD_SIZES.weapon[size] || CARD_SIZES.weapon.M;
    const W = opts.w ?? D.w, H = opts.h ?? D.h;
    const col = opts.dim ? '#5a6478' : weaponCol(key);
    ctx.save();
    ctx.fillStyle = opts.sel ? 'rgba(26,140,255,0.18)' : 'rgba(13,18,32,0.95)';
    ctx.beginPath(); ctx.roundRect(x, y, W, H, 5); ctx.fill();
    ctx.strokeStyle = opts.sel ? '#4db8ff' : opts.on ? col : '#22324f';
    ctx.lineWidth = (opts.on || opts.sel) ? 1.5 : 1;
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, W - 1, H - 1, 5); ctx.stroke();
    ctx.fillStyle = col; ctx.fillRect(x + 1, y + 6, 2, H - 12);
    const IW = size === 'S' ? 40 : size === 'M' ? 56 : 72, IH = size === 'S' ? 18 : size === 'M' ? 24 : 30;
    const iy = size === 'L' ? y + 10 : y + Math.max(opts.corner ? 18 : 0, (H - IH - 12) / 2);
    ctx.fillStyle = 'rgba(4,8,16,0.8)';
    ctx.beginPath(); ctx.roundRect(x + 8, iy, IW + 8, IH + 12, 4); ctx.fill();
    drawWeaponIcon(ctx, key, x + 12, iy + 6, IW, IH, { dim: !!opts.dim });
    const tx = x + IW + 26;
    const right = x + W - (opts.reserve ?? 0);
    if (opts.corner) {
      ctx.fillStyle = '#7a90a8'; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText(opts.corner, x + 10, y + 13);
    }
    const nameS = size === 'S' ? 11 : 13;
    ctx.textAlign = 'left';
    ctx.font = `${nameS}px Share Tech Mono, monospace`;
    ctx.fillStyle = col;
    const label = `${opts.prefix ?? ''}${def?.label ?? key}`;
    const typeTxt = def ? `${String(def.type).toUpperCase()}${def.shots > 1 ? ' · ' + def.shots + ' shots' : ''}` : '';
    ctx.font = '9px Share Tech Mono, monospace';
    const typeW = size === 'S' ? 0 : (ctx.measureText?.(typeTxt)?.width ?? 50) + 8;
    ctx.font = `${nameS}px Share Tech Mono, monospace`;
    ctx.fillText(_clipText(ctx, label, right - 10 - typeW - tx), tx, y + (size === 'S' ? 15 : 18));
    if (size === 'S') {
      const n = 5, frac = Utils.clamp(opts.charge ?? 1, 0, 1);
      const lit = Math.floor(frac * n + 1e-6);
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i < lit ? col : 'rgba(74,96,128,0.3)';
        ctx.fillRect(tx + i * 12, y + 23, 10, 7);
      }
      ctx.fillStyle = '#7a90a8'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(opts.chargeText ?? (def ? `⚡${def.powerCost}  ${def.chargeTime}s` : ''), tx + 64, y + 30);
    } else if (def) {
      ctx.fillStyle = '#5f7893'; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'right';
      ctx.fillText(typeTxt, right - 10, y + 18);
      ctx.textAlign = 'left';
      drawWeaponChips(ctx, tx, y + 26, right - tx - 10, def, size === 'M' ? (opts.chipRows ?? 2) : 9);
    }
    if (size === 'L' && def?.description) {
      ctx.font = '10px Share Tech Mono, monospace'; ctx.fillStyle = '#9fb4cc';
      const words = String(def.description).split(' ');
      let line = '', ly = y + 84;
      for (const wd of words) {
        const t = line ? line + ' ' + wd : wd;
        if ((ctx.measureText?.(t)?.width ?? 0) > W - 20 && line) { ctx.fillText(line, x + 10, ly); line = wd; ly += 13; }
        else line = t;
      }
      if (line) ctx.fillText(line, x + 10, ly);
    }
    if (opts.badge) {
      ctx.fillStyle = opts.badgeCol || '#5f7893'; ctx.font = '8px Share Tech Mono, monospace'; ctx.textAlign = 'right';
      ctx.fillText(opts.badge, x + W - 8, y + H - 6);
    }
    ctx.restore();
    return { w: W, h: H, textX: tx };
  }

  /** A pictogram for a cargo kind, centred at (cx, cy), `s` across. */
  /** A drawn item picture (update177) — art/<name>.png — fitted into the
   *  box, turned upright when the box is tall and the picture is wide (a
   *  1×2 He2 tank stands). False when the file is not there: the caller
   *  draws its pictogram as before. */
  const ITEM_ART_GIVE = 1.25;
  function drawItemArt(ctx, name, x, y, w, h, opts = {}) {
    if (typeof Assets === 'undefined' || !Assets.source || Assets.source(name) !== 'file') return false;
    const img = Assets.get(name);
    if (!img || !img.width || w <= 2 || h <= 2) return false;
    /* A LEVEL-I TABLET FILLS ITS CELL (update279, B17 — jj 30.11: „2 kratki tak jak polecasz" = option 2: one cell,
       a bigger, clearer picture). The tablet is drawn as a 2:1 bar for every level, so in its one square cell it was
       a strip a third of the cell high. In a square slot it shows its middle — the emblem — as big as the cell,
       framed in a dark line. */
    if (/^item_tablet_/.test(name) && Math.abs(w - h) <= Math.max(w, h) * 0.25 && img.width > img.height * 1.3) {
      const sq = img.height, sx = (img.width - sq) / 2, side = Math.min(w, h);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      if (opts.dim) ctx.globalAlpha *= 0.5;
      const x0 = Math.round(x + (w - side) / 2), y0 = Math.round(y + (h - side) / 2);
      ctx.beginPath(); ctx.roundRect?.(x0, y0, side, side, Math.max(2, side * 0.12)) ?? ctx.rect(x0, y0, side, side); ctx.save(); ctx.clip();
      ctx.drawImage(img, sx, 0, sq, sq, x0, y0, side, side);
      ctx.restore();
      ctx.strokeStyle = 'rgba(5,7,12,0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
      return true;
    }
    // a picture lying the other way to its cells is turned (update202: a tall
    // cooler crate packed on its side was a sliver in a wide slot)
    /* …AND ONE THAT IS NO BOX TURNS WITH ITS CELLS (update394, jj 27.12: „alien relic ma coś nie tak, bo inne przedmioty nachodzą
       na niego, chyba grafika i puste pole są odwrotnie”): `opts.rot`, quarter turns clockwise, as `rotateMask` turns them. The
       relic's picture stood as painted whichever way it was packed, and its empty corner was drawn over a neighbour. */
    const rot = opts.rot == null ? null : ((opts.rot % 4) + 4) % 4;
    const turn = rot != null ? rot % 2 === 1 : (h > w * 1.2 && img.width > img.height * 1.2) || (w > h * 1.2 && img.height > img.width * 1.2);
    const iw = turn ? img.height : img.width, ih = turn ? img.width : img.height;
    /* A LITTLE GIVE (update204, jj: "powinny być dobre te rysunki" — a wide
       tablet in a 3×2 slot was a strip across the middle): the picture fits
       its box, then stretches up to a quarter more along the short way. */
    const k = Math.min(w / iw, h / ih), give = ITEM_ART_GIVE;
    const dw = iw * Math.min(w / iw, k * give), dh = ih * Math.min(h / ih, k * give);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if (opts.dim) ctx.globalAlpha *= 0.5;
    ctx.translate(Math.round(x + w / 2), Math.round(y + h / 2));
    if (rot != null) ctx.rotate(rot * Math.PI / 2);
    else if (turn) ctx.rotate(-Math.PI / 2);
    const pw = turn ? dh : dw, ph = turn ? dw : dh;
    ctx.drawImage(img, -pw / 2, -ph / 2, pw, ph);
    if (opts.fill) _fillBox(ctx, opts.fill, opts.qty ?? 0, pw, ph);
    ctx.restore();
    return true;
  }
  /* PIECES IN THEIR NESTS (update212): one picture in each of the first `qty`
     nests of a case drawn pw×ph about the origin — the case's own turn already
     on the context, so a rack packed on end keeps its missiles in it. */
  function _fillBox(ctx, fill, qty, pw, ph) {
    const one = (Assets.source?.(fill.one) === 'file') ? Assets.get(fill.one) : null;
    if (!one || !one.width) return 0;
    const n = Math.max(0, Math.min(fill.nests.length, Math.floor(qty)));
    for (let i = 0; i < n; i++) {
      const [fx, fy, fw, fh] = fill.nests[i];
      const sw = fw * pw, sh = fh * ph, k = Math.min(sw / one.width, sh / one.height) * 0.94;
      const dw = one.width * k, dh = one.height * k;
      ctx.drawImage(one, -pw / 2 + (fx + fw / 2) * pw - dw / 2, -ph / 2 + (fy + fh / 2) * ph - dh / 2, dw, dh);
    }
    return n;
  }

  function drawCargoPict(ctx, kind, cx, cy, s, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.4;
    if (kind === 'fuel') {
      ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.roundRect(cx - s * 0.22, cy - s * 0.38, s * 0.44, s * 0.76, s * 0.12); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.roundRect(cx - s * 0.22, cy - s * 0.38, s * 0.44, s * 0.76, s * 0.12); ctx.stroke();
      ctx.fillRect(cx - s * 0.08, cy - s * 0.48, s * 0.16, s * 0.1);
    } else if (kind === 'missiles') {
      for (let i = -1; i <= 1; i++) {
        const ly = cy + i * s * 0.2;
        ctx.beginPath(); ctx.moveTo(cx - s * 0.4, ly); ctx.lineTo(cx + s * 0.28, ly); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + s * 0.28, ly - 3); ctx.lineTo(cx + s * 0.42, ly); ctx.lineTo(cx + s * 0.28, ly + 3); ctx.fill();
      }
    } else if (kind === 'heal') {
      ctx.fillRect(cx - s * 0.08, cy - s * 0.3, s * 0.16, s * 0.6);
      ctx.fillRect(cx - s * 0.3, cy - s * 0.08, s * 0.6, s * 0.16);
    } else if (kind === 'food') {                                    // the food tube (update272)
      ctx.strokeRect(cx - s * 0.07, cy - s * 0.42, s * 0.14, s * 0.1);
      ctx.beginPath(); ctx.moveTo(cx - s * 0.1, cy - s * 0.3); ctx.lineTo(cx + s * 0.1, cy - s * 0.3); ctx.lineTo(cx + s * 0.16, cy - s * 0.22);
      ctx.lineTo(cx + s * 0.14, cy + s * 0.34); ctx.lineTo(cx - s * 0.14, cy + s * 0.34); ctx.lineTo(cx - s * 0.16, cy - s * 0.22); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - s * 0.15, cy + s * 0.42); ctx.lineTo(cx + s * 0.15, cy + s * 0.42); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.roundRect(cx - s * 0.3, cy - s * 0.3, s * 0.6, s * 0.6, 3); ctx.stroke();
      ctx.globalAlpha = 0.4;
      ctx.beginPath(); ctx.moveTo(cx - s * 0.3, cy - s * 0.3); ctx.lineTo(cx + s * 0.3, cy + s * 0.3);
      ctx.moveTo(cx + s * 0.3, cy - s * 0.3); ctx.lineTo(cx - s * 0.3, cy + s * 0.3); ctx.stroke();
    }
    ctx.restore();
  }

  /* …and what the flight panels borrow (update395): the lists a click is looked up in, and a few hands of this file */
  const _flightHands = {
    zones: _powerClickZones, marks: _crewMarkZones, ranks: _rankZones, crewMarks, crewPips, rankTip, roomStatus: _roomStatus, sysLabel: _sysLabel,
    hunts: () => (typeof Save !== 'undefined' && Save.hunts ? Save.hunts().length : 0),
  };
  if (typeof FlightKit !== 'undefined') FlightKit.bind(_flightHands);

  // ── Public API ───────────────────────────────────────────

  return (_pub = {
    init, getCtx, getWidth, getHeight, screenInfo, LOGICAL, DESIGN,
    clear,
    drawBackground, STILL_SKY, drawSkyIn,
    drawNebula, drawAsteroidField,
    drawHUD, flightKit: _FK, flightHands: _flightHands, setReactorLayout, reactorLayout, reactorBarRect: () => _reactorBarRect, sysPanelRect, consoleBlock, weaponCards, foeStripRect: () => _foeStrip, FOE_CONSOLE, modulePip, chargeStrips: () => _chargeStrips.slice(), hudIcons: () => _hudIcons.slice(), ourPanelRect: () => _ourPanelRect, enemyPanelRect: () => _enemyPanelRect, enemyReactorBar: () => _enemyReactorBar, commanderStripRect, nodeCard: () => _nodeCard, skillShort, drawCommanderDossier, orderRects, commanderBarRects, drawTabletBook, drawChronicle, CHRON, chronPic, CHRON_PIC, moduleIconState, reactorPips, enemyStripBottom,
    DISEASE_COL,
    bodyMenuRects, drawBodyMenu, RADIAL, RADIAL_LOOK, setEvaCrew, BODY_MENU_W, BODY_MENU_DROP,
    drawPips, drawPipRow, crewPips, pipsLit, hpCol, PIP_HP,
    // ONE crew card, ONE weapon card (update112)
    CARD_SIZES, drawCrewCard, drawCrewPortrait, crewCardFacts, drawWeaponCard, drawWeaponChips,
    weaponCol, drawCargoPict, drawItemArt, _fillBox, skillStripHits, clearSkillStripHits,
    drawWantedPoster, POSTER, huntChipRects, huntStatus, drawHuntTip, jobChipRects, drawJobTip,
    crewRoster,
    getPowerClickZones, clearHudZones,
    crewRowRect, slabPlateRect, crewMarks, getCrewMarkZones, getRankZones, crewPanelX, leftColumnFloor, enemyHeatBar, CREW_LOOK, crewListRect, CONSOLE_LOOK, GUN_BAR, PIP_HP, weaponPlateRect, HUD_LOOK, topPlateRect, reportFaces: () => _reportFaces.slice(),
    rosterBox, scrollRoster,
    drawMainMenu, SKY_MOON, drawSkyMoon, drawMenuSky, drawSun, SUN, drawMenuPainted, MENU_LAYERS,
    drawMapScreen,
    drawCombatLayout,
    drawRetreatBar,
    drawEventPopup,
    drawOutcome, REPORT, reportBox: () => _reportBox,
    drawShipThumb, shipThumbArt, shipThumbRoof, repairFill, sabotageOf, sabotageFill, switchLamp, SWITCH_LAMP, systemGlyph, drawSystemIcon, statIcons, statIconCol, drawHullGlyph, orderPanelHeight, he2Litres, runGoalsRect, runGoalsBox,
    drawWeaponIcon, weaponIconURL, weaponColor, weaponStyleColor, weaponStyle,
    drawStatIcon, statIconSVG, STAT_ICONS, GLYPHS, drawCorpGlyph, drawRobotCell, drawMaatBar, drawMaatMini, drawMaatBoardBar, maatBoardX, maatWord, maatCol,
    drawLunarClock, lunarClockText,                 // update294
    RANK_INSIGNIA, INSIGNIA_TIERS, insigniaTier, insigniaParts, drawRankInsignia,
    SKILL_ICON, specialtiesOf, drawSpecialties, rankTip, drawSkillStrip, skillStripKeys, SPEC, isMaxed, drawSpecStar, drawSpecRing,
    onMenuButton,
    onEventChoice,
  });

})();

/* ══ THE JUMP, SHOWN (update118) ════════════════════════════════
 *
 * jj, 12.10: "jak w FTL — w bazie i przy skoku między punktami mapy
 * widać zamknięty kadłub; przekrój tylko w walce". Two little films,
 * both played over a world that is already where it is going:
 *
 *   jump     the map: your ship, closed, alone in the dark — the drive
 *            spools (a glow and a ring), she runs up on her nozzles,
 *            stretches into the stars and is a flash. The flash then
 *            fades off whatever is on the other side.
 *   arrive   a fight opens: you drop out of the jump on the left, he
 *            drops out with a flash on the right and brakes, and then
 *            both roofs come off and the cutaway is the fight.
 *
 * THE LOGIC NEVER WAITS FOR THE FILM. `_travelTo` and `_startCombat`
 * do everything they always did, at once; the film only HOLDS THE
 * CLOCK (game.js runs no state while one is playing) and draws. So a
 * skipped film, a disabled one and a finished one all leave exactly
 * the same game behind — and the tests that call those functions
 * directly see no difference at all.
 *
 * Off until the game boots (`Game.init` turns it on): the suites that
 * drive the engine without a browser get no films unless they ask.
 * ENTER skips whatever is left (the hint says so); a click, SPACE or
 * ESCAPE do too. The films can be switched off in OPTIONS (update122).
 */
const JumpScene = (() => {
  const OUT = { charge: 0.55, run: 0.45, stretch: 0.3, flash: 0.2 };
  const OUT_T  = OUT.charge + OUT.run + OUT.stretch + OUT.flash;   // 1.5
  const FADE_T = 0.3;                                               // the flash off the far side
  const ARR = { slide: 0.5, enemyAt: 0.3, enemySlide: 0.6, roofAt: 1.0, roof: 0.4 };
  const ARR_T = ARR.roofAt + ARR.roof;                              // 1.4
  const STILL_ROOF_AT = 0.45;                                       // nobody slides: just open her
  /* ENTER first (update122, jj: "zrób pominięcie na Enter"); a click,
     SPACE and ESC still skip as well (game.js _step). */
  const SKIP_HINT = 'ENTER — skip';

  let enabled = false;
  let cur = null;
  const queue = [];

  // A fixed field of stars, the same every jump: x, y in 0..1, depth z.
  const STARS = [];
  let seed = 1337;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 170; i++) STARS.push({ x: rnd(), y: rnd(), z: 0.25 + rnd() * 0.75 });

  const clamp01 = v => Math.max(0, Math.min(1, v));
  const easeOut = v => 1 - Math.pow(1 - clamp01(v), 3);

  function _push(s) {
    if (cur) queue.push(s); else cur = s;
  }

  /* A MOTTO BEFORE THE DRIVE SPOOLS (update294): a jump that carries one holds still for MOTTO_HOLD s first — the
     ship at rest among the stars and the line under her — then runs as always. Every phase is shifted by `hold`. */
  const MOTTO_HOLD = 3.5;
  /* …long enough to read (update303, jj 5.12: „te info przed walką, jak skoczę na mapie — za krótko, gracz nie zdąży
     przeczytać"): 2.4 s was too short for two lines. Now by its length — 1.5 s and a third of a second a word, the name
     under it counted, 3.5 s at least and 7 s at most. */
  const MOTTO_PER_WORD = 0.32, MOTTO_MAX = 7;
  const mottoHold = (m) => {
    const n = `${m?.text ?? ''} ${m?.by ?? ''}`.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(MOTTO_HOLD, Math.min(MOTTO_MAX, 1.5 + n * MOTTO_PER_WORD));
  };
  /* ══ FIRST THE JUMP, THEN WHAT WAITS THERE (update395, jj 27.12: „nieraz jest event, na mapie jest clear, ale my nie
     zrobiliśmy skoku, dopiero jak kliknę 2 raz — powinien być od razu skok, później event, nie event i skok”) ══ A second
     press skipped the whole film: a double click on a place, or a click while the ship stood still under her motto, and the
     event was up with no jump at all. Now she goes the moment the place is clicked; the motto is read IN the jump, in the
     stream of stars; the second press of a double click is no order; and a press later only hurries her — the stretch and
     the flash are always seen. */
  const FLOW = { on: true, GUARD: 0.6, EXIT: 0.2 };
  /** The map's jump. Returns true when a film was started. `o.motto`: { text, by } to show in it. */
  function jump(ship, o = {}) {
    if (!enabled || !ship) return false;
    const motto = o?.motto?.text ? o.motto : null, hold = motto ? mottoHold(motto) : 0, flow = FLOW.on;
    const exit = flow && hold ? FLOW.EXIT : 0;
    _push({ kind: 'jump', ship, t: 0, dur: OUT_T + FADE_T + hold + exit, hold, exit, motto, sound: false, flow });
    return true;
  }
  /** Where the film stops covering the screen. */
  const _coverEnd = (s) => OUT_T + (s.hold ?? 0) + (s.exit ?? 0);
  /** A press while a film runs: a jump is hurried, never cut (`key`: a key, not the mouse); an arrival opens at once. */
  function hurry(key = false) {
    const s = cur;
    if (!s) return false;
    if (s.kind !== 'jump' || !s.flow) { skip(); return true; }
    if (!key && s.t < FLOW.GUARD) return false;
    if (s.hold && s.t < OUT_T) { s.dur -= s.hold + s.exit; s.hold = 0; s.exit = 0; s.motto = null; }      // not in the stream yet: through it without the line
    else if (s.hold && s.t < OUT_T + s.hold) s.t = OUT_T + s.hold;                                         // out of the stream
    const go = OUT.charge + OUT.run;
    if (s.t < go) s.t = go;
    return true;
  }

  /** Whether a hull can be seen arriving: one that flies. A bunker, a
   *  mech on the ground or a station was there all along. */
  function flies(ship) {
    return !!ship && !ship.layout?.grounded && !ship.layout?.isStation;
  }

  /**
   * A fight opens. Both hulls are closed from this moment and open at
   * the end of the film; with films off they are simply open.
   */
  function arrive(player, enemy) {
    if (!enabled) {
      if (player) player.roofAlpha = 0;
      if (enemy)  enemy.roofAlpha  = 0;
      return false;
    }
    if (player) player.roofAlpha = 1;
    if (enemy)  enemy.roofAlpha  = 1;
    const enemySlides = flies(enemy);
    _push({ kind: 'arrive', player, enemy, t: 0, enemySlides, sound: false,
            roofAt: enemySlides ? ARR.roofAt : STILL_ROOF_AT,
            dur: (enemySlides ? ARR.roofAt : STILL_ROOF_AT) + ARR.roof });
    return true;
  }

  function _roofOf(s) {
    return 1 - clamp01((s.t - s.roofAt) / ARR.roof);
  }

  function _finish(s) {
    if (s.kind === 'arrive') {
      if (s.player) s.player.roofAlpha = 0;
      if (s.enemy)  s.enemy.roofAlpha  = 0;
    }
  }

  function update(dt) {
    if (!cur) return;
    if (!cur.sound && cur.t >= (cur.flow ? 0 : cur.hold ?? 0)) {              // the drive's sound when the drive starts (update294)
      cur.sound = true;
      try {
        if (cur.kind === 'jump') { Audio.sfx.ftlJump?.(); setTimeout(() => Audio.stinger('jump'), 1000); }   // the chord rides the tear (update172)
        else if (cur.enemySlides) setTimeout(() => Audio.sfx.ftlArrive?.(), ARR.enemyAt * 1000);
      } catch (e) { /* a film never needs its sound */ }
    }
    cur.t += dt;
    if (cur.kind === 'arrive') {
      const r = _roofOf(cur);
      if (cur.player) cur.player.roofAlpha = r;
      if (cur.enemy)  cur.enemy.roofAlpha  = r;
    }
    if (cur.t >= cur.dur) {
      _finish(cur);
      cur = queue.shift() ?? null;
      if (cur && cur.kind === 'arrive') {
        if (cur.player) cur.player.roofAlpha = 1;
        if (cur.enemy)  cur.enemy.roofAlpha  = 1;
      }
    }
  }

  /** Everything left, at once. */
  function skip() {
    while (cur) { _finish(cur); cur = queue.shift() ?? null; }
  }

  /** The film fills the screen (the jump before its flash fades). */
  function covers() { return !!cur && cur.kind === 'jump' && cur.t < _coverEnd(cur); }
  function active() { return !!cur; }

  /**
   * Where a hull is drawn while it arrives: an offset along x, a stretch
   * about its leading edge, and whether it is there yet.
   */
  function placement(ship) {
    const none = { dx: 0, sx: 1, ax: 0, visible: true };
    /* While the jump's flash fades off the fight, the fight is already
       at the first frame of its arrival — not two hulls parked in place
       that then jump back out to fly in. */
    const s = cur && cur.kind === 'jump' && queue[0]?.kind === 'arrive' ? { ...queue[0], t: 0 } : cur;
    if (!s || s.kind !== 'arrive' || !ship) return none;
    const b = ship.roomBounds();
    if (ship === s.player) {
      const e = easeOut(s.t / ARR.slide);
      return { dx: -(1 - e) * 260, sx: 1 + Math.pow(1 - e, 2) * 2.2, ax: b.x + b.w, visible: true };
    }
    if (ship === s.enemy && s.enemySlides) {
      if (s.t < ARR.enemyAt) return { dx: 0, sx: 1, ax: 0, visible: false };
      const e = easeOut((s.t - ARR.enemyAt) / ARR.enemySlide);
      return { dx: (1 - e) * 300, sx: 1 + Math.pow(1 - e, 2) * 2.2, ax: b.x, visible: true };
    }
    return none;
  }

  /** Draw a hull where the film has it. */
  function drawShip(ctx, ship) {
    const p = placement(ship);
    if (!p.visible) return;
    if (p.dx === 0 && p.sx === 1) { ship.draw(ctx); return; }
    ctx.save();
    ctx.translate(p.dx, 0);
    if (!(typeof Iso !== 'undefined' && Iso.on())) { ctx.translate(p.ax, 0); ctx.scale(p.sx, 1); ctx.translate(-p.ax, 0); }      // in 3D she only glides in: a stretch would tear the flames off her drives (update403)
    ship.draw(ctx);
    ctx.restore();
  }

  function _flashAt(ctx, x, y, k, r) {
    if (k <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${0.95 * k})`);
    g.addColorStop(0.35, `rgba(170,230,255,${0.55 * k})`);
    g.addColorStop(1, 'rgba(170,230,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* ══ THE SAME FILM FROM THE FIGHT'S OWN CORNER (update409, jj 31.12: „przeskoki też 3D, wszędzie z 2D zamienić na 3D") ══ Her model instead of her side: the stars, the light of her drives and
     the stretch all run along her course, which climbs to the right as it does in a fight. A hull with no model, or FIGHTS IN 3D off: from the side, as before. */
  const _three = (ship) => typeof IsoBase !== 'undefined' && typeof Iso !== 'undefined' && !!ship && IsoBase.hallHas(ship);
  const _course = () => Math.atan2(Iso.MATRIX.b, Iso.MATRIX.a);
  /** Turned so that „ahead" is along her course, about the middle of the screen. */
  function _along(ctx, W, H, on, fn) { ctx.save(); if (on) { ctx.translate(W / 2, H / 2); ctx.rotate(_course()); ctx.scale(1.12, 1.35); ctx.translate(-W / 2, -H / 2); } fn(); ctx.restore(); }
  /** Her at cx, cy, drawn out `sx` times along her course, her drives throwing light `L` long. */
  function _her3(ctx, ship, W, H, cx, cy, sx, L, wide) {
    const w = W * 0.70, h = H * 0.62, V = IsoBase.hallFor(ship, { x: 0, y: 0, w, h, bare: true }), X = V.X + cx - w / 2, Y = V.Y + cy - h / 2, p = Iso.mooring(ship, X, Y, V.k, V.at), [MX_, CY_, DD_] = Iso.HULLS[ship.layoutKey].drives, D = DD_.flatMap(z => CY_.map((y, i) => [MX_[i] ?? MX_, y, z])), a = _course(), o = p(...D[0]);
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(a); ctx.scale(sx, 1); ctx.rotate(-a); ctx.translate(-o.x, -o.y);
    if (L > 0) D.forEach((d, i) => { const q = p(...d), g = ctx.createLinearGradient(0, 0, -L, 0), hh = wide * V.k * (0.94 + 0.06 * Math.sin(L + i * 2)); g.addColorStop(0, 'rgba(210,240,255,0.92)'); g.addColorStop(0.24, 'rgba(90,170,255,0.52)'); g.addColorStop(1, 'rgba(60,110,255,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(q.x, q.y); ctx.rotate(a); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -hh / 2); ctx.lineTo(-L, -hh * 0.18); ctx.lineTo(-L, hh * 0.18); ctx.lineTo(0, hh / 2); ctx.closePath(); ctx.fill(); ctx.restore(); });
    const was = [ship.roofAlpha, ship.moored]; ship.roofAlpha = 1; ship.moored = false; try { Iso.tick(); Iso.moored(ctx, ship, X, Y, V.k, V.at); } catch (e) { /* a film never kills the game */ } finally { ship.roofAlpha = was[0]; ship.moored = was[1]; } ctx.restore(); return { p, k: V.k };
  }

  /** The full-screen film — only while `covers()`. */
  function draw(ctx, W, H) {
    if (!covers()) return;
    if (cur.flow && cur.hold && cur.t >= OUT_T) { _drawStream(ctx, W, H, cur); return; }
    const s = cur, t = s.t - (s.flow ? 0 : s.hold ?? 0), ship = s.ship;   // t < 0: the motto's hold (update294)
    const tRun = OUT.charge, tStr = tRun + OUT.run, tFl = tStr + OUT.stretch;
    // speed of the world going past, and how far she has gone
    const run = clamp01((t - tRun) / OUT.run), str = clamp01((t - tStr) / OUT.stretch);
    const speed = run * run * 900 + str * 5000;

    ctx.save();
    ctx.fillStyle = '#04050b';
    ctx.fillRect(0, 0, W, H);
    // stars: dots at rest, streaks as she goes
    const drift = (t * 14) + run * run * run * 120 + str * str * 900;
    ctx.lineCap = 'round'; const three = _three(ship);
    _along(ctx, W, H, three, () => STARS.forEach(st => {
      const x = (((st.x * W - drift * st.z * 3) % W) + W) % W, y = st.y * H;
      const len = Math.max(1, speed * st.z * 0.06);
      ctx.strokeStyle = `rgba(200,225,255,${0.35 + st.z * 0.55})`;
      ctx.lineWidth = st.z > 0.8 ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    }));

    if (three) {
      const a = _course(), fwd = run * run * 160 + str * 420, shake = t < tRun ? Math.sin(t * 90) * (Math.max(0, t) / tRun) * 1.5 : 0, cx = W * 0.44 + fwd * Math.cos(a) + shake, cy = H * 0.52 + fwd * Math.sin(a), k = t < tStr ? clamp01(t / OUT.charge) * (1 - run) : 0;
      if (k > 0) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.scale(1, 0.5); const g = ctx.createRadialGradient(0, 0, 60, 0, 0, W * 0.46); g.addColorStop(0, `rgba(77,184,255,${0.34 * k})`); g.addColorStop(1, 'rgba(77,184,255,0)'); ctx.fillStyle = g; ctx.fillRect(-W / 2, -W / 2, W, W);
        for (let i = 0; i < 3; i++) { const q = ((t / OUT.charge) * 1.4 + i / 3) % 1; ctx.strokeStyle = `rgba(140,220,255,${0.55 * (1 - q) * k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, W * (0.30 + 0.20 * q), 0, 7); ctx.stroke(); } ctx.restore(); }      // the drive charging, in rings round her
      ctx.save(); ctx.globalAlpha = 1 - str * 0.85; _her3(ctx, ship, W, H, cx, cy, 1 + str * str * 7, run > 0 ? 40 + run * 300 + str * 500 : 0, 30); ctx.restore();
    } else if (ship && typeof ship.roomBounds === 'function') {
      const b = ship.roomBounds();
      const cx = W * 0.42, cy = H * 0.5;
      // the run-up: she pulls ahead, faster and faster
      const fwd = run * run * 160 + str * 420;
      // the charge: a little tremor while the drive spools
      const shake = t < tRun ? Math.sin(t * 90) * (Math.max(0, t) / tRun) * 1.5 : 0;
      ctx.save();
      ctx.translate(cx - (b.x + b.w / 2) + fwd + shake, cy - (b.y + b.h / 2));

      // nozzle streaks behind her
      const geom = ship.hullArtGeometry?.();
      const nozzles = geom?.engines?.length
        ? geom.engines.map(e => ({ x: e.exhaustX, y: e.y + e.h / 2, h: e.h }))
        : [{ x: b.x - 14, y: b.y + b.h / 2, h: 30 }];
      if (run > 0) nozzles.forEach(n => {
        const L = 40 + run * 260 + str * 600;
        const g = ctx.createLinearGradient(n.x, 0, n.x - L, 0);
        g.addColorStop(0, s.flow ? 'rgba(210,240,255,0.9)' : `rgba(160,255,210,${0.85})`);      // the He2's blue, as her flames are (update395)
        g.addColorStop(0.3, s.flow ? 'rgba(90,170,255,0.5)' : 'rgba(26,255,140,0.45)');
        g.addColorStop(1, s.flow ? 'rgba(60,110,255,0)' : 'rgba(26,255,140,0)');
        ctx.fillStyle = g;
        const hh = Math.max(4, n.h * 0.45);
        ctx.fillRect(n.x - L, n.y - hh / 2, L, hh);
      });

      // the drive charging: a glow round her and rings going out
      if (t < tStr) {
        const k = clamp01(t / OUT.charge) * (1 - run);
        const R = Math.max(b.w, b.h) * 0.75;
        const g = ctx.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, R * 0.2,
                                           b.x + b.w / 2, b.y + b.h / 2, R);
        g.addColorStop(0, `rgba(77,184,255,${0.28 * k})`);
        g.addColorStop(1, 'rgba(77,184,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(b.x + b.w / 2 - R, b.y + b.h / 2 - R, R * 2, R * 2);
        for (let i = 0; i < 2; i++) {
          const p = ((t / OUT.charge) * 1.4 + i * 0.5) % 1;
          if (t > OUT.charge + 0.15) break;
          ctx.strokeStyle = `rgba(140,220,255,${0.6 * (1 - p)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w * (0.55 + p * 0.5), b.h * (0.6 + p * 0.6), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // the ship herself — closed — stretching into the jump
      const was = ship.roofAlpha;
      ship.roofAlpha = 1;
      ctx.save();
      ctx.globalAlpha = 1 - str * 0.85;
      const sx = 1 + str * str * 7;
      ctx.translate(b.x, 0); ctx.scale(sx, 1); ctx.translate(-b.x, 0);
      try { ship.draw(ctx); } catch (e) { /* a film never kills the game */ }
      ctx.restore();
      ship.roofAlpha = was;
      ctx.restore();
    }

    // the flash
    if (t >= tFl) {
      ctx.fillStyle = `rgba(235,248,255,${clamp01((t - tFl) / OUT.flash)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (s.motto && !s.flow) _drawMotto(ctx, W, H, s);
    ctx.fillStyle = 'rgba(120,150,190,0.7)';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(SKIP_HINT, W / 2, H - 28);
    ctx.restore();
  }

  /** IN THE JUMP (update395): the stars long lines, a blue throat of light ahead, the ship riding in it — and the motto
   *  under her for as long as it takes to read. In from the flash, out into the next one. */
  function _drawStream(ctx, W, H, s) {
    const u = s.t - OUT_T, hold = s.hold, ship = s.ship, cy = H * 0.46;
    ctx.save();
    ctx.fillStyle = '#03050d'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W * 0.78, cy, 10, W * 0.78, cy, W * 0.75);
    g.addColorStop(0, 'rgba(120,190,255,0.34)'); g.addColorStop(0.25, 'rgba(60,120,230,0.20)'); g.addColorStop(1, 'rgba(10,20,60,0)');
    const three = _three(ship); _along(ctx, W, H, three, () => { ctx.fillStyle = g; ctx.fillRect(-W, -H, 3 * W, 3 * H); });
    ctx.lineCap = 'round';
    _along(ctx, W, H, three, () => STARS.forEach((st, i) => {
      const v = 900 + st.z * 2600, len = 60 + st.z * 340, span = W + len + 80;
      const x = W + 40 - ((u * v + st.x * span * 3) % span), y = cy + (st.y - 0.5) * H * (0.35 + st.z * 0.95);
      const lg = ctx.createLinearGradient(x, 0, x + len, 0);
      const col = i % 5 === 0 ? '255,226,180' : i % 3 === 0 ? '150,200,255' : '214,232,255';
      lg.addColorStop(0, `rgba(${col},${0.10 + st.z * 0.65})`); lg.addColorStop(1, `rgba(${col},0)`);
      ctx.strokeStyle = lg; ctx.lineWidth = st.z > 0.8 ? 2.2 : 1.1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    }));
    if (three) _her3(ctx, ship, W, H, W * 0.47 + Math.sin(u * 1.3) * 7, cy + 10 + Math.sin(u * 2.1) * 4, 1, 330 + Math.sin(u * 17) * 26, 30);
    else if (ship && typeof ship.roomBounds === 'function') {
      const b = ship.roomBounds(), dy = Math.sin(u * 2.1) * 4, dx = Math.sin(u * 1.3) * 7;
      ctx.save();
      ctx.translate(W * 0.46 - (b.x + b.w / 2) + dx, cy - (b.y + b.h / 2) + dy);
      const geom = ship.hullArtGeometry?.();
      const nozzles = geom?.engines?.length ? geom.engines.map(e => ({ x: e.exhaustX, y: e.y + e.h / 2, h: e.h })) : [{ x: b.x - 14, y: b.y + b.h / 2, h: 30 }];
      nozzles.forEach((n, i) => {
        const L = 330 + Math.sin(u * 17 + i * 2) * 26, lg = ctx.createLinearGradient(n.x, 0, n.x - L, 0);
        lg.addColorStop(0, 'rgba(210,240,255,0.95)'); lg.addColorStop(0.22, 'rgba(90,170,255,0.55)'); lg.addColorStop(1, 'rgba(60,110,255,0)');
        ctx.fillStyle = lg; const hh = Math.max(5, n.h * 0.5); ctx.fillRect(n.x - L, n.y - hh / 2, L, hh);
      });
      const was = ship.roofAlpha; ship.roofAlpha = 1;
      try { ship.draw(ctx); } catch (e) { /* a film never kills the game */ }
      ship.roofAlpha = was;
      ctx.restore();
    }
    const inn = 1 - clamp01(u / 0.35), out = clamp01((u - hold) / Math.max(0.01, s.exit));
    if (inn > 0 || out > 0) { ctx.fillStyle = `rgba(235,248,255,${Math.max(inn, out)})`; ctx.fillRect(0, 0, W, H); }
    if (s.motto) _drawMotto(ctx, W, H, s);
    ctx.fillStyle = 'rgba(150,180,220,0.75)'; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillText('CLICK or ENTER — go on', W / 2, H - 28);
    ctx.restore();
  }

  /** The motto under the ship (update294): in as the film opens, out as the drive spools. Two lines at most. */
  function _drawMotto(ctx, W, H, s) {
    const hold = s.hold ?? 0;
    const a = s.flow ? clamp01((s.t - OUT_T - 0.2) / 0.4) * clamp01((OUT_T + hold - s.t) / 0.35)
                     : clamp01(s.t / 0.4) * clamp01((hold + OUT.charge * 0.6 - s.t) / 0.5);
    if (a <= 0) return;
    const m = s.motto, maxW = Math.min(820, W - 160), y0 = Math.round(H * 0.79);
    ctx.save();
    if (s.flow) {                                              // the stars run behind it: a soft dark band under the words (update395)
      const bw = maxW + 120, bg = ctx.createLinearGradient(W / 2 - bw / 2, 0, W / 2 + bw / 2, 0);
      bg.addColorStop(0, 'rgba(3,5,13,0)'); bg.addColorStop(0.25, `rgba(3,5,13,${0.72 * a})`); bg.addColorStop(0.75, `rgba(3,5,13,${0.72 * a})`); bg.addColorStop(1, 'rgba(3,5,13,0)');
      ctx.fillStyle = bg; ctx.fillRect(W / 2 - bw / 2, y0 - 26, bw, 86);
    }
    ctx.textAlign = 'center';
    ctx.font = `${s.flow ? 18 : 16}px Share Tech Mono, monospace`;
    const words = `\u201C${m.text}\u201D`.split(' '), lines = [];
    let cur = '';
    words.forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t2).width > maxW) { lines.push(cur); cur = w; } else cur = t2; });
    if (cur) lines.push(cur);
    lines.slice(0, 2).forEach((l, i) => {
      ctx.fillStyle = `rgba(214,226,246,${0.95 * a})`;
      ctx.fillText(l, W / 2, y0 + i * 22);
    });
    if (m.by) {
      ctx.font = '12px Share Tech Mono, monospace';
      ctx.fillStyle = `rgba(122,144,168,${a})`;
      ctx.fillText(`\u2014 ${m.by}`, W / 2, y0 + Math.min(2, lines.length) * 22 + 6);
    }
    ctx.restore();
  }

  /** What the film puts OVER the game: the jump's flash fading off the
   *  far side, and the flash of a hull dropping out in front of you. */
  function drawOverlay(ctx, W, H, hint = true) {              // `hint` false: another screen is up by now (update391)
    if (!cur) return;
    const out = _coverEnd(cur);                                // after the motto's hold (update294)
    if (cur.kind === 'jump' && cur.t >= out) {
      ctx.save();
      ctx.fillStyle = `rgba(235,248,255,${1 - clamp01((cur.t - out) / FADE_T)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      return;
    }
    if (cur.kind !== 'arrive') return;
    const seen = (x, y) => (typeof Lens !== 'undefined' ? Lens.screen(x, y) : { x, y });      // the hulls stand behind the fight's lens (update391)
    ctx.save();
    // the arrival can be skipped too, and now it says so (update122)
    ctx.fillStyle = 'rgba(120,150,190,0.7)';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    if (hint) ctx.fillText(SKIP_HINT, W / 2, H - 134);          // over the console and the guns: she drops out into a fight with its HUD up (update391)
    if (cur.player) {
      const b = cur.player.roomBounds(), at = seen(b.x + b.w - 260, b.y + b.h / 2);
      const k = 1 - clamp01(cur.t / 0.25);
      _flashAt(ctx, at.x, at.y, k, 120);   // where her bow came out
    }
    if (cur.enemy && cur.enemySlides) {
      const b = cur.enemy.roomBounds(), at = seen(b.x + 300, b.y + b.h / 2);
      const k = cur.t < ARR.enemyAt ? 0 : 1 - clamp01((cur.t - ARR.enemyAt) / 0.3);
      _flashAt(ctx, at.x, at.y, k, 160);
    }
    ctx.restore();
  }

  return {
    get enabled() { return enabled; }, set enabled(v) { enabled = !!v; },
    jump, arrive, update, skip, hurry, FLOW, active, covers, placement, drawShip, draw, drawOverlay, flies,
    OUT, OUT_T, FADE_T, ARR, ARR_T, STILL_ROOF_AT, SKIP_HINT, MOTTO_HOLD, mottoHold,
    /** The film playing now, for tests (kind, t, dur) — or null. */
    current: () => cur ? { kind: cur.kind, t: cur.t, dur: cur.dur, enemySlides: !!cur.enemySlides, hold: cur.hold ?? 0, motto: cur.motto ?? null } : null,
    queued: () => queue.length,
    reset() { cur = null; queue.length = 0; },
  };
})();
if (typeof window !== 'undefined') window.JumpScene = JumpScene;
