/* ============================================================
   MOON WARS — eventview.js  (update136)
   The event window: somebody TELLS you what is happening.

   jj, 15.10: "zrób je fajnie, tak że dana osoba niby rusza ustami a
   tekst się pisze tak jakby gadała, nie od razu cały tekst".

   WHO SPEAKS
     us    one of ours reports it — the man at the helm if there is
           one, else any of the crew, else the commander. He speaks
           the narration.
     them  the other party, when the event has one (`ev.speaker`): a
           pirate on the channel, a dock hand, a surrendering crew.
           Whatever is inside "double quotes" is THEIR line, and their
           mouth moves while it is typed; the rest is ours.

   THE TEXT TYPES ITSELF at CPS characters a second, with a breath
   after a full stop or a comma. The mouth follows the letter being
   typed: a vowel opens it wide, a consonant half, a space or a stop
   closes it — held a few frames so it reads as speech, not flicker.

   THE CHOICES ARE THERE FROM THE FIRST FRAME (you can read them while
   he talks) but dim and locked; a click or SPACE while he is talking
   finishes the sentence instead of taking a choice by accident. Once
   the text is out they light up, and 1–4 pick them.

   Drawing and the hit test are the same function: `draw` returns the
   rectangles it painted, and game.js clicks on those.
   ============================================================ */

'use strict';

