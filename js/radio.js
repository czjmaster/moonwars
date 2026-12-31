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
    if (_now && (_t >= _now.at + _now.d || (_q.length && _t >= _q[0].at && _t >= _now.at + (_now.said ?? 0)))) _now = null;      // nobody talks over a man who is speaking (update408)
    if (!_now && _q.length && _t >= _q[0].at) {
      _now = _q.shift();
      _voice?.stop?.();
      /* a recording, when there is one for every piece of the line (update408); the mumble of update390 for anybody else */
      const D = typeof window !== 'undefined' ? window.VoiceData : null, clips = D && _now.say?.map(k => D.at[k] ?? (/:N:/.test(k) ? null : undefined));
      _voice = clips && !clips.includes(undefined) && typeof Audio !== 'undefined' && Audio.radioClip ? Audio.radioClip(clips.filter(Boolean)) : null;
      if (_voice) { _now.at = _t; _now.said = _voice.seconds; _now.cps = _now.text.length / Math.max(0.5, _voice.seconds - 0.25); _now.d = _voice.seconds + 0.55; }
      else _voice = (typeof Audio !== 'undefined' && Audio.radioVoice) ? Audio.radioVoice(_now.text.length / LOOK.cps, _now.side === 'tower') : null;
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
  function typed(text, t, cps = LOOK.cps) { return String(text).slice(0, Math.max(0, Math.floor(t * cps))); }

  function draw(ctx, W, H, opts = {}) {
    if (!_now || !ctx) return null;
    const t = _t - _now.at, a = Math.max(0, Math.min(1, t / 0.15, (_now.d - t) / 0.2));
    if (a <= 0) return null;
    const col = LOOK.col[_now.side] ?? LOOK.col.tower, card = opts.card, foot = card ? card.y + 104 : H - (opts.foot ?? 0), x = card ? Math.round(W / 2 - card.w / 2) + 24 : opts.x ?? Math.round(W * 0.16);      // `card` { y, w }: on a plate of its own under the top bar, where the panels are up (update408)
    const out = typed(_now.text, t, _now.cps), on = out.length < _now.text.length;
    ctx.save();
    ctx.globalAlpha = a;
    if (card) { ctx.fillStyle = 'rgba(6,9,18,0.86)'; ctx.fillRect(x - 24, card.y, card.w, 92); ctx.fillStyle = col; ctx.fillRect(x - 24, card.y, 3, 92); }
    else { const g = ctx.createLinearGradient(0, foot - LOOK.h - 60, 0, foot);
    g.addColorStop(0, 'rgba(2,4,10,0)'); g.addColorStop(0.55, 'rgba(2,4,10,0.72)'); g.addColorStop(1, 'rgba(2,4,10,0.92)');
    ctx.fillStyle = g; ctx.fillRect(0, foot - LOOK.h - 60, W, LOOK.h + 60); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 20px Orbitron, monospace'; ctx.fillStyle = col;
    ctx.fillText(_now.who, x, foot - 66);
    bars(ctx, x + (ctx.measureText?.(_now.who)?.width ?? _now.who.length * 14) + 18, foot - 73, t, on, col);
    ctx.font = '26px Share Tech Mono, monospace'; ctx.fillStyle = '#f2f6ff';
    ctx.fillText(out + (on && Math.floor(t * 8) % 2 ? '_' : ''), x, foot - 30);
    ctx.restore();
    return { who: _now.who, text: out, x, y: foot - LOOK.h, h: LOOK.h };
  }

  /* ── WHAT THEY SAY ── (update408, jj 31.12: „te przed startem, jak wylatuje statek, ble ble ble, jest słabe — powinien być jakiś lektor, głos z tower control, tak profesjonalne”) The words
     of real traffic: who is called, who calls, the clearance; short, and no jokes. `{N}` is her name, `|` parts what is spoken in one breath: every piece is a recording of its own
     (tools/voice/say.py → js/voicedata.js), so any ship can be called by her name. Two lines while her modules wake, three while the roof opens and she goes. */
  const LAUNCH = [
    { wake: [['tower', '{N},|Luna Tower. Radio check.'], ['ship', 'Tower,|{N}.|Five by five. Request start-up.']],
      go:   [['tower', '{N},|start-up approved. Bay doors opening.'], ['ship', '{N},|ready for departure.'], ['tower', '{N},|cleared for lift-off.']] },
    { wake: [['tower', '{N},|Luna Tower. Bay is sealed. Confirm crew aboard.'], ['ship', '{N},|crew aboard, hatches locked. Starting reactor.']],
      go:   [['tower', '{N},|bay pressure is zero. Doors are moving.'], ['ship', 'Tower,|{N}.|All systems green.'], ['tower', '{N},|you are cleared to depart, lane two.']] },
    { wake: [['tower', '{N},|Luna Tower. You are first for departure.'], ['ship', 'Tower,|{N}.|Copy, number one. Powering up.']],
      go:   [['tower', '{N},|traffic is clear. Opening bay doors.'], ['ship', '{N},|holding for clearance.'], ['tower', '{N},|cleared for lift-off. Safe flight.']] },
    { wake: [['tower', '{N},|Luna Tower. Go ahead with your checklist.'], ['ship', '{N},|reactor start. Running the checklist.']],
      go:   [['tower', '{N},|reactor reads normal. Doors opening.'], ['ship', '{N},|checklist complete. Ready to go.'], ['tower', '{N},|lift-off approved. Contact us on return.']] },
  ];
  /** Leaving a port: the port's own controller, and shorter. */
  const PORT = [
    [['port', '{N},|port control. Clamps released, doors open.'], ['ship', 'Control,|{N}.|Departing.']],
    [['port', '{N},|port control. You are clear of the sleeve.'], ['ship', '{N},|copy. Departing now.']],
    [['port', '{N},|port control. The lane is clear, you may depart.'], ['ship', 'Control,|{N}.|On our way.']],
  ];
  /** The last hull of a contract coming down, called by those who watched. */
  const BOSS = { tower: [['tower', 'All stations,|Luna Tower. Apophis is down. I say again, Apophis is down.'], ['ship', 'Tower,|{N}.|Target destroyed. Coming home.']],
                 carrier: [['tower', '{N},|Luna Tower. We see the carrier breaking up. Confirm.'], ['ship', 'Tower,|{N}.|Target destroyed. Coming home.']] };
  let _last = { launch: -1, port: -1 };
  function _pick(list, key) {
    let i = Math.floor(Math.random() * list.length);
    if (i === _last[key]) i = (i + 1) % list.length;
    _last[key] = i;
    return list[i];
  }
  const VOICE = { tower: 'T', ship: 'S', port: 'P' };
  const _lines = (rows, name, ats) => rows.map(([side, text], i) => ({ at: ats[i], side: side === 'ship' ? 'ship' : 'tower', who: side === 'tower' ? 'LUNA TOWER' : side === 'port' ? 'PORT CONTROL' : String(name).toUpperCase(),
    text: text.split('|').join(' ').replace(/\{N\}/g, name), say: text.split('|').map(p => VOICE[side] + ':' + (/^\{N\}[,.]$/.test(p) ? 'N:' + name : p)) }));
  /** A launch's words: { wake: lines, go: lines }, timed to preflight.js and DockArt's DEPART. */
  function launchLines(name) {
    const s = _pick(LAUNCH, 'launch');
    return { wake: _lines(s.wake, name, [0.35, 2.45]), go: _lines(s.go, name, [0.1, 2.25, 4.0]) };
  }
  function portLines(name) { return _lines(_pick(PORT, 'port'), name, [0.25, 2.7]); }
  /** …and the end of a boss: `tower` or the carrier. */
  function bossLines(name, tower) { return _lines(BOSS[tower ? 'tower' : 'carrier'], name, [1.9, 5.2]); }

  return { LOOK, LAUNCH, PORT, queue, clear, busy, current, update, draw, bars, typed, lengthOf, launchLines, portLines, bossLines, BOSS };
})();

if (typeof window !== 'undefined') window.Radio = Radio;
