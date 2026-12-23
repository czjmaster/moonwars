/* ============================================================
   MOON WARS — wreck.js
   Derelicts you actually walk through, and the clamps you dock with.

   Two things live here:

     1. DOCKING — by hand since update309: fly ours alongside her on the
        thrusters, line the airlocks up, come in slow, DOCK — and the
        sleeve runs out to her. Never blocks you (there is always
        AUTO-DOCK), and it MATTERS: a clean dock buys time on the wreck,
        every scrape on the way in costs hull.

     2. THE DERELICT — a real Ship, built from an enemy layout, shot to
        pieces and unpowered, with void spiders nesting in it. It is an
        ordinary hostile ship as far as every other system is concerned,
        which is exactly why you can send a boarding party into it and
        fight room by room using machinery that already works.

   No game-state changes here: game.js drives both.
   ============================================================ */

'use strict';

const DockingGame = (() => {

  /* ══ DOCKING BY HAND (update309, jj 7.12: „statek staje na równi modułami i blisko, do tego wyjeżdża krótki rękaw — ten,
   * co mamy do statków w bazach — niech to wygląda faktycznie, że się łączymy; po udanym połączeniu i puszczeniu rękawu
   * możemy wejść na wrak. Ważne, aby mechanika dokowania była lepsza: trzeba powoli regulować trastem statku w 4 kierunkach,
   * tak aby mieć dobrą pozycję idealną — wtedy przycisk DOCK i wypuszczamy rękaw; jak się nie uda, możemy podjąć ponowną
   * próbę, jednak jak źle dokujemy, to dmg statku trochę tracimy").
   *
   * The two hulls side by side at ONE scale, hers drifting a little. You fly ours with the thrusters (WASD / arrows: a push,
   * and she keeps what she was given — slow is the skill). The readout says how far her airlock is from ours up and down
   * (ALIGN), how far apart the two hulls are (RANGE) and how fast you are going (SPEED); all three green — DOCK, and the
   * sleeve runs out from our airlock to hers and its collar bites. DOCK out of line: the clamps miss, the sleeve slams her
   * plate — a scrape off our hull — and you go again. Coming into her too fast: a bump, a scrape, you bounce off. Every
   * scrape is DOCK.SCRAPE hull, at once; a dock after scrapes is 'scraped' (less time aboard), a clean one 'perfect'.
   * AUTO-DOCK stays (it costs He2), ESC breaks off. ═════════════════════════════════════════════════════════════════════ */
  const DOCK = {
    SCALE_MAX: 0.62, BOX_W: 470, BOX_H: 250,            // both hulls at one scale, each into its box
    WRECK: { x: 905, y: 470 },                           // her middle on the screen
    START: { x: 330, dy: 70 },                           // ours: her middle, and how far off level she starts
    THRUST: 46, DAMP: 0.10, VMAX: 90,                    // px/s² a thruster gives, the drag that slowly stops her, top speed
    TOL_Y: 4.5, TOL_Y_PERFECT: 2, GAP: [6, 30], V_OK: 14, V_PERFECT: 7,
    BUMP_V: 9, SCRAPE: 1, HARD_V: 40, HARD_SCRAPE: 2, BUMP_CD: 0.6,
    EXT: 1.25, HOLD: 0.8, MISS: 0.9,                     // the sleeve out, the clamps holding, a missed lock's slam and back
  };
  let _open = false, _opts = {}, _zones = [], _t = 0;
  let _you = null, _g = null;            // ours: { x, y, vx, vy } (screen); the geometry of both hulls
  let _result = null, _holdT = 0, _ext = 0, _miss = 0, _scrapes = 0, _bumpCd = 0, _puffs = [], _msg = null;

  function open(opts = {}) {
    _open = true; _opts = opts; _zones = []; _t = 0;
    _result = null; _holdT = 0; _ext = 0; _miss = 0; _scrapes = 0; _bumpCd = 0; _puffs = []; _msg = null;
    _snaps = new Map();
    _g = _geometry(opts.you, opts.wreck);
    const s = opts.sector ?? 1;
    _g.tolY = Math.max(2.5, DOCK.TOL_Y - (s - 1) * 0.3);
    _g.bob = 2 + s * 1.2;                                 // further out, a hulk that rolls more
    const side = Math.random() < 0.5 ? -1 : 1;
    _you = { x: DOCK.START.x, y: DOCK.WRECK.y + _g.dPort + side * DOCK.START.dy, vx: 0, vy: 0 };
  }
  function isOpen() { return _open; }

  /** Both hulls at one scale; for each: its room box, its airlock (`port`), its front (the bow's furthest point), relative
   *  to its middle, in screen px. Without ships (a test) or without moorings: plain boxes. */
  function _geometry(you, wreck) {
    const box = (s) => s?.roomBounds ? s.roomBounds() : null;
    const by = box(you), bw = box(wreck);
    const sc = Math.min(DOCK.SCALE_MAX, by ? DOCK.BOX_W / (by.w + 160) : 1, bw ? DOCK.BOX_W / (bw.w + 160) : 1,
                        by ? DOCK.BOX_H / (by.h + 90) : 1, bw ? DOCK.BOX_H / (bw.h + 90) : 1);
    const one = (s, b, facing) => {
      if (!b) return { b: null, port: { x: facing * 150, y: 40 }, front: facing * 170 };
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      /* THE AIRLOCKS THAT FACE EACH OTHER: ours the furthest right (the lowest deck when two tie), hers the furthest left —
         whichever way her bow points; the fronts are the hull's own extent on that side (DockArt.hullFrame: prows, nacelles) */
      const locks = (s.doors ?? []).filter(d => d && d.isAirlock);
      const pick = locks.sort((a, c) => facing > 0 ? (c.x - a.x) || (c.y - a.y) : (a.x - c.x) || (c.y - a.y))[0];
      let F = null; try { F = (typeof DockArt !== 'undefined' && DockArt.hullFrame) ? DockArt.hullFrame(s) : null; } catch (e) { F = null; }
      const tube = pick ? { x: pick.x, y: pick.y } : { x: facing > 0 ? b.x + b.w : b.x, y: b.y + b.h - 25 };
      const front = F ? (facing > 0 ? F.right : F.left) : (facing > 0 ? b.x + b.w + 30 : b.x - 30);
      return { b, cx, cy, port: { x: (tube.x - cx) * sc, y: (tube.y - cy) * sc }, front: (front - cx) * sc };
    };
    const Y = one(you, by, 1), W = one(wreck, bw, -1);
    return { sc, you: Y, wreck: W, dPort: W.port.y - Y.port.y };
  }

  /** Where her airlock and her bow are now (screen). */
  function _wreckAt() { return { x: DOCK.WRECK.x, y: DOCK.WRECK.y + Math.sin(_t * 0.7) * _g.bob }; }
  /** The three numbers: ALIGN (our airlock above + / below − hers), RANGE (bow to bow), SPEED. */
  function readout() {
    if (!_g || !_you) return null;
    const W = _wreckAt();
    const dy = (W.y + _g.wreck.port.y) - (_you.y + _g.you.port.y);
    const gap = (W.x + _g.wreck.front) - (_you.x + _g.you.front);
    const speed = Math.hypot(_you.vx, _you.vy);
    const okY = Math.abs(dy) <= _g.tolY, okGap = gap >= DOCK.GAP[0] && gap <= DOCK.GAP[1], okV = speed <= DOCK.V_OK;
    return { dy, gap, speed, okY, okGap, okV, ready: okY && okGap && okV,
             perfect: Math.abs(dy) <= DOCK.TOL_Y_PERFECT && okGap && speed <= DOCK.V_PERFECT };
  }

  function _scrape(n, why) {
    _scrapes += n;
    const you = _opts.you;
    if (you && typeof you.hull === 'number') you.hull = Math.max(1, you.hull - n);
    _msg = { text: why, t: 0, bad: true };
    Audio.sfx.hullHit?.();
    if (typeof Camera !== 'undefined') Camera.shake?.(5 + n * 3, 0.3);
  }

  function _finish(kind) {
    _result = kind;
    _extDur = kind === 'auto' ? 0.6 : DOCK.EXT;                    // the auto-dock is quick
    _holdT = _extDur + (kind === 'auto' ? 0.3 : DOCK.HOLD);
    Audio.sfx[kind === 'bad' ? 'hullHit' : 'dockSleeve']?.();
  }

  /** DOCK: in line — the sleeve goes out; out of line — the clamps miss, a scrape, again. */
  function dock() {
    if (_result || _miss > 0) return null;
    const r = readout();
    if (!r) { _finish('ok'); return null; }
    if (r.ready) { _finish(r.perfect && _scrapes === 0 ? 'perfect' : _scrapes ? 'scraped' : 'ok'); return null; }
    _miss = DOCK.MISS;
    const why = !r.okY ? `out of line by ${Math.abs(r.dy).toFixed(1)}` : !r.okV ? `coming in at ${r.speed.toFixed(0)} — too fast` : r.gap > DOCK.GAP[1] ? 'too far — the sleeve cannot reach' : 'too close';
    _scrape(DOCK.SCRAPE, `CLAMPS MISSED — ${why}`);
    return null;
  }

  function update(dt) {
    if (!_open) return null;
    _t += dt;
    if (_msg) { _msg.t += dt; if (_msg.t > 2.4) _msg = null; }
    _puffs = _puffs.map(p => ({ ...p, t: p.t + dt })).filter(p => p.t < 0.35);
    if (_result) {
      _ext = Math.min(1, _ext + dt / _extDur);
      _holdT -= dt;
      if (_ext >= 1 && !_clunked) { _clunked = true; Audio.sfx.dockClunk?.(); }
      if (_holdT <= 0) { _open = false; _clunked = false; const r = _result; _result = null; return r; }
      return null;
    }
    if (Input.isPressed?.('Escape')) { _open = false; return 'abort'; }
    /* a missed lock: the sleeve shoots out, slams, comes back */
    if (_miss > 0) _miss = Math.max(0, _miss - dt);

    // the thrusters
    const held = (a, b) => Input.isHeld?.(a) || Input.isHeld?.(b);
    let ax = 0, ay = 0;
    if (held('KeyA', 'ArrowLeft')) ax -= 1;
    if (held('KeyD', 'ArrowRight')) ax += 1;
    if (held('KeyW', 'ArrowUp')) ay -= 1;
    if (held('KeyS', 'ArrowDown')) ay += 1;
    (_padHeld ?? []).forEach(d => { ax += d[0]; ay += d[1]; });
    ax = Math.max(-1, Math.min(1, ax)); ay = Math.max(-1, Math.min(1, ay));
    if ((ax || ay) && !_thrusting) Audio.sfx.thrusterPuff?.();
    _thrusting = !!(ax || ay);
    if (_thrusting && Math.random() < dt * 30) _puffs.push({ dx: -ax, dy: -ay, t: 0, r: Math.random() });
    if (_you) {
      _you.vx += ax * DOCK.THRUST * dt; _you.vy += ay * DOCK.THRUST * dt;
      const k = Math.max(0, 1 - DOCK.DAMP * dt); _you.vx *= k; _you.vy *= k;
      const sp = Math.hypot(_you.vx, _you.vy); if (sp > DOCK.VMAX) { _you.vx *= DOCK.VMAX / sp; _you.vy *= DOCK.VMAX / sp; }
      _you.x += _you.vx * dt; _you.y += _you.vy * dt;
      _you.x = Math.max(120, Math.min(900, _you.x)); _you.y = Math.max(200, Math.min(660, _you.y));
      /* into her: a bump — a scrape when it was not gentle — and off we come */
      _bumpCd = Math.max(0, _bumpCd - dt);
      const r = readout();
      if (r && r.gap < 0) {
        const v = Math.abs(_you.vx);
        _you.x += r.gap - 1;                                   // out of her plate
        _you.vx = -Math.abs(_you.vx) * 0.45;
        if (v > DOCK.BUMP_V && _bumpCd <= 0) { _bumpCd = DOCK.BUMP_CD; _scrape(v > DOCK.HARD_V ? DOCK.HARD_SCRAPE : DOCK.SCRAPE, `BUMPED HER — ${v.toFixed(0)} is too fast`); }
      }
    }

    const mx = Input.mouse.x, my = Input.mouse.y;
    _padHeld = Input.mouse.leftDown ? _zones.filter(z => z.pad && Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)).map(z => z.pad) : [];
    if (Input.mouse.leftPressed) {
      for (const z of _zones) {
        if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h) || z.pad) continue;
        Audio.sfx.uiClick?.();
        if (z.act === 'auto')  { _finish('auto'); return null; }
        if (z.act === 'abort') { _open = false; return 'abort'; }
        if (z.act === 'dock')  { return dock(); }
      }
    }
    if (Input.isPressed?.('Space') || Input.isPressed?.('Enter')) return dock();
    return null;
  }
  let _padHeld = [], _thrusting = false, _clunked = false, _extDur = 1.25;

  /* ONE PICTURE OF EACH HULL (update287): each hull drawn once into a canvas of its own (the wreck through her filter) */
  let _snaps = new Map();
  const SNAP_M = 160;
  function _snap(s, dark) {
    if (_snaps.has(s)) return _snaps.get(s);
    const b = s.roomBounds();
    const snap = { pic: null, x: b.x - SNAP_M, y: b.y - SNAP_M, w: Math.ceil(b.w + 2 * SNAP_M), h: Math.ceil(b.h + 2 * SNAP_M) };
    const make = () => {
      if (typeof document === 'undefined' || !document.createElement) return null;
      const c = document.createElement('canvas');
      c.width = snap.w; c.height = snap.h;
      return c.getContext ? c : null;
    };
    const c = make();
    const g = c?.getContext('2d');
    if (g) {
      const keep = s.roofAlpha;
      s.roofAlpha = 1;
      g.translate(-snap.x, -snap.y);
      try { s.draw(g); } catch (e) { /* a picture still loading */ }
      s.roofAlpha = keep;
      snap.pic = c;
      if (dark && 'filter' in g) {
        const c2 = make(), g2 = c2?.getContext('2d');
        if (g2) { g2.filter = 'brightness(0.42) saturate(0.35) sepia(0.25)'; g2.drawImage(c, 0, 0); g2.filter = 'none'; snap.pic = c2; }
      }
    }
    _snaps.set(s, snap);
    return snap;
  }

  /** One hull at its place on the screen (its middle at `at`), at the common scale. */
  function _drawHull(ctx, s, G, at, wreck) {
    if (!s?.draw || !s.roomBounds || !G.b) return;
    const sp = _snap(s, wreck);
    ctx.save();
    ctx.translate(at.x, at.y);
    if (wreck) ctx.rotate(Math.sin(_t * 0.25) * 0.006);
    ctx.scale(_g.sc, _g.sc);
    ctx.translate(-G.cx, -G.cy);
    if (sp.pic) ctx.drawImage(sp.pic, sp.x, sp.y, sp.w, sp.h);
    if (wreck) _drawWreckDamage(ctx, G.b, _t);
    ctx.restore();
  }

  /** THE SLEEVE (update309): the jet bridge of the base's berths (DockArt's jb_tube and jb_collar), short — from our airlock
   *  to hers, `ext` of the way out; the collar at its far end. Painted when those pictures are not there. */
  function _drawSleeve(ctx, x0, y0, x1, y1, ext, bad, thick = null) {
    if (ext <= 0) return;
    const xe = x0 + (x1 - x0) * ext, y = y0 + (y1 - y0) * ext * 0.5;
    const A = (typeof DockArt !== 'undefined' && DockArt.bridgeArt) ? DockArt.bridgeArt() : null;
    const th = thick ?? Math.max(18, 64 * (_g?.sc ?? 1));       // `thick`: the fight's frame draws it too (update324)
    ctx.save();
    if (A && A.tube?.width) {
      const k = th / A.tube.height, tw = A.tube.width * k, cw = A.collar.width * k;
      ctx.imageSmoothingEnabled = true;
      ctx.beginPath(); ctx.rect(x0, y - th, Math.max(0, xe - x0), th * 2); ctx.clip();
      for (let x = x0 - 2; x < xe; x += tw - 1) ctx.drawImage(A.tube, x, y - th / 2, tw, th);
      ctx.drawImage(A.collar, xe - cw, y - th / 2, cw, th);
    } else {
      ctx.fillStyle = '#2e394f'; ctx.fillRect(x0, y - th / 2, xe - x0, th);
      ctx.fillStyle = '#4a5a78'; ctx.fillRect(x0, y - th / 2, xe - x0, 3);
      ctx.fillStyle = '#0e131d'; ctx.fillRect(x0, y + th / 2 - 4, xe - x0, 4);
      for (let x = x0 + 3; x < xe; x += 7) { ctx.fillStyle = 'rgba(8,11,18,0.55)'; ctx.fillRect(x, y - th / 2 + 3, 1, th - 7); }
      ctx.fillStyle = '#3a4762'; ctx.fillRect(xe - 10, y - th / 2 - 4, 10, th + 8);
    }
    ctx.restore();
    if (bad) { ctx.fillStyle = 'rgba(255,90,74,0.55)'; ctx.fillRect(xe - 3, y - th / 2 - 6, 6, th + 12); }
  }

  /** THE SLEEVE'S FRAME OVER WHOEVER WALKS IN IT (update333): the same tube, tile for tile, drawn again but only its
   *  roof, its floor rail and the posts between its windows — the men are seen through the glass, inside. The rows and
   *  columns are jb_tube's own (423 × 160): glass from row 37 to 103, posts round the four windows. */
  const TUBE_FRAME = { glassTop: 37, glassBot: 103, posts: [[0, 15], [96, 105], [205, 218], [317, 326], [410, 423]] };
  function drawSleeveFront(ctx, x0, yc, x1, thick) {
    const A = (typeof DockArt !== 'undefined' && DockArt.bridgeArt) ? DockArt.bridgeArt() : null;
    if (!A || !A.tube?.width || x1 === x0) return false;
    const th = thick, k = th / A.tube.height, tw = A.tube.width * k, F = TUBE_FRAME;
    const lo = Math.min(x0, x1), hi = Math.max(x0, x1), top = yc - th / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(lo, top, hi - lo, F.glassTop * k);                                   // the roof
    ctx.rect(lo, top + F.glassBot * k, hi - lo, th - F.glassBot * k);              // the floor rail
    for (let x = x0 - 2; x < x1; x += tw - 1) F.posts.forEach(([a, b]) => ctx.rect(x + a * k, top, (b - a) * k, th));
    ctx.clip();
    ctx.beginPath(); ctx.rect(lo, top, hi - lo, th); ctx.clip();
    ctx.imageSmoothingEnabled = true;
    for (let x = x0 - 2; x < x1; x += tw - 1) ctx.drawImage(A.tube, x, top, tw, th);
    ctx.restore();
    return true;
  }

  /** Burns, holes torn open to the dark, and sparks off a severed cable — over a derelict, in her own frame. */
  function _drawWreckDamage(ctx, b, t) {
    let h = 0x5eed;
    const r = () => { h = (Math.imul(h, 1103515245) + 12345) >>> 0; return (h >>> 8) / 16777216; };
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const x = b.x + b.w * (0.08 + r() * 0.84), y = b.y + b.h * (0.1 + r() * 0.8), rr = 18 + r() * 34;
      const g = ctx.createRadialGradient ? ctx.createRadialGradient(x, y, 0, x, y, rr) : null;
      if (g) { g.addColorStop(0, 'rgba(8,6,4,0.85)'); g.addColorStop(1, 'rgba(8,6,4,0)'); ctx.fillStyle = g; }
      else ctx.fillStyle = 'rgba(8,6,4,0.5)';
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
    }
    const holes = [];
    for (let i = 0; i < 3; i++) {
      const x = b.x + b.w * (0.15 + r() * 0.7), y = b.y + b.h * (0.15 + r() * 0.7), rr = 10 + r() * 14;
      holes.push([x, y, rr]);
      ctx.beginPath();
      for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, q = rr * (0.6 + r() * 0.6); k ? ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      ctx.closePath(); ctx.fillStyle = '#020305'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,40,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    }
    const [sx, sy] = holes[0] ?? [b.x + b.w / 2, b.y + b.h / 2];
    if (Math.sin(t * 11) > 0.6) {
      ctx.fillStyle = '#ffe08a';
      for (let k = 0; k < 4; k++) ctx.fillRect(sx + Math.sin(t * 37 + k) * 10, sy + Math.cos(t * 29 + k * 2) * 8, 3, 3);
    }
    ctx.restore();
  }

  function draw(ctx) {
    if (!_open) return;
    _zones = [];
    Renderer.drawBackground?.(0);
    ctx.save();
    const W = _wreckAt(), R = readout();
    _drawHull(ctx, _opts.wreck, _g.wreck, W, true);
    _drawHull(ctx, _opts.you, _g.you, _you, false);
    // our thrusters' puffs, opposite to the push
    _puffs.forEach(p => {
      const a = 1 - p.t / 0.35, px = _you.x + p.dx * (60 + p.t * 120) + (p.r - 0.5) * 20, py = _you.y + p.dy * (40 + p.t * 90) + (p.r - 0.5) * 14;
      ctx.fillStyle = `rgba(200,225,255,${(0.5 * a).toFixed(3)})`; ctx.beginPath(); ctx.arc(px, py, 3 + p.t * 14, 0, Math.PI * 2); ctx.fill();
    });
    // the two airlocks, their guide lines, and where ours must go
    const yp = { x: _you.x + _g.you.port.x, y: _you.y + _g.you.port.y }, wp = { x: W.x + _g.wreck.port.x, y: W.y + _g.wreck.port.y };
    if (!_result) {
      ctx.setLineDash?.([6, 5]);
      ctx.strokeStyle = R?.okY ? 'rgba(26,255,140,0.7)' : 'rgba(255,200,90,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(yp.x, yp.y); ctx.lineTo(wp.x, wp.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wp.x - 80, wp.y); ctx.lineTo(wp.x + 4, wp.y); ctx.stroke();       // her airlock's line
      ctx.setLineDash?.([]);
      const br = (x, y, col, d) => { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + d * 8, y - 10); ctx.lineTo(x, y - 10); ctx.lineTo(x, y + 10); ctx.lineTo(x + d * 8, y + 10); ctx.stroke(); };
      br(wp.x, wp.y, R?.ready ? '#1aff8c' : '#ffd27a', 1);
      br(yp.x, yp.y, R?.ready ? '#1aff8c' : '#4db8ff', -1);
    }
    // the sleeve: going out to her — or slamming her plate on a miss
    const missK = _miss > 0 ? Math.sin(Math.PI * (1 - _miss / DOCK.MISS)) : 0;
    if (_result) _drawSleeve(ctx, yp.x, yp.y, wp.x, wp.y, _ext, false);
    else if (missK > 0) _drawSleeve(ctx, yp.x, yp.y, wp.x, wp.y, Math.min(1, missK * 1.05), true);

    // the panel, at the top
    ctx.fillStyle = 'rgba(5,7,14,0.82)';
    ctx.beginPath(); ctx.roundRect(300, 18, 680, 150, 10); ctx.fill();
    ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(300.5, 18.5, 679, 149, 10); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4db8ff'; ctx.font = '20px Orbitron, monospace';
    ctx.fillText(_opts.title || 'DOCKING MANOEUVRE', 640, 48);
    ctx.fillStyle = '#7a90a8'; ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText('WASD / arrows — thrusters (she keeps her speed: go slow)  ·  line the airlocks up  ·  SPACE — DOCK  ·  ESC breaks off', 640, 68);
    if (R) {
      const cell = (x, label, val, ok, hint) => {
        ctx.textAlign = 'left';
        ctx.fillStyle = ok ? '#1aff8c' : '#ffb020'; ctx.fillRect(x, 84, 10, 10);
        ctx.fillStyle = '#c8d8f0'; ctx.font = '11px Share Tech Mono, monospace'; ctx.fillText(label, x + 16, 93);
        ctx.fillStyle = ok ? '#1aff8c' : '#ffd27a'; ctx.font = '15px Share Tech Mono, monospace'; ctx.fillText(val, x + 16, 112);
        ctx.fillStyle = '#5f7893'; ctx.font = '9px Share Tech Mono, monospace'; ctx.fillText(hint, x + 16, 126);
      };
      cell(330, 'ALIGN', `${R.dy > 0 ? '▼' : R.dy < 0 ? '▲' : '='} ${Math.abs(R.dy).toFixed(1)}`, R.okY, `within ${_g.tolY.toFixed(1)}`);
      cell(500, 'RANGE', `${R.gap.toFixed(0)}`, R.okGap, `${DOCK.GAP[0]}–${DOCK.GAP[1]}`);
      cell(640, 'SPEED', `${R.speed.toFixed(1)}`, R.okV, `under ${DOCK.V_OK}`);
      ctx.textAlign = 'left'; ctx.fillStyle = _scrapes ? '#ff5a4a' : '#5f7893'; ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(`SCRAPES ${_scrapes}`, 800, 93);
      ctx.fillStyle = '#5f7893'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText('each costs hull', 800, 106);
    }
    // what happened
    ctx.textAlign = 'center';
    if (_result) {
      const txt = { perfect: 'CLEAN LOCK — SLEEVE OUT', ok: 'CLAMPS HELD — SLEEVE OUT', scraped: 'DOCKED — WITH SCRAPES', bad: 'HARD DOCK — HULL SCRAPED', auto: 'AUTO-DOCK' }[_result];
      const col = { perfect: '#1aff8c', ok: '#4db8ff', scraped: '#ffb020', bad: '#ff5566', auto: '#ffb020' }[_result];
      ctx.fillStyle = col; ctx.font = '16px Orbitron, monospace'; ctx.fillText(txt, 640, 150);
    } else {
      if (_msg) { ctx.fillStyle = '#ff5a4a'; ctx.font = '13px Share Tech Mono, monospace'; ctx.fillText(_msg.text, 640, 196); }
      _btn(ctx, 330, 134, 150, 28, 'AUTO-DOCK', { act: 'auto', col: '#ffb020', sub: 'costs 10 L of He2' });
      _btn(ctx, 565, 134, 150, 28, R?.ready ? 'DOCK  ▶' : 'DOCK', { act: 'dock', col: R?.ready ? '#1aff8c' : '#4a6a5a' });
      _btn(ctx, 800, 134, 150, 28, 'BREAK OFF', { act: 'abort', col: '#ff5566' });
      // a thruster pad for the mouse, bottom left
      const P = { x: 70, y: 590, s: 34 };
      [['▲', 0, -1, P.x, P.y - P.s], ['▼', 0, 1, P.x, P.y + P.s], ['◀', -1, 0, P.x - P.s, P.y], ['▶', 1, 0, P.x + P.s, P.y]].forEach(([g, dx, dy, x, y]) => {
        const hot = (_padHeld ?? []).some(d => d[0] === dx && d[1] === dy);
        ctx.fillStyle = hot ? 'rgba(77,184,255,0.35)' : 'rgba(13,17,32,0.85)'; ctx.fillRect(x - 15, y - 15, 30, 30);
        ctx.strokeStyle = '#4db8ff'; ctx.strokeRect(x - 14.5, y - 14.5, 29, 29);
        ctx.fillStyle = '#4db8ff'; ctx.font = '14px Share Tech Mono, monospace'; ctx.fillText(g, x, y + 5);
        _zones.push({ x: x - 15, y: y - 15, w: 30, h: 30, pad: [dx, dy] });
      });
    }
    ctx.restore();
  }

  function _btn(ctx, x, y, w, h, label, opts = {}) {
    const { col = '#4db8ff', act = null, sub = null } = opts;
    ctx.save();
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, h);
    if (typeof UIKit !== 'undefined' && UIKit.SKIN?.on) {                       // the glass key (update379)
      ctx.restore();
      UIKit.button(ctx, x, y, w, h, label, { accent: col, sub, icon: UIKit.iconFor?.(label), state: hot ? (Input.mouse.leftDown ? 'pressed' : 'hover') : 'normal' });
      if (hot) Audio.hoverCue?.(`d:${act}:${x},${y}`);
      if (act) _zones.push({ x, y, w, h, act });
      return;
    }
    ctx.fillStyle = hot ? 'rgba(26,140,255,0.16)' : 'rgba(13,17,32,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.stroke();
    ctx.fillStyle = col;
    ctx.font = '12px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + (sub ? -1 : 4));
    if (sub) {
      ctx.fillStyle = '#5f7893';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(sub, x + w / 2, y + h / 2 + 11);
    }
    ctx.restore();
    if (hot) Audio.hoverCue?.(`d:${act}:${x},${y}`);
    if (act) _zones.push({ x, y, w, h, act });
  }

  return { open, isOpen, update, draw, dock, readout, DOCK, drawSleeve: _drawSleeve, drawSleeveFront, TUBE_FRAME,   // update333
           _state: () => ({ you: _you ? { ..._you } : null, result: _result, ext: _ext, scrapes: _scrapes, miss: _miss, tolY: _g?.tolY, ...(readout() ?? {}) }),
           _set: (o) => { if (o.you && _you) Object.assign(_you, o.you); if (o.t !== undefined) _t = o.t; },
           _zoneFor: (act) => _zones.find(z => z.act === act) || null,
           _opts: () => _opts };
})();

