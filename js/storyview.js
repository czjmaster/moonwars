/* ══════════════════════════════════════════════════════════════════════════════════════════════════
 * STORYVIEW — HOW THE CHAPTERS LOOK (update302)
 *
 * jj 5.12.2026: „do story trzeba zrobić jakieś animacje, musi to dobrze wyglądać". The chapters of Act I
 * (js/story.js) were a card over the map and a line in the log. Four pictures here, all drawn in code but
 * the stone, which is jj's own art (art/story_crystals*.png, cut from tools/crystals_A/src):
 *
 *   drawOpening     — the title of a chapter before its briefing: letterbox, ACT I · CHAPTER N typed,
 *                     the name drawn together from wide letters, a gold rule, the giver's one line.
 *   drawFinaleScene — chapter 9's last beacon before its window: three dead hulls whose lights all read
 *                     green, the scanner typing 100% for each, a floodlight finding the stone.
 *   drawDone        — a chapter closed, in the base: the one who gave it, a COMPLETE stamp, the next one.
 *   drawActEnd      — the end of Act I: what the player found, the stone, Act II to come.
 *
 * Pure drawing: the callers (game.js `_drawStoryCard`, `_drawEvent`; basescreen.js `_news`) own the
 * clocks and the clicks. Every function takes the time `t` in seconds since it began.
 * ══════════════════════════════════════════════════════════════════════════════════════════════════ */
