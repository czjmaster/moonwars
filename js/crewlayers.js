/* ============================================================
   MOON WARS — crewlayers.js  (update246)
   The crew from LAYERS, the RimWorld way (jj 20.11): one grey suit the game paints in the corporation's colour,
   a head built from parts (bald head, eyes with brows, hair, beard — skin and hair coloured by the game), a
   hologram shield for a helmet. Every man is still his own `faceSeed`: the same face in every view, every frame.

   THE PARTS (tools/crew_v2/export.py, from GPT sheets jj generated 20.11):
     art/crew2_head_tint.png / _fixed.png    every head, and every eye/hair/beard already fitted to every head,
                                             60x60 cells centred on the helmet's centre (3 px a game unit)
     art/crew2_<sheet>_tint / _fixed / _over the body frames, 72x96 (24x32 units): walk, side, front, back
     js/crew2data.js (CREW2)                 where each cell is, and per body frame where the helmet sits
   "_tint" is the grey LIGHTNESS of what the game recolours (suit fabric, skin, hair): the colour is multiplied into
   it. "_fixed" keeps its own colour (outlines, eyes, metal). "_over" marks a body frame's pixels that go in front of
   the head and the shield (a hand raised past the collar, the collar's front lip).

   THE FLOOR STAYS (as with every picture in this game): if the files are not there — the tests, a page that failed
   to load them — `ready()` is false and crewart.js draws the man as before. Pets are never drawn here.

   THE SHIELD (jj 20.11): not glass — a faint blue hologram bubble. It opens by folding back into the collar in two
   arcs, left and right at once, and closes by growing out of it the same way until the arcs meet on top ("ziuu"
   and a soft click: Audio.sfx.helmetOpen / helmetClose, on the frames that start the move). A man eats with it open.
   ============================================================ */

'use strict';