/** What a docking result is worth. */
const DOCK_OUTCOMES = {
  perfect: { bonusSeconds: 15, hullDamage: 0, fuel: 0,
             message: 'Clean lock — the clamps bit first time. Extra time aboard.' },
  ok:      { bonusSeconds: 0,  hullDamage: 0, fuel: 0,
             message: 'Clamps held.' },
  /* update309: docked by hand after scrapes — the hull was paid on the way in (DockingGame), here only the lost time */
  scraped: { bonusSeconds: -8, hullDamage: 0, fuel: 0,
             message: 'Docked — after scraping her on the way in.' },
  bad:     { bonusSeconds: -8, hullDamage: 2, fuel: 0,
             message: 'Hard dock — you scraped the hull coming in.' },
  auto:    { bonusSeconds: 0,  hullDamage: 0, fuel: 1,
             message: 'Auto-dock burned 1 He2 on the approach.' },
};

/* ── The derelict itself ─────────────────────────────────── */

/* update95: jj's four one-gun enemy hulls drift dead too. */
const DERELICT_LAYOUTS = ['enemy_frigate', 'enemy_gunship', 'enemy_raider',
                          'enemy_ra', 'enemy_khnum', 'enemy_hathor', 'enemy_montu'];

/**
 * Build a ship that has clearly been dead for a while: hull holed,
 * systems wrecked, no guns, no power. It is still a normal Ship, so
 * boarding, oxygen, fires and melee all work on it unchanged.
 */
