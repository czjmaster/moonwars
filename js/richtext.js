/* ============================================================
   MOON WARS — richtext.js  (update273)

   jj 27.11 (list C18, Dune: Spice Wars as the model): „opisy z
   ikonkami i kolorowym tekstem wszędzie — każdy kolor przypisany do
   znaczenia, zielony plus, czerwony minus, kolor zasobu + ikonka,
   nazwy własne w kolorze z ikoną, kursywa = opis klimatyczny,
   Press B to lock tip. Wszystkie info i teksty super czytelne."

   ONE renderer for every description in the game, and ONE dictionary
   of what each colour and each icon means — so the same word looks
   the same in a tooltip, on a card and in an event.

   THE MARKUP (plain text stays plain text — nothing has to change
   at once):
     {hp}            the term's icon, in its colour
     {hp:+20 HP}     the icon, then the text in the term's colour
     [+]…[/]         good — green          [-]…[/]   bad — red
     [!]…[/]         careful — amber       [*]…[/]   a name, a key word — gold
     [~]…[/]         flavour — grey italic
     \n              a new line            \n\n      a paragraph
   RichText.auto(text) marks a PLAIN text by itself: +N / −N, the
   resource words (HP, He3, power, air, hull…) and the five rarities —
   the old descriptions read better before anyone rewrites them.

   THE TIP: RichText.drawTip(ctx, spec, mx, my) — one look for every
   tooltip: the title in its colour with its icon, a line under it, the
   body, the stat rows, the flavour, the foot. L locks the tip where it
   is (Dune's B — our B is the Book).
   ============================================================ */
'use strict';