const CrewLayers = (() => {
  const D = (typeof CREW2 !== 'undefined') ? CREW2 : null;
  const K = D?.k ?? 3;
  /** The frame every layered man is drawn in: 40 x 34 game units (the 24 x 32 body cell with 8 units either side
   *  for a head that falls or leans, 2 above for the bubble). His feet sit where the old 24 x 32 frame had them. */
  const FRAME = { w: 40, h: 34, ax: 20, ay: 27 };
  const BODY_X = 8 * K, BODY_Y = 2 * K;          // the body cell inside the frame, in px
  const FW = FRAME.w * K, FH = FRAME.h * K;      // 120 x 102 px
  const IMAGES = D ? ['crew2_head_tint', 'crew2_head_fixed',
    ...Object.keys(D.bodies).flatMap(n => [`crew2_${n}_tint`, `crew2_${n}_fixed`, `crew2_${n}_over`])] : [];

  function img(name) {
    if (typeof Assets === 'undefined') return null;
    if (Assets.source?.(name) !== 'file') return null;
    return Assets.get(name);
  }
  let _ready = null;
  /** Every picture loaded from a file (never the generated stand-ins): only then is a man drawn from layers. */
  function ready() {
    if (_ready) return true;
    if (!D || typeof document === 'undefined') return false;
    const ok = IMAGES.every(n => { const i = img(n); return i && (i.width > 1); });
    if (ok) _ready = true;
    return ok;
  }

  // ── who he is ─────────────────────────────────────────────
  /* The parts are picked FROM HIS OLD FACE (crewart.js faceOf), so the man jj already knows keeps his hair, his
     beard and his colours: a long, bun, tail or fringe hairdo makes her a woman (women's eyes, no beard). */
  const HAIR_OF = { short: [0, 2], buzz: [6], long: [1], bun: [3], mohawk: [0], bald: [-1], tail: [7], fringe: [5] };
  const FEMALE_HAIR = new Set(['long', 'bun', 'tail', 'fringe']);
  const BEARD_OF = { none: -1, stubble: 0, full: 1, tache: 2, goatee: 3 };
  const EYES_F = [1, 3, 5, 7], EYES_M = [0, 2, 4, 6];
  const HEADS_F = [0, 1, 5, 7], HEADS_M = [0, 2, 3, 4, 6, 7];
  function h01(seed, k) {
    let h = (Math.imul(seed | 0, 0x9e3779b1) + Math.imul(k + 101, 0x85ebca77)) | 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const pickH = (arr, seed, k) => arr[Math.floor(h01(seed, k) * arr.length) % arr.length];
  /** His parts: head, eyes, hair, beard (indices into the sheets; -1 = none), and his skin and hair colours. */
  function traitsOf(seed, race = null) {
    const f = (typeof CrewArt !== 'undefined') ? CrewArt.faceOf(seed, race) : { hairdo: 'short', beard: 'none', skin: '#d29a72', hair: '#3a2618' };
    const female = FEMALE_HAIR.has(f.hairdo);
    let beard = female ? -1 : (BEARD_OF[f.beard] ?? -1);
    if (beard === 1 && h01(seed, 3) < 0.6) beard = pickH([1, 4, 5, 6, 7], seed, 4);   // the four new beards too
    return {
      female,
      head: pickH(female ? HEADS_F : HEADS_M, seed, 1),
      eyes: pickH(female ? EYES_F : EYES_M, seed, 2),
      hair: pickH(HAIR_OF[f.hairdo] ?? [0], seed, 5),
      beard, skin: f.skin, hairCol: f.hair,
    };
  }

  // ── painting ──────────────────────────────────────────────
  function canvas(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function cellXY(meta, i) { return [(i % meta.cols) * meta.cw, Math.floor(i / meta.cols) * meta.ch]; }
  /** One cell of a "_tint" atlas with a colour multiplied into it (alpha kept), cached. */
  const _tinted = new Map();
  function tinted(atlas, meta, i, colour) {
    const key = `${atlas}|${i}|${colour}`;
    let c = _tinted.get(key);
    if (c) return c;
    const src = srcOf(atlas); if (!src) return null;
    const [sx, sy] = cellXY(meta, i);
    c = canvas(meta.cw, meta.ch); const g = c.getContext('2d');
    g.drawImage(src, sx, sy, meta.cw, meta.ch, 0, 0, meta.cw, meta.ch);
    /* PIXEL BY PIXEL (update265, jj 26.11: „widać nieraz zarysy włosów lub brody — na brzegach jaśniejsze obrysy"): a
       `multiply` fill over a half-transparent edge pixel paints in the plain colour, not the colour times the pixel —
       so every tinted part (hair, beard, skin, suit) had a thin light rim. Each pixel is multiplied by itself now. */
    if (!mulInPlace(g, meta.cw, meta.ch, colour)) {
      g.globalCompositeOperation = 'multiply'; g.fillStyle = colour; g.fillRect(0, 0, meta.cw, meta.ch);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(src, sx, sy, meta.cw, meta.ch, 0, 0, meta.cw, meta.ch);
      g.globalCompositeOperation = 'source-over';
    }
    if (_tinted.size > 4000) _tinted.clear();
    _tinted.set(key, c);
    return c;
  }
  /** A colour as [r, g, b] (any CSS colour), cached. */
  const _rgb = new Map();
  function rgbOf(colour) {
    if (_rgb.has(colour)) return _rgb.get(colour);
    let out = null;
    const m = /^#([0-9a-f]{6})$/i.exec(String(colour));
    if (m) { const n = parseInt(m[1], 16); out = [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    else {
      try { const c = canvas(1, 1), g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1)?.data; if (d && d.length >= 4) out = [d[0], d[1], d[2]]; } catch (e) { /* no pixels */ }
    }
    _rgb.set(colour, out);
    return out;
  }
  /** Multiply every pixel of the canvas by `colour`, alpha kept. False where pixels cannot be read (a test's fake canvas). */
  function mulInPlace(g, w, h, colour) {
    const rgb = rgbOf(colour); if (!rgb) return false;
    let id = null;
    try { id = g.getImageData(0, 0, w, h); } catch (e) { return false; }
    const d = id?.data; if (!d || d.length < w * h * 4) return false;
    const [r, gg, b] = rgb;
    for (let o = 0; o < d.length; o += 4) { d[o] = d[o] * r / 255; d[o + 1] = d[o + 1] * gg / 255; d[o + 2] = d[o + 2] * b / 255; }
    g.putImageData(id, 0, 0);
    return true;
  }
  /** The sheet to draw from: the portrait sheets cleaned (update265), every other one as loaded. */
  function srcOf(atlas) {
    if (atlas === 'crew2p_tint' || atlas === 'crew2p_fixed') { const C = cleanSheets(); if (C) return atlas === 'crew2p_tint' ? C.tint : C.fixed; }
    return img(atlas);
  }
  function blit(g, atlas, meta, i, x, y) {
    const src = srcOf(atlas); if (!src) return;
    const [sx, sy] = cellXY(meta, i);
    g.drawImage(src, sx, sy, meta.cw, meta.ch, x, y, meta.cw, meta.ch);
  }
  /** His head in the helmet's square (60 x 60 px, the helmet's centre in the middle), for one view. */
  const _heads = new Map();
  /* THE SAME MAN ON THE DECK AS IN HIS PORTRAIT (update308, jj 7.12: „upewnij się, że twarze, włosy, okulary itd. są te same
     grafiki w liście załogantów i na statku, bo mam wrażenie, że niektóre się różnią"): the portrait gave two in five of them
     glasses, the deck sprite none. His glasses are now drawn on the deck too — round his eyes, found from the eyes' own
     pixels (eyeBox), so they sit right on every head. Goggles and aviators tinted, a monocle on one eye. */
  const _eyeBoxes = new Map();
  function eyeBox(meta, i) {
    if (_eyeBoxes.has(i)) return _eyeBoxes.get(i);
    let box = null;
    try {
      const src = srcOf('crew2_head_fixed'); const c = canvas(meta.cw, meta.ch), g = c.getContext('2d');
      const tc = srcOf('crew2_head_tint');
      const [sx, sy] = cellXY(meta, i);
      if (tc) g.drawImage(tc, sx, sy, meta.cw, meta.ch, 0, 0, meta.cw, meta.ch);
      if (src) g.drawImage(src, sx, sy, meta.cw, meta.ch, 0, 0, meta.cw, meta.ch);
      const d = g.getImageData(0, 0, meta.cw, meta.ch).data;
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < meta.ch; y++) for (let x = 0; x < meta.cw; x++) if (d[(y * meta.cw + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0) box = { x0, y0, x1, y1 };
    } catch (e) { box = null; }
    _eyeBoxes.set(i, box);
    return box;
  }
  function drawGlasses(g, box, acc, view) {
    if (!box || acc == null || acc < 0 || acc > 5) return;
    const pad = K * 0.9, w = box.x1 - box.x0 + 1, h = box.y1 - box.y0 + 1;
    const y = box.y0 - pad * 0.6, hh = Math.max(h + pad * 1.2, K * 2.6);
    g.save();
    g.strokeStyle = acc === 3 || acc === 4 ? '#5a4a2a' : '#141418'; g.lineWidth = Math.max(1, K * 0.5);
    const tint = acc === 3 || acc === 4 ? 'rgba(220,170,60,0.45)' : null;
    const lens = (x, ww) => { if (tint) { g.fillStyle = tint; g.fillRect(x, y, ww, hh); } g.strokeRect(x + 0.5, y + 0.5, ww - 1, hh - 1); };
    if (acc === 5) {                                   // a monocle: one ring, on the right eye
      const r = Math.max(hh, w * 0.3) / 2; g.beginPath(); g.arc(box.x1 - r + pad * 0.3, y + hh / 2, r, 0, Math.PI * 2); g.stroke();
    } else if (view === 0 && w > K * 4) {               // front: two lenses and a bridge
      const half = (w + pad * 2) / 2 - K * 0.4;
      lens(box.x0 - pad, half); lens(box.x1 + pad - half + 1, half);
      g.beginPath(); g.moveTo(box.x0 - pad + half, y + hh * 0.4); g.lineTo(box.x1 + pad - half + 1, y + hh * 0.4); g.stroke();
    } else lens(box.x0 - pad, w + pad * 2);             // side: one lens
    g.restore();
  }
  function headCanvas(t, view) {
    const key = `${t.head}|${t.eyes}|${t.hair}|${t.beard}|${t.skin}|${t.hairCol}|${view}|${t.acc ?? -1}`;
    let c = _heads.get(key);
    if (c) return c;
    const H = D.heads, meta = H.atlas, ix = H.index;
    c = canvas(meta.cw, meta.ch); const g = c.getContext('2d');
    const part = (kind, k, col) => {
      const i = ix[kind][k]; if (i == null) return;
      const tc = tinted('crew2_head_tint', meta, i, col); if (tc) g.drawImage(tc, 0, 0);
      blit(g, 'crew2_head_fixed', meta, i, 0, 0);
    };
    part('head', `${view}.${t.head}`, t.skin);
    if (view < 2) part('eyes', `${view}.${t.head}.${t.eyes}`, t.hairCol);
    if (view < 2 && t.acc >= 0 && t.acc <= 5) { const ei = ix.eyes[`${view}.${t.head}.${t.eyes}`]; if (ei != null) drawGlasses(g, eyeBox(meta, ei), t.acc, view); }
    if (view < 2 && t.beard >= 0) part('beard', `${view}.${t.head}.${t.beard}`, t.hairCol);
    if (t.hair >= 0) part('hair', `${view}.${t.head}.${t.hair}`, t.hairCol);
    if (_heads.size > 400) _heads.clear();
    _heads.set(key, c);
    return c;
  }
  /** The body frame in his suit's colour (and, separately, only its "over" pixels). */
  const _bodies = new Map();
  function bodyCanvas(sheet, i, colour, overOnly) {
    const key = `${sheet}|${i}|${colour}|${overOnly ? 1 : 0}`;
    let c = _bodies.get(key);
    if (c) return c;
    const meta = D.bodies[sheet].atlas;
    c = canvas(meta.cw, meta.ch); const g = c.getContext('2d');
    const tc = tinted(`crew2_${sheet}_tint`, meta, i, colour); if (tc) g.drawImage(tc, 0, 0);
    blit(g, `crew2_${sheet}_fixed`, meta, i, 0, 0);
    if (overOnly) {
      g.globalCompositeOperation = 'destination-in';
      blit(g, `crew2_${sheet}_over`, meta, i, 0, 0);
      g.globalCompositeOperation = 'source-over';
    }
    if (_bodies.size > 2000) _bodies.clear();
    _bodies.set(key, c);
    return c;
  }

  /** THE SHIELD: a faint blue hologram bubble, `open` 0 = closed … 1 = folded away into the collar. The two arcs
   *  grow from the collar (the bubble's bottom) up both sides and meet on top. `t` drifts the scan lines. */
  function drawShield(g, cx, cy, R, open, t = 0) {
    const theta = Math.PI * (1 - Math.max(0, Math.min(1, open)));
    if (theta <= 0.02) return;
    const a0 = Math.PI / 2 - theta, a1 = Math.PI / 2 + theta;      // canvas angles, PI/2 = straight down
    /* NO BLUE OVER HIS FACE (update251, jj 21.11: „ten kolor niebieskawy w hełmie do wyrzucenia, za bardzo zasłania
       twarze — zrób taką kreseczkę, jak jest hełm, jak wcześniej; animacja otwierania i zamykania zostaje"): the
       tinted fill and its scan lines are gone — the shield is its thin rim, the glint, and the glowing edges as it
       folds open and shut. `t` is kept for the callers. */
    void t;
    g.save();
    g.lineWidth = 1.1; g.strokeStyle = 'rgba(175,235,255,0.8)';
    g.beginPath(); g.arc(cx, cy, R - 0.7, a0, a1); g.stroke();
    if (theta > Math.PI * 0.72) {                                     // the glint, once the top has grown in
      g.lineWidth = 1.1; g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.beginPath(); g.arc(cx, cy, R * 0.72, Math.PI * 1.08, Math.PI * 1.38); g.stroke();
    }
    if (theta < Math.PI - 0.02) {                                     // the growing edges glow
      g.lineWidth = 2; g.strokeStyle = 'rgba(205,245,255,0.9)';
      for (const a of [a0, a1]) {
        g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.55, cy + Math.sin(a) * R * 0.55);
        g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke();
      }
    }
    g.restore();
  }

  /** One frame: body, head on the collar (tilted with it), the shield, then what goes in front of them. */
  function paintFrame(t, colour, sheet, i, open, bare, tick = 0) {
    const B = D.bodies[sheet], fr = B.frames[i];
    const c = canvas(FW, FH), g = c.getContext('2d');
    g.drawImage(bodyCanvas(sheet, i, colour, false), BODY_X, BODY_Y);
    const hx = BODY_X + fr.hx, hy = BODY_Y + fr.hy, rad = (fr.tilt || 0) * Math.PI / 180;
    g.save(); g.translate(hx, hy); if (rad) g.rotate(rad);
    const hc = headCanvas(t, B.view); g.drawImage(hc, -hc.width / 2, -hc.height / 2);
    if (!bare) drawShield(g, 0, 0, D.helmet_r, open, tick);
    g.restore();
    g.drawImage(bodyCanvas(sheet, i, colour, true), BODY_X, BODY_Y);
    return c;
  }

  // ── the states the game asks for ──────────────────────────
  /* Frame lists into the sheets (export.py order): walk 0-11; side: idle 0-3, shoot 4-7, punch 8-11, repair 12-15,
     hit 16-17, fall 18, lying 19; front: idle 0-3, eat 4-7, heal 8-11, salute 12-15, arms crossed 16-19;
     back: idle 0-3, work 4-15. */
  const R = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
  const OPEN_STEPS = [0.15, 0.35, 0.55, 0.75, 0.92, 1];
  const SEQ = {
    walk:    { sheet: 'walk',  frames: R(0, 11), fps: 14 },
    operate: { sheet: 'back',  frames: R(4, 15), fps: 6 },
    idle:    { sheet: 'front', frames: [0, 1, 2, 3, 2, 1], fps: 3 },
    heal:    { sheet: 'front', frames: R(8, 11), fps: 4 },
    salute:  { sheet: 'front', frames: [12, 13, 14, 14, 14, 14, 15], fps: 3 },
    repair:  { sheet: 'side',  frames: R(12, 15), fps: 5 },
    fight:   { sheet: 'side',  frames: R(8, 11), fps: 6 },
    shoot:   { sheet: 'side',  frames: R(4, 7), fps: 5 },
    die:     { sheet: 'side',  frames: [19], fps: 1, loop: false },
    /* EATING (jj 20.11): the shield folds away, he eats, it closes. 12 fps: the fold takes half a second. */
    eat:     { sheet: 'front', fps: 12, eat: true },
  };
  /** The frames of one state: [{ sheet, i, open }], and the cues (frame index → sound). */
  function plan(state, bare) {
    const s = SEQ[state] ?? SEQ.idle;
    if (!s.eat) return { list: s.frames.map(i => ({ sheet: s.sheet, i, open: bare ? 1 : 0 })), fps: s.fps, loop: s.loop !== false, cues: null };
    const chew = [];
    for (const i of [4, 5, 6, 5, 6, 5, 6, 5, 6, 7]) chew.push({ sheet: 'front', i, open: 1 }, { sheet: 'front', i, open: 1 });
    if (bare) return { list: chew, fps: 12, loop: true, cues: null };
    const list = [
      ...OPEN_STEPS.map(o => ({ sheet: 'front', i: 0, open: o })),
      ...chew,
      ...OPEN_STEPS.slice().reverse().map(o => ({ sheet: 'front', i: 0, open: o === 1 ? 0.92 : o - 0.15 })),
      { sheet: 'front', i: 0, open: 0 }, { sheet: 'front', i: 1, open: 0 }, { sheet: 'front', i: 2, open: 0 },
    ];
    /* ONCE OPEN, ONCE SHUT (update250, jj 21.11: „animacja jedzenia 2 razy się otwierała hełm, a powinien raz otworzyć,
       raz zamknąć, jak skończy jedzenie"): the whole fold–chew–fold looped while the meal lasted, so a long meal opened
       and shut the shield again and again. Now it opens once, the CHEWING loops (`hold`, AnimationInstance) for as long
       as he eats, and the man lets go of it when the meal is over — the shield closes and the animation ends. */
    return { list, fps: 12, loop: false, hold: [OPEN_STEPS.length, OPEN_STEPS.length + chew.length - 1],
             cues: { 0: 'helmetOpen', [OPEN_STEPS.length + chew.length]: 'helmetClose' } };
  }

  const _frames = new Map();
  let _count = 0;
  /** A man's frames for a state, painted once and kept. */
  function frames(seed, race, colour, state, bare = false) {
    if (!ready()) return null;
    const st = SEQ[state] ? state : 'idle';
    const key = `${seed}|${race ?? ''}|${colour}|${st}|${bare ? 1 : 0}`;
    let f = _frames.get(key);
    if (f) return f;
    const t = { ...traitsOf(seed, race), acc: portraitPlan(seed, race).acc }, p = plan(st, bare);   // his glasses too (update308)
    const list = p.list.map((q, n) => paintFrame(t, colour, q.sheet, q.i, q.open, bare, n));
    _count += list.length;
    if (_count > 1800) { _frames.clear(); _count = list.length; }   // ~90 MB at most, then they repaint as needed
    f = { list, fps: p.fps, loop: p.loop, cues: p.cues, hold: p.hold ?? null };
    _frames.set(key, f);
    return f;
  }

  /** A playing animation for this man — what CrewArt.anim hands the crew when the layers are loaded. */
  function anim(state, man) {
    if (!ready() || typeof Animation === 'undefined') return null;
    if (typeof CrewArt !== 'undefined' && CrewArt.isPerson && !CrewArt.isPerson(man)) return null;
    const st = SEQ[state] ? state : 'idle';
    const seed = (typeof CrewArt !== 'undefined') ? CrewArt.seedOf(man) : 1;
    const f = frames(seed, man?.race ?? null, man?.suitColor?.() ?? '#4db8ff', st, !!man?.bare);
    if (!f) return null;
    const a = new Animation.AnimationInstance(f.list, f.fps, f.loop);
    a.native = { w: FRAME.w, h: FRAME.h, ax: FRAME.ax, ay: FRAME.ay, smooth: true };
    a.crewState = st;
    a.view = ({ walk: 'side', side: 'side', front: 'front', back: 'back' })[SEQ[st].sheet] ?? 'front';
    if (st === 'die') a.view = 'lying';
    a.cues = f.cues;
    if (f.hold) { a.hold = f.hold; a.holding = true; }       // the chewing loops until he lets go (update250)
    a.layered = true;
    return a;
  }

  /* ── HIS PORTRAIT (update250) ── his head and shoulders from the layers, facing us, the shield up (down when
     `bare` — an inmate, a man off duty), on the dark of a crew card; `size` px square, kept. */
  const _portraits = new Map();
  const PORTRAIT_CROP = 50;          // px of the frame round his head and shoulders (the frame is 120 × 102); 46 → 50 (update253: the helmet was cut at the top)
  /* ══ THE SHARP PORTRAITS (update255, jj 23.11: „trzymaj nowe grafiki twarzy" — T1-T5 drawn at 256 px for the
     portrait alone, fitted and baked by tools/crew_portrait/export.py into 128 px cells): the same man as on the deck
     (his head, his eyes, his beard from `traitsOf`), his hairdo in one of 12 styles, and now and then glasses (his
     old `glasses` trait), a scar or a patch, a cap, an earring; a cyborg's eye for some of Terra's; his eyes CLOSED
     asleep (the bunk, the cells). Painted in layers like the body: collar and neck, the hair behind, the head, the
     eyes, the beard, the hair, the accessory. ═════════════════════════════════════════════════════════════════════ */
  const P = (typeof CREW2P !== 'undefined') ? CREW2P : null;
  const PIMAGES = P ? ['crew2p_tint', 'crew2p_fixed'] : [];
  let _pReady = null;
  function portraitReady() {
    if (_pReady) return true;
    if (!P || typeof document === 'undefined') return false;
    const ok = PIMAGES.every(n => { const i = img(n); return i && i.width > 1; });
    if (ok) _pReady = true;
    return ok;
  }
  /* his hairdo (crewart faceOf) → the 12 styles of T3: 0 short neat, 1 buzz, 2 long, 3 bun, 4 mohawk, 5 ponytail,
     6 side fringe, 7 afro, 8 slicked back, 9 bob, 10 spiky, 11 receding */
  const P_HAIR = { short: [0, 8, 10], buzz: [1, 11], long: [2, 7, 9], bun: [3], mohawk: [4], bald: [-1], tail: [5], fringe: [6] };
  const P_GLASSES = { round: 0, square: 1, shades: 2, goggles: 4 };
  /* THE MONOCLE ON AN EYE (update278, jj 30.11: „lupa na oko była na środku między oczami, a nie z boku na oku"): the
     sheet has its lens in the middle of the face (x ≈ 63); every eye style has its right eye at x ≈ 84 — so it is
     drawn 20 px over, the lens on the eye, the chain down beside the cheek. */
  const ACC_DX = { 5: 20 };
  /* HIS HAIR ON THE CARD IS HIS HAIR ON THE DECK (update278, jj 30.11: „upewnij się, że mała fryzura załoganta z listy
     jest ta sama co u załoganta, widziałem co najmniej jedną złą"): the portrait picked its style from his hairdo on
     a roll of its own, so a man with the swept short cut on the deck could have spikes or a mohawk on the card. It is
     read from the deck's style now (traitsOf → hair 0-7): 0 swept → 0, 1 long → 2, 2 neat short → 1, 3 bun → 3,
     4 curls → 7 afro, 5 bob → 9, 6 combed up → 8 slicked back, 7 ponytail → 5. */
  /* deck 6 is the BUZZ cut: its portrait is the short crop (1), not the messy mop (8) — the same man had a buzz cut on the deck
     and a mane in his portrait (update308, jj 7.12: „twarze, włosy … te same w liście i na statku") */
  const P_FROM_DECK = [0, 2, 1, 3, 7, 9, 1, 5];
  const ACC_FACE_LAST = 9;   // acc 0-5 glasses / goggles / monocle, 6-9 a patch or a scar: on his face, under his hair
  const P_CYBER_M = [16, 18, 19, 20, 21], P_CYBER_F = [17, 18, 21];
  /** The portrait's parts for a man: cells of CREW2P.index. */
  function portraitPlan(seed, race, asleep = false) {
    const t = traitsOf(seed, race);
    const f = (typeof CrewArt !== 'undefined') ? CrewArt.faceOf(seed, race) : { hairdo: 'short', glasses: 'none' };
    const heavy = t.head === 6;
    const hair = t.hair < 0 ? -1 : (P_FROM_DECK[t.hair] ?? pickH(P_HAIR[f.hairdo] ?? [0], seed, 21));
    const cyber = race === 'terra' && h01(seed, 22) < 0.3 ? pickH(t.female ? P_CYBER_F : P_CYBER_M, seed, 23) : -1;
    let eyes = cyber >= 0 ? cyber : t.eyes + (asleep ? 8 : 0);
    if (asleep && cyber === 19) eyes = t.eyes + 8;                       // the half-closed cyborg is just asleep
    let acc = h01(seed, 30) < 0.4 ? (P_GLASSES[f.glasses] ?? -1) : -1;   // his old glasses — on two in five of them
    if (acc === 4 && h01(seed, 24) < 0.5) acc = 3;                       // goggles or aviators
    if (acc === 0 && h01(seed, 25) < 0.15) acc = 5;                      // now and then a monocle
    if (acc < 0) {
      const r = h01(seed, 26);
      if (r < 0.05) acc = 6 + Math.floor(h01(seed, 27) * 3);             // a patch or a scar
      else if (r < 0.10) acc = [10, 11, 16][Math.floor(h01(seed, 28) * 3)];   // a headband, a cap, a beanie
      else if (r < 0.16) acc = t.female ? [13, 15, 17][Math.floor(h01(seed, 29) * 3)] : [12, 13, 17][Math.floor(h01(seed, 29) * 3)];
    }
    if (cyber >= 0 && acc >= 0 && acc <= 6) acc = -1;                    // no glasses over a cyborg's eye
    const beard = t.beard < 0 ? -1 : (heavy && t.beard < 4 ? 8 + t.beard : t.beard);
    return { t, heavy, head: t.head, eyes, hair, beard, acc };
  }
  /* ══ THE PORTRAIT SHEETS CLEANED ON LOAD (update265, jj 26.11) ══════════════════════════════════════════════════
   *  „włosy na głowach nachodzą na siebie — na górze widać jedną powłokę włosów, która nachodzi na inną warstwę":
   *    the hair BEHIND the head was cut a little bigger than the hair in front, so a thin rim of it showed round the top
   *    of nearly every hairdo — a second outline over the first. That rim is taken off (whatever of it is thinner than
   *    a few px); long hair and an afro behind keep their bulk.
   *  „na brzegach jaśniejsze obrysy": a faint pink fringe left by the cutting on the inner edge of the hair, the hair
   *    behind and the beards — deleted.
   *  „usta na postaciach są różowe, słabo to wygląda": the lips were painted pink into the head; they are lifted out
   *    and painted in a shade of his own skin instead (see `lipsOf`).
   *  The files are not touched — they are what tools/crew_portrait/export.py writes. ══════════════════════════════ */
  let _clean = null;
  function cleanSheets() {
    if (_clean !== null) return _clean || null;
    if (!P || typeof document === 'undefined') return null;
    const T = img('crew2p_tint'), F = img('crew2p_fixed');
    if (!T || !F || !(T.width > 1)) return null;
    try {
      const W = T.width, H = T.height, cw = P.cw, cols = P.cols, ix = P.index;
      const mk = (src) => { const c = canvas(W, H); c.getContext('2d').drawImage(src, 0, 0); return c; };
      const tc = mk(T), fc = mk(F), tg = tc.getContext('2d'), fg = fc.getContext('2d');
      const td = tg.getImageData(0, 0, W, H), fd = fg.getImageData(0, 0, W, H);
      if (!td?.data || td.data.length < W * H * 4 || !fd?.data || fd.data.length < W * H * 4) { _clean = false; return null; }
      const A = td.data, B = fd.data;
      const at = (i) => [(i % cols) * cw, Math.floor(i / cols) * cw];
      const pink = (d, o) => d[o + 3] > 12 && d[o] > 120 && d[o + 2] > 100 && d[o + 1] < d[o] - 35;
      /* the lips, out of every head into a grey mask of their own */
      const lips = new Map();
      Object.values(ix.head).forEach(i => {
        const [x0, y0] = at(i), m = canvas(cw, cw), mg = m.getContext('2d'), md = mg.createImageData(cw, cw);
        for (let y = 0; y < cw; y++) for (let x = 0; x < cw; x++) {
          const o = ((y0 + y) * W + x0 + x) * 4, q = (y * cw + x) * 4;
          if (!pink(B, o)) continue;
          const lum = Math.min(255, Math.round((0.35 * B[o] + 0.45 * B[o + 1] + 0.2 * B[o + 2]) * 1.5));
          md.data[q] = md.data[q + 1] = md.data[q + 2] = lum; md.data[q + 3] = B[o + 3];
          B[o + 3] = 0;
        }
        mg.putImageData(md, 0, 0);
        lips.set(i, m);
      });
      /* the pink fringe off the hair, the hair behind and the beards */
      [...Object.values(ix.hair), ...Object.values(ix.hairBack), ...Object.values(ix.beard)].forEach(i => {
        const [x0, y0] = at(i);
        for (let y = 0; y < cw; y++) for (let x = 0; x < cw; x++) { const o = ((y0 + y) * W + x0 + x) * 4; if (pink(B, o)) B[o + 3] = 0; }
      });
      /* the rim of the hair behind: what shows of it past the hair in front, opened by RIM px — a thin band goes */
      const RIM = 3;
      Object.keys(ix.hair).forEach(k => {
        const fi = ix.hair[k], bi = ix.hairBack[k];
        if (fi == null || bi == null) return;
        const [fx, fy] = at(fi), [bx, by] = at(bi);
        const front = new Uint8Array(cw * cw), vis = new Uint8Array(cw * cw);
        for (let y = 0; y < cw; y++) for (let x = 0; x < cw; x++) {
          const of = ((fy + y) * W + fx + x) * 4, ob = ((by + y) * W + bx + x) * 4, q = y * cw + x;
          front[q] = (A[of + 3] > 60 || B[of + 3] > 60) ? 1 : 0;
          vis[q] = (!front[q] && (A[ob + 3] > 10 || B[ob + 3] > 10)) ? 1 : 0;
        }
        const m = openMask(vis, cw, RIM);
        /* …and on top, nothing of it rises over the hair in front in that column — a tuft of it stood up over two styles */
        const topOf = new Int16Array(cw).fill(-1);
        for (let x = 0; x < cw; x++) for (let y = 0; y < cw; y++) if (front[y * cw + x]) { topOf[x] = y; break; }
        for (let y = 0; y < cw; y++) for (let x = 0; x < cw; x++) {
          const q = y * cw + x;
          const over = y < cw / 2 && topOf[x] >= 0 && y < topOf[x];
          if ((vis[q] && !m[q]) || over) { const ob = ((by + y) * W + bx + x) * 4; A[ob + 3] = 0; B[ob + 3] = 0; }
        }
      });
      tg.putImageData(td, 0, 0); fg.putImageData(fd, 0, 0);
      _clean = { tint: tc, fixed: fc, lips };
      return _clean;
    } catch (e) { _clean = false; return null; }
  }
  /** A mask (0/1, w × w) with every band thinner than about 2·rim px taken off: eroded `rim` times, grown back rim + 1. */
  function openMask(vis, w, rim) {
    const step = (src, grow) => {
      const out = new Uint8Array(w * w);
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
        let v = grow ? 0 : 1;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy, s0 = (xx < 0 || yy < 0 || xx >= w || yy >= w) ? 0 : src[yy * w + xx];
          if (grow ? s0 : !s0) v = grow ? 1 : 0;
        }
        out[y * w + x] = v;
      }
      return out;
    };
    let m = vis;
    for (let r = 0; r < rim; r++) m = step(m, false);
    for (let r = 0; r < rim + 1; r++) m = step(m, true);
    return m;
  }
  /** His lips: a shade of his own skin, a little warmer and darker — not the pink painted into the heads. */
  function lipsOf(skin) {
    const s = rgbOf(skin) ?? [210, 154, 114];
    const c = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return `rgb(${c(s[0] * 0.80 + 14)},${c(s[1] * 0.58)},${c(s[2] * 0.58)})`;
  }

  const _pp = new Map();
  function portraitLayers(seed, race, colour, bare, asleep) {
    const key = `${seed}|${race ?? ''}|${colour}|${bare ? 1 : 0}|${asleep ? 1 : 0}`;
    if (_pp.has(key)) return _pp.get(key);
    const pl = portraitPlan(seed, race, asleep), t = pl.t, ix = P.index, meta = { cw: P.cw, ch: P.ch, cols: P.cols };
    const c = canvas(P.cw, P.ch), g = c.getContext('2d');
    if (!bare) { g.fillStyle = 'rgb(14,22,38)'; g.fillRect(0, 0, P.cw, P.ch); }
    const part = (i, col, dx = 0) => {
      if (i == null) return;
      if (col) { const tc = tinted('crew2p_tint', meta, i, col); if (tc) g.drawImage(tc, dx, 0); }
      blit(g, 'crew2p_fixed', meta, i, dx, 0);
    };
    const build = pl.heavy ? 'heavy' : 'slim';
    /* UNDER THE HELMET, THE HAIR STAYS IN THE GLASS (update308, jj 7.12: „włosy nieraz w grafikach wychodzą za hełm — w eventach i
       poddaniach się, tych większych grafikach"): with the helmet on, the hair (back and front) and a cap are drawn clipped to
       the shield's circle — a ponytail no longer hangs out through the glass. Bare heads are not clipped. */
    const inGlass = (fn) => {
      if (bare) { fn(); return; }
      g.save(); g.beginPath(); g.arc(P.cw / 2, P.ch * 0.45, P.cw * 0.43 * 0.97, 0, Math.PI * 2); g.clip(); fn(); g.restore();
    };
    part(ix.neck[build], t.skin);
    part(ix.collar[build], colour);
    if (pl.hair >= 0) inGlass(() => part(ix.hairBack[pl.hair], t.hairCol));
    part(ix.head[pl.head], t.skin);
    const lm = cleanSheets()?.lips?.get(ix.head[pl.head]);           // his lips, in his skin's shade (update265)
    if (lm) { const lc = canvas(P.cw, P.ch), lg = lc.getContext('2d'); lg.drawImage(lm, 0, 0); if (mulInPlace(lg, P.cw, P.ch, lipsOf(t.skin))) g.drawImage(lc, 0, 0); }
    part(ix.eyes[pl.eyes], t.hairCol);
    if (pl.beard >= 0) part(ix.beard[pl.beard], t.hairCol);
    /* glasses, a monocle, a patch or a scar UNDER his hair (update268, jj 27.11: „okulary wchodzą na włosy, powinny
       być pod włosami"); a headband, a cap, a beanie, an earring stay over it */
    const onFace = pl.acc >= 0 && pl.acc <= ACC_FACE_LAST;
    if (onFace) part(ix.acc[pl.acc], null, ACC_DX[pl.acc] ?? 0);
    if (pl.hair >= 0) inGlass(() => part(ix.hair[pl.hair], t.hairCol));
    if (pl.acc >= 0 && !onFace) inGlass(() => part(ix.acc[pl.acc], null));
    /* the shield's thin rim round his head — inside the frame now (update265, jj 26.11: „na górze dalej jest trochę hełm
       przycięty"): centred at 0.43 with a radius of 0.47 its top ran 5 px off the picture */
    if (!bare) drawShield(g, P.cw / 2, P.ch * 0.45, P.cw * 0.43, 0);
    if (_pp.size > 300) _pp.clear();
    _pp.set(key, c);
    return c;
  }

  function portrait(seed, race, colour, bare = false, size = 96, asleep = false) {
    if (!ready()) return null;
    const key = `${seed}|${race ?? ''}|${colour}|${bare ? 1 : 0}|${size}|${asleep ? 1 : 0}`;
    if (_portraits.has(key)) return _portraits.get(key);
    if (portraitReady()) {                                              // the sharp one (update255)
      const src = portraitLayers(seed, race, colour, bare, asleep);
      const c = canvas(size, size), g = c.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, size, size);
      if (_portraits.size > 300) _portraits.clear();
      _portraits.set(key, c);
      return c;
    }
    const t = traitsOf(seed, race), B = D.bodies.front, fr = B.frames[0];
    const f = paintFrame(t, colour, 'front', 0, bare ? 1 : 0, bare, 0);
    const c = canvas(size, size), g = c.getContext('2d');
    if (!bare) { g.fillStyle = 'rgb(14,22,38)'; g.fillRect(0, 0, size, size); }
    const cx = BODY_X + fr.hx, cy = BODY_Y + fr.hy + 1, h = PORTRAIT_CROP;
    g.imageSmoothingEnabled = true;
    g.drawImage(f, cx - h / 2, cy - h / 2, h, h, 0, 0, size, size);
    if (_portraits.size > 300) _portraits.clear();
    _portraits.set(key, c);
    return c;
  }

  return { FRAME, SEQ, IMAGES, PIMAGES, P_FROM_DECK, ACC_DX, ready, portraitReady, portraitPlan, traitsOf, plan, frames, anim, drawShield, portrait, cleanSheets, lipsOf, rgbOf, openMask, mulInPlace,
           _reset: () => { _ready = null; _pReady = null; _clean = null; } };
})();