function makeDerelict(sector = 1, worldX = 850, worldY = 120, seedKey = null) {
  const key = seedKey || Utils.pick(DERELICT_LAYOUTS);
  const ship = new Ship(key, false, worldX, worldY);
  ship.isDerelict = true;

  // Dead in the water. EVERY system is off, and nearly all of them are
  // wrecked outright — a derelict is not a ship with the lights down,
  // it is a ship that stopped.
  ship.weapons = [];
  ship.hull = Math.max(1, Math.round(ship.hullMax * Utils.randFloat(0.20, 0.50)));
  ship.systems.forEach(sys => {
    sys.power = 0;
    sys.desiredPower = 0;
    if (sys.type === 'oxygen' || sys.type === 'reactor' || sys.type === 'engines') return;   // below
    sys.damagedLevels = sys.level;             // shot out, all of it
  });

  /* HALF A REACTOR, THE AIR, ONE LEVEL OF ENGINES (update90a).
   *
   * update39 gave a wreck a single emergency unit and let life support
   * have it — and update90 then had to let its lifts run on nothing,
   * since there was nothing left over, which made a wreck the one place
   * where the lift rule did not hold. The player, 01.10: a wreck need
   * not be wrecked in every module — "reaktor w połowie działający,
   * zawsze moduł O2 i 1 lev działający silników, aby grawitacja działała;
   * winda te same zasady".
   *
   * So: half the reactor's levels are shot out (repairable, like any
   * module); life support keeps one working level, powered; the engines
   * keep one, powered (they will carry the gravity, update92); whatever
   * is left over runs the lifts, left first, by the ordinary rule
   * (Ship._powerLifts). Everything else is still shot out.
   */
  const reactorSys = ship.systems.find(sy => sy.type === 'reactor');
  if (ship.reactor) {
    ship.reactor.offline = false;
    ship.reactor.penalty = 0;
    const half = Math.floor(ship.reactor.capacity / 2);
    if (reactorSys) reactorSys.damagedLevels = half;
    else ship.reactor.penalty = half;
  }

  const o2 = ship.getSystem('oxygen');
  ship.o2Alive = true;
  if (o2) {
    o2.damagedLevels = Math.max(0, o2.level - 1);
    o2.power = 1;
    o2.desiredPower = 1;
  }

  const eng = ship.getSystem('engines');
  if (eng) {
    eng.damagedLevels = Math.max(0, eng.level - 1);
    eng.power = 1;
    eng.desiredPower = 1;
  }

  return ship;
}