const StoryView = (() => {
  const GOLD = '#ffd27a', PALE = '#fff2d0', DIM = '#7a90a8', TEXT = '#d8e2f0', GREEN = '#1aff8c', ICE = '#bfe6ff';
  const MONO = 'Share Tech Mono, monospace', ORB = 'Orbitron, monospace';

  /** The chapter's title before its briefing: when each part comes, and when the card takes over. */
  /* update305 (jj 6.12: „info o akcie — tekst za szybko znika… przydałaby się jakaś duża animacja"): 5.2 s (was 2.9), and behind
     the name the act itself — ACT I, huge, settling out of the dark with a sweep of light. */
  /* update307 (jj 7.12: „animacje coś w stylu jak miał Dune 1"): a scene, not a veil — the slow dawn over the Moon's limb of
     Cryo's Dune (1992): a sky going from night to a warm glow, the Sun climbing out from behind the horizon, the camera drifting,
     and the act and the name in a tall serif, fading in through the light. 6.2 s. */
  const OPEN = { VEIL: 0.6, BARS: 0.45, KICK: 0.35, TITLE: 1.2, SET: 1.4, RULE: 1.9, LINE: 2.4, HOLD: 6.2, OUT: 0.5, BAR_H: 72, BIG: 0.1 };
  const SERIF = 'Georgia, "Times New Roman", serif';
  /** The last beacon: how long it plays before the window opens by itself, and when a click may cut it. */
  const SCENE = { LEN: 8.0, SKIP: 0.6, HUD: 1.0, BEAM: 2.4, STONE: 3.0, CAPTION: 4.4, HINT: 5.2 };
  /** A chapter closed: the panel, the stamp's fall, the giver's words. */
  const DONE = { W: 640, H: 300, STAMP: 0.35, FALL: 0.22, TYPE: 0.7, CPS: 40, kit: true };      // `kit` (update394): in the finish of the game's windows

  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => 1 - Math.pow(1 - clamp01(x), 3);
  function _rng(seed) {
    let s = (seed >>> 0) || 7;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  const _img = (name) => {
    try { return (typeof Assets !== 'undefined' && Assets.get) ? Assets.get(name) : null; } catch (e) { return null; }
  };
  const _drawable = (im) => !!(im && im.width > 0 && im.height > 0);
  /* THE CHAPTER'S PICTURE (update320, jj 12.12 — the accepted Chronicle v35 paintings): `art/chron_<chapter id>.webp`
     where one was painted (Act I: ch1 ch2 ch3 a1sh ch4 ch5 ch6 ch8 a1ar a1ck). It stands behind the chapter's title
     card, slowly closing in, and behind the panel when the chapter is done. No picture, the old dawn. */
  const CHAPTER_ART = ['ch1', 'ch2', 'ch3', 'a1sh', 'ch4', 'ch5', 'ch6', 'ch8', 'a1ar', 'a1ck'];
  function chapterArt(ch) {
    if (!ch || !CHAPTER_ART.includes(ch.id)) return null;
    const im = _img(`chron_${ch.id}`);
    return _drawable(im) ? im : null;
  }
  /** The picture over the whole screen, cropped to fill it, `zoom` ≥ 1 into its middle. */
  function cover(ctx, im, W, H, zoom = 1, alpha = 1) {
    const s = Math.max(W / im.width, H / im.height) * zoom;
    const w = im.width * s, h = im.height * s;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(im, Math.round((W - w) / 2), Math.round((H - h) / 2), Math.round(w), Math.round(h));
    /* the edges into the dark, so the words read */
    const v = ctx.createRadialGradient?.(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    if (v) { v.addColorStop(0, 'rgba(2,4,9,0)'); v.addColorStop(1, 'rgba(2,4,9,0.85)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }

  /** Letters drawn one by one `sp` apart, centred on `cx` (or from it, `align` 'left'). Returns the width. */
  function spaced(ctx, text, cx, y, sp, align = 'center') {
    const chars = [...String(text ?? '')];
    const ws = chars.map(c => ctx.measureText(c).width);
    const total = ws.reduce((a, b) => a + b, 0) + sp * Math.max(0, chars.length - 1);
    let x = align === 'center' ? cx - total / 2 : cx;
    const xs = [];
    const keep = ctx.textAlign;
    ctx.textAlign = 'left';
    chars.forEach((c, i) => { ctx.fillText(c, x, y); xs.push(x + ws[i] / 2); x += ws[i] + sp; });
    ctx.textAlign = keep;
    return { w: total, xs };
  }

  /** Words to lines that fit `maxW` in the current font. */
  function wrap(ctx, text, maxW) {
    const out = []; let cur = '';
    String(text ?? '').split(' ').forEach(w => {
      const t = cur ? cur + ' ' + w : w;
      if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t;
    });
    if (cur) out.push(cur);
    return out;
  }

  /** Black bars top and bottom; `k` 0 (gone) … 1 (in). */
  function bars(ctx, W, H, k, h = OPEN.BAR_H) {
    const b = Math.round(h * clamp01(k));
    if (b <= 0) return;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, b);
    ctx.fillRect(0, H - b, W, b);
  }

  /** Stars that drift left, slowly; the same sky every time for one seed. */
  function stars(ctx, W, H, t, seed = 11, n = 140, drift = 6) {
    const r = _rng(seed);
    for (let i = 0; i < n; i++) {
      const x0 = r() * W, y = r() * H, z = 0.3 + r() * 0.7, tw = r() * 6.28;
      const x = ((x0 - t * drift * z) % W + W) % W;
      const a = 0.25 + 0.55 * z * (0.75 + 0.25 * Math.sin(t * 1.7 + tw));
      ctx.fillStyle = `rgba(210,225,255,${a.toFixed(3)})`;
      const s = z > 0.85 ? 2 : 1;
      ctx.fillRect(Math.round(x), Math.round(y), s, s);
    }
  }

  /** THE DAWN (update307 — jj 7.12: „coś w stylu jak miał Dune 1"). The slow sunrise of Cryo's Dune, on the Moon: the sky from
   *  night to a warm band at the horizon, the Sun climbing out from behind the limb with a long flare along it, the grey curve of
   *  the ground with its craters lit from the edge, and the whole picture drifting down a little as if the camera rose.
   *  `g`: the title's own fade, so the scene leaves with it. */
  function dawn(ctx, W, H, t, g, O = OPEN, amb = null) {
    const k = ease(t / (O.HOLD * 0.9));                  // how far the dawn has come
    const drift = 14 * (1 - ease(t / O.HOLD));           // the camera rising
    const hy = Math.round(H * 0.74 + drift);             // the horizon
    ctx.save();
    ctx.globalAlpha = g * ease(t / O.VEIL);
    /* the sky */
    const sky = ctx.createLinearGradient?.(0, 0, 0, hy);
    if (sky) {
      sky.addColorStop(0, '#03040a');
      sky.addColorStop(0.55, k > 0 ? `rgb(${Math.round(8 + 18 * k)},${Math.round(8 + 10 * k)},${Math.round(22 + 16 * k)})` : '#080816');
      sky.addColorStop(0.85, `rgb(${Math.round(20 + 70 * k)},${Math.round(14 + 30 * k)},${Math.round(34 + 12 * k)})`);
      sky.addColorStop(1, `rgb(${Math.round(40 + 150 * k)},${Math.round(22 + 80 * k)},${Math.round(30 + 20 * k)})`);
      ctx.fillStyle = sky;
    } else ctx.fillStyle = '#05060d';
    ctx.fillRect(0, 0, W, hy + 2);
    /* the stars fade as the light comes */
    ctx.save(); ctx.globalAlpha *= 1 - 0.75 * k; stars(ctx, W, hy, amb ?? t, 53, 120, 3); ctx.restore();
    /* the Sun, out from behind the limb, a little right of the middle */
    const sx = W * 0.62, sy = hy + 26 - 64 * k;
    const glow = ctx.createRadialGradient?.(sx, sy, 0, sx, sy, 260);
    if (glow) {
      glow.addColorStop(0, `rgba(255,236,190,${(0.95 * k).toFixed(3)})`);
      glow.addColorStop(0.12, `rgba(255,196,120,${(0.55 * k).toFixed(3)})`);
      glow.addColorStop(0.45, `rgba(200,110,60,${(0.18 * k).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(120,60,40,0)');
      ctx.fillStyle = glow; ctx.fillRect(sx - 260, sy - 260, 520, 520);
    }
    ctx.fillStyle = `rgba(255,248,225,${(0.95 * k).toFixed(3)})`;
    ctx.beginPath?.(); ctx.arc?.(sx, sy, 9, 0, Math.PI * 2); ctx.fill?.();
    /* the flare along the horizon */
    const fl = ctx.createLinearGradient?.(0, 0, W, 0);
    if (fl) {
      fl.addColorStop(0, 'rgba(255,200,140,0)'); fl.addColorStop(sx / W, `rgba(255,214,160,${(0.55 * k).toFixed(3)})`); fl.addColorStop(1, 'rgba(255,200,140,0)');
      ctx.fillStyle = fl; ctx.fillRect(0, hy - 2, W, 3);
    }
    /* NO GROUND (update308, jj 7.12: „dół — ten księżyc i czarna otoczka wokół niego — słabe strasznie; rysunek powinien
       nawiązywać do aktu"): under the horizon a warm haze going dark, and across it, backlit by the Sun, HER — the ship
       of Act I, the act of her modules — drifting slowly right, engines lit. */
    const haze = ctx.createLinearGradient?.(0, hy, 0, H);
    if (haze) { haze.addColorStop(0, `rgba(${Math.round(60 + 120 * k)},${Math.round(30 + 60 * k)},${Math.round(36 + 20 * k)},1)`); haze.addColorStop(0.35, '#1a1020'); haze.addColorStop(1, '#06060c'); ctx.fillStyle = haze; }
    else ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, hy, W, H - hy);
    shipPass(ctx, W, H, hy, k, amb ?? t);
    ctx.restore();
  }

  /** HER, backlit (update308): the player's own hull (`shipArt`, set by the game; Bastet's when unknown) as a dark silhouette
   *  with a warm rim on her top edge, engines glowing blue, moving slowly right on her own clock (`amb`). */
  let shipArt = 'hull_scout_roof';
  let _shipX0 = null;                       // where she starts across (the act's end puts her right of the words)
  function setShipArt(key) { shipArt = key || 'hull_scout_roof'; }
  const _sil = new Map();
  function _silhouette(im) {
    if (_sil.has(im)) return _sil.get(im);
    let c = null;
    try {
      c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(16,10,18,0.86)'; g.fillRect(0, 0, c.width, c.height);
      /* the rim: the top few pixels of her outline, warm */
      const rim = document.createElement('canvas'); rim.width = im.width; rim.height = im.height;
      const rg = rim.getContext('2d'); rg.drawImage(im, 0, 0); rg.globalCompositeOperation = 'source-in';
      rg.fillStyle = 'rgba(255,196,130,0.9)'; rg.fillRect(0, 0, rim.width, rim.height);
      rg.globalCompositeOperation = 'destination-out'; rg.drawImage(im, 0, 4);
      g.globalCompositeOperation = 'source-over'; g.drawImage(rim, 0, 0);
    } catch (e) { c = null; }
    _sil.set(im, c);
    return c;
  }
  function shipPass(ctx, W, H, hy, k, a) {
    const im = (typeof Assets !== 'undefined') ? (Assets.get?.(shipArt) ?? Assets.get?.('hull_scout_roof')) : null;
    if (!im || !im.width || typeof document === 'undefined') return false;
    const sil = _silhouette(im) ?? im;
    const w = Math.min(380, W * 0.30), h = w * im.height / im.width;
    const x = (_shipX0 ?? W * 0.06) + a * 18, y = hy - h * 0.42 + Math.sin(a * 0.9) * 3;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, 0.3 + k);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sil, x, y, w, h);
    /* her engines, at the stern (left), two blue flames that breathe */
    const fl = 0.75 + 0.25 * Math.sin(a * 9);
    [0.3, 0.62].forEach(f => {
      const ex = x + w * 0.02, ey = y + h * f;
      const gr = ctx.createRadialGradient?.(ex, ey, 0, ex, ey, 28 * fl);
      if (gr) { gr.addColorStop(0, 'rgba(200,230,255,0.95)'); gr.addColorStop(0.3, 'rgba(90,150,255,0.6)'); gr.addColorStop(1, 'rgba(40,80,255,0)'); ctx.fillStyle = gr; ctx.fillRect(ex - 40, ey - 30, 60, 60); }
    });
    ctx.restore();
    return true;
  }

  /** A HINT'S ICON (update305; 308: not only modules). A module → its system icon; a hopper or a cat → its own sprite, the one
   *  that runs in the ducts; food → a ration from the hold. Returns true when something was drawn. */
  const CREATURE_ICONS = { i_fire: 1, i_breach: 1, i_air: 1,      // update392: a flame, a hole, a breath of air — three hints wore the same fan
                           hopper: 1, cat: 1, food: 1, crew: 1, squares: 1, spec: 1, cc: 1,   // + Act II's people (update311)
                           house_terra: 1, house_pegasus: 1, house_aquarius: 1, house_phoenix: 1, robot: 1,          // update312
                           arm_laser_knife: 1, arm_plasma_pistol: 1, arm_laser_rifle: 1,
                           tablet: 1, scale: 1, scroll: 1,                                                     // update314
                           poster: 1, bag: 1 };                                                                // update316
  /* THE ACT A CHAPTER IS OF (update311): Story's word for it, Act I where there is no Story */
  function _actRoman(ch) { return (typeof Story !== 'undefined' && Story.actOf) ? (Story.actOf(ch)?.roman ?? 'I') : 'I'; }
  function _kick(ch) { return (typeof Story !== 'undefined' && Story.kick) ? Story.kick(ch) : `ACT I · CHAPTER ${ch?.n ?? ''}`; }

  function drawHintIcon(ctx, key, cx, cy, s = 14, col = '#ffd27a') {
    if (!key) return false;
    ctx.save();
    try {
      /* ACT II'S ARE ABOUT PEOPLE (update311): a face in a helmet, a skill's three squares, a coin */
      if (key === 'crew' && typeof CrewArt !== 'undefined' && CrewArt.portrait && CrewArt.faceOf) {
        const sz = Math.round(s * 1.6), face = { ...CrewArt.faceOf(7, 'terra') };
        ctx.imageSmoothingEnabled = false;
        const paint = () => CrewArt.portrait(ctx, Math.round(cx - sz / 2), Math.round(cy - sz / 2), '#4db8ff', face, sz);
        if (typeof Palette !== 'undefined' && Palette.raw) Palette.raw(paint); else paint();
        return true;
      }
      if (key === 'spec' && typeof Renderer !== 'undefined' && Renderer.SPEC?.on) { Renderer.drawSpecStar(ctx, cx, cy, Math.round(s * 1.5)); return true; }      // the specialist's star (update392)
      if (key.startsWith('i_') && typeof Renderer !== 'undefined' && Renderer.drawStatIcon) {      // one of the small signs of the console (update392)
        const z = Math.round(s * 1.25); Renderer.drawStatIcon(ctx, key.slice(2), Math.round(cx - z / 2), Math.round(cy - z / 2), z, { i_fire: '#ff8a3c', i_breach: '#ff6b7a', i_air: '#8fd4ff' }[key] ?? col);
        return true;
      }
      if (key === 'squares' || key === 'spec') {
        const q = Math.max(3, Math.round(s * 0.42)), gap = 2, x0 = Math.round(cx - (3 * q + 2 * gap) / 2), y0 = Math.round(cy - q / 2);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < 2 ? col : 'rgba(255,210,122,0.18)'; ctx.fillRect(x0 + i * (q + gap), y0, q, q);
          ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(x0 + i * (q + gap) + 0.5, y0 + 0.5, q - 1, q - 1);
        }
        return true;
      }
      /* THE HOUSES, A ROBOT, THE SIDEARMS (update312): the corporation's own glyph (Renderer.drawCorpGlyph), a robot's
         head, the weapon's own picture (CrewArms.icon) */
      if (key.startsWith('house_') && typeof Renderer !== 'undefined' && Renderer.drawCorpGlyph) {
        const sz = Math.round(s * 1.35);
        return Renderer.drawCorpGlyph(ctx, { race: key.slice(6) }, Math.round(cx - sz / 2), Math.round(cy - sz / 2), sz);
      }
      if (key === 'robot') {
        const w = Math.round(s * 1.1), h = Math.round(s * 0.9), x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2 + 1);
        ctx.fillStyle = '#8a96a8'; ctx.fillRect(cx - 1, y0 - 4, 2, 4); ctx.fillRect(cx - 2, y0 - 5, 4, 2);
        ctx.fillStyle = '#5a6476'; ctx.fillRect(x0, y0, w, h);
        ctx.strokeStyle = '#c8d4e4'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
        ctx.fillStyle = '#5ff3ff'; ctx.fillRect(x0 + Math.round(w * 0.2), y0 + Math.round(h * 0.3), 3, 3); ctx.fillRect(x0 + w - Math.round(w * 0.2) - 3, y0 + Math.round(h * 0.3), 3, 3);
        ctx.fillStyle = '#2a303c'; ctx.fillRect(x0 + Math.round(w * 0.25), y0 + h - 4, w - Math.round(w * 0.5), 2);
        return true;
      }
      if (key.startsWith('arm_') && typeof CrewArms !== 'undefined' && CrewArms.icon && CrewArms.def?.(key.slice(4))) {
        const k = key.slice(4), w = s * 2.4, h = s * 1.3;
        ctx.imageSmoothingEnabled = false;
        CrewArms.icon(ctx, k, cx, cy, CrewArms.iconScale ? CrewArms.iconScale(k, w, h) : 2, { w, h }, 'metal');
        return true;
      }
      /* ACT III'S (update314): a tablet with its spiral, the scale of Ma'at, a scroll for the records — drawn, not sprites */
      if (key === 'tablet') {
        const w = Math.round(s * 1.0), h = Math.round(s * 1.2), x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
        ctx.fillStyle = '#8a8070'; ctx.beginPath(); ctx.roundRect?.(x0, y0, w, h, 3); ctx.fill();
        ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect?.(x0 + 0.5, y0 + 0.5, w - 1, h - 1, 3); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let i = 0; i <= 40; i++) { const a = i * 0.32, r = 0.4 + i * 0.11; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
        ctx.stroke();
        return true;
      }
      if (key === 'scale') {
        const r = s * 0.55;
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.moveTo(cx - r, cy - r * 0.55); ctx.lineTo(cx + r, cy - r * 0.55);
        ctx.moveTo(cx - r * 0.5, cy + r); ctx.lineTo(cx + r * 0.5, cy + r); ctx.stroke();
        [-1, 1].forEach(sd => { ctx.beginPath(); ctx.arc(cx + sd * r, cy - r * 0.2, r * 0.32, 0, Math.PI); ctx.fill(); });
        return true;
      }
      if (key === 'scroll') {
        const w = Math.round(s * 1.2), h = Math.round(s * 0.9), x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
        ctx.fillStyle = '#e8d8a8'; ctx.fillRect(x0 + 2, y0, w - 4, h);
        ctx.fillStyle = '#b89a5a'; ctx.fillRect(x0, y0 - 1, 3, h + 2); ctx.fillRect(x0 + w - 3, y0 - 1, 3, h + 2);
        ctx.fillStyle = '#6a5430'; for (let i = 0; i < 3; i++) ctx.fillRect(x0 + 5, y0 + 2 + i * 3, w - 10, 1);
        return true;
      }
      /* ACT IV'S (update316): a WANTED poster — paper, a red header, a face; a body bag with its zip */
      if (key === 'poster') {
        const w = Math.round(s * 1.05), h = Math.round(s * 1.3), x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
        ctx.fillStyle = '#e8d8b0'; ctx.fillRect(x0, y0, w, h);
        ctx.fillStyle = '#a02018'; ctx.fillRect(x0, y0, w, Math.max(2, Math.round(h * 0.2)));
        ctx.fillStyle = '#5a4030'; ctx.fillRect(x0 + Math.round(w * 0.28), y0 + Math.round(h * 0.32), Math.round(w * 0.44), Math.round(h * 0.36));
        ctx.fillStyle = '#7a6a50'; ctx.fillRect(x0 + 2, y0 + h - 3, w - 4, 1);
        ctx.fillStyle = '#c03030'; ctx.fillRect(Math.round(cx) - 1, y0 - 1, 2, 2);
        return true;
      }
      if (key === 'bag') {
        const w = Math.round(s * 1.5), h = Math.round(s * 0.62), x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
        ctx.fillStyle = '#2a2e36'; ctx.beginPath(); ctx.roundRect?.(x0, y0, w, h, Math.round(h / 2)); ctx.fill();
        ctx.strokeStyle = '#6a7486'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect?.(x0 + 0.5, y0 + 0.5, w - 1, h - 1, Math.round(h / 2)); ctx.stroke();
        ctx.fillStyle = col; ctx.fillRect(x0 + 3, Math.round(cy) - 1, w - 6, 1); ctx.fillRect(x0 + w - 5, Math.round(cy) - 2, 2, 3);
        return true;
      }
      if (key === 'cc') {
        const r = s * 0.45;
        ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a07800'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.stroke();
        return true;
      }
      if (key === 'hopper' || key === 'cat') {
        const A = (typeof Animation !== 'undefined') ? (key === 'hopper' ? Animation.ratAnim?.('idle') : Animation.catAnim?.('idle')) : null;
        if (A) { A.draw(ctx, cx, cy - 2, s * 2.4, s * 2.4); return true; }
      } else if (key === 'food') {
        const im = (typeof Assets !== 'undefined') ? Assets.get?.('item_ration_one') : null;
        if (im && im.width) { const h = s * 1.2, w = h * im.width / im.height; ctx.imageSmoothingEnabled = false; ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h); return true; }
        ctx.fillStyle = col; ctx.font = `${s}px Share Tech Mono, monospace`; ctx.textAlign = 'center'; ctx.fillText('🍞', cx, cy + s / 3); return true;
      } else if (typeof Renderer !== 'undefined' && Renderer.drawSystemIcon) { Renderer.drawSystemIcon(ctx, key, cx, cy, s, col); return true; }
    } finally { ctx.restore(); }
    return false;
  }

  /** The face of whoever hands a chapter over (Story.GIVERS → the keeper of that building → a portrait). */
  function giverFace(giverKey) {
    try {
      const g = (typeof Story !== 'undefined' && Story.GIVERS) ? Story.GIVERS[giverKey] : null;
      const kp = (g?.tab && typeof TownView !== 'undefined' && TownView.keeper) ? TownView.keeper(g.tab) : null;
      return (kp && typeof CrewArt !== 'undefined' && CrewArt.portraitCanvas) ? CrewArt.portraitCanvas(kp) : null;
    } catch (e) { return null; }
  }

  /** A face coming in over a radio: lines of static that thin out over `len` seconds. */
  function radioIn(ctx, x, y, w, h, t, len = 0.8) {
    const k = 1 - clamp01(t / len);
    if (k <= 0) return;
    const r = _rng(Math.floor(t * 30) + 3);
    ctx.save();
    ctx.globalAlpha = 0.85 * k;
    ctx.fillStyle = '#0a0f18'; ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 14; i++) {
      const ly = y + Math.floor(r() * h), lh = 1 + Math.floor(r() * 3);
      ctx.fillStyle = r() < 0.5 ? 'rgba(200,220,255,0.7)' : 'rgba(120,140,170,0.6)';
      ctx.fillRect(x, ly, w, lh);
    }
    ctx.restore();
  }

  /* ── 1. THE OPENING ─────────────────────────────────────────────────────────────────────────────────── */
  /** The title of chapter `ch` at `t`. `who`/`role`: who hands it over. Drawn until OPEN.HOLD + OPEN.OUT, the
   *  last part fading out under the briefing card. Returns what was drawn, for tests. */
  function drawOpening(ctx, ch, t, W, H, who = '', role = '', amb = null) {
    if (!ch) return null;
    const O = OPEN, out = clamp01((t - O.HOLD) / O.OUT);
    ctx.save();
    ctx.fillStyle = `rgba(2,4,9,${(0.88 * ease(t / O.VEIL) * (1 - 0.3 * out)).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    bars(ctx, W, H, ease(t / O.BARS) * (1 - ease(out * 1.4)));
    /* the group fades out as the card comes */
    const g = 1 - ease((t - (O.HOLD - 0.35)) / 0.45);
    const cy = Math.round(H / 2 - 10);
    /* THE DAWN (update307, Dune 1): the scene under everything while the title is up */
    const art = chapterArt(ch);
    if (g > 0 && art) {                                             // the chapter's painting, closing in (update320)
      cover(ctx, art, W, H, 1.04 + 0.05 * ease(t / O.HOLD), g * ease(t / O.VEIL));
      ctx.save(); ctx.globalAlpha = g * 0.45; ctx.fillStyle = '#02040a'; ctx.fillRect(0, 0, W, H); ctx.restore();
      bars(ctx, W, H, ease(t / O.BARS) * (1 - ease(out * 1.4)));
    } else if (g > 0) { dawn(ctx, W, H, t, g, O, amb); bars(ctx, W, H, ease(t / O.BARS) * (1 - ease(out * 1.4))); }
    /* THE ACT in a tall serif, above the name, out of the light */
    if (g > 0) {
      const bk = ease((t - O.BIG) / 2.0);
      ctx.save();
      ctx.globalAlpha = g * 0.85 * bk;
      ctx.font = `64px ${SERIF}`; ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(255,190,110,0.9)'; ctx.shadowBlur = 18 * bk;
      const actName = `ACT ${_actRoman(ch)}`;                       // the chapter's own act (update311)
      ctx.strokeStyle = 'rgba(255,214,150,0.9)'; ctx.lineWidth = 1.2; ctx.strokeText?.(actName, W / 2, cy - 92 + 10 * (1 - bk));
      ctx.fillStyle = 'rgba(255,226,170,0.18)'; ctx.fillText(actName, W / 2, cy - 92 + 10 * (1 - bk));
      ctx.restore();
    }
    if (g > 0) {
      ctx.globalAlpha = g;
      ctx.textAlign = 'center';
      /* ACT I · CHAPTER N, typed */
      /* a shade under the words (update375): the painting's lit windows ran through them */
      const sh = ctx.createRadialGradient?.(0, 0, 0, 0, 0, 1);
      if (sh) {
        sh.addColorStop(0, 'rgba(3,5,10,0.78)'); sh.addColorStop(0.6, 'rgba(3,5,10,0.5)'); sh.addColorStop(1, 'rgba(3,5,10,0)');
        ctx.save(); ctx.globalAlpha = g * 0.95; ctx.translate(W / 2, cy + 8); ctx.scale(380, 130); ctx.fillStyle = sh; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
      }
      const kick = `CHAPTER ${ch.n}`;            /* the act stands above it, big (update307) */
      const nk = Math.max(0, Math.min(kick.length, Math.floor((t - O.KICK) / 0.035)));
      ctx.fillStyle = GOLD; ctx.font = `11px ${MONO}`;
      if (nk > 0) spaced(ctx, kick.slice(0, nk), W / 2, cy - 46, 3);
      /* the name, drawn together */
      const a = ease((t - O.TITLE) / 0.6), set = ease((t - O.TITLE) / O.SET);
      ctx.font = `48px ${SERIF}`;
      let T = { w: 0, xs: [] };
      if (a > 0) {
        ctx.globalAlpha = g * a;
        ctx.fillStyle = PALE;
        T = spaced(ctx, ch.title, W / 2, cy, 4 + 22 * (1 - set));
        /* a light runs along it once it has settled */
        const sweep = (t - (O.TITLE + O.SET)) / 0.7;
        if (sweep > 0 && sweep < 1 && T.xs.length) {
          const sx = (W / 2 - T.w / 2) + sweep * (T.w + 80) - 40;
          [...ch.title].forEach((c, i) => {
            const d = Math.abs(T.xs[i] - sx);
            if (d < 34) {
              ctx.globalAlpha = g * (1 - d / 34) * 0.9;
              ctx.fillStyle = '#ffffff';
              ctx.textAlign = 'center';
              ctx.fillText(c, T.xs[i], cy);
            }
          });
        }
      }
      /* the gold rule, from the middle out */
      const rw = (Math.max(T.w, 120) + 70) * ease((t - O.RULE) / 0.6);
      if (rw > 1) {
        ctx.globalAlpha = g;
        ctx.fillStyle = GOLD;
        ctx.fillRect(Math.round(W / 2 - rw / 2), cy + 20, Math.round(rw), 1);
        if (t > O.RULE + 0.6) {
          [W / 2 - rw / 2, W / 2 + rw / 2].forEach(x => { ctx.save(); ctx.translate(x, cy + 20.5); ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -3, 6, 6); ctx.restore(); });
        }
      }
      /* the one line, and whose */
      const l = ease((t - O.LINE) / 0.5);
      if (l > 0) {
        ctx.globalAlpha = g * l;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#c8d8f0'; ctx.font = `14px ${MONO}`;
        ctx.fillText(ch.line ?? '', W / 2, cy + 50);
        if (who) {
          ctx.fillStyle = '#b8a888'; ctx.font = `11px ${MONO}`;
          ctx.fillText(`from ${who}${role ? ' · ' + role : ''}`, W / 2, cy + 74);
        }
      }
      /* „click to skip" only while it is still coming up — once it waits, the game says „click to continue" (update308) */
      if (t < O.HOLD - 0.45) {
        ctx.globalAlpha = g * (Math.floor(t * 2) % 2 === 0 ? 0.8 : 0.45) * clamp01((t - 1.0) / 0.4);
        ctx.fillStyle = DIM; ctx.font = `10px ${MONO}`; ctx.textAlign = 'right';
        ctx.fillText('click to skip', W - 24, H - 24);
      }
    }
    ctx.restore();
    return { title: ch.title, kick: _kick(ch), g };
  }
  /** How far the briefing card has come up (0 … 1) at `t`, and how far below its place it still is. */
  function cardIn(t) {
    const k = ease((t - OPEN.HOLD) / OPEN.OUT);
    return { k, dy: Math.round((1 - k) * 36) };
  }

  /* ── 2. THE LAST BEACON ─────────────────────────────────────────────────────────────────────────────── */
  /** A dead hull: a ship's long profile, a tower, two cold nozzles, torn open — and every light on it green. */
  function _hull(ctx, x, y, len, rot, seed, t) {
    const r = _rng(seed);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    const L = len / 2, h = len * (0.17 + r() * 0.05);
    const shade = (y0, y1) => {
      const g = ctx.createLinearGradient?.(0, y0, 0, y1);
      if (!g) return '#151b26';
      g.addColorStop(0, '#323d52'); g.addColorStop(0.45, '#151b26'); g.addColorStop(1, '#06080d');
      return g;
    };
    /* the tower, behind the hull's top line */
    const tw = L * (0.24 + r() * 0.1), tx = -L * (0.1 + r() * 0.25);
    ctx.fillStyle = shade(-h * 0.85, -h * 0.4);
    ctx.fillRect(tx, -h * 0.82, tw, h * 0.4);
    ctx.fillStyle = 'rgba(150,180,220,0.25)'; ctx.fillRect(tx, -h * 0.82, tw, 1);
    /* two nozzles at the stern, long cold */
    ctx.fillStyle = '#0b0f16';
    [-0.22, 0.12].forEach(o => ctx.fillRect(-L - h * 0.28, h * o, h * 0.3, h * 0.2));
    /* the profile: stern at -L, nose at +L */
    const top = [[-L, -h * 0.34], [-L * 0.84, -h * 0.5], [-L * 0.2, -h * 0.5], [L * 0.18, -h * 0.42], [L * 0.64, -h * 0.24], [L, -h * 0.04]];
    const bot = [[L, h * 0.06], [L * 0.6, h * 0.3], [L * 0.1, h * 0.5], [-L * 0.6, h * 0.5], [-L * 0.86, h * 0.4], [-L, h * 0.3]];
    ctx.beginPath(); [...top, ...bot].forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
    ctx.fillStyle = shade(-h / 2, h / 2); ctx.fill();
    /* light on the upper edge only: they are far, and the sun is above */
    ctx.strokeStyle = 'rgba(150,180,220,0.32)'; ctx.lineWidth = 1;
    ctx.beginPath(); top.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
    /* plates and a row of dark ports */
    ctx.strokeStyle = 'rgba(80,100,130,0.28)';
    for (let i = 1; i < 7; i++) { const px = -L + (len / 7) * i; ctx.beginPath(); ctx.moveTo(px, -h * 0.44); ctx.lineTo(px, h * 0.44); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    for (let i = 0; i < 9; i++) ctx.fillRect(-L * 0.7 + i * L * 0.16, -h * 0.1, h * 0.07, h * 0.07);
    /* the tear: open to space, the stars behind it, a few spars bent out */
    const hx = (r() - 0.6) * L * 0.8, hr = h * (0.3 + r() * 0.12);
    const edge = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, rr = hr * (0.55 + r() * 0.6); edge.push([hx + Math.cos(a) * rr * 1.5, Math.sin(a) * rr]); }
    ctx.beginPath(); edge.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
    ctx.fillStyle = '#03050a'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,135,160,0.45)'; ctx.stroke();
    ctx.fillStyle = 'rgba(210,225,255,0.7)';
    for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(hx + (r() - 0.5) * hr * 1.6), Math.round((r() - 0.5) * hr), 1, 1);
    ctx.strokeStyle = 'rgba(90,105,130,0.8)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const [ex, ey] = edge[Math.floor(r() * edge.length)];
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + (r() - 0.5) * hr, ey + (ey < 0 ? -1 : 1) * hr * (0.3 + r() * 0.5)); ctx.stroke();
    }
    /* every running light green — the scanner's „perfect" on the hull itself */
    for (let k = 0; k < 4; k++) {
      const lx = -L * 0.8 + r() * L * 1.6, ly = (r() < 0.5 ? -1 : 1) * h * (0.2 + r() * 0.15);
      const on = Math.floor(t * 1.5 + k * 0.7 + seed) % 3 !== 0;
      if (on) {
        ctx.fillStyle = 'rgba(26,255,140,0.22)'; ctx.fillRect(lx - 3, ly - 3, 7, 7);
        ctx.fillStyle = GREEN; ctx.fillRect(lx - 1, ly - 1, 3, 3);
      }
    }
    ctx.restore();
  }

  /** The stone on its rock, at (cx, base), `hgt` tall; jj's picture, or a drawn stand-in while it loads. */
  function _stone(ctx, name, cx, base, hgt, alpha, t) {
    if (alpha <= 0) return;
    const im = _img(name);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (_drawable(im)) {
      const w = hgt * im.width / im.height;
      ctx.drawImage(im, Math.round(cx - w / 2), Math.round(base - hgt), Math.round(w), Math.round(hgt));
    } else {
      ctx.fillStyle = '#5a5f68';
      ctx.beginPath(); ctx.ellipse(cx, base - hgt * 0.1, hgt * 0.6, hgt * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      [[-0.18, 0.55, -0.25], [0, 0.85, 0.02], [0.2, 0.6, 0.28], [0.36, 0.35, 0.5]].forEach(([dx, hh, ang]) => {
        ctx.save(); ctx.translate(cx + dx * hgt, base - hgt * 0.16); ctx.rotate(ang);
        const w = hgt * 0.11, L = hgt * hh;
        ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, -L); ctx.lineTo(0, -L - w * 1.4); ctx.lineTo(w, -L); ctx.lineTo(w, 0); ctx.closePath();
        ctx.fillStyle = 'rgba(200,230,255,0.55)'; ctx.fill();
        ctx.strokeStyle = 'rgba(235,248,255,0.9)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
      });
    }
    /* cold, and it glows the way nothing cold should */
    const glow = ctx.createRadialGradient?.(cx, base - hgt * 0.55, 4, cx, base - hgt * 0.55, hgt * 0.75);
    if (glow) {
      const a = (0.10 + 0.06 * Math.sin(t * 2.2)) * alpha;
      glow.addColorStop(0, `rgba(191,230,255,${a.toFixed(3)})`); glow.addColorStop(1, 'rgba(191,230,255,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1;
      ctx.fillStyle = glow; ctx.fillRect(cx - hgt, base - hgt * 1.4, hgt * 2, hgt * 1.6);
    }
    ctx.restore();
  }

  /** The scanner's lines for the scene, in the order they are typed. */
  const SCAN_LINES = [
    'SCANNER · 3 CONTACTS · NO TRANSPONDERS',
    'CONTACT 1   HULL 100%   AIR 100%   POWER 100%',
    'CONTACT 2   HULL 100%   AIR 100%   POWER 100%',
    'CONTACT 3   HULL 100%   AIR 100%   POWER 100%',
    'READS PERFECT',
  ];

  /** Chapter 9's last beacon at `t`. Returns { done } once it has played (SCENE.LEN). */
  function drawFinaleScene(ctx, t, W, H) {
    const S = SCENE;
    ctx.save();
    ctx.fillStyle = '#020309'; ctx.fillRect(0, 0, W, H);
    const sky = ctx.createLinearGradient?.(0, 0, 0, H);
    if (sky) { sky.addColorStop(0, 'rgba(10,16,34,0.9)'); sky.addColorStop(1, 'rgba(2,3,8,0.9)'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); }
    stars(ctx, W, H, t, 29, 170, 5);
    /* the three of them, drifting */
    const hin = ease((t - 0.4) / 1.4);
    ctx.globalAlpha = hin;
    _hull(ctx, W * 0.20 - t * 3, H * 0.34, W * 0.26, -0.18, 101, t);
    _hull(ctx, W * 0.82 + t * 2, H * 0.24, W * 0.20, 0.22, 202, t);
    _hull(ctx, W * 0.43 + t * 1.5, H * 0.53, W * 0.16, 0.05, 303, t);
    ctx.globalAlpha = 1;
    /* a far rock with a smaller stone, then the near one */
    const sk = ease((t - S.STONE) / 1.2);
    _stone(ctx, 'story_crystals_mid', W * 0.22, H * 0.78, H * 0.2, sk * 0.55, t);
    /* the floodlight finds it */
    const bk = ease((t - S.BEAM) / 1.4);
    if (bk > 0) {
      const ox = -40, oy = H * 0.66, tx = W * 0.64, ty = H * 0.62 - (1 - bk) * H * 0.4;
      const ang = Math.atan2(ty - oy, tx - ox), len = Math.hypot(tx - ox, ty - oy) * 1.15, spread = 0.11;
      const beam = ctx.createLinearGradient?.(ox, oy, tx, ty);
      if (beam) { beam.addColorStop(0, `rgba(230,240,255,${(0.22 * bk).toFixed(3)})`); beam.addColorStop(1, 'rgba(230,240,255,0)'); ctx.fillStyle = beam; }
      else ctx.fillStyle = `rgba(230,240,255,${(0.1 * bk).toFixed(3)})`;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath(); ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(ang - spread) * len, oy + Math.sin(ang - spread) * len);
      ctx.lineTo(ox + Math.cos(ang + spread) * len, oy + Math.sin(ang + spread) * len);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    _stone(ctx, 'story_crystals', W * 0.64, H * 0.86, H * 0.46, sk, t);
    /* the scanner says what it says */
    const chars = Math.max(0, Math.floor((t - S.HUD) * 48));
    let left = chars;
    ctx.font = `12px ${MONO}`; ctx.textAlign = 'left';
    const hx = 36, hy = OPEN.BAR_H + 34;
    SCAN_LINES.forEach((ln, i) => {
      if (left <= 0) return;
      const s = ln.slice(0, left); left -= ln.length;
      const last = i === SCAN_LINES.length - 1;
      if (last && left >= 0 && Math.floor(t * 2.5) % 2 === 1) return;      // it blinks, once typed
      ctx.fillStyle = last ? GOLD : GREEN;
      ctx.globalAlpha = 0.9;
      ctx.fillText(s, hx, hy + i * 18);
    });
    ctx.globalAlpha = 1;
    /* the frame */
    bars(ctx, W, H, ease(t / 0.6));
    const fadeIn = 1 - ease(t / 0.8);
    if (fadeIn > 0) { ctx.fillStyle = `rgba(0,0,0,${fadeIn.toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    /* the name of it, low in the frame */
    const ck = ease((t - S.CAPTION) / 0.8);
    if (ck > 0) {
      ctx.globalAlpha = ck;
      ctx.fillStyle = GOLD; ctx.font = `10px ${MONO}`; ctx.textAlign = 'center';
      ctx.fillText(`ACT I · CHAPTER ${(typeof Story !== 'undefined' && Story.lastChapter?.()?.n) || 8}`, W / 2, H - OPEN.BAR_H + 22);   // by its number (update310)
      ctx.fillStyle = PALE; ctx.font = `20px ${ORB}`;
      spaced(ctx, 'PERFECT READINGS', W / 2, H - OPEN.BAR_H + 48, 2 + 10 * (1 - ck));
    }
    if (t > S.HINT) {
      ctx.globalAlpha = Math.floor(t * 2) % 2 === 0 ? 0.8 : 0.4;
      ctx.fillStyle = DIM; ctx.font = `10px ${MONO}`; ctx.textAlign = 'right';
      ctx.fillText('click to go closer', W - 24, H - 24);
    }
    ctx.restore();
    return { done: t >= S.LEN, lines: SCAN_LINES };
  }

  /* ── 3. A CHAPTER CLOSED ────────────────────────────────────────────────────────────────────────────── */
  /* ══ …IN THE FINISH OF THE GAME'S WINDOWS (update394, jj 27.12, the whole window on red: „okna, jakie są do poprawki UI”) ══ The
     painting stands clear above, dark only under the window; the window is the goldsmith's panel with the act and chapter on its
     plate. Left: the one who gave it, framed, his name and trade. Right: the title, a rail, what he says. The stamp falls into the
     corner as before — struck in gold. Under a rail the next chapter has a row of its own: its mark, its number, who calls. */
  const _kitDone = () => DONE.kit && typeof UIKit !== 'undefined' && typeof UITrim !== 'undefined' && UITrim.on();
  function _doneKit(ctx, info, t, W, H) {
    const K = UIKit, T = K.text, ch = info.ch, D = DONE, pw = 740, P = 30, FS = 104, a = ease(t / 0.25);
    const tx0 = P + FS + 34, tw = pw - tx0 - P, quote = `“${info.doneText || ch.done || ''}”`;
    ctx.save();
    ctx.font = `14px ${MONO}`;
    const lines = wrap(ctx, quote, tw), row = info.next || info.later ? 46 : 0;
    const body = Math.max(FS + 66, 62 + lines.length * 20 + 8), ph = 26 + body + (row ? row + 24 : 8) + 62;
    const shake = (t > D.STAMP + D.FALL && t < D.STAMP + D.FALL + 0.2) ? Math.sin(t * 90) * 3 * (1 - (t - D.STAMP - D.FALL) / 0.2) : 0;
    const art = chapterArt(ch), px = Math.round(W / 2 - pw / 2 + shake), py = art ? Math.round(H - ph - 26) : Math.round(H / 2 - ph / 2);
    if (art) {
      cover(ctx, art, W, H, 1.02 + 0.03 * ease(t / 6), a);
      const g = ctx.createLinearGradient?.(0, 0, 0, H);
      if (g) { g.addColorStop(0, `rgba(3,5,10,${(0.12 * a).toFixed(3)})`); g.addColorStop(0.45, `rgba(3,5,10,${(0.28 * a).toFixed(3)})`); g.addColorStop(1, `rgba(3,5,10,${(0.82 * a).toFixed(3)})`); }
      ctx.fillStyle = g ?? `rgba(3,5,10,${(0.38 * a).toFixed(3)})`;
    } else ctx.fillStyle = `rgba(3,5,10,${(0.72 * a).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    K.modal(ctx, px, py, pw, ph, { title: _kick(ch), titleCol: GOLD, titleSize: 14, icon: 'chronicle', accent: '#e9bd62', glass: 0.95 });
    /* the one who gave it */
    const fx = px + P + 2, fy = py + 32;
    K.portraitFrame(ctx, fx, fy, FS, FS, { accent: '#e9bd62', lit: false });
    ctx.fillStyle = '#121a2e'; ctx.fillRect(fx, fy, FS, FS);
    if (info.face) { ctx.imageSmoothingEnabled = info.face.width > 48; ctx.drawImage(info.face, fx, fy, FS, FS); ctx.imageSmoothingEnabled = true; }
    radioIn(ctx, fx, fy, FS, FS, t - 0.25, 0.7);
    ctx.globalAlpha = a;
    if (info.who) K.namePlate(ctx, fx + FS / 2, fy + FS + 13, FS + 20, info.who, { size: 13, h: 22, col: '#f6d88f' });
    if (info.role) {
      /* his trade, on as many lines as it needs under the plate */
      ctx.font = `11px ${MONO}`;
      wrap(ctx, String(info.role), FS + 26).slice(0, 2).forEach((l, i) => T(ctx, l, fx + FS / 2, fy + FS + 50 + i * 13, { size: 11, col: '#9fb2c8', align: 'center' }));
    }
    /* the title, and what he says, typed */
    const tx = px + tx0;
    T(ctx, ch.title, tx, py + 58, { size: 25, col: '#f6d88f', title: true });
    UITrim.rail(ctx, tx, py + 70, tw - 190);                     // short of the stamp
    let n = Math.max(0, Math.floor((t - D.TYPE) * D.CPS));
    lines.forEach((l, i) => { if (n <= 0) return; T(ctx, l.slice(0, n), tx, py + 100 + i * 20, { size: 14, col: '#e8f0fb' }); n -= l.length + 1; });
    const end = D.TYPE + quote.length / D.CPS, typed = t >= end;
    /* the next one */
    if (row) {
      const ry = py + 26 + body + 8, rw = pw - 2 * P;
      ctx.globalAlpha = a * ease((t - end) / 0.5);
      K.card(ctx, px + P, ry, rw, row, { accent: '#4db8ff' });
      K.icon(ctx, info.next ? 'contract' : 'chronicle', px + P + 25, ry + row / 2, 26, '#8fd4ff');
      if (info.next) {
        T(ctx, 'NEXT ON THE DISPATCH BOARD', px + P + 48, ry + 18, { size: 11, col: '#9fb2c8' });
        const who = info.next.who ? `from ${info.next.who}` : '', name = `${info.next.kick ?? `CHAPTER ${info.next.n}`} · ${info.next.title}`;
        T(ctx, name, px + P + 48, ry + 36, { size: 15, col: '#f6d88f', title: true });
        if (who) T(ctx, who, px + P + rw - 18, ry + row / 2 + 5, { size: 14, col: '#e8f0fb', align: 'right' });
      } else {
        /* the last chapter written so far, of an act not written to its end (update311) */
        ctx.font = `12px ${MONO}`; const L = wrap(ctx, String(info.later), rw - 70).slice(0, 2);
        L.forEach((l, i) => T(ctx, l, px + P + 48, ry + row / 2 + 4 + (i - (L.length - 1) / 2) * 15, { size: 12, col: '#f6d88f' }));
      }
      ctx.globalAlpha = a;
    }
    const ok = { x: Math.round(px + pw / 2 - 120), y: py + ph - 56, w: 240, h: 40 }, m = info.mouse;
    const hot = m && m.x >= ok.x && m.x <= ok.x + ok.w && m.y >= ok.y && m.y <= ok.y + ok.h;
    K.button(ctx, ok.x, ok.y, ok.w, ok.h, 'CONTINUE [ENTER]', { accent: '#ffb020', main: true, size: 15, state: hot ? 'hover' : 'normal' });
    /* the stamp falls */
    const sk = (t - D.STAMP) / D.FALL;
    if (sk > 0) _stamp(ctx, px + pw - 112, py + 48, ease(sk), t - D.STAMP - D.FALL, 'COMPLETE', true);
    ctx.restore();
    return { panel: { x: px, y: py, w: pw, h: ph }, ok, quote: lines, typed, kit: true };
  }

  /** `info`: { ch, who, role, face, next: { n, title, who } | null, mouse }. Returns { panel, ok, quote }. */
  function drawDone(ctx, info, t, W, H) {
    const ch = info?.ch;
    if (!ch) return null;
    if (_kitDone()) return _doneKit(ctx, info, t, W, H);
    const D = DONE, P = 24, pw = D.W, ph = D.H;
    const shake = (t > D.STAMP + D.FALL && t < D.STAMP + D.FALL + 0.2) ? Math.sin(t * 90) * 3 * (1 - (t - D.STAMP - D.FALL) / 0.2) : 0;
    /* the chapter's painting behind the panel (update320): what was done, as the Chronicle will remember it — the panel
       goes down to the foot so the picture shows */
    const art = chapterArt(ch);
    const px = Math.round(W / 2 - pw / 2 + shake), py = art ? Math.round(H - ph - 28) : Math.round(H / 2 - ph / 2);
    const a = ease(t / 0.25);
    ctx.save();
    if (art) { cover(ctx, art, W, H, 1.02 + 0.03 * ease(t / 6), a); ctx.fillStyle = `rgba(3,5,10,${(0.38 * a).toFixed(3)})`; }
    else ctx.fillStyle = `rgba(3,5,10,${(0.72 * a).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(12,16,28,0.97)'; ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD; ctx.font = `10px ${MONO}`;
    ctx.fillText(_kick(ch), px + P, py + 28);
    ctx.fillStyle = PALE; ctx.font = `22px ${ORB}`;
    ctx.fillText(ch.title, px + P, py + 58);
    /* the one who gave it */
    const fx = px + P, fy = py + 80, fs = 96;
    ctx.fillStyle = '#1a2436'; ctx.fillRect(fx, fy, fs, fs);
    if (info.face) { ctx.imageSmoothingEnabled = info.face.width > 48; ctx.drawImage(info.face, fx, fy, fs, fs); }
    radioIn(ctx, fx, fy, fs, fs, t - 0.25, 0.7);
    ctx.globalAlpha = a;
    const tx = fx + fs + 18, tw = pw - (tx - px) - P;
    ctx.fillStyle = '#e8f0ff'; ctx.font = `12px ${MONO}`;
    ctx.fillText(info.who ?? '', tx, fy + 12);
    if (info.role) { ctx.fillStyle = DIM; ctx.font = `10px ${MONO}`; ctx.fillText(info.role, tx + ctx.measureText(`${info.who ?? ''}  `).width + 30, fy + 12); }
    /* what he says, typed */
    ctx.font = `13px ${MONO}`;
    const quote = `“${info.doneText || ch.done || ''}”`;              // what came of the answers too (update322)
    const lines = wrap(ctx, quote, tw);
    let n = Math.max(0, Math.floor((t - D.TYPE) * D.CPS));
    ctx.fillStyle = TEXT;
    lines.forEach((l, i) => { if (n <= 0) return; ctx.fillText(l.slice(0, n), tx, fy + 36 + i * 18); n -= l.length + 1; });
    const typed = t >= D.TYPE + quote.length / D.CPS;
    /* the next one */
    if (info.next) {
      ctx.globalAlpha = a * ease((t - (D.TYPE + quote.length / D.CPS)) / 0.5);
      ctx.fillStyle = '#c8a860'; ctx.font = `11px ${MONO}`;
      ctx.fillText(`NEXT ON THE DISPATCH BOARD — ${info.next.kick ?? `CHAPTER ${info.next.n}`} · ${info.next.title}${info.next.who ? `, from ${info.next.who}` : ''}`, px + P, py + ph - 70);
    } else if (info.later) {
      /* the last chapter written so far, of an act not written to its end (update311) */
      ctx.globalAlpha = a * ease((t - (D.TYPE + quote.length / D.CPS)) / 0.5);
      ctx.fillStyle = '#c8a860'; ctx.font = `11px ${MONO}`;
      ctx.fillText(String(info.later), px + P, py + ph - 70);
    }
    /* the button */
    ctx.globalAlpha = a;
    const ok = { x: Math.round(px + pw / 2 - 100), y: py + ph - 52, w: 200, h: 34 };
    const hot = info.mouse && info.mouse.x >= ok.x && info.mouse.x <= ok.x + ok.w && info.mouse.y >= ok.y && info.mouse.y <= ok.y + ok.h;
    ctx.fillStyle = hot ? 'rgba(255,210,122,0.22)' : 'rgba(255,210,122,0.08)'; ctx.fillRect(ok.x, ok.y, ok.w, ok.h);
    ctx.strokeStyle = hot ? GOLD : '#6a5630'; ctx.lineWidth = 1.5; ctx.strokeRect(ok.x + 0.5, ok.y + 0.5, ok.w - 1, ok.h - 1);
    ctx.fillStyle = PALE; ctx.font = `13px ${MONO}`; ctx.textAlign = 'center';
    ctx.fillText('CONTINUE [ENTER]', ok.x + ok.w / 2, ok.y + 22);
    /* the stamp falls */
    const sk = (t - D.STAMP) / D.FALL;
    if (sk > 0) _stamp(ctx, px + pw - 120, py + 50, ease(sk), t - D.STAMP - D.FALL);
    ctx.restore();
    return { panel: { x: px, y: py, w: pw, h: ph }, ok, quote: lines, typed };
  }

  /* THE OBJECTIVES (update322, jj: „brakuje odczucia, że coś robię faktycznie jakąś misję"): what the chapter asks,
     ticked as it is done (Story.tasks). `compact`: one line, for the chart's top band. Returns the box. */
  const OBJ = { W: 290, PAD: 10, LINE: 15 };
  function drawObjectives(ctx, ch, list, x, y, o = {}) {
    if (!ch || !list?.length) return null;
    const w = o.w ?? OBJ.W, P = OBJ.PAD;
    if (o.yard && !o.compact && typeof FlightKit !== 'undefined' && FlightKit.on()) return FlightKit.objectives(ctx, ch, list, _kick(ch));      // in the windows' finish (update395)
    ctx.save();
    if (o.compact) {
      const left = list.filter(t => !t.done), first = left[0] ?? list[list.length - 1];
      const txt = `★ ${ch.title} — ${first.done ? 'every objective done' : first.text}${list.length > 1 ? `  (${list.length - left.length}/${list.length})` : ''}`;
      ctx.font = `11px ${MONO}`;
      let s = txt; while (s.length > 8 && ctx.measureText(s).width > w - 16) s = s.slice(0, -2);
      if (s !== txt) s = s.slice(0, -1) + '…';
      const tw = ctx.measureText(s).width + 16;
      ctx.fillStyle = 'rgba(12,16,28,0.88)'; ctx.fillRect(x - tw / 2, y, tw, 20);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1; ctx.strokeRect(x - tw / 2 + 0.5, y + 0.5, tw - 1, 19);
      ctx.fillStyle = first.done ? '#8fe0a0' : PALE; ctx.textAlign = 'center';
      ctx.fillText(s, x, y + 14);
      ctx.restore();
      return { x: x - tw / 2, y, w: tw, h: 20, text: s };
    }
    ctx.font = `11px ${MONO}`;
    const rows = list.map(t => ({ t, lines: wrap(ctx, t.text, w - P * 2 - 18) }));
    const h = 44 + rows.reduce((s, r) => s + r.lines.length * OBJ.LINE + 4, 0);
    /* IN HER YARD'S FRAME (update356, stage three of jj's GPT battle screen): the console's plate, OBJECTIVES on its tab,
       the act and chapter over the title in gold, every objective in a well with a box — ticked green when done */
    if (o.yard && typeof ShipConsole !== 'undefined') {
      const H2 = h + 8;
      ShipConsole.drawFrame(ctx, x, y, w, H2, { ...o.yard, label: 'OBJECTIVES' }, { alpha: 0.95 });
      ctx.fillStyle = 'rgba(255,210,122,0.10)'; ctx.fillRect(x + 6, y + 7, w - 12, 30);
      ctx.textAlign = 'left';
      ctx.fillStyle = GOLD; ctx.font = `9px ${MONO}`; ctx.fillText(_kick(ch), x + P, y + 18);
      ctx.fillStyle = PALE; ctx.font = `13px ${ORB}`; ctx.fillText(ch.title, x + P, y + 33);
      let yy = y + 54;
      rows.forEach(({ t, lines }) => {
        const rh = lines.length * OBJ.LINE + 2;
        ctx.fillStyle = 'rgba(4,8,14,0.55)'; ctx.fillRect(x + 6, yy - 12, w - 12, rh);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 6, yy - 12, w - 12, 1);
        const bx = x + P, by = yy - 9;
        ctx.fillStyle = t.done ? '#1f6a44' : '#0a0f18'; ctx.fillRect(bx, by, 10, 10);
        ctx.strokeStyle = t.done ? '#3fd08a' : GOLD; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, 9, 9);
        if (t.done) { ctx.strokeStyle = '#c8ffe0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx + 2, by + 5); ctx.lineTo(bx + 4.5, by + 7.5); ctx.lineTo(bx + 8.5, by + 2.5); ctx.stroke(); }
        ctx.fillStyle = t.done ? '#8a9ab0' : TEXT; ctx.font = `11px ${MONO}`;
        lines.forEach((l, i) => ctx.fillText(l, x + P + 18, yy + i * OBJ.LINE));
        yy += lines.length * OBJ.LINE + 4;
      });
      ctx.restore();
      return { x, y, w, h: H2, framed: true };
    }
    ctx.fillStyle = 'rgba(12,16,28,0.9)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = 'rgba(255,210,122,0.12)'; ctx.fillRect(x + 1, y + 1, w - 2, 34);
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD; ctx.font = `9px ${MONO}`; ctx.fillText(`OBJECTIVES · ${_kick(ch)}`, x + P, y + 14);
    ctx.fillStyle = PALE; ctx.font = `13px ${ORB}`; ctx.fillText(ch.title, x + P, y + 29);
    let yy = y + 50;
    rows.forEach(({ t, lines }) => {
      ctx.fillStyle = t.done ? '#3fd08a' : GOLD; ctx.font = `12px ${MONO}`;
      ctx.fillText(t.done ? '✓' : '○', x + P, yy);
      ctx.fillStyle = t.done ? '#8a9ab0' : TEXT; ctx.font = `11px ${MONO}`;
      lines.forEach((l, i) => ctx.fillText(l, x + P + 18, yy + i * OBJ.LINE));
      yy += lines.length * OBJ.LINE + 4;
    });
    ctx.restore();
    return { x, y, w, h };
  }

  /** COMPLETE, in gold, falling from twice its size onto the panel; dust when it lands. */
  function _stamp(ctx, cx, cy, k, after, word = 'COMPLETE', struck = false) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(struck ? -0.1 : -0.14);
    const s = 2.6 - 1.6 * k;
    ctx.scale(s, s);
    ctx.globalAlpha = 0.92 * k;
    if (struck) { ctx.fillStyle = 'rgba(18,12,4,0.88)'; ctx.fillRect(-82, -22, 164, 44); }      // struck on its own dark plate: nothing of the rail shows through (update394)
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    ctx.strokeRect(-82, -22, 164, 44);
    ctx.lineWidth = 1; ctx.strokeRect(-77, -17, 154, 34);
    ctx.fillStyle = GOLD; ctx.font = `20px ${ORB}`; ctx.textAlign = 'center';
    ctx.fillText(word, 0, 8);
    ctx.restore();
    if (after > 0 && after < 0.6) {
      const r = _rng(77);
      ctx.save();
      for (let i = 0; i < 12; i++) {
        const ang = r() * Math.PI * 2, sp = 40 + r() * 70, d = sp * after;
        ctx.globalAlpha = 0.7 * (1 - after / 0.6);
        ctx.fillStyle = r() < 0.5 ? GOLD : '#c8a860';
        ctx.fillRect(Math.round(cx + Math.cos(ang) * (70 + d)), Math.round(cy + Math.sin(ang) * (24 + d * 0.5)), 2, 2);
      }
      ctx.restore();
    }
  }

  /* ── 4. THE END OF ACT I ────────────────────────────────────────────────────────────────────────────── */
  /** `info`: { rows: [[label, value]], quote, who, face, mouse }. Returns { ok }. */
  /* THE END OF THE ACT, ANIMATED (update309, jj 7.12: „po zakończeniu aktu fajnie byłoby mieć grafikę animacji; jak są
     nagrody za zrobienie aktu, … na końcu powinny być pokazane"): the act's dawn come round — the warm light over the horizon,
     her ship drifting off to the right over it, the stone of the field rising at the corner — the words on the left, and
     THE ACT PAYS: its rewards (Story.ACT_REWARDS) one card after another, each with a flash, RewardView's living pictures. */
  const ACT_END = { CARDS_AT: 2.4, CARD_GAP: 0.6, CARD: 140, CARD_GAPX: 18 };
  function drawActEnd(ctx, info, t, W, H) {
    ctx.save();
    ctx.fillStyle = `rgba(2,3,8,${(0.96 * ease(t / 0.5)).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
    const a = ease(t / 0.8);
    _shipX0 = W * 0.38;
    dawn(ctx, W, H, OPEN.HOLD, a, OPEN, t);
    _shipX0 = null;
    /* the words' side darker, so they read over the light */
    const shade = ctx.createLinearGradient?.(0, 0, W * 0.62, 0);
    if (shade) { shade.addColorStop(0, 'rgba(2,3,8,0.86)'); shade.addColorStop(0.75, 'rgba(2,3,8,0.55)'); shade.addColorStop(1, 'rgba(2,3,8,0)'); ctx.fillStyle = shade; ctx.fillRect(0, 0, W * 0.62, H); }
    if (info?.stone !== false) _stone(ctx, 'story_crystals', W * 0.9, H * 0.93, H * 0.34, ease((t - 0.6) / 1.6), t);   // Act I's stone only (update313)
    bars(ctx, W, H, ease(t / 0.5), 48);
    /* THE ACT PAYS — the cards, one by one */
    const R = info?.rewards ?? [], C = ACT_END;
    if (R.length) {
      const cw = C.CARD, total = R.length * cw + (R.length - 1) * C.CARD_GAPX, x0 = Math.round(W - 60 - total), y0 = Math.round(H * 0.24);
      const hk = ease((t - (C.CARDS_AT - 0.5)) / 0.5);
      ctx.save();
      ctx.globalAlpha = hk; ctx.fillStyle = GOLD; ctx.font = `13px ${ORB}`; ctx.textAlign = 'left';
      spaced(ctx, 'THE ACT PAYS', x0, y0 - 18, 3, 'left');
      R.forEach((r, i) => {
        const at = C.CARDS_AT + i * C.CARD_GAP, k = ease((t - at) / 0.35);
        if (k <= 0) return;
        const x = x0 + i * (cw + C.CARD_GAPX), y = y0;
        ctx.save();
        ctx.globalAlpha = k;
        const s = 0.85 + 0.15 * k;
        ctx.translate(x + cw / 2, y + cw / 2); ctx.scale(s, s); ctx.translate(-(x + cw / 2), -(y + cw / 2));
        ctx.fillStyle = 'rgba(8,10,18,0.9)'; ctx.fillRect(x - 3, y - 3, cw + 6, cw + 6);
        if (typeof RewardView !== 'undefined' && RewardView.draw) RewardView.draw(ctx, r.pic, { x, y, w: cw, h: cw }, t - at);
        if (_kitDone()) UIKit.panel(ctx, x - 2, y - 2, cw + 4, cw + 4, { accent: r.got === false ? '#6a7488' : '#e9bd62', glass: 0, tight: true });      // the frame alone, round the picture (update394)
        else { ctx.strokeStyle = r.got === false ? '#5a4a30' : GOLD; ctx.lineWidth = 2; ctx.strokeRect(x - 2, y - 2, cw + 4, cw + 4); }
        /* its flash as it lands */
        const fl = 1 - clamp01((t - at) / 0.45);
        if (fl > 0) { ctx.fillStyle = `rgba(255,240,200,${(0.7 * fl).toFixed(3)})`; ctx.fillRect(x - 2, y - 2, cw + 4, cw + 4); }
        ctx.restore();
        ctx.globalAlpha = k; ctx.textAlign = 'center';
        ctx.fillStyle = PALE; ctx.font = `11px ${MONO}`; ctx.fillText(r.label, x + cw / 2, y + cw + 20);
        if (r.got === false) { ctx.fillStyle = DIM; ctx.font = `9px ${MONO}`; ctx.fillText(r.kind === 'captain' ? 'no berth in the mess — not taken' : 'no room on the shelf — not taken', x + cw / 2, y + cw + 34); }
      });
      const lk = ease((t - (C.CARDS_AT + R.length * C.CARD_GAP + 0.2)) / 0.5);
      if (lk > 0) {
        ctx.globalAlpha = lk; ctx.textAlign = 'left'; ctx.fillStyle = '#c8a860'; ctx.font = `10px ${MONO}`;
        const capT = R.some(r => r.kind === 'captain' && r.got !== false) ? ' Your captain waits in the MESS.' : '';   // update310
        wrap(ctx, (info?.inBase ?? 'In the base already: the CC in the bank, the gun on the ARMOURY rack, the meals on the shelf.') + capT, total).forEach((l, i) => ctx.fillText(l, x0, y0 + cw + 58 + i * 14));
      }
      ctx.restore();
    }
    const lx = Math.round(W * 0.09);
    let y = Math.round(H * 0.2);
    ctx.textAlign = 'left';
    ctx.globalAlpha = ease((t - 0.3) / 0.4);
    ctx.fillStyle = GOLD; ctx.font = `11px ${MONO}`;
    const R0 = info?.roman ?? 'I';                                     // the act it ends (update313)
    spaced(ctx, `MOON WARS · ACT ${R0}`, lx, y, 3, 'left');
    y += 50;
    const tk = ease((t - 0.5) / 1.1);
    if (tk > 0) {
      ctx.globalAlpha = tk;
      ctx.fillStyle = PALE; ctx.font = `36px ${ORB}`;
      spaced(ctx, `THE END OF ACT ${R0}`, lx, y, 3 + 14 * (1 - tk), 'left');
    }
    y += 30;
    ctx.globalAlpha = ease((t - 1.2) / 0.5);
    ctx.fillStyle = GOLD; ctx.fillRect(lx, y - 8, Math.round(360 * ease((t - 1.1) / 0.7)), 1);
    ctx.font = `13px ${MONO}`;
    ctx.fillText(info?.title ?? 'PERFECT READINGS', lx, y + 14);
    y += 52;
    /* what the player has, one row at a time */
    (info?.rows ?? []).forEach(([label, value], i) => {
      const k = ease((t - 1.8 - i * 0.25) / 0.4);
      if (k <= 0) return;
      ctx.globalAlpha = k;
      ctx.fillStyle = DIM; ctx.font = `12px ${MONO}`; ctx.textAlign = 'left';
      ctx.fillText(label, lx + (1 - k) * 12, y + i * 24);
      ctx.fillStyle = PALE; ctx.textAlign = 'right';
      ctx.fillText(String(value), lx + 440, y + i * 24);
    });
    ctx.textAlign = 'left';
    y += (info?.rows?.length ?? 0) * 24 + 24;
    /* the last word of the act */
    const qt = 1.9 + (info?.rows?.length ?? 0) * 0.25 + 0.5;
    if (info?.quote && t > qt) {
      ctx.globalAlpha = ease((t - qt) / 0.4);
      if (info.face) { if (_kitDone()) UIKit.card(ctx, lx - 3, y - 15, 54, 54, { accent: '#e9bd62' }); ctx.fillStyle = '#1a2436'; ctx.fillRect(lx, y - 12, 48, 48); ctx.imageSmoothingEnabled = info.face.width > 48; ctx.drawImage(info.face, lx, y - 12, 48, 48); }
      ctx.fillStyle = '#e8f0ff'; ctx.font = `11px ${MONO}`;
      ctx.fillText(info.who ?? '', lx + 60, y);
      ctx.font = `12px ${MONO}`; ctx.fillStyle = TEXT;
      let n = Math.floor((t - qt - 0.3) * 45);
      wrap(ctx, `“${info.quote}”`, 400).forEach((l, i) => { if (n <= 0) return; ctx.fillText(l.slice(0, n), lx + 60, y + 18 + i * 16); n -= l.length + 1; });
      y += 76;
    }
    const ek = ease((t - (qt + 2.2)) / 0.6);
    if (ek > 0) {
      ctx.globalAlpha = ek;
      ctx.fillStyle = '#c8a860'; ctx.font = `11px ${MONO}`;
      wrap(ctx, info?.after ?? 'ACT II — being written. The DISPATCH board stays open: contracts, jobs, the wanted board.', 460)
        .forEach((l, i) => ctx.fillText(l, lx, y + i * 16));
    }
    /* the button, there from the start: nobody has to watch it all */
    ctx.globalAlpha = ease((t - 0.8) / 0.4);
    const ok = { x: lx, y: H - 48 - 54, w: 200, h: 34 };
    const m = info?.mouse, hot = m && m.x >= ok.x && m.x <= ok.x + ok.w && m.y >= ok.y && m.y <= ok.y + ok.h;
    if (_kitDone()) { UIKit.button(ctx, ok.x, ok.y, ok.w, ok.h, 'CONTINUE [ENTER]', { accent: '#ffb020', main: true, size: 14, state: hot ? 'hover' : 'normal' }); ctx.restore(); return { ok }; }      // update394
    ctx.fillStyle = hot ? 'rgba(255,210,122,0.22)' : 'rgba(255,210,122,0.08)'; ctx.fillRect(ok.x, ok.y, ok.w, ok.h);
    ctx.strokeStyle = hot ? GOLD : '#6a5630'; ctx.lineWidth = 1.5; ctx.strokeRect(ok.x + 0.5, ok.y + 0.5, ok.w - 1, ok.h - 1);
    ctx.fillStyle = PALE; ctx.font = `13px ${MONO}`; ctx.textAlign = 'center';
    ctx.fillText('CONTINUE [ENTER]', ok.x + ok.w / 2, ok.y + 22);
    ctx.restore();
    return { ok };
  }

  return { OPEN, SCENE, DONE, SCAN_LINES, CHAPTER_ART, chapterArt, cover, OBJ, drawObjectives, ease, spaced, wrap, giverFace, radioIn, drawHintIcon, CREATURE_ICONS, setShipArt, shipPass,
           drawOpening, cardIn, drawFinaleScene, drawDone, drawActEnd };
})();

/* a late module is found on window (game.js `_moduleLoaded`) */
if (typeof window !== 'undefined') window.StoryView = StoryView;
