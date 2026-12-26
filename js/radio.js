/* ============================================================
   MOON WARS — radio.js  (update390)
   The tower and the ship talk.

   jj, 26.12 (after the trailer): „podoba mi się głos i animacja
   komunikacji, dodaj to też do gry". What the film had, in the game:
   a line at the foot of the screen — who speaks, his voice as a row of
   moving bars, his words typed out as he says them — and a voice over a
   bad channel that you can hear but not quite make out
   (Audio.radioVoice).

   `queue(lines)`   — [{ at, who, text, side }], `at` in seconds from now;
   `update(dt)`     — its clock; `draw(ctx, W, H)` — the line on the air;
   `clear()`        — off the air, the voice cut with it.
   Used by the launch from the base (preflight.js), the lift-off from a
   port and Harold's word at the landing (game.js). Only the ear and the
   eye: no rule asks it anything.
   ============================================================ */
'use strict';

const Radio = (() => {
  const LOOK = { on: true, cps: 34, hold: 1.0, bars: 22, col: { tower: '#7fd8ff', ship: '#ffc46b' }, h: 104 };
  let _q = [], _t = 0, _now = null, _voice = null;

  /** Seconds a line is on the air: typed at `cps`, then held. */
  const lengthOf = (text) => String(text).length / LOOK.cps + LOOK.hold;

  function queue(lines) {
    clear();
    if (!LOOK.on) return 0;
    const whole = (t) => (typeof Story !== 'undefined' && Story.say ? Story.say(t) : t);      // names put in before the typing
    _q = (lines ?? []).map(l => ({ at: 0, side: 'tower', ...l, text: whole(l.text), d: l.d ?? lengthOf(l.text) })).sort((a, b) => a.at - b.at);
    return _q.length ? Math.max(..._q.map(l => l.at + l.d)) : 0;
  }
  function clear() { _q = []; _t = 0; _now = null; _voice?.stop?.(); _voice = null; }
  function busy() { return !!_now || _q.length > 0; }
  function current() { return _now ? { ..._now, t: _t - _now.at } : null; }

  function update(dt) {
    if (!busy()) return;
    _t += dt;
    if (_now && (_t >= _now.at + _now.d || (_q.length && _t >= _q[0].at))) _now = null;
    if (!_now && _q.length && _t >= _q[0].at) {
      _now = _q.shift();
      _voice?.stop?.();
      _voice = (typeof Audio !== 'undefined' && Audio.radioVoice) ? Audio.radioVoice(_now.text.length / LOOK.cps, _now.side === 'tower') : null;
    }
  }

  /** His voice as bars: they move while he speaks and lie flat when he has said it. */
  function bars(ctx, x, y, t, speaking, col, n = LOOK.bars, tall = 15) {
    ctx.fillStyle = col;
    for (let j = 0; j < n; j++) {
      const h = speaking ? 3 + tall * Math.abs(Math.sin(t * (9 + (j % 5) * 3) + j * 1.9)) * Math.sin((j + 1) / (n + 1) * Math.PI) : 2;
      ctx.fillRect(x + j * 6, y - h / 2, 3, h);
    }
    return n * 6;
  }
  /** How much of the text is out after `t` seconds. */
  function typed(text, t) { return String(text).slice(0, Math.max(0, Math.floor(t * LOOK.cps))); }

  function draw(ctx, W, H, opts = {}) {
    if (!_now || !ctx) return null;
    const t = _t - _now.at, a = Math.max(0, Math.min(1, t / 0.15, (_now.d - t) / 0.2));
    if (a <= 0) return null;
    const col = LOOK.col[_now.side] ?? LOOK.col.tower, foot = H - (opts.foot ?? 0), x = opts.x ?? Math.round(W * 0.16);
    const out = typed(_now.text, t), on = out.length < _now.text.length;
    ctx.save();
    ctx.globalAlpha = a;
    const g = ctx.createLinearGradient(0, foot - LOOK.h - 60, 0, foot);
    g.addColorStop(0, 'rgba(2,4,10,0)'); g.addColorStop(0.55, 'rgba(2,4,10,0.72)'); g.addColorStop(1, 'rgba(2,4,10,0.92)');
    ctx.fillStyle = g; ctx.fillRect(0, foot - LOOK.h - 60, W, LOOK.h + 60);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 20px Orbitron, monospace'; ctx.fillStyle = col;
    ctx.fillText(_now.who, x, foot - 66);
    bars(ctx, x + (ctx.measureText?.(_now.who)?.width ?? _now.who.length * 14) + 18, foot - 73, t, on, col);
    ctx.font = '26px Share Tech Mono, monospace'; ctx.fillStyle = '#f2f6ff';
    ctx.fillText(out + (on && Math.floor(t * 8) % 2 ? '_' : ''), x, foot - 30);
    ctx.restore();
    return { who: _now.who, text: out, x, y: foot - LOOK.h, h: LOOK.h };
  }

  /* ── WHAT THEY SAY ── the tower and the ship before a launch: `{N}` is her name. Two lines while her modules wake, three
     while the roof opens and she goes; a different set each time, never the last one again. No secrets here, only men at work. */
  const LAUNCH = [
    { wake: [['tower', '{N}, tower. Radio check.'], ['ship', 'Loud and clear. Crew is aboard. Powering up.']],
      go:   [['tower', 'Bulkheads opening. Reactor is green.'], ['ship', '{N}, ready for departure.'], ['tower', 'You are cleared. Come back to us, {N}.']] },
    { wake: [['tower', '{N}, this is tower. Do you read?'], ['ship', 'We read you. Everyone at his post. Waking her up.']],
      go:   [['tower', 'Good lights from here. Opening the roof.'], ['ship', 'Engines are warm. {N} is ready.'], ['tower', 'The lane is yours. Fly safe, {N}.']] },
    { wake: [['tower', 'Tower to {N}. The board is yours.'], ['ship', 'Board is dark. Starting her now.']],
      go:   [['tower', 'I see your lamps. Bulkheads moving.'], ['ship', 'Holding for your word, tower.'], ['tower', 'Go, {N}. We will leave a light on.']] },
    { wake: [['tower', '{N}, tower. How do you hear me?'], ['ship', 'Five by five. Doors sealed. Reactor first.']],
      go:   [['tower', 'Pad is clear. Roof is opening.'], ['ship', 'Gear and engines, all good. {N} is ready.'], ['tower', 'Cleared to go. Bring them all home, {N}.']] },
  ];
  /** Leaving a port: the port's own voice, a stranger's, and shorter. */
  const PORT = [
    [['tower', 'Clamps are off, {N}. Roof is opening.'], ['ship', 'Thank you, port. {N} is away.']],
    [['tower', '{N}, you are clear of the sleeve.'], ['ship', 'Copy. Easy on the lamps, we are going.']],
    [['tower', 'Port to {N}. The lane is empty. Go.'], ['ship', 'Going. See you on the way back.']],
  ];
  let _last = { launch: -1, port: -1 };
  function _pick(list, key) {
    let i = Math.floor(Math.random() * list.length);
    if (i === _last[key]) i = (i + 1) % list.length;
    _last[key] = i;
    return list[i];
  }
  const _lines = (rows, name, ats) => rows.map(([side, text], i) => ({ at: ats[i], side, who: side === 'tower' ? 'TOWER' : String(name).toUpperCase(),
    text: text.replace(/\{N\}/g, name) }));
  /** A launch's words: { wake: lines, go: lines }, timed to preflight.js and DockArt's DEPART. */
  function launchLines(name) {
    const s = _pick(LAUNCH, 'launch');
    return { wake: _lines(s.wake, name, [0.35, 2.45]), go: _lines(s.go, name, [0.1, 2.25, 4.0]) };
  }
  function portLines(name) { return _lines(_pick(PORT, 'port'), name, [0.25, 2.7]).map((l, i) => i ? l : { ...l, who: 'PORT' }); }

  return { LOOK, LAUNCH, PORT, queue, clear, busy, current, update, draw, bars, typed, lengthOf, launchLines, portLines };
})();

if (typeof window !== 'undefined') window.Radio = Radio;