/* WRECKS DO NOT BURN (update39).
 *
 * `igniteDerelict` used to light 1-3 fires in 45% of hulks. It is gone,
 * not disabled: a wreck has been cold for years, there is one unit of
 * power aboard and it runs the scrubbers, and a fire in a boarding
 * action fought against a clock only ever meant "turn round and go
 * home". The nests are what a wreck is FOR. If fires ever come back,
 * they need a reason to have stayed lit. */

/** Hard ceiling on nests per wreck — one per room, never more than 4. */
const MAX_DERELICT_NESTS = 4;

/** How many spiders are nesting in a sector-N wreck: 1 to 4. */
function derelictSpiderCount(sector = 1) {
  // Was 1..6. Six sacs in a small hulk meant rooms had to double up,
  // and a boarding party of three could not clear them before the air
  // ran out.
  // randIn, not randInt: randInt(0, 1) is always 0, so the ±1 variance
  // never happened and every sector-1 wreck held exactly one nest.
  return Utils.clamp(1 + Math.floor(sector / 2) + Utils.randIn(0, 1),
                     1, MAX_DERELICT_NESTS);
}

/**
 * Put the nest into a derelict — as EGG SACS, not as roaming spiders.
 *
 * A wreck should look dead when you dock. The sacs sit in the ducts
 * doing nothing; they split open once your boarding party is aboard
 * (see Ship._hatchTick), which is the moment the place stops being a
 * salvage job and becomes a gauntlet.
 */
