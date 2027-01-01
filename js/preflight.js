/* ============================================================
   MOON WARS — preflight.js  (update390)
   She wakes up before she lifts off.

   jj, 26.12: „odpalanie ONLINE fajnie wygląda i odgłosy — moglibyśmy to
   też dodać przy starcie statków z bazy". Between LAUNCH and the roof
   opening: her roof is off in the home bay, every room as it is without
   power — dark, lamps out — and the bay round her dimmed. The tower asks
   for a radio check, the ship answers, and her modules come on one after
   another: the reactor first, then the helm, the air, the drive, the
   shields, the guns, the rest; a lamp catching in each, its sound, its
   name ONLINE. Then the roof closes over her and the take-off runs as
   before (DockArt.depart), with the tower's last words over it.

   A click after the first moment goes straight to the lift-off; the next
   one, as before, straight to the map. Only a picture: the powers of the
   ship drawn are set for the drawing and put back after it, nothing of
   the contract, the save or the crew is touched.
   ============================================================ */
'use strict';

const Preflight = (() => {
  /** `first` — the first lamp (s), `step` — between two, never more than `most` for all of them, `hold` — lit before the roof shuts (update409: as long as a lamp needs to come up). */
  const CFG = { on: true, first: 3.0, step: 0.42, most: 3.8, hold: 1.7, roof: 0.7, skipAfter: 0.35 };
  const ORDER = ['reactor', 'piloting', 'oxygen', 'engines', 'shields', 'weapons', 'artillery', 'medbay', 'autorepair', 'sensors', 'cloaking', 'hangar'];
  const NAME = { piloting: 'COCKPIT', oxygen: 'AIR', autorepair: 'REPAIR', cloaking: 'CLOAK' };
  let S = null;

  const _rank = (r) => { const t = r.system?.type; if (!t) return 90; const i = ORDER.indexOf(t); return i < 0 ? 50 : i; };
  /** Does this room come on? A module without power in it stays dark, as it will in flight; bare rooms come on with her lamps. */
  const _wakes = (r) => !r.system || r.system.type === 'reactor' || (r.system.power ?? 0) > 0 || !r.system.isDisabled?.();

  function begin(ship, name) {
    S = null;
    if (!CFG.on || !ship?.rooms?.length || typeof StationScene === 'undefined' || !StationScene.drawHome) return false;
    const rooms = ship.rooms.filter(_wakes).sort((a, b) => _rank(a) - _rank(b) || a.y - b.y || a.x - b.x);
    if (!rooms.length) return false;
    const step = Math.min(CFG.step, CFG.most / rooms.length);
    const lit = rooms.map((room, i) => ({ room, at: CFG.first + i * step, label: room.system ? `${NAME[room.system.type] ?? room.system.type.toUpperCase()} ONLINE` : null }));
    const last = lit[lit.length - 1].at;
    S = { ship, name: name || 'Ship', t: 0, lit, next: 0, roofAt: last + CFG.hold, end: last + CFG.hold + CFG.roof, lines: null };
    if (typeof Radio !== 'undefined') { S.lines = Radio.launchLines(S.name); Radio.queue(S.lines.wake); }
    return true;
  }
  function active() { return !!S; }
  function state() { return S ? { t: S.t, end: S.end, lit: S.lit.map(l => ({ id: l.room.id, at: l.at, label: l.label, on: S.t >= l.at })) } : null; }

  /** One step. True on the frame it is over: the caller starts the take-off. */
  function update(dt) {
    if (!S) return false;
    S.t += dt;
    if (typeof Radio !== 'undefined') Radio.update(dt);
    while (S.next < S.lit.length && S.t >= S.lit[S.next].at) {
      if (typeof Audio !== 'undefined') Audio.sfx?.lampOn?.(S.next);
      S.next++;
    }
    return S.t >= S.end ? finish() : false;
  }
  function canSkip() { return !!S && S.t > CFG.skipAfter; }
  /** Over — by itself or by a click: the tower's words for the lift-off go on the air. */
  function finish() {
    if (!S) return false;
    const go = S.lines?.go;
    S = null;
    if (typeof Radio !== 'undefined') { Radio.clear(); if (go) Radio.queue(go); }
    return true;
  }
  function cancel() { S = null; if (typeof Radio !== 'undefined') Radio.clear(); }

  /** The bay with her in it, dark but for what has come on. False = no picture (the caller draws its own). */
  function draw(ctx, W, H, phase) {
    if (!S) return false;
    const { ship, t } = S, on = new Set(S.lit.filter(l => t >= l.at).map(l => l.room.id));
    const roof = Math.max(0, Math.min(1, (t - S.roofAt) / CFG.roof));
    const was = ship.systems.map(s => [s.power, s._offline]);
    let ok = false;
    try {
      ship.systems.forEach(s => {
        const lit = on.has(s.roomId);
        if (s.type === 'reactor') s._offline = !lit;
        else if (!lit) s.power = 0;
      });
      ship._lampsOf = (room) => on.has(room.id);
      ok = StationScene.drawHome(ctx, ship, phase, { win: { x: 0, y: 0, w: W, h: H }, roof });
    } finally {
      ship.systems.forEach((s, i) => { s.power = was[i][0]; s._offline = was[i][1]; });
      delete ship._lampsOf;
    }
    const h = StationScene._state?.().home;
    if (!ok || !h) return ok;
    const b = ship.roomBounds(), k = h.k, spot = h.at ?? ((x, y) => ({ x: (x - b.x + h.rx) * k, y: (y - b.y + h.ry) * k }));      // from the side, or on her model as she stands in the hall (update409)
    const box = (r) => { [[r.x, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h], [r.x + r.w, r.y]].forEach(([x, y], i) => { const p = spot(x, y); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.closePath(); };
    const share = S.next / S.lit.length;
    // the bay dimmed round her rooms, less with every lamp
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H);
    ship.rooms.forEach(box);
    ctx.globalCompositeOperation = 'multiply';
    const q = Math.round(255 * Math.min(1, 0.42 + 0.22 * share + 0.36 * roof));
    ctx.fillStyle = `rgb(${q},${q},${Math.min(255, q + 16)})`; ctx.fill('evenodd');
    ctx.restore();
    if (roof > 0.98) return true;
    ctx.save();
    ctx.globalAlpha = 1 - roof;
    ship.rooms.forEach(r => { if (!on.has(r.id)) { ctx.fillStyle = 'rgba(3,6,14,0.34)'; ctx.beginPath(); box(r); ctx.fill(); } });
    S.lit.forEach(({ room: r, at, label }) => {
      const a = t - at;
      if (a < 0 || a > 1.9) return;
      const { x: cx, y: cy } = spot(r.x + r.w / 2, (r.floorTop ?? r.y) + 4), foot = spot(r.x + r.w / 2, r.y + r.h), v = 0.5 * Math.exp(-a * 2.2);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 70 * k);
      g.addColorStop(0, `rgba(190,245,255,${v.toFixed(3)})`); g.addColorStop(1, 'rgba(120,220,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); box(r); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      if (!label) return;
      ctx.globalAlpha = (1 - roof) * Math.min(1, a * 5) * Math.max(0, Math.min(1, (1.9 - a) * 2.5));
      ctx.font = `bold ${Math.round(9.5 * k)}px Share Tech Mono, monospace`; ctx.textAlign = 'center';
      ctx.fillStyle = '#8dffc4'; ctx.fillText(label, foot.x, foot.y - 6 * k);
      ctx.globalAlpha = 1 - roof;
    });
    ctx.restore();
    return true;
  }

  return { CFG, ORDER, begin, active, state, update, canSkip, finish, cancel, draw };
})();

if (typeof window !== 'undefined') window.Preflight = Preflight;