const EventView = (() => {
  const CPS = 50;                       // characters per second
  const BREATH = { '.': 0.24, '!': 0.24, '?': 0.24, ',': 0.1, ';': 0.12, ':': 0.12, '—': 0.14 };
  const MOUTH_HOLD = 0.075;             // a mouth shape lasts at least this long
  const PANEL_W = 820;
  const PORTRAIT = 96;                  // 2 × the 48 px face, so every pixel stays square
  const COL_W = 124;                    // a portrait column
  const LINE_H = 21;
  const CHOICE_H = 38, CHOICE_GAP = 8;

  const COL = {
    panel: '#0c111e', panel2: '#101828', line: '#1e2d4a', line2: '#2a3d5e',
    text: '#c8d8f0', speech: '#eef4ff', dim: '#7a90a8', faint: '#4a5a70',
    ours: '#4db8ff', hostile: '#ff5566', stranger: '#ffd780',
    good: '#1aff8c', bad: '#ff5566',
  };

  let _v = null;

  /* ── TEXT ─────────────────────────────────────────────── */

  /** Who owns each character: 'us', 'them' or null. A quote mark
   *  belongs to the speech it opens or closes. With nobody on the
   *  other end, the quotes are ours too. */
  function owners(text, hasUs, hasThem) {
    const out = new Array(text.length);
    let inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"') { out[i] = hasThem ? 'them' : (hasUs ? 'us' : null); inQ = !inQ; continue; }
      out[i] = (inQ && hasThem) ? 'them' : (hasUs ? 'us' : null);
    }
    return out;
  }

  /** The mouth a character makes: 'b' wide (vowel), 'a' half (other
   *  letter or digit), null shut. */
  function mouthFor(ch) {
    if (!ch) return null;
    if (/[aeiouyąęó]/i.test(ch)) return 'b';
    if (/[a-z0-9ąćęłńóśźż']/i.test(ch)) return 'a';
    return null;
  }

  /** Seconds to wait after typing `ch` (with `next` after it). */
  function delayAfter(ch, next) {
    const base = 1 / CPS;
    if (BREATH[ch] && (next === ' ' || next === '"' || next === undefined)) return base + BREATH[ch];
    return base;
  }

  /** Word-wrap the WHOLE text up front, so lines never jump while it
   *  types. Returns [{ from, to }] index ranges into the text. */
  function wrap(text, width, measure, extra = null) {
    const lines = [];
    let from = 0, lastSpace = -1, i = 0;
    while (i < text.length) {
      if (text[i] === ' ') lastSpace = i;
      if (measure(text.slice(from, i + 1)) + (extra ? extra(from, i + 1) : 0) > width && i > from) {
        const cut = lastSpace > from ? lastSpace : i;
        lines.push({ from, to: cut });
        from = text[cut] === ' ' ? cut + 1 : cut;
        lastSpace = -1;
        i = from;
        continue;
      }
      i++;
    }
    if (from < text.length) lines.push({ from, to: text.length });
    return lines;
  }

  /* ── THE VIEW ─────────────────────────────────────────── */

  function _seedOf(sp) {
    if (!sp) return 0;
    if (sp.rec && typeof CrewArt !== 'undefined') return CrewArt.seedOf(sp.rec);
    if (Number.isFinite(sp.seed)) return sp.seed | 0;
    return (typeof CrewArt !== 'undefined') ? CrewArt.strHash(`${sp.name ?? ''}|${sp.role ?? ''}`) : 1;
  }

  function open(ev, opts = {}) {
    const raw = String(ev?.text ?? ''), text = (typeof Story !== 'undefined' && Story.say) ? Story.say(raw) : raw;      // typed letter by letter: the names first (update385)
    const us = opts.reporter || null;
    const them = ev?.speaker || null;
    _v = {
      ev, text, us, them,
      own: owners(text, !!us, !!them),
      t: 0, idx: 0, acc: 0, doneAt: null,
      lastCharAt: -1, lastChar: '',
      mouth: { us: { shape: null, until: 0 }, them: { shape: null, until: 0 } },
      seeds: { us: _seedOf(us), them: _seedOf(them) },
      blips: 0,
    };
    if (!text.length) _v.doneAt = 0;
    return _v;
  }

  function reset() { _v = null; }
  function view() { return _v; }
  function done() { return !!_v && _v.doneAt !== null; }

  /** Finish the sentence now. */
  function skip() {
    if (!_v || _v.doneAt !== null) return;
    _v.idx = _v.text.length;
    _v.doneAt = _v.t;
  }

  /** Who is talking this instant: 'us', 'them' or null. */
  function speaking() {
    if (!_v || _v.doneAt !== null || _v.idx === 0) return null;
    if (_v.t - _v.lastCharAt > 0.3) return null;
    return _v.own[Math.max(0, _v.idx - 1)] || null;
  }

  function update(dt, ev) {
    if (!ev) { _v = null; return; }
    if (!_v || _v.ev !== ev) return;           // opened by the first draw
    _v.t += dt;
    if (_v.doneAt !== null) return;
    _v.acc += dt;
    const T = _v.text;
    while (_v.idx < T.length) {
      const d = delayAfter(T[_v.idx - 1], T[_v.idx]);
      if (_v.idx > 0 && _v.acc < d) break;
      if (_v.idx > 0) _v.acc -= d;
      const ch = T[_v.idx];
      _v.idx++;
      _v.lastChar = ch;
      _v.lastCharAt = _v.t;
      const who = _v.own[_v.idx - 1];
      // a syllable now and then — every third letter, at his own pitch
      if (who && /[a-z]/i.test(ch) && (++_v.blips % 3 === 0)
          && typeof Audio !== 'undefined' && Audio.sfx?.voiceBlip) {
        const s = _v.seeds[who] >>> 0;
        Audio.sfx.voiceBlip(0.8 + (s % 50) / 100 + (who === 'them' ? -0.12 : 0));
      }
    }
    if (_v.idx >= T.length) _v.doneAt = _v.t;
    // the mouths
    ['us', 'them'].forEach(who => {
      const m = _v.mouth[who];
      if (_v.t < m.until) return;
      const talking = speaking() === who;
      m.shape = talking ? mouthFor(_v.lastChar) : null;
      m.until = _v.t + MOUTH_HOLD;
    });
  }

  /** A blink: each face on its own clock, 0.12 s every 3–5 s. */
  function blinking(seed, t) {
    const s = seed >>> 0;
    const period = 3 + (s % 200) / 100;
    const phase = (s % 997) / 997 * period;
    return ((t + phase) % period) < 0.12;
  }

  /* THE THINGS IT NAMES, WITH THEIR ICONS (update287, jj 2.12: „jak jest info o poddaniu się, to tam też ikonki powinny
     być — He2, CC, air; wszędzie ikonki informacyjne, jeżeli coś mówi o jakiejś rzeczy"): every word RichText knows
     (He2, CC, air, hull, fuel, knowledge…) gets its icon in front of it as it types out. index → { icon, col }. */
  const ICON_W = 16;
  function _iconsOf(v) {
    if (!v) return new Map();
    if (v.icons) return v.icons;
    v.icons = new Map();
    if (typeof RichText !== 'undefined' && RichText.spans) {
      RichText.spans(v.text ?? '').forEach(sp => { if (sp.icon || sp.sprite) v.icons.set(sp.from, { icon: sp.icon, sprite: sp.sprite, col: sp.col }); });
    }
    return v.icons;
  }

  /* ── LAYOUT ───────────────────────────────────────────── */

  function layout(ev, W, H, measure) {
    const v = _v;
    const us = !!v?.us, them = !!v?.them;
    const x = Math.round(W / 2 - PANEL_W / 2);
    const tx = x + 24 + (us ? COL_W + 16 : 0);
    const tr = x + PANEL_W - 24 - (them ? COL_W + 16 : 0);
    const icons = _iconsOf(v);
    const lines = wrap(v?.text ?? '', tr - tx - 24, measure, icons.size ? (a, b) => {
      let n = 0; icons.forEach((_, k) => { if (k >= a && k < b) n++; }); return n * ICON_W;
    } : null);
    const textH = Math.max(1, lines.length) * LINE_H + 28;
    const bodyH = Math.max(us || them ? 172 : 0, textH);
    const n = ev?.choices?.length ?? 0;
    const rowH = _rowH(ev), choicesH = n ? n * (rowH + CHOICE_GAP) - CHOICE_GAP : 0;
    const PH = 66 + bodyH + 16 + choicesH + 34;
    const y = Math.max(8, Math.round(H / 2 - PH / 2));
    const by = y + 66;
    const cy = by + bodyH + 16;
    return {
      panel: { x, y, w: PANEL_W, h: PH },
      text: { x: tx, y: by, w: tr - tx, h: bodyH },
      lines,
      us: us ? { x: x + 24, y: by } : null,
      them: them ? { x: x + PANEL_W - 24 - COL_W, y: by } : null,
      choices: (ev?.choices ?? []).map((c, i) => ({
        i, x: x + 24, y: cy + i * (rowH + CHOICE_GAP), w: PANEL_W - 48, h: rowH,
      })),
      hintY: y + PH - 14,
    };
  }

  /* ── WHAT A CHOICE MEANS (update276, C18 stage 4) ─────────
     What is CERTAIN about it, in the game's colours: a cost in red (unless the button already says it), a fight and a
     risk in amber, what it brings in green — the kind, not the amount, where the amount is a roll. */
  function choiceHint(c) {
    const r = c?.result ?? {}, label = String(c?.label ?? ''), out = [];
    const saysCC = /\bCC\b/.test(label);
    const neg = Array.isArray(r.scrap) ? (r.scrap[1] < 0 ? r.scrap : null) : (r.scrap < 0 ? [r.scrap, r.scrap] : null);
    if (r.cost > 0 && !saysCC) out.push(`[-]{cc:\u2212${r.cost} CC}[/]`);
    else if (neg && !saysCC) out.push(`[-]{cc:\u2212${-neg[1]}${neg[0] !== neg[1] ? '–' + -neg[0] : ''} CC}[/]`);
    if (r.combat) out.push('[!]{fight:a fight}[/]');
    if (r.dockWreck) out.push(`[*]dock ${r.seconds ?? ''} s[/]` + (r.hazard ? ' [-]{fire:venting}[/]' : ''));
    /* NOBODY TO SEND ACROSS (update289, autoplay: docked with 3 knowledge, BOARDING refused, the hulk left as it was —
       hull scraped and He2 burned for nothing): the choice says so before the clamps bite. */
    if (r.dockWreck && typeof Commander !== 'undefined' && Commander.orderRefusal && Commander.orderRefusal('board')) {
      out.push(Commander.active?.()
        ? `[-]boarding needs {knowledge:${Commander.orderCost?.('board') ?? 5} knowledge}, ${Math.floor(Commander.knowledge?.(Commander.active()) ?? 0)} left[/]`
        : '[-]no commander to send a party[/]');
    }
    /* the module's own badge in front of its name (update287) */
    if (r.system_upgrade) {
      const lbl = (typeof SYSTEM_DEFS !== 'undefined' && SYSTEM_DEFS[r.system_upgrade]?.label) || r.system_upgrade;
      out.push(typeof RichText !== 'undefined' && RichText.TERMS['mod_' + r.system_upgrade]
        ? `[+]+1 level: [/]{mod_${r.system_upgrade}:${lbl}}` : `[+]+1 level: ${lbl}[/]`);
    }
    if (r.risk === 'crew_damage') out.push('[!]{hp:someone may get hurt}[/]');
    if (r.system_damage) out.push('[!]{repair:a module may break}[/]');
    if (r.crew) out.push('[+]+1 crew[/]');
    if (r.pet) out.push('[+]a pet[/]');
    const pos = (x) => Array.isArray(x) ? x[1] > 0 : x > 0;
    /* THE AMOUNTS, EACH WITH ITS ICON (update291, jj 3.12: „przy poddaniu się nie widzę, aby w info tekstowych były
       ikonki — że chodzi o H2 czy o cokolwiek"): a surrender's tribute said „● CC" and nothing of the He2, the air or the
       gun that came with it. */
    const amt = (x) => Array.isArray(x) ? (x[0] === x[1] ? `${x[0]}` : `${x[0]}–${x[1]}`) : `${x}`;
    if (pos(r.scrap) && !r.dockWreck) out.push(`[+]{cc:+${amt(r.scrap)} CC}[/]`);
    if (pos(r.fuel) && !/He2/.test(label)) out.push('[+]{he2:He2}[/]');
    if (pos(r.air) && !/\bair\b/i.test(label)) out.push(`[+]{air:+${amt(r.air)} L air}[/]`);
    if (r.weaponReward) {
      const g = (typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[r.weaponReward]?.label) || 'a gun';
      out.push(`[+]{dmg:${g}}[/]`);
    }
    if (r.fuel < 0 && !/He2/.test(label)) out.push('[-]{he2:He2}[/]');
    if (pos(r.missiles)) out.push('[+]{missile:missiles}[/]');
    return out.join('  ');
  }

  /* THE SAME, IN PICTURES, THE CREW'S APART FROM THE SHIP'S (update411, jj 1.01: „okno z wyborem — info powinno być z ikonkami (powietrze to ikona itd.) i oddzielone, co dotyczy załogi, a co statku”): under the answer two
     columns, CREW and SHIP, each thing its icon and its number — green what comes, red what goes, amber what may go wrong. [{ g: 'crew' | 'ship', icon, t, k: '+' | '-' | '!' | '.' }] */
  function effects(c) {
    const r = c?.result ?? {}, out = [], amt = (x) => (Array.isArray(x) ? (x[0] === x[1] ? `${Math.abs(x[0])}` : `${Math.min(Math.abs(x[0]), Math.abs(x[1]))}–${Math.max(Math.abs(x[0]), Math.abs(x[1]))}`) : `${Math.abs(x)}`);
    const way = (x) => (Array.isArray(x) ? (x[1] > 0 ? '+' : x[0] < 0 ? '-' : null) : x > 0 ? '+' : x < 0 ? '-' : null), put = (g, icon, t, k) => out.push({ g, icon, t, k });
    if (r.cost > 0) put('ship', 'credits', `−${r.cost} CC`, '-');
    for (const [key, icon, unit] of [['scrap', 'credits', ' CC'], ['fuel', 'fuel', ''], ['air', 'air', ' L'], ['missiles', 'ammo', '']]) { const w = way(r[key]); if (w && !(key === 'scrap' && (r.dockWreck || r.cost > 0 && w === '-'))) put('ship', icon, `${w === '+' ? '+' : '−'}${amt(r[key])}${unit}`, w); }
    if (r.housePay?.tankFuel) put('ship', 'fuel', `+${r.housePay.tankFuel}`, '+'); if (r.housePay?.tankAir) put('ship', 'air', `+${r.housePay.tankAir} L`, '+');
    if (r.weaponReward) put('ship', 'dmg', (typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[r.weaponReward]?.label) || 'a gun', '+');
    if (r.system_upgrade) put('ship', 'mod_' + r.system_upgrade, `${(typeof SYSTEM_DEFS !== 'undefined' && SYSTEM_DEFS[r.system_upgrade]?.label) || r.system_upgrade} +1`, '+');
    if (r.system_damage) put('ship', 'repair', 'a module may break', '!'); if (r.combat) put('ship', 'fight', 'a fight', '!');
    if (r.dockWreck) { put('ship', 'cargo', `dock ${r.seconds ?? ''} s`, '.'); if (r.hazard) put('ship', 'fire', 'she is venting', '!'); }
    if (r.destroyDerelict) put('ship', 'credits', r.takeBody ? '+ CC for his body' : '+ CC for the wreck', '+'); if (r.searchDerelict) put('crew', 'crew', 'go aboard', '.');
    if (r.crew) put('crew', 'crew', '+1 hand', '+'); if (r.pet) put('crew', 'pet', '+ a pet', '+'); if (r.risk === 'crew_damage') put('crew', 'medical', 'may get hurt', '!');
    if (r.dockWreck) { const no = typeof Commander !== 'undefined' && Commander.orderRefusal ? Commander.orderRefusal('board') : null; if (!no) put('crew', 'crew', 'a party boards', '.'); else if (Commander.active?.()) put('crew', 'knowledge', `boarding: ${Commander.orderCost?.('board') ?? 5}, have ${Math.floor(Commander.knowledge?.(Commander.active()) ?? 0)}`, '-'); else put('crew', 'knowledge', 'no commander to board', '-'); }
    return out;
  }
  const KCOL = { '+': '#3df0a0', '-': '#ff6f80', '!': '#ffc04a', '.': '#bcd0ea' }, TALL_H = 60;
  /** Rows are taller where there is something to show under the answers. */
  const _rowH = (ev) => (KIT_ON() && (ev?.choices ?? []).some(c => effects(c).length || (c.result?.karma && typeof Commander !== 'undefined' && Commander.active?.())) ? TALL_H : CHOICE_H);
  function _effIcon(ctx, name, x, y, z, col) {
    if (name === 'crew' || name === 'pet') { if (typeof UIKit !== 'undefined' && UIKit.icon && UIKit.icon(ctx, name === 'crew' ? 'crew' : 'paw', x + z / 2, y + z / 2, z, col) !== false) return; }
    const T = typeof RichText !== 'undefined' && RichText.TERMS[name]; if (T && RichText.drawIcon(ctx, { icon: T.icon, sprite: T.sprite, col }, x, y, z)) return; if (typeof Renderer !== 'undefined' && Renderer.drawStatIcon) Renderer.drawStatIcon(ctx, name, x, y, z, col);
  }
  /** The two columns under an answer. */
  function _drawEffects(ctx, c, r, x0, km) {
    const E = effects(c); if (km) E.push({ g: 'crew', icon: 'maat', t: `${km > 0 ? '+' : ''}${km} Ma'at`, k: km > 0 ? '+' : '-' });
    const mid = r.x + Math.round(r.w * 0.44), y = r.y + 31, h = 21;
    [['crew', 'CREW', x0, mid - 10, '#6cc4ff'], ['ship', 'SHIP', mid, r.x + r.w - 12, '#e9bd62']].forEach(([g, word, a, b, col]) => {
      const L = E.filter(e => e.g === g); ctx.save(); ctx.globalAlpha *= L.length ? 1 : 0.38; ctx.fillStyle = 'rgba(4,8,16,0.55)'; ctx.beginPath(); ctx.roundRect(a, y, b - a, h, 3); ctx.fill(); ctx.fillStyle = col; ctx.fillRect(a, y + 2, 2, h - 4);
      ctx.font = 'bold 9px Share Tech Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(word, a + 8, y + 14); let x = a + 40;
      if (!L.length) { ctx.fillStyle = '#7a8aa0'; ctx.font = '11px Share Tech Mono, monospace'; ctx.fillText('—', x, y + 14.5); }
      ctx.font = 'bold 12px Share Tech Mono, monospace'; L.forEach(e => { const w = ctx.measureText(e.t).width; if (x + 17 + w > b) return; _effIcon(ctx, e.icon, x, y + 3, 15, KCOL[e.k]); ctx.fillStyle = KCOL[e.k]; ctx.fillText(e.t, x + 19, y + 15); x += 19 + w + 13; }); ctx.restore();
    });
  }

  /* ── DRAWING ──────────────────────────────────────────── */

  function _bracket(ctx, x, y, w, h, col, len = 10) {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
    ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
    ctx.moveTo(x + w, y + h - len); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - len, y + h);
    ctx.moveTo(x + len, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - len);
    ctx.stroke();
  }

  /** A line that has to fit `w`: a smaller hand first (down to 8 px), letters lost only after that (update375). */
  function _small(ctx, s, w) {
    const m = /(\d+(?:\.\d+)?)px/.exec(ctx.font ?? ''); let px = m ? +m[1] : 11;
    while (px > 8 && ctx.measureText(String(s ?? '')).width > w) { px -= 0.5; ctx.font = ctx.font.replace(/[\d.]+px/, `${px}px`); }
    return _fit(ctx, s, w);
  }
  function _fit(ctx, s, w) {
    s = String(s ?? '');
    if (ctx.measureText(s).width <= w) return s;
    while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1);
    return s + '…';
  }

  function _accentOf(who, sp) {
    if (who === 'us') return COL.ours;
    return sp?.patrol ? '#5fe8ff' : sp?.hostile ? COL.hostile : COL.stranger;
  }

  function _portrait(ctx, who, sp, at) {
    const v = _v;
    const accent = _accentOf(who, sp);
    const talking = speaking() === who;
    const fx = at.x + (COL_W - PORTRAIT - 12) / 2, fy = at.y;
    const fw = PORTRAIT + 12;
    // the frame
    ctx.fillStyle = '#070b14';
    ctx.fillRect(fx, fy, fw, fw);
    ctx.strokeStyle = talking ? accent : COL.line2; ctx.lineWidth = 1;
    ctx.strokeRect(fx + 0.5, fy + 0.5, fw - 1, fw - 1);
    if (talking) {
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 12;
      ctx.strokeRect(fx + 0.5, fy + 0.5, fw - 1, fw - 1); ctx.restore();
    }
    // the face
    const seed = v.seeds[who];
    if (typeof CrewArt !== 'undefined') {
      const colour = sp.colour ?? (sp.rec && typeof crewColor === 'function' ? crewColor(sp.rec) : '#8a8d93');
      const face = { ...CrewArt.faceOf(seed, sp.rec?.race ?? sp.race ?? null) };
      face.talk = v.mouth[who].shape;
      face.blink = blinking(seed, v.t);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const paint = () => CrewArt.portrait(ctx, fx + 6, fy + 6, colour, face, PORTRAIT);
      // a face keeps its colours in any palette (update137)
      if (typeof Palette !== 'undefined') Palette.raw(paint); else paint();
      ctx.restore();
    }
    // a transmission is a picture on a screen: scan lines, and a roll
    if (who === 'them') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let yy = fy + 6; yy < fy + 6 + PORTRAIT; yy += 3) ctx.fillRect(fx + 6, yy, PORTRAIT, 1);
      const roll = (v.t * 40) % PORTRAIT;
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(fx + 6, fy + 6 + roll, PORTRAIT, 6);
    }
    _crimeMark(ctx, sp, fx + 6, fy + 6);
    _bracket(ctx, fx - 3, fy - 3, fw + 6, fw + 6, talking ? accent : COL.line, 8);
    // name and role
    const cx = at.x + COL_W / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = COL.text; ctx.font = '12px Share Tech Mono, monospace';
    ctx.fillText(_fit(ctx, sp.name || sp.role || '—', COL_W), cx, fy + fw + 18);
    if (sp.name && sp.role) {
      ctx.fillStyle = accent; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(_small(ctx, sp.role, COL_W + 16), cx, fy + fw + 32);
    }
    // the voice meter
    const bars = 9, bw = 4, gap = 3, total = bars * bw + (bars - 1) * gap;
    const bx = cx - total / 2, base = fy + fw + 48;
    for (let i = 0; i < bars; i++) {
      const h = talking
        ? 3 + Math.abs(Math.sin(v.t * (9 + i * 1.7) + i * 1.3 + seed % 7)) * 11
        : 2;
      ctx.fillStyle = talking ? accent : COL.line2;
      ctx.globalAlpha = talking ? 0.9 : 1;
      ctx.fillRect(bx + i * (bw + gap), base - h, bw, h);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  /* ══ IN THE v57 KIT (update357, jj's GPT mock-ups `v57_rozmowa` and `v57_zdarzenie`) ═════════════════════════
     The same layout and the same rectangles — only the paint changes: the kit's steel panel; a channel's header with
     its accent bar and a red LIVE, the ship's log on a gold plate; every face in a card frame with its name on a plate,
     its role in the side's colour and a row of pips (ours: his hit points; theirs: the voice); the words in a sunk box
     with a waveform at its foot while somebody talks; the choices as steel rows with a key box, the one under the
     pointer glowing gold (or in its karma's colour). */
  const KIT_ON = () => typeof UIKit !== 'undefined' && UIKit.V57 && UIKit.V57.event;

  /** The Syndicate's skull in the corner of his picture (update383): a toll collector, a man off the WANTED board. */
  function _crimeMark(ctx, sp, x, y) {
    if (typeof Commander === 'undefined' || !(sp?.crime || Commander.isSyndicate?.(sp?.rec) || sp?.role === 'WANTED')) return;
    if (!Commander.SYNDICATE?.on) return;
    ctx.fillStyle = 'rgba(8,4,6,0.8)'; ctx.fillRect(x + PORTRAIT - 34, y, 34, 34);
    Commander.skull(ctx, x + PORTRAIT - 17, y + 17, 30);
  }

  function _portraitKit(ctx, who, sp, at) {
    const v = _v, K = UIKit;
    const accent = _accentOf(who, sp);
    const talking = speaking() === who;
    const fx = at.x + (COL_W - PORTRAIT - 12) / 2 + 6, fy = at.y + 6;
    K.portraitFrame(ctx, fx, fy, PORTRAIT, PORTRAIT, { accent, lit: talking });
    const seed = v.seeds[who];
    ctx.fillStyle = '#0a1220'; ctx.fillRect(fx, fy, PORTRAIT, PORTRAIT);
    if (typeof CrewArt !== 'undefined') {
      const colour = sp.colour ?? (sp.rec && typeof crewColor === 'function' ? crewColor(sp.rec) : '#8a8d93');
      const face = { ...CrewArt.faceOf(seed, sp.rec?.race ?? sp.race ?? null) };
      face.talk = v.mouth[who].shape;
      face.blink = blinking(seed, v.t);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const rec3 = { name: sp.name ?? sp.rec?.name, race: sp.rec?.race ?? sp.race ?? null, faceSeed: seed, suitColor: () => colour, _talk: v.mouth[who].shape };      // the head he has on the deck, its mouth going (update411)
      const paint = () => (typeof Iso !== 'undefined' && Iso.ready && Iso.ashore(() => Iso.face(ctx, rec3, fx, fy, PORTRAIT))) || CrewArt.portrait(ctx, fx, fy, colour, face, PORTRAIT);
      if (typeof Palette === 'undefined') paint(); else Palette.raw(paint);
      ctx.restore();
    }
    if (who === 'them') {                                       // a transmission: scan lines and a roll
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let yy = fy; yy < fy + PORTRAIT; yy += 3) ctx.fillRect(fx, yy, PORTRAIT, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(fx, fy + (v.t * 40) % PORTRAIT, PORTRAIT, 6);
    }
    _crimeMark(ctx, sp, fx, fy);
    const cx = at.x + COL_W / 2, ny = fy + PORTRAIT + 8;
    K.namePlate(ctx, cx, ny, COL_W - 6, (sp.name || sp.role || '—').toUpperCase(), { size: 12 });
    ctx.textAlign = 'center';
    if (sp.name && sp.role) {
      ctx.fillStyle = accent; ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(_small(ctx, sp.role, COL_W + 16), cx, ny + 36);
    }
    ctx.textAlign = 'left';
    /* the pips: ours his hit points, theirs the voice while it speaks */
    const own = who === 'us' && sp.rec && sp.rec.maxHp && typeof Renderer !== 'undefined' && Renderer.crewPips;
    const N = own ? Renderer.crewPips(sp.rec) : 7;                     // as many as on the list and over his head, their colour too (update391)
    let lit;
    if (own) lit = Renderer.pipsLit(sp.rec.hp / sp.rec.maxHp, N);
    else lit = talking ? 2 + Math.round(Math.abs(Math.sin(v.t * 7 + seed % 5)) * (N - 2)) : 0;
    const pw = N * 10 - 2;
    K.pips(ctx, Math.round(cx - pw / 2), ny + 44, N, lit, own ? Renderer.hpCol(sp.rec.hp / sp.rec.maxHp) : accent, 8, 2);
  }

  function _drawKit(ctx, ev, v, L, opts) {
    const K = UIKit, P = L.panel, them = v.them, hostile = !!them?.hostile;
    const W = opts.W ?? 1280, H = opts.H ?? 720;
    ctx.fillStyle = 'rgba(3,5,10,0.62)';
    ctx.fillRect(0, 0, W, H);
    const accent = them ? _accentOf('them', them) : COL.ours;
    K.panel(ctx, P.x, P.y, P.w, P.h, { accent, glass: 0.95 });
    // the header
    ctx.textAlign = 'left';
    if (them) {
      ctx.fillStyle = accent; ctx.fillRect(P.x + 22, P.y + 14, 3, 36);
      ctx.fillStyle = accent; ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(them.patrol ? 'PATROL CHANNEL' : hostile ? 'HOSTILE CHANNEL' : 'OPEN CHANNEL', P.x + 34, P.y + 25);
      if (them.patrol && typeof Patrol !== 'undefined') Patrol.badge(ctx, P.x + P.w - 112, P.y + 31, 36);      // her sign by the lamp (update395)
      ctx.fillStyle = COL.speech; ctx.font = '18px Orbitron, monospace';
      ctx.fillText(_fit(ctx, ev.title, P.w - 190), P.x + 34, P.y + 48);
      const on = Math.floor(v.t * 2) % 2 === 0;
      ctx.save();
      if (on) { ctx.shadowColor = '#ff3a4a'; ctx.shadowBlur = 8; }
      ctx.fillStyle = on ? '#ff3a4a' : '#4a1a20';
      ctx.beginPath(); ctx.arc(P.x + P.w - 78, P.y + 30, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ff5566'; ctx.font = 'bold 13px Share Tech Mono, monospace';
      ctx.fillText('LIVE', P.x + P.w - 66, P.y + 35);
    } else {
      K.titlePlate(ctx, P.x + 20, P.y - 15, "SHIP'S LOG", { accent: '#ffd27a', size: 14 });
      ctx.fillStyle = COL.speech; ctx.font = '18px Orbitron, monospace';
      ctx.fillText(_fit(ctx, ev.title, P.w - 60), P.x + 26, P.y + 44);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(P.x + 20, P.y + 58, P.w - 40, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(P.x + 20, P.y + 59, P.w - 40, 1);
    // the faces
    if (L.us) _portraitKit(ctx, 'us', v.us, L.us);
    if (L.them) _portraitKit(ctx, 'them', them, L.them);
    // the box the words go in, sunk, and its waveform while somebody talks
    const T = L.text;
    ctx.fillStyle = 'rgba(4,8,16,0.82)'; ctx.fillRect(T.x, T.y, T.w, T.h);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(T.x, T.y, T.w, 1); ctx.fillRect(T.x, T.y, 1, T.h);
    ctx.strokeStyle = K.STEEL.mid; ctx.lineWidth = 1.5; ctx.strokeRect(T.x + 0.75, T.y + 0.75, T.w - 1.5, T.h - 1.5);
    ctx.fillStyle = K.rgba(accent, 0.5); ctx.fillRect(T.x + 4, T.y + T.h - 2, T.w - 8, 1);
    const talker = speaking();
    if (talker && T.h > 90) {
      const wc = talker === 'us' ? COL.ours : accent, cxw = T.x + T.w / 2, wy = T.y + T.h - 22, span = Math.min(260, T.w * 0.42);
      ctx.fillStyle = K.rgba(wc, 0.35); ctx.fillRect(cxw - span, wy, span * 2, 1);
      for (let i = -16; i <= 16; i++) {
        const k = 1 - Math.abs(i) / 17, hh = 2 + k * k * 12 * Math.abs(Math.sin(v.t * 11 + i * 0.9));
        ctx.fillStyle = K.rgba(wc, 0.5 + 0.5 * k);
        ctx.fillRect(Math.round(cxw + i * 5 - 1), Math.round(wy - hh), 2, Math.round(hh * 2));
      }
    }
  }

  /**
   * Paint the event. `opts`: { reporter, hasCommander, mouse, W, H }.
   * Returns the layout, choice rectangles included, for the hit test.
   */
  function draw(ctx, ev, opts = {}) {
    if (!ev) return null;
    if (!_v || _v.ev !== ev) open(ev, opts);
    const v = _v;
    const W = opts.W ?? 1280, H = opts.H ?? 720;
    ctx.font = '14px Share Tech Mono, monospace';
    const L = layout(ev, W, H, s => ctx.measureText(s).width);
    const { panel: P } = L;
    const them = v.them;
    const hostile = !!them?.hostile;
    const kit = KIT_ON();
    if (kit) _drawKit(ctx, ev, v, L, opts);
    else {

    // the room goes dark around it
    ctx.fillStyle = 'rgba(3,5,10,0.62)';
    ctx.fillRect(0, 0, W, H);

    // the panel
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 30;
    ctx.fillStyle = COL.panel;
    ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, 6); ctx.fill();
    ctx.restore();
    const grad = ctx.createLinearGradient?.(0, P.y, 0, P.y + P.h);
    if (grad) { grad.addColorStop(0, COL.panel2); grad.addColorStop(1, COL.panel); ctx.fillStyle = grad; }
    ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, 6); ctx.fill();
    ctx.strokeStyle = COL.line; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 6); ctx.stroke();
    const accent = them ? _accentOf('them', them) : COL.ours;
    ctx.fillStyle = accent;
    ctx.fillRect(P.x + 1, P.y + 1, P.w - 2, 2);
    _bracket(ctx, P.x - 4, P.y - 4, P.w + 8, P.h + 8, accent, 14);

    // the header
    const kicker = them ? (hostile ? 'HOSTILE CHANNEL' : 'OPEN CHANNEL') : 'SHIP\'S LOG';
    ctx.textAlign = 'left';
    ctx.fillStyle = COL.dim; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText(kicker, P.x + 24, P.y + 24);
    ctx.fillStyle = COL.speech; ctx.font = '17px Orbitron, monospace';
    ctx.fillText(_fit(ctx, ev.title, P.w - 160), P.x + 24, P.y + 48);
    if (them) {                                     // a live channel blinks
      const on = Math.floor(v.t * 2) % 2 === 0;
      ctx.fillStyle = on ? accent : COL.line2;
      ctx.beginPath(); ctx.arc(P.x + P.w - 70, P.y + 21, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COL.dim; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText('LIVE', P.x + P.w - 60, P.y + 24);
    }
    ctx.fillStyle = COL.line;
    ctx.fillRect(P.x + 24, P.y + 58, P.w - 48, 1);

    // the faces
    if (L.us) _portrait(ctx, 'us', v.us, L.us);
    if (L.them) _portrait(ctx, 'them', them, L.them);
    }

    // the words, as far as they have been said
    const T = L.text;
    if (!kit) {
    ctx.fillStyle = 'rgba(6,10,20,0.6)';
    ctx.fillRect(T.x, T.y, T.w, T.h);
    ctx.strokeStyle = COL.line; ctx.lineWidth = 1;
    ctx.strokeRect(T.x + 0.5, T.y + 0.5, T.w - 1, T.h - 1);
    }
    const accent0 = them ? _accentOf('them', them) : COL.ours;
    ctx.font = '14px Share Tech Mono, monospace';
    /* THE WORDS THAT MATTER IN COLOUR (update276, C18 stage 4): the signed numbers, the resources, the rarities —
       RichText's own spans over the plain text, so the letters still type out one by one. */
    if (!v.cols && typeof RichText !== 'undefined') {
      v.cols = new Array(v.text.length).fill(null);
      RichText.spans(v.text).forEach(sp => { for (let k = sp.from; k < sp.to; k++) v.cols[k] = sp.col; });
    }
    const colAt = (k) => v.cols?.[k] ?? null;
    let caret = null;
    L.lines.forEach((ln, li) => {
      const ly = T.y + 24 + li * LINE_H;
      let lx = T.x + 12, i = ln.from;
      const end = Math.min(ln.to, v.idx);
      while (i < end) {
        const who = v.own[i], ci = colAt(i);
        let j = i;
        const IC = _iconsOf(v);
        while (j < end && v.own[j] === who && colAt(j) === ci && !(j > i && IC.has(j))) j++;   // a run ends where an icon goes
        const run = v.text.slice(i, j);
        const ic = IC.get(i);
        if (ic) {
          if (typeof RichText !== 'undefined' && RichText.drawIcon) RichText.drawIcon(ctx, ic, lx + 1, ly - 12, 13);
          lx += ICON_W;
        }
        ctx.fillStyle = ci ?? (who === 'them' ? COL.speech : COL.text);
        ctx.fillText(run, lx, ly);
        lx += ctx.measureText(run).width;
        i = j;
      }
      if (v.idx >= ln.from && v.idx <= ln.to && v.doneAt === null) caret = { x: lx, y: ly };
    });
    if (caret && Math.floor(v.t * 3) % 2 === 0) {
      ctx.fillStyle = v.own[Math.max(0, v.idx - 1)] === 'them' ? accent0 : COL.ours;
      ctx.fillRect(caret.x + 1, caret.y - 12, 8, 14);
    }

    // the choices
    const ready = v.doneAt !== null;
    const lit = ready ? Math.min(1, (v.t - v.doneAt) / 0.25) : 0;
    const mouse = opts.mouse || { x: -1, y: -1 };
    const hover = ready
      ? L.choices.find(r => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h)
      : null;
    ev.choices.forEach((c, i) => {
      const r = L.choices[i];
      const on = hover === r;
      /* THE COLOUR OF THE DECISION (update52) and NO COMMANDER, NO
         COLOUR (update54) — the same rule the old window had. */
      const km = opts.hasCommander ? (c.result?.karma || 0) : 0;
      const tone = km > 0 ? { line: COL.good, fill: 'rgba(26,255,140,0.16)' }
                 : km < 0 ? { line: COL.bad,  fill: 'rgba(255,85,102,0.16)' }
                 :          { line: COL.ours, fill: 'rgba(26,140,255,0.22)' };
      ctx.globalAlpha = 0.35 + 0.65 * lit;
      let labelX = r.x + 42;
      if (kit) {                                  // a steel row, its key in a box, gold under the pointer (update357)
        labelX = UIKit.choiceRow(ctx, r.x, r.y, r.w, r.h, i + 1, { state: on ? 'hover' : 'normal', tone: km ? tone.line : undefined });
        ctx.textAlign = 'left';
        ctx.fillStyle = km ? tone.line : (on ? '#ffe2a8' : COL.speech);
        ctx.font = '14px Share Tech Mono, monospace';
        if (r.h === TALL_H) { ctx.fillText(_fit(ctx, c.label, r.x + r.w - 14 - labelX), labelX, r.y + 21); _drawEffects(ctx, c, r, labelX, km); ctx.globalAlpha = 1; return; }      // (update411)
        ctx.fillText(c.label, labelX, r.y + 24);
      } else {
      ctx.fillStyle = on ? tone.fill : 'rgba(16,24,42,0.95)';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
      ctx.strokeStyle = km ? tone.line : (on ? COL.ours : COL.line);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4); ctx.stroke();
      if (on) { ctx.fillStyle = tone.line; ctx.fillRect(r.x, r.y + 6, 3, r.h - 12); }
      // the key that takes it
      ctx.strokeStyle = on ? tone.line : COL.line2;
      ctx.strokeRect(r.x + 10.5, r.y + 9.5, 20, 20);
      ctx.fillStyle = on ? tone.line : COL.dim;
      ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), r.x + 20.5, r.y + 23);
      ctx.textAlign = 'left';
      ctx.fillStyle = km ? tone.line : (on ? COL.ours : COL.text);
      ctx.font = '13px Share Tech Mono, monospace';
      ctx.fillText(c.label, r.x + 42, r.y + 24);
      }
      let right = r.x + r.w - 14;
      if (km) {
        ctx.textAlign = 'right';
        ctx.font = '11px Share Tech Mono, monospace';
        ctx.fillText(`${km > 0 ? '+' : ''}${km} KARMA`, right, r.y + 24);
        right -= ctx.measureText(`${km > 0 ? '+' : ''}${km} KARMA`).width + 18;
        ctx.textAlign = 'left';
      }
      /* WHAT IT COSTS AND WHAT IT BRINGS, AT A GLANCE (update276): right-aligned, in RichText */
      const hint = choiceHint(c);
      if (hint && typeof RichText !== 'undefined') {
        ctx.font = kit ? '14px Share Tech Mono, monospace' : '13px Share Tech Mono, monospace';
        const left = labelX + ctx.measureText(c.label).width + 16;
        const HL = RichText.layout(ctx, hint, Math.max(40, right - left), { size: 11 });
        if (HL.lines.length === 1) RichText.drawLayout(ctx, HL, right - HL.w, r.y + 11);
      }
      ctx.globalAlpha = 1;
    });

    // what the keys do
    ctx.textAlign = 'center';
    ctx.fillStyle = kit ? '#8a9ab0' : COL.faint; ctx.font = kit ? '12px Share Tech Mono, monospace' : '10px Share Tech Mono, monospace';
    const n = ev.choices.length;
    const sep = kit ? ' · ' : ' — ';
    ctx.fillText(ready ? (n > 1 ? `1–${n} OR CLICK${sep}CHOOSE` : `1 OR CLICK${sep}CONTINUE`)
                       : `CLICK OR SPACE${sep}SKIP`, P.x + P.w / 2, L.hintY);
    ctx.textAlign = 'left';

    L.hover = hover ? hover.i : -1;
    L.ready = ready;
    return L;
  }

  return {
    CPS, PORTRAIT, PANEL_W,
    owners, mouthFor, delayAfter, wrap, blinking, choiceHint, effects,
    open, reset, view, done, skip, speaking, update, layout, draw,
  };
})();

if (typeof window !== 'undefined') window.EventView = EventView;