/* RATS INSTEAD OF SPIDERS (update89, item 3). About one wreck in three
 * has been taken over by moon rats rather than a spider nest: grown
 * rats in the ducts, hungry, living off what was aboard — which is why
 * such a hold is leaner (see makeWreckGrid's `lean`). They follow the
 * same rules as on the player's own ship: an adult drops on a man under
 * it or chews, a breeding rat shorts a loom, nobody sees them until
 * somebody stands in the room. */
const RAT_WRECK_SHARE = 0.35;

/* ── A SURVIVOR ON THE WRECK (update90b) ─────────────────────
 *
 * The player, 01.10: on about one wreck in ten a hand is still alive,
 * down and lying in one of the compartments. Carry him to the docking
 * hatch and he comes aboard and signs on — and he is worth the trouble:
 * he always has one skill MASTERED (3 of 3), which is what a commander's
 * specialisation is made of. Bandaged: he has lasted this long, he does
 * not bleed out now. Left behind when the hulk is done, he is lost. */
const WRECK_SURVIVOR_SHARE = 0.10;

function makeSurvivor() {
  const keys = Object.keys(SKILL_DEFS);
  const spec = Utils.pick(keys);
  const other = Utils.pick(keys.filter(k => k !== spec));
  const skills = {
    [spec]:  { level: MAX_SKILL_LEVEL, xp: 0 },
    [other]: { level: Utils.randIn(1, 2), xp: 0 },
  };
  const c = new CrewMember({ name: pickUniqueName(CREW_NAMES, CrewMember.namesInPlay()), isPlayer: true, skills });
  c.state = 'injured';
  c.hp = Math.max(1, Math.round(c.maxHp * 0.2));
  c._bandaged = true;
  c._survivor = true;
  c._waypoints = [];
  c.task = TASK.IDLE;
  return c;
}