const RichText = (() => {
  /* WHAT EACH COLOUR MEANS — the whole game uses these and no others */
  const COL = {
    text:   '#c8d8f0',   // the body
    dim:    '#7a90a8',   // second rank: sizes, counts, hints
    plus:   '#3ddc84',   // good: a bonus, a gain, a heal
    minus:  '#ff5566',   // bad: a cost, a loss, damage taken
    warn:   '#ffb020',   // careful: a condition, a risk, a limit
    name:   '#e8c46a',   // a proper name, a key word
    flavor: '#8fa0b4',   // the story — italic
    title:  '#4db8ff',   // a title with no colour of its own
  };
  /* WHAT EACH THING IS: its colour and its icon (Renderer.STAT_ICONS) — and the words that mean it */
  const TERMS = {
    hp:      { col: '#ff5a6e', icon: 'medical', words: ['HP', 'hit points', 'health'] },
    food:    { col: '#ffb020', icon: 'eating',  words: ['fullness', 'hunger', 'meal', 'meals'] },
    he3:     { col: '#cfe4ff', icon: 'he3',     words: ['He3', 'He-3', 'helium-3'] },
    he2:     { col: '#ff5566', icon: 'fuel',    words: ['He2', 'fuel'] },
    cc:      { col: '#1aff8c', icon: 'credits', words: ['CC', 'credits'] },
    power:   { col: '#ffe066', icon: 'power',   words: ['power', 'PWR'] },
    air:     { col: '#7fd8ff', icon: 'air',     words: ['air', 'oxygen', 'O2'] },
    shield:  { col: '#4db8ff', icon: 'shield',  words: ['shield', 'shields'] },
    hull:    { col: '#9fb4cc', icon: 'hull',    words: ['hull'] },
    dmg:     { col: '#ff7c20', icon: 'dmg',     words: ['damage', 'dmg'] },
    charge:  { col: '#7fd8ff', icon: 'charge',  words: ['charge'] },
    missile: { col: '#ff7c20', icon: 'ammo',    words: ['missile', 'missiles'] },
    repair:  { col: '#3ddc84', icon: 'repair',  words: ['repair', 'repairs'] },
    fire:    { col: '#ff8a3d', icon: 'fire',    words: ['fire', 'fires'] },
    breach:  { col: '#7fd8ff', icon: 'breach',  words: ['breach', 'breaches'] },
    fight:   { col: '#ff5566', icon: 'fight',   words: ['combat'] },
    plague:  { col: '#b6e05a', icon: 'plague',  words: ['plague', 'sickness'] },
    /* the three icons the v29 set added (update283) */
    knowledge: { col: '#b98cff', icon: 'knowledge', words: ['knowledge'] },
    /* MA'AT (update288): what karma is called now — her feather */
    maat:    { col: '#e8c46a', icon: 'maat',    words: ["Ma'at", 'karma', 'Karma', 'KARMA'] },
    xp:      { col: '#ffd700', icon: 'xp',      words: ['XP'] },
    spec:    { col: '#ffd24a', icon: 'spec',    words: [] },            // a full skill: the specialist's star (update392)
    /* THE TWO ENDS OF THE SCALE, THE COMMANDER'S ATTRIBUTES (update291, jj 3.12: „papirusy i pieczątki — info, że to Sumer
       lub Egipt"; „atrybuty kapitana też z ikonkami, wszędzie") — the bar's colours, the bar's icons */
    egypt:   { col: '#ff5a4a', icon: 'egypt',   words: ['Egypt', 'Egyptian', 'Egyptians'] },
    sumer:   { col: '#4ab0ff', icon: 'sumer',   words: ['Sumer', 'Sumerian', 'Sumerians'] },
    intelligence: { col: '#8fc8ff', icon: 'intelligence', words: ['intelligence'] },
    leadership:   { col: '#ffd060', icon: 'leadership',   words: ['leadership'] },
    endurance:    { col: '#ff9a6a', icon: 'endurance',    words: ['endurance'] },
    /* the houses in their own colours, with their marks (update381) */
    corp_aquarius: { col: '#4db8ff', icon: 'corp_aquarius', words: ['Aquarius'] },
    corp_pegasus:  { col: '#9fdcff', icon: 'corp_pegasus',  words: ['Pegasus'] },
    corp_terra:    { col: '#ff9a40', icon: 'corp_terra',    words: ['Terra'] },
    corp_phoenix:  { col: '#ff5544', icon: 'corp_phoenix',  words: ['Phoenix'] },
    corp_crime:    { col: '#ff3b3b', icon: 'corp_crime',    words: ['Syndicate'] },
    medkit:  { col: '#1aff8c', icon: 'medical', words: ['medkit', 'medkits'] },
    robot:   { col: '#9fb4d0', icon: 'robot',   words: ['robot', 'robots'] },
    fighter: { col: '#8fd4ff', icon: 'fighter', words: ['fighter', 'fighters'] },
    cargo:   { col: '#d8b47a', icon: 'cargo',   words: ['cargo'] },
    /* THE MODULES, WITH THEIR OWN BADGES (update287, jj 2.12: „info o upgrade — ikonka danego modułu"): `sprite` is the
       module's icon (SYSTEM_DEFS[type].icon, a drawn file), not a stat silhouette. Shields keep the shield above. */
    mod_reactor:    { col: '#8fd4ff', sprite: 'icon_reactor',    words: ['Reactor'] },
    mod_weapons:    { col: '#8fd4ff', sprite: 'icon_weapons',    words: ['Weapons'] },
    mod_shields:    { col: '#8fd4ff', sprite: 'icon_shields',    words: [] },            // the word „shields” is the stat's
    mod_oxygen:     { col: '#8fd4ff', sprite: 'icon_oxygen',     words: ['oxygen plant', 'life support'] },
    mod_engines:    { col: '#8fd4ff', sprite: 'icon_engines',    words: ['Engines', 'drive'] },
    mod_cloaking:   { col: '#8fd4ff', sprite: 'icon_cloaking',   words: ['Cloak', 'cloaking'] },
    mod_autorepair: { col: '#8fd4ff', sprite: 'icon_autorepair', words: ['Repair Bay'] },
    mod_carbonite:  { col: '#8fd4ff', sprite: 'icon_carbonite',  words: ['Carbonite'] },
    mod_medbay:     { col: '#8fd4ff', sprite: 'icon_medbay',     words: ['Medbay', 'med bay'] },
    mod_piloting:   { col: '#8fd4ff', sprite: 'icon_piloting',   words: ['Cockpit', 'helm'] },
    mod_tractor:    { col: '#8fd4ff', sprite: 'icon_tractor',    words: ['Tractor'] },
    mod_hangar:     { col: '#8fd4ff', sprite: 'icon_hangar',     words: ['Hangar'] },
    mod_artillery:  { col: '#8fd4ff', sprite: 'icon_artillery',  words: ['Artillery'] },
    /* the five rarities (crewarms.js RARITY, cargo.js FOOD_RARITY_COL) */
    metal:   { col: '#9aa3ad', words: ['Metal'] },
    jadeite: { col: '#3fd08a', words: ['Jadeite'] },
    silver:  { col: '#dfe8f2', words: ['Silver'] },
    gold:    { col: '#ffc83a', words: ['Gold'] },
    helium:  { col: '#b46bff', words: ['Helium'] },
  };
  const TAGS = { '+': 'plus', '-': 'minus', '!': 'warn', '*': 'name', '~': 'flavor', '.': 'dim' };   // [.] grey: what does not apply now (update274)

  const FONT = (size, italic, bold) => `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px Share Tech Mono, monospace`;
  const termCol = (k) => TERMS[k]?.col ?? COL.text;
  /* A ROW'S NAME AS A TERM (update291): the words of TERMS, and the few row names that mean one of them */
  const LABEL_TERM = { ammo: 'missile', crew: 'hp', stun: 'power', module: 'repair', stomach: 'food', 'last meal': 'food',
                       hp: 'hp', frame: 'hull', energy: 'power', weapon: 'dmg', knowledge: 'knowledge', xp: 'xp', specialist: 'spec' };
  function labelTerm(label) {
    const w = String(label ?? '').trim().toLowerCase();
    if (!w) return null;
    if (LABEL_TERM[w] && TERMS[LABEL_TERM[w]]) return LABEL_TERM[w];
    if (TERMS[w]) return w;
    for (const [k, d] of Object.entries(TERMS)) if ((d.words ?? []).some(x => x.toLowerCase() === w)) return k;
    return null;
  }

  /* ── parse: markup → runs [{ t, col, italic } | { icon, col } | { br: 1|2 }] ── */
  function parse(src) {
    const out = [], stack = [];
    const style = () => stack[stack.length - 1] ?? null;
    let buf = '';
    const flush = () => {
      if (!buf) return;
      const st = style();
      out.push({ t: buf, col: st ? COL[st] : null, italic: st === 'flavor' });
      buf = '';
    };
    const s = String(src ?? '');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '\n') {
        flush();
        if (s[i + 1] === '\n') { out.push({ br: 2 }); i++; } else out.push({ br: 1 });
        continue;
      }
      if (ch === '[') {
        if (s.startsWith('[/]', i)) { flush(); stack.pop(); i += 2; continue; }
        const tag = TAGS[s[i + 1]];
        if (tag && s[i + 2] === ']') { flush(); stack.push(tag); i += 2; continue; }
      }
      if (ch === '{') {
        const j = s.indexOf('}', i);
        const inner = j > i ? s.slice(i + 1, j) : '';
        const c = inner.indexOf(':');
        const key = c >= 0 ? inner.slice(0, c) : inner;
        if (TERMS[key]) {
          flush();
          if (TERMS[key].icon || TERMS[key].sprite) out.push({ icon: TERMS[key].icon ?? null, sprite: TERMS[key].sprite ?? null, col: TERMS[key].col });
          if (c >= 0) out.push({ t: inner.slice(c + 1), col: TERMS[key].col });
          i = j;
          continue;
        }
      }
      buf += ch;
    }
    flush();
    return out;
  }

  /* ── auto: a plain text marked by itself ── */
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let _autoRe = null, _autoKey = null;
  function _buildAuto() {
    const all = [];
    Object.entries(TERMS).forEach(([k, d]) => (d.words ?? []).forEach(w => all.push([w, k])));
    all.sort((a, b) => b[0].length - a[0].length);
    _autoKey = new Map(all.map(([w, k]) => [w.toLowerCase(), k]));
    const words = all.map(([w]) => esc(w)).join('|');
    /* a signed number (with an optional % or unit word), or one of the words, whole */
    _autoRe = new RegExp(`([+\\u2212-]\\d+(?:[.,]\\d+)?%?)|\\b(${words})\\b`, 'gi');
  }
  function auto(text) {
    const s = String(text ?? '');
    if (/\{[a-z0-9_]+[:}]|\[[+\-!*~/.]\]/.test(s)) return s;       // marked already (update287: mod_ keys)
    if (!_autoRe) _buildAuto();
    return s.replace(_autoRe, (m, num, word, off) => {
      if (num) {
        /* a hyphen between two words is not a minus ("He-3", "two-cell") */
        if (num[0] === '-' && off > 0 && /\w/.test(s[off - 1])) return m;
        return num[0] === '+' ? `[+]${num}[/]` : `[-]${num.replace('-', '−')}[/]`;
      }
      const k = _autoKey.get(word.toLowerCase());
      if (!k) return m;
      if (k === 'fire' && /\b(cease|open|hold|return|under|friendly)[\s-]+$/i.test(s.slice(Math.max(0, off - 12), off))) return m;   // an order (update287)
      if (k === 'metal' || k === 'jadeite' || k === 'silver' || k === 'gold' || k === 'helium') {
        /* a rarity only as a Capitalised word ("Gold"), not every "gold" in a sentence */
        return word[0] === word[0].toUpperCase() ? `{${k}:${word}}` : m;
      }
      return `{${k}:${word}}`;
    });
  }

  /** The colour spans `auto` would mark in a PLAIN text, without touching the text: [{ from, to, col }] — for text
   *  that is typed out letter by letter (the event window, update276), where markup cannot go in. */
  function spans(text) {
    const s = String(text ?? ''), out = [];
    if (!_autoRe) _buildAuto();
    _autoRe.lastIndex = 0;
    let m;
    while ((m = _autoRe.exec(s))) {
      const [all, num, word] = m, off = m.index;
      if (num) {
        if (num[0] === '-' && off > 0 && /\w/.test(s[off - 1])) continue;
        out.push({ from: off, to: off + all.length, col: num[0] === '+' ? COL.plus : COL.minus });
        continue;
      }
      const k = _autoKey.get(word.toLowerCase());
      if (!k) continue;
      /* „cease fire", „open fire": an order, not a blaze (update287 — the surrender line drew a flame in it) */
      if (k === 'fire' && /\b(cease|open|hold|return|under|friendly)[\s-]+$/i.test(s.slice(Math.max(0, off - 12), off))) continue;
      if (['metal', 'jadeite', 'silver', 'gold', 'helium'].includes(k) && word[0] !== word[0].toUpperCase()) continue;
      out.push({ from: off, to: off + all.length, col: TERMS[k].col, key: k, icon: TERMS[k].icon ?? null, sprite: TERMS[k].sprite ?? null });   // key, icon, sprite: update287
    }
    return out;
  }

  /** One PLAIN line in the font already set, the `spans` in their colours and the rest in `base` (update277: the
   *  notices, the log — text wrapped by its own code, which must keep its width). Returns the width drawn. */
  function drawPlain(ctx, text, x, y, base, opts = null) {
    const s = String(text ?? ''), sp = spans(s);
    const align = ctx.textAlign; ctx.textAlign = 'left';
    let cx = x, i = 0;
    const put = (t, col) => { if (!t) return; ctx.fillStyle = col; ctx.fillText(t, cx, y); cx += ctx.measureText(t).width; };
    /* …AND ITS ICON IN FRONT OF IT (update287, jj 2.12: „wszędzie ikonki informacyjne"): `opts.icons` with the font's
       size — the notices and the log. Measure such a line with `plainWidth` so it wraps where it is drawn. */
    const sz = opts?.icons ? (opts.size ?? 12) : 0;
    for (const p of sp) {
      put(s.slice(i, p.from), base);
      if (sz && (p.icon || p.sprite)) {
        drawIcon(ctx, p, cx + 1, y - sz + 2, sz);
        cx += iconAdvance(sz);
      }
      put(s.slice(p.from, p.to), p.col); i = p.to;
    }
    put(s.slice(i), base);
    ctx.textAlign = align;
    return cx - x;
  }
  /** An icon of a term (update287): a stat silhouette in its colour (`icon`), or a module's own badge (`sprite`). */
  function drawIcon(ctx, it, x, y, size) {
    if (it?.sprite && typeof Assets !== 'undefined' && Assets.has?.(it.sprite)) {
      const img = Assets.get(it.sprite);
      if (img) {
        const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, x, y, size, size);
        ctx.imageSmoothingEnabled = sm;
        return true;
      }
    }
    if (it?.icon && typeof Renderer !== 'undefined' && Renderer.drawStatIcon) { Renderer.drawStatIcon(ctx, it.icon, x, y, size, it.col); return true; }
    return false;
  }
  /** How far an icon in front of a word moves the text on, for a font of `size` (update287). */
  function iconAdvance(size) { return Math.round(size * 1.2); }
  /** The width `drawPlain` will take for this line — with its icons when `opts.icons` (update287). */
  function plainWidth(ctx, text, opts = null) {
    const s = String(text ?? ''), w = ctx.measureText(s).width;
    if (!opts?.icons) return w;
    return w + spans(s).filter(p => p.icon || p.sprite).length * iconAdvance(opts.size ?? 12);
  }

  /* ── layout: runs → lines of placed pieces, wrapped at maxW ── */
  function layout(ctx, src, maxW, opts = {}) {
    const size = opts.size ?? 11, lh = opts.lineH ?? Math.round(size * 1.38);
    const base = opts.col ?? COL.text;
    const runs = Array.isArray(src) ? src : parse(src);
    const lines = [{ items: [], w: 0, gap: 0 }];
    let line = lines[0], x = 0;
    const newLine = (gap = 0) => { line = { items: [], w: 0, gap }; lines.push(line); x = 0; };
    const ICON = size + 1, ICON_GAP = 2;
    ctx.save();
    for (const r of runs) {
      if (r.br) { newLine(r.br === 2 ? Math.round(lh * 0.45) : 0); continue; }
      if (r.icon || r.sprite) {
        if (x + ICON > maxW && x > 0) newLine();
        line.items.push({ icon: r.icon ?? null, sprite: r.sprite ?? null, col: r.col, x, w: ICON });
        x += ICON + ICON_GAP; line.w = x; continue;
      }
      ctx.font = FONT(size, r.italic || opts.italic, opts.bold);
      const col = r.col ?? base;
      /* words and the spaces between them; a word too long for a line is left whole */
      const parts = r.t.split(/(\s+)/);
      for (const p of parts) {
        if (!p) continue;
        const w = ctx.measureText(p).width;
        if (/^\s+$/.test(p)) { if (x > 0) { x += w; } continue; }
        if (x + w > maxW && x > 0 && !/^[,.;:!?)\]]+$/.test(p)) { newLine(); }   // a comma stays with its word
        line.items.push({ t: p, col, italic: r.italic || opts.italic, x, w });
        x += w; line.w = x;
      }
    }
    ctx.restore();
    const h = lines.reduce((t, l) => t + lh + l.gap, 0);
    return { lines, w: Math.max(0, ...lines.map(l => l.w)), h, lh, size, bold: !!opts.bold };
  }

  /** Draw a layout with its first line's baseline-top at (x, y). Returns the height. */
  function drawLayout(ctx, L, x, y) {
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    let yy = y;
    for (const ln of L.lines) {
      yy += ln.gap;
      const base = yy + L.size;
      for (const it of ln.items) {
        if (it.icon || it.sprite) {
          drawIcon(ctx, it, x + it.x, base - L.size + 1, L.size);
          continue;
        }
        ctx.font = FONT(L.size, it.italic, L.bold);
        ctx.fillStyle = it.col;
        ctx.fillText(it.t, x + it.x, base);
      }
      yy += L.lh;
    }
    ctx.restore();
    return yy - y;
  }

  /** Lay out and draw in one go. Returns { w, h }. */
  function draw(ctx, src, x, y, maxW, opts) {
    const L = layout(ctx, src, maxW, opts);
    drawLayout(ctx, L, x, y);
    return { w: L.w, h: L.h };
  }

  /* ── THE TIP ─────────────────────────────────────────────────
     spec: { title, col, icon, sub, body, stats: [[label, markup]…], flavor, foot }
     — every part but the title may be left out. */
  const TIP = { W: 320, PAD: 10 };
  let _lock = null;                     // { key, x, y } — the tip held where it was
  function tipBox(ctx, spec) {
    const inner = (spec.w ?? TIP.W) - TIP.PAD * 2;
    const parts = [];
    ctx.save();
    ctx.font = '13px Orbitron, monospace';
    const titleW = ctx.measureText(String(spec.title ?? '')).width + (spec.icon || spec.drawIcon ? 18 : 0);
    ctx.restore();
    if (spec.sub)  parts.push({ L: layout(ctx, spec.sub, inner, { size: 10, col: COL.dim }), gap: 2 });
    if (spec.body) parts.push({ L: layout(ctx, spec.body, inner, { size: 11 }), gap: 7 });
    (spec.stats ?? []).forEach(([label, val], i) => {
      /* THE ROW'S NAME IN ITS THING'S COLOUR (update291, jj 3.12: „napisy power, charge itd. — teksty, które mówią o danej
         rzeczy, też powinny mieć ten sam kolor"): „power" is power-yellow beside its bolt, „shields" shield-blue. */
      const k = labelTerm(label);
      const src = k ? [{ t: String(label), col: TERMS[k].col }, { t: '  ', col: null }, ...parse(String(val))] : `${label}  ${val}`;
      parts.push({ L: layout(ctx, src, inner, { size: 11, col: COL.dim }), gap: i ? 1 : 7 });
    });
    if (spec.flavor) parts.push({ L: layout(ctx, `[~]${spec.flavor}[/]`, inner, { size: 11 }), gap: 8 });
    if (spec.foot) parts.push({ L: layout(ctx, spec.foot, inner, { size: 9, col: COL.dim }), gap: 8 });
    const w = Math.min(spec.w ?? TIP.W, Math.max(titleW, ...parts.map(p => p.L.w)) + TIP.PAD * 2);
    const h = TIP.PAD + 16 + parts.reduce((t, p) => t + p.gap + p.L.h, 0) + TIP.PAD - 2;
    return { w, h, parts, inner };
  }
  function drawTipAt(ctx, spec, x, y, B = tipBox(ctx, spec)) {
    const col = spec.col ?? COL.title;
    ctx.save();
    /* IN THE WINDOWS' FINISH (update411, jj 1.01, of a module's info: „w nowym UI, teraz jest stare okno”): the gold moulding, the glass, the title in the titles' letters over a line of light */
    const TR = typeof UITrim !== 'undefined' && UITrim.on?.() && typeof UIKit !== 'undefined';
    if (TR) {
      UITrim.panel(ctx, x - 5, y - 5, B.w + 10, B.h + 10, { accent: col, house: col, glass: 0.96, tight: true, sun: false });
      let tx = x + TIP.PAD; const g = ctx.createLinearGradient(x, 0, x + B.w, 0); g.addColorStop(0, Utils.rgba(col, 0.30)); g.addColorStop(1, Utils.rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(x + 1, y + 1, B.w - 2, 24); ctx.fillStyle = Utils.rgba(col, 0.55); ctx.fillRect(x + 4, y + 25, B.w - 8, 1);
      if (spec.drawIcon) { spec.drawIcon(ctx, tx + 7, y + 13, 17, col); tx += 20; } else if (spec.icon && Renderer.drawStatIcon) { Renderer.drawStatIcon(ctx, spec.icon, tx, y + 7, 12, col); tx += 18; }
      ctx.fillStyle = UITrim.ink(col); ctx.font = `bold 13px ${UIKit.FONT?.title ?? 'Cinzel, Orbitron, serif'}`; ctx.textAlign = 'left'; ctx.fillText(String(spec.title ?? ''), tx, y + 18);
    } else {
      ctx.fillStyle = 'rgba(8,12,22,0.97)'; ctx.beginPath(); ctx.roundRect(x, y, B.w, B.h, 5); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, B.w - 1, B.h - 1, 5); ctx.stroke();
      /* the title bar: a thin band of its colour, the icon, the name */
      ctx.fillStyle = (typeof Utils !== 'undefined' && Utils.rgba) ? Utils.rgba(col, 0.12) : 'rgba(77,184,255,0.12)';
      ctx.beginPath(); ctx.roundRect(x + 1, y + 1, B.w - 2, 24, [5, 5, 0, 0]); ctx.fill();
      let tx = x + TIP.PAD;
      if (spec.drawIcon) { spec.drawIcon(ctx, tx + 7, y + 12, 15, col); tx += 18; }           // a picture of its own (a module's, update274)
      else if (spec.icon && typeof Renderer !== 'undefined' && Renderer.drawStatIcon) { Renderer.drawStatIcon(ctx, spec.icon, tx, y + 7, 12, col); tx += 18; }
      ctx.fillStyle = col; ctx.font = '13px Orbitron, monospace'; ctx.textAlign = 'left';
      ctx.fillText(String(spec.title ?? ''), tx, y + 18);
    }
    let yy = y + TIP.PAD + 16;
    for (const p of B.parts) {
      yy += p.gap;
      drawLayout(ctx, p.L, x + TIP.PAD, yy);
      yy += p.L.h;
    }
    ctx.restore();
  }
  /** The tip at the mouse (kept on the screen). `key` names what it is about: L locks it there. */
  function drawTip(ctx, spec, mx, my, key = null) {
    if (!spec) return null;
    const W = (typeof Renderer !== 'undefined' && Renderer.getWidth) ? Renderer.getWidth() : 1280;
    const H = (typeof Renderer !== 'undefined' && Renderer.getHeight) ? Renderer.getHeight() : 720;
    const locked = _lock && key != null && _lock.key === key;
    const s = { ...spec, foot: spec.foot ?? (key != null ? (locked ? '[*]L[/] — unlock the tip' : '[*]L[/] — lock the tip') : null) };
    const B = tipBox(ctx, s);
    let x = locked ? _lock.x : mx + 16, y = locked ? _lock.y : my + 18;
    if (!locked) {
      if (x + B.w > W - 4) x = mx - B.w - 12;
      if (y + B.h > H - 4) y = Math.max(4, my - B.h - 10);
    }
    drawTipAt(ctx, s, x, y, B);
    return { x, y, w: B.w, h: B.h };
  }
  /** L pressed over a tip about `key` (at x, y): lock it there, or let it go. */
  function toggleLock(key, x, y) {
    if (_lock && (_lock.key === key || key == null)) { _lock = null; return false; }
    if (key == null) return false;
    _lock = { key, x, y };
    return true;
  }
  const locked = () => _lock?.key ?? null;
  const unlock = () => { _lock = null; };

  return { COL, TERMS, parse, auto, spans, drawPlain, plainWidth, iconAdvance, drawIcon, layout, drawLayout, draw, tipBox, drawTipAt, drawTip, toggleLock, locked, unlock, termCol, labelTerm };
})();

if (typeof window !== 'undefined') window.RichText = RichText;
