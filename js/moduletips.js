/* ══════════════════════════════════════════════════════════════════════════════════════════════════
 * MODULETIPS — MARCUS EXPLAINS A MODULE THE FIRST TIME IT MATTERS (update304)
 *
 * jj 5.12: „story powinno tak prowadzić, na początku w grze, aby gracz dowiedział się, jak działa każdy moduł,
 * jakie funkcje". In a NEW game (Story's `fresh`), in a fight, the first time a module of hers matters, a small card
 * from Marcus: what it does, what a hand at its console gives, one thing to do with it. The fight goes on under it;
 * it goes by itself, or with a click on it. Each module once a game (`Base.get().story.modules`); one card at a time,
 * a few seconds between two. Older saves (no `fresh`) are shown nothing — they know their ships.
 *
 * WHEN: weapons as the first fight opens; shields when a shot first takes one of her bars; engines and the helm a
 * little later; the reactor after that; life support when the air in a room first drops; the medbay when one of hers
 * is first hurt; every other module she has, one by one, later in a fight. Only modules she HAS.
 * ══════════════════════════════════════════════════════════════════════════════════════════════════ */
const ModuleTips = (() => {
  const TIPS = {
    weapons:    { name: 'WEAPONS', what: 'Charges your guns while it has power — each gun needs its share.',
                  hand: 'A hand at the console charges them faster.', tip: 'Click a charged gun, then a room on their ship.' },
    shields:    { name: 'SHIELDS', what: 'Each layer stops one shot before it reaches the hull, then comes back.',
                  hand: 'Manned, the layers come back sooner.', tip: 'Ion shots strip layers — keep it powered.' },
    engines:    { name: 'ENGINES', what: 'More power, more of their shots miss you — EVD on its screen.',
                  hand: 'A hand at the drive adds to it.', tip: 'They also carry you out of a fight when you jump.' },
    piloting:   { name: 'THE HELM', what: 'With nobody at the helm she cannot dodge at all, and cannot jump.',
                  hand: 'A pilot at the yokes: the dodge counts.', tip: 'Keep somebody there, always.' },
    reactor:    { name: 'THE REACTOR', what: 'Every module runs on what it makes — the bars under each module.',
                  hand: 'Manned, it holds better when it is hit.', tip: 'Give power to what matters now; take it from what can wait.' },
    oxygen:     { name: 'LIFE SUPPORT', what: 'Keeps the air in her rooms. Stopped — or a hole in the hull — and the air drains.',
                  hand: 'A hand at the console pumps one level more.', tip: 'Thin air hurts the crew: fix the hole, power the O₂.' },
    medbay:     { name: 'THE MEDBAY', what: 'A hurt crewman standing in it heals.', hand: 'The more power, the faster.',
                  tip: 'Send the wounded there — between fights and during them.' },
    artillery:  { name: 'ARTILLERY', what: 'A heavy gun of its own, charging slowly, firing by itself.',
                  hand: 'Manned, it loads faster.', tip: 'Missiles and torpedoes come from its magazine.' },
    autorepair: { name: 'AUTO-REPAIR', what: 'Its drones mend damaged modules without a hand.',
                  hand: 'A mechanic there sends them out sooner.', tip: 'Not for holes in the hull — those want hands.' },
    carbonite:  { name: 'THE CRYO BAY', what: 'Frozen prisoners keep here — alive, quiet, worth money.',
                  hand: 'It needs power, or they thaw.', tip: 'Board, take them, bring them home to the WANTED board.' },
    cloaking:   { name: 'THE CLOAK', what: 'For a few seconds they cannot see you — most shots miss.',
                  hand: 'Manned, it comes back sooner.', tip: 'Use it as their big gun is about to fire.' },
    tractor:    { name: 'THE TRACTOR BEAM', what: 'Holds their ship so it cannot run.', hand: 'More power, stronger hold.',
                  tip: 'Hold a ship you mean to board or finish.' },
    hangar:     { name: 'THE HANGAR', what: 'Your fighter launches from it, and comes back to be repaired.',
                  hand: 'A pilot or a robot flies it.', tip: 'LAUNCH and RECALL on its console.' },
  };
  /** When each comes by itself, seconds into a fight (a trigger can bring it sooner). */
  const AT = { weapons: 1.5, shields: 16, engines: 24, piloting: 30, reactor: 38, oxygen: 48, medbay: 56 };
  const OTHER_AT = 64, OTHER_STEP = 12;
  /* top middle, under the top bar — clear of the crew list (left) and the enemy's panel (right) */
  /* update305 (jj 6.12: „tekst za szybko znika, gracz może nie zdążyć przeczytać"): 18 s on screen (was 11), a click still puts it away */
  const CARD = { W: 360, H: 104, X: 460, Y: 60, LIFE: 18, GAP: 5, FADE: 0.35 };

  let _cur = null;            // { type, t }
  let _gap = 0;               // seconds since the last went
  let _fightT = 0;
  let _rect = null;

  const _story = () => { try { return (typeof Base !== 'undefined' && Base.get) ? Base.get().story : null; } catch (e) { return null; } };
  /** Do cards show in this game at all? (a new game only) */
  function active() { const s = _story(); return !!(s && s.fresh); }
  function seen(type) { return !!_story()?.modules?.includes(type); }
  function _mark(type) {
    const s = _story(); if (!s) return;
    s.modules = s.modules ?? [];
    if (!s.modules.includes(type)) s.modules.push(type);
    try { Save.save?.(); } catch (e) { /* later */ }
  }
  /** A fight began: its clock from zero. */
  function beginFight() { _fightT = 0; }

  /** What is due now on this ship: the first unseen module that matters or whose time has come. */
  function due(ship, fightT) {
    if (!ship?.getSystem) return null;
    const has = (t) => !!ship.getSystem(t);
    const order = ['weapons', 'shields', 'engines', 'piloting', 'reactor', 'oxygen', 'medbay'];
    const hit = {
      shields: () => (ship.shieldMax ?? 0) > 0 && ship.shieldBars < ship.shieldMax,
      oxygen: () => { try { return [...(ship.oxygen?._rooms?.values?.() ?? [])].some(r => r.level < 0.92); } catch (e) { return false; } },
      medbay: () => (ship.crew ?? []).some(c => c && !c.isPet && c.alive !== false && c.maxHp > 0 && c.hp < c.maxHp * 0.75),
    };
    for (const t of order) {
      if (seen(t) || !has(t)) continue;
      if (fightT >= AT[t] || hit[t]?.()) return t;
    }
    const rest = Object.keys(TIPS).filter(t => !order.includes(t) && has(t) && !seen(t));
    if (rest.length && fightT >= OTHER_AT) return rest[0];
    return null;
  }

  /** Each frame of a fight. `ship`: ours. `click`: {x, y} when the mouse went down this frame. */
  function update(dt, ship, click = null) {
    if (!active()) { _cur = null; return; }
    _fightT += dt;
    if (_cur) {
      _cur.t += dt;
      const on = click && _rect && click.x >= _rect.x && click.x <= _rect.x + _rect.w && click.y >= _rect.y && click.y <= _rect.y + _rect.h;
      if (_cur.t >= CARD.LIFE || (on && _cur.t > 0.4)) { _cur = null; _gap = 0; }
      return on && _cur === null;
    }
    _gap += dt;
    if (_gap < CARD.GAP && _fightT > 2) return false;
    const t = due(ship, _fightT);
    if (t) { _cur = { type: t, t: 0 }; _mark(t); }
    return false;
  }

  /** The card, top middle under the HUD. */
  function draw(ctx, face = null) {
    if (!_cur) { _rect = null; return null; }
    const T = TIPS[_cur.type]; if (!T) return null;
    const a = Math.min(1, _cur.t / CARD.FADE, (CARD.LIFE - _cur.t) / CARD.FADE);
    const x = CARD.X, y = CARD.Y, w = CARD.W, h = CARD.H;
    _rect = { x, y, w, h };
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = 'rgba(10,14,24,0.94)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c8a860'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = '#1a2436'; ctx.fillRect(x + 8, y + 8, 52, 52);
    if (face) { ctx.imageSmoothingEnabled = false; ctx.drawImage(face, x + 8, y + 8, 52, 52); }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText('MARCUS · A MODULE', x + 70, y + 16);
    /* the module's own icon before its name (update305) */
    if (typeof Renderer !== 'undefined' && Renderer.drawSystemIcon) { ctx.save(); Renderer.drawSystemIcon(ctx, _cur.type, x + 78, y + 28, 14, '#ffd27a'); ctx.restore(); }
    ctx.fillStyle = '#fff2d0'; ctx.font = '13px Share Tech Mono, monospace';
    ctx.fillText(T.name, x + 90, y + 32);
    ctx.font = '10px Share Tech Mono, monospace';
    const lines = [[T.what, '#d8e2f0'], [T.hand, '#9fb4d0'], [T.tip, '#e8d8b0']];
    let ly = y + 48;
    lines.forEach(([txt, col]) => {
      ctx.fillStyle = col;
      _wrap(ctx, txt, w - 80).slice(0, 2).forEach(l => { ctx.fillText(l, x + 70, ly); ly += 12; });
    });
    /* the time it has left, a thin bar under it */
    ctx.fillStyle = 'rgba(200,168,96,0.5)';
    ctx.fillRect(x, y + h - 2, Math.round(w * Math.max(0, 1 - _cur.t / CARD.LIFE)), 2);
    ctx.restore();
    return { type: _cur.type, rect: _rect };
  }
  function _wrap(ctx, text, maxW) {
    const out = []; let cur = '';
    String(text).split(' ').forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = wd; } else cur = t; });
    if (cur) out.push(cur);
    return out;
  }

  return { TIPS, AT, CARD, active, seen, due, beginFight, update, draw,
           current: () => _cur, _reset: () => { _cur = null; _gap = 0; _fightT = 0; _rect = null; } };
})();

if (typeof window !== 'undefined') window.ModuleTips = ModuleTips;