/** Lay a survivor in a compartment of `ship` other than `avoidId`. */
function placeSurvivor(ship, avoidId = null) {
  const rooms = ship.rooms.filter(r => r.id !== avoidId);
  const room = Utils.pick(rooms.length ? rooms : ship.rooms);
  if (!room) return null;
  const c = makeSurvivor();
  c.roomId = room.id; c.homeRoomId = room.id; c.inRoom = true;
  c.x = room.cx + Utils.randFloat(-14, 14);
  c.y = ship.floorWalkY(room.floor, room.cy);
  ship.addCrew(c, true);
  return c;
}

/** Which infestation a sector-N wreck gets: 'spider' or 'rat'. */
function derelictNestKind() {
  return Math.random() < RAT_WRECK_SHARE ? 'rat' : 'spider';
}

/** How many rats hold a sector-N wreck: one more than the spider count. */
function derelictRatCount(sector = 1) {
  return Utils.clamp(derelictSpiderCount(sector) + 1, 2, MAX_DERELICT_NESTS + 1);
}

function populateDerelict(ship, sector = 1, kind = 'spider') {
  /* ONE SAC PER ROOM (update38).
   *
   * The old placement was `rooms[i % rooms.length]` over the rooms in
   * hull order: the same room every time for a single sac, and the
   * same room TWICE the moment the count passed the room count. The
   * player found two wrecks running with their one egg in the same
   * module and read it, correctly, as the nest never moving.
   *
   * Shuffle the rooms, take one each, and let the room count cap the
   * nest count — a wreck can never hold more sacs than it has rooms. */
  const withSystems = ship.rooms.filter(r => r.system);
  const rooms = Utils.shuffle((withSystems.length ? withSystems : ship.rooms).slice());
  if (!rooms.length) return [];
  ship.nestKind = kind;
  if (kind === 'rat') {
    const n = Math.min(derelictRatCount(sector), rooms.length);
    return rooms.slice(0, n).map(room => ship.addPest(new Pest({
      kind: 'rat', roomId: room.id,
      x: room.cx + Utils.randFloat(-16, 16),
      level: Utils.randIn(2, 3),                  // breeding stock and grown
      fullness: Utils.randFloat(10, 30),          // the wreck has been picked clean
    })));
  }
  const want    = Math.min(derelictSpiderCount(sector), MAX_DERELICT_NESTS, rooms.length);
  const tough   = Math.min(3, Math.floor(sector / 2));
  /* AND NOW AND THEN THE BROOD MOTHER (update287, pests.js BROOD): awake, on the deck of a module, hunting. */
  if (typeof BROOD !== 'undefined' && sector >= BROOD.FROM && Math.random() < BROOD.CHANCE) {
    const lair = rooms[rooms.length - 1];
    ship.addPest(new Pest({ kind: 'spider', big: true, tough, roomId: lair.id, x: lair.cx }));
  }
  /* IN THE DUCTS, LIKE EVERY OTHER SPIDER (update84). The sac hangs in
     the duct over its compartment rather than on the deck — the same
     rule as aboard your own ship, and one code path for both. */
  return rooms.slice(0, want).map((room, i) => ship.addPest(new Pest({
    kind: 'spider', tough, roomId: room.id,
    x: room.cx + Utils.randFloat(-16, 16),
    // Dormant, with a stagger so they do not all burst in one frame.
    dormant: true,
    // Nobody knows it is there until somebody walks into the room under
    // it — Ship._hatchTick flips `revealed` the moment they do.
    revealed: false,
    hatchT: 2.5 + i * 1.8 + Utils.randFloat(0, 1.5),
  })));
}

if (typeof window !== 'undefined') {
  window.DockingGame   = DockingGame;
  window.DOCK_OUTCOMES = DOCK_OUTCOMES;
  window.makeDerelict  = makeDerelict;
  window.DERELICT_LAYOUTS = DERELICT_LAYOUTS;   // update95: the tests read the list
  window.populateDerelict = populateDerelict;
  window.derelictSpiderCount = derelictSpiderCount;
  window.derelictRatCount    = derelictRatCount;
  window.derelictNestKind    = derelictNestKind;
  window.RAT_WRECK_SHARE     = RAT_WRECK_SHARE;
  window.MAX_DERELICT_NESTS  = MAX_DERELICT_NESTS;
}
