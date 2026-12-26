/* ============================================================
   MOON WARS — animation.js
   Sprite animation state machine.
   Manages frame-by-frame animations for crew, weapons,
   shields, fire, and other animated game objects.
   ============================================================ */

'use strict';

const Animation = (() => {

  // ── Animation clip definitions ────────────────────────────
  // Each clip: { frames: [{x,y,w,h}], fps, loop }
  // Coordinates reference the sprite sheet canvas.

  const CLIPS = {};

  /**
   * Define an animation clip from a sprite sheet.
   * @param {string}   name   - Unique clip name
   * @param {number}   sheetW - Width of one frame
   * @param {number}   sheetH - Height of one frame
   * @param {number}   count  - Number of frames
   * @param {number}   row    - Row in sprite sheet (0-indexed)
   * @param {number}   fps    - Frames per second
   * @param {boolean}  loop   - Does it loop?
   */
  function defineClip(name, sheetW, sheetH, count, row, fps, loop = true) {
    const frames = [];
    for (let i = 0; i < count; i++) {
      frames.push({ x: i * sheetW, y: row * sheetH, w: sheetW, h: sheetH });
    }
    CLIPS[name] = { frames, fps, loop };
  }

  // Since we use procedurally generated sprites (not sprite sheet files),
  // we simulate animations via canvas-drawn frames generated at init time.

  const _generatedAnims = new Map();

  /**
   * Generate a synthetic animation as an array of canvas frames.
   * Used for crew states, effects, etc.
   */
  function _makeFrames(count, drawFn) {
    const frames = [];
    for (let i = 0; i < count; i++) {
      const c   = document.createElement('canvas');
      c.width   = 64;
      c.height  = 64;
      const ctx = c.getContext('2d');
      drawFn(ctx, i / (count - 1 || 1), i);
      frames.push(c);
    }
    return frames;
  }

  /* ── THE HELMET (update47) ────────────────────────────────
   *
   * Everybody aboard is in vacuum gear now — they have to be, because
   * update47 gives every one of them a bottled air supply that runs
   * out. A suit you cannot see is a rule the player has to be told
   * in text; a glass bubble over the head is one he reads off the
   * sprite.
   *
   * Drawn LAST, over the head, so the face and the visor still show
   * through it. ONE function, called from every crew state and from
   * the cat — draw the bubble in six places and six bubbles will
   * drift apart, which is exactly how the visor colours ended up
   * different in three of these already.
   */
  function _helmet(ctx, cx, cy, r) {
    ctx.save();
    // The glass itself: barely there, so it never hides the man.
    ctx.fillStyle = 'rgba(180,220,255,0.16)';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(200,232,255,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    // Specular arc, top-left — the one thing that makes it read as glass.
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2.2, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();
    // Neck ring: where the bubble bolts to the suit.
    ctx.strokeStyle = 'rgba(159,180,204,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy + r * 0.86);
    ctx.lineTo(cx + r * 0.55, cy + r * 0.86);
    ctx.stroke();
    ctx.restore();
  }

  /** Crew idle animation: gentle bob */
  function _genCrewIdle(baseColor) {
    return _makeFrames(8, (ctx, t, i) => {
      const bob = Math.sin(t * Math.PI * 2) * 2;
      ctx.save();
      ctx.translate(32, 32 + bob);

      // Body
      ctx.fillStyle = baseColor;
      ctx.fillRect(-8, -12, 16, 20);

      // Head
      ctx.fillStyle = '#c8d8f0';
      ctx.fillRect(-7, -24, 14, 14);

      // Visor
      ctx.fillStyle = '#ff7c20';
      ctx.fillRect(-5, -22, 10, 5);

      // Outline
      ctx.strokeStyle = '#07080f';
      ctx.lineWidth = 1;
      ctx.strokeRect(-8, -24, 16, 34);

      _helmet(ctx, 0, -17, 10);
      ctx.restore();
    });
  }

  /**
   * VOID SPIDER — deliberately nothing like a crewman.
   * Low, wide, eight legs, a hunched carapace and eye-shine. It reads as
   * "not people" at a glance, which is the whole point: they used to be
   * drawn with the enemy-crew sprite and looked like boarders.
   */
  function _genSpider(baseColor, mode = 'idle') {
    const legN = 4;                       // per side
    return _makeFrames(mode === 'idle' ? 6 : 6, (ctx, t) => {
      const step = Math.sin(t * Math.PI * 2);
      const rear = mode === 'fight' ? 1 : 0;
      ctx.save();
      ctx.translate(32, 36 + (mode === 'idle' ? step * 0.8 : 0));
      if (rear) ctx.rotate(-0.12 * step);

      // Legs — each pair out of phase, so it scuttles.
      ctx.strokeStyle = '#0e1a10';
      ctx.lineWidth = 2.5;
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < legN; i++) {
          const ph  = (i / legN) * Math.PI * 2;
          const sw  = (mode === 'idle' ? 1 : 3) * Math.sin(t * Math.PI * 2 + ph);
          const y0  = -2 + i * 3;
          const kx  = side * (9 + i * 1.5);
          const ky  = y0 - 4 + sw * 0.6;
          const fx  = side * (15 + i * 2.5);
          const fy  = 8 + sw;
          ctx.beginPath();
          ctx.moveTo(side * 4, y0);
          ctx.lineTo(kx, ky);
          ctx.lineTo(fx, fy);
          ctx.stroke();
        }
      }

      // Abdomen then carapace — low and wide, never upright.
      ctx.fillStyle = '#132018';
      ctx.beginPath(); ctx.ellipse(0, 2, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = baseColor;
      ctx.beginPath(); ctx.ellipse(0, -3, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#07080f';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, -3, 8, 6, 0, 0, Math.PI * 2); ctx.stroke();

      // Eye-shine — brighter mid-lunge.
      const glow = mode === 'fight' ? 1 : 0.55 + 0.45 * Math.abs(step);
      ctx.fillStyle = `rgba(255,240,150,${glow.toFixed(2)})`;
      ctx.fillRect(-4, -6, 2, 2);
      ctx.fillRect(-1, -7, 2, 2);
      ctx.fillRect(2, -6, 2, 2);

      // Fangs, out when it strikes.
      if (mode === 'fight') {
        ctx.strokeStyle = '#e8ffd0'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-3, 1); ctx.lineTo(-5, 6);
        ctx.moveTo(3, 1);  ctx.lineTo(5, 6);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  /**
   * DUST HOPPER (update293, jj 3.12: „zmień je na hoppera i aby odpowiadał grafika do książki").
   *
   * The book's animal, not a rat: Aquarius bred it from a hamster, a gerbil and a bacterium that stores oxygen, to eat
   * the biofilm in the ducts. Grey, light, a round hamster head with a big dark eye, LONG STRONG HIND LEGS (in a sixth
   * of a g it clears eight metres), short front paws, a thin tail with a tuft. It SITS UP when it stops and it HOPS
   * when it goes — nothing in it scurries. Its cheeks hold air (jj 3.12: „hoppery mają policzki z powietrzem"):
   * `puff` draws them blown up, which is what a hopper in a dry duct looks like.
   *
   * Drawn FACING RIGHT with the feet on y = 0 (frame y 48, so `Pest.FEET` 8 at the 32 px size still holds). One
   * function, four key poses blended: SIT, CROUCH, LEAP, REAR (the fight).
   */
  const HOPPER_POSES = {
    //        body [cx, cy, rx, ry, rot]     head      thigh [cx, cy, rx, ry, rot]  hind foot        front paw        tail [x0,y0, cx,cy, x1,y1]
    sit:    { b: [0, -11, 7.5, 9, -0.35],   h: [6, -20.5],   th: [-3.5, -5.5, 7, 5.5, -0.2], ft: [-9, -0.8, 5, -0.8],  fp: [5, -11, 8, -7],    tl: [-8, -3, -18, 0, -26, -2] },
    crouch: { b: [0, -7.5, 9.5, 6.5, -0.08], h: [10, -11.5],  th: [-4, -5, 8, 5, 0],          ft: [-11, -0.8, 3, -0.8], fp: [8, -5, 11, -1],    tl: [-9, -6, -19, -4, -27, -1] },
    leap:   { b: [1, -10, 11.5, 5, -0.22],  h: [13.5, -15.5], th: [-6, -8, 6.5, 4.5, -0.5],   ft: [-10, -6, -22, -1.5], fp: [10, -10, 17, -8],  tl: [-10, -10, -20, -12, -29, -9] },
    rear:   { b: [0, -13, 7, 9.5, -0.6],    h: [4.5, -23.5], th: [-3, -5.5, 7, 5.5, -0.2],   ft: [-9, -0.8, 5, -0.8],  fp: [6, -17, 11, -18],  tl: [-8, -3, -18, 0, -26, -1] },
  };
  function _hopperBlend(A, B, k) {
    const out = {};
    for (const key of Object.keys(A)) out[key] = A[key].map((v, i) => v + (B[key][i] - v) * k);
    return out;
  }
  /** One hopper, in a pose, with its feet on (0, 0) of `ctx`. Exported for anything that wants one drawn by hand. */
  function drawHopper(ctx, P, color = '#9b9ea3', opts = {}) {
    const line = '#24262b', belly = '#c9cbce', dark = '#6e7177';
    const { puff = false, open = false, blink = false, lift = 0 } = opts;
    ctx.save();
    ctx.translate(0, -lift);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // Tail: thin, long, a tuft at the end.
    const t = P.tl;
    ctx.strokeStyle = dark; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.quadraticCurveTo(t[2], t[3], t[4], t[5]); ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(t[4] - 1, t[5], 3, 1.8, Math.atan2(t[5] - t[3], t[4] - t[2]), 0, Math.PI * 2); ctx.fill();
    // Hind foot — long, the jumper's lever.
    const f = P.ft;
    ctx.strokeStyle = line; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.lineTo(f[2], f[3]); ctx.stroke();
    // Body, then the big thigh over it.
    const b = P.b;
    ctx.fillStyle = color; ctx.strokeStyle = line; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(b[0], b[1], b[2], b[3], b[4], 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = belly;
    ctx.beginPath(); ctx.ellipse(b[0] + b[2] * 0.35, b[1] + b[3] * 0.2, b[2] * 0.5, b[3] * 0.62, b[4], 0, Math.PI * 2); ctx.fill();
    const th = P.th;
    ctx.fillStyle = '#8a8d92';
    ctx.beginPath(); ctx.ellipse(th[0], th[1], th[2], th[3], th[4], 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = line; ctx.lineWidth = 0.9; ctx.stroke();
    // Dust in the fur — regolith gets everywhere.
    ctx.fillStyle = 'rgba(214,214,206,0.7)';
    [[-3, -1.5], [1.5, 1], [-1, 3]].forEach(([dx, dy]) => ctx.fillRect(b[0] + dx, b[1] + dy, 1, 1));
    // Front paw.
    const p = P.fp;
    ctx.strokeStyle = line; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.stroke();
    // Head: round, a hamster's, with the cheek that holds the air.
    const [hx, hy] = P.h;
    ctx.fillStyle = color; ctx.strokeStyle = line; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(hx, hy, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = puff ? '#d8dbe0' : '#b4b7bb';
    ctx.beginPath(); ctx.ellipse(hx + 2.2, hy + 3, puff ? 5.4 : 3.2, puff ? 4.6 : 2.6, 0, 0, Math.PI * 2); ctx.fill();
    if (puff) { ctx.strokeStyle = line; ctx.lineWidth = 0.8; ctx.stroke(); }
    // Ear — small and round.
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(hx - 2.6, hy - 5.6, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = line; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#c99a9a';
    ctx.beginPath(); ctx.arc(hx - 2.6, hy - 5.6, 1.2, 0, Math.PI * 2); ctx.fill();
    // The eye — big, dark, wet; the thing that says "not a rat".
    ctx.fillStyle = '#0d0e12';
    if (blink) { ctx.fillRect(hx + 1.3, hy - 1.2, 3, 0.9); }
    else {
      ctx.beginPath(); ctx.arc(hx + 2.6, hy - 1, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(hx + 3.1, hy - 2.3, 1, 1);
    }
    // Nose, whiskers, and the teeth when it turns on you.
    ctx.fillStyle = '#d49a9a';
    ctx.beginPath(); ctx.arc(hx + 6, hy + 0.6, 1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(230,230,230,0.55)'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(hx + 5, hy + 1.5); ctx.lineTo(hx + 10, hy + 0.5);
    ctx.moveTo(hx + 5, hy + 2); ctx.lineTo(hx + 10, hy + 3); ctx.stroke();
    if (open) {
      ctx.fillStyle = '#2a1014'; ctx.fillRect(hx + 3.5, hy + 3, 3, 2);
      ctx.fillStyle = '#fff4d0'; ctx.fillRect(hx + 4, hy + 3, 0.9, 2); ctx.fillRect(hx + 5.2, hy + 3, 0.9, 2);
    }
    ctx.restore();
  }

  function _genRat(baseColor, mode = 'idle', puff = false) {
    const P = HOPPER_POSES;
    return _makeFrames(6, (ctx, t) => {
      const wave = Math.sin(t * Math.PI * 2);
      ctx.save();
      ctx.translate(32, 48);
      if (mode === 'walk') {
        // A HOP, start to finish, in six frames: crouch, push, fly, land.
        const k = Math.sin(t * Math.PI);
        drawHopper(ctx, _hopperBlend(P.crouch, P.leap, k), baseColor, { puff, lift: k * 6 });
      } else if (mode === 'leap') {
        drawHopper(ctx, _hopperBlend(P.leap, P.crouch, 0.08 + 0.08 * wave), baseColor, { puff });
      } else if (mode === 'crouch') {
        ctx.translate(0, 0.3 * wave);
        drawHopper(ctx, P.crouch, baseColor, { puff });
      } else if (mode === 'fight') {
        ctx.rotate(-0.06 * wave);
        drawHopper(ctx, _hopperBlend(P.sit, P.rear, 0.7 + 0.3 * wave), baseColor, { puff, open: true });
      } else {
        // Sitting up, alert: a breath, and now and then a blink.
        drawHopper(ctx, _hopperBlend(P.sit, P.crouch, 0.04 + 0.04 * wave), baseColor, { puff, blink: wave > 0.93 });
      }
      ctx.restore();
    });
  }

  /** Crew walk animation: leg swing */
  function _genCrewWalk(baseColor) {
    return _makeFrames(6, (ctx, t, i) => {
      const legSwing = Math.sin(t * Math.PI * 2) * 6;
      ctx.save();
      ctx.translate(32, 32);

      // Legs
      ctx.fillStyle = '#1a2a3a';
      ctx.fillRect(-8, 8, 6, 12 + legSwing * 0.3);
      ctx.fillRect( 2, 8, 6, 12 - legSwing * 0.3);

      // Body
      ctx.fillStyle = baseColor;
      ctx.fillRect(-8, -12, 16, 22);

      // Head (slight bob)
      const bob = Math.abs(Math.sin(t * Math.PI * 2)) * -1;
      ctx.fillStyle = '#c8d8f0';
      ctx.fillRect(-7, -24 + bob, 14, 14);
      ctx.fillStyle = '#ff7c20';
      ctx.fillRect(-5, -22 + bob, 10, 5);

      ctx.strokeStyle = '#07080f';
      ctx.lineWidth = 1;
      ctx.strokeRect(-8, -24 + bob, 16, 36);

      _helmet(ctx, 0, -17 + bob, 10);
      ctx.restore();
    });
  }

  /** Crew repair animation: wrench motion */
  function _genCrewRepair(baseColor) {
    return _makeFrames(6, (ctx, t, i) => {
      const armAngle = Math.sin(t * Math.PI * 2) * 0.4;
      ctx.save();
      ctx.translate(32, 32);

      // Body
      ctx.fillStyle = baseColor;
      ctx.fillRect(-8, -12, 16, 22);

      // Arm with tool
      ctx.save();
      ctx.translate(8, -4);
      ctx.rotate(armAngle);
      ctx.fillStyle = '#ffd700';
      ctx.fillRect(0, -2, 14, 4);
      ctx.fillRect(10, -5, 4, 10);
      ctx.restore();

      // Head
      ctx.fillStyle = '#c8d8f0';
      ctx.fillRect(-7, -24, 14, 14);
      ctx.fillStyle = '#1aff8c';  // different visor for repair
      ctx.fillRect(-5, -22, 10, 5);

      _helmet(ctx, 0, -17, 10);
      ctx.restore();
    });
  }

  /**
   * Crew OPERATING a console.
   *
   * Seen from behind and slightly hunched — the visor is hidden because
   * he is facing his station, not you. Both hands work the board out of
   * phase, so a manned module reads as busy at a glance instead of the
   * man just standing there with his idle bob like everybody else.
   */
  function _genCrewOperate(baseColor) {
    return _makeFrames(8, (ctx, t) => {
      const ph = t * Math.PI * 2;
      const lean = Math.sin(ph) * 0.6;          // small forward sway
      ctx.save();
      ctx.translate(32, 32 + lean);

      // The console he is working at, low and in front of him. Bright
      // enough to read against a dark deck — the first version was
      // almost the same colour as the floor and simply vanished.
      ctx.fillStyle = '#1e3a5c';
      ctx.fillRect(-12, 3, 24, 9);
      ctx.fillStyle = `rgba(77,184,255,${(0.45 + 0.45 * Math.abs(Math.sin(ph * 1.7))).toFixed(2)})`;
      ctx.fillRect(-10, 5, 20, 4);
      ctx.strokeStyle = '#07080f';
      ctx.lineWidth = 1;
      ctx.strokeRect(-12, 3, 24, 9);

      // Body.
      ctx.fillStyle = baseColor;
      ctx.fillRect(-8, -12, 16, 16);

      // Head — BACK of the helmet: no visor, just a seam and the collar.
      ctx.fillStyle = '#c8d8f0';
      ctx.fillRect(-7, -24, 14, 14);
      ctx.fillStyle = '#9fb4cc';
      ctx.fillRect(-7, -13, 14, 3);
      ctx.strokeStyle = '#9fb4cc';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, -12); ctx.stroke();

      ctx.strokeStyle = '#07080f';
      ctx.lineWidth = 1;
      ctx.strokeRect(-8, -24, 16, 30);

      // ARMS LAST, so they are visible ON the board rather than buried
      // behind the torso. Left and right out of phase: he is working,
      // not saluting.
      const arm = (ax, phase) => {
        const drop = 1.6 * Math.sin(ph + phase);
        ctx.fillStyle = baseColor;
        ctx.fillRect(ax, -9, 5, 9 + drop);          // sleeve
        ctx.fillStyle = '#c8d8f0';
        ctx.fillRect(ax - 1, 0 + drop, 7, 5);       // glove on the keys
        ctx.strokeStyle = '#07080f';
        ctx.strokeRect(ax - 1, 0 + drop, 7, 5);
      };
      arm(-11, 0);
      arm(6, Math.PI);

      _helmet(ctx, 0, -17, 10);
      ctx.restore();
    });
  }

  /** Crew fight animation */
  function _genCrewFight(baseColor) {
    return _makeFrames(4, (ctx, t, i) => {
      const punch = i % 2 === 0 ? 8 : 0;
      ctx.save();
      ctx.translate(32, 32);

      ctx.fillStyle = baseColor;
      ctx.fillRect(-8, -12, 16, 22);

      // Punching arm
      ctx.fillStyle = '#c8d8f0';
      ctx.fillRect(8, -8, 10 + punch, 6);

      ctx.fillStyle = '#c8d8f0';
      ctx.fillRect(-7, -24, 14, 14);
      ctx.fillStyle = '#ff2d44';
      ctx.fillRect(-5, -22, 10, 5);

      _helmet(ctx, 0, -17, 10);
      ctx.restore();
    });
  }

  /** Crew die animation */
  function _genCrewDie(baseColor) {
    return _makeFrames(8, (ctx, t, i) => {
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(t * Math.PI * 0.5);
      ctx.globalAlpha = 1 - t * 0.8;

      ctx.fillStyle = baseColor;
      ctx.fillRect(-8, -12, 16, 22);
      ctx.fillStyle = '#c8d8f0';
      ctx.fillRect(-7, -24, 14, 14);

      _helmet(ctx, 0, -17, 10);
      ctx.restore();
    });
  }

  /** Weapon charge glow */
  function _genWeaponCharge() {
    return _makeFrames(8, (ctx, t, i) => {
      const r = 4 + t * 20;
      const alpha = 0.2 + t * 0.6;
      const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, r);
      grad.addColorStop(0, `rgba(255,200,50,${alpha})`);
      grad.addColorStop(0.5, `rgba(255,100,20,${alpha * 0.5})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);

      if (t > 0.7) {
        ctx.strokeStyle = `rgba(255,220,100,${(t-0.7)/0.3})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(32, 32, r * 0.8, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }

  /** Shield recharge pulse */
  function _genShieldPulse() {
    return _makeFrames(10, (ctx, t, i) => {
      const r = t * 80;
      const alpha = (1 - t) * 0.6;
      const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, r);
      grad.addColorStop(0, `rgba(77,184,255,0)`);
      grad.addColorStop(0.7, `rgba(77,184,255,${alpha})`);
      grad.addColorStop(1, 'rgba(77,184,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    });
  }

  /** Explosion animation */
  function _genExplosion() {
    return _makeFrames(10, (ctx, t, i) => {
      const r   = t * 50;
      const alpha = Math.max(0, 1 - t * 1.2);

      // Orange fireball
      const g1 = ctx.createRadialGradient(32,32,0,32,32,r);
      g1.addColorStop(0,   `rgba(255,255,200,${alpha})`);
      g1.addColorStop(0.3, `rgba(255,150,20,${alpha})`);
      g1.addColorStop(0.7, `rgba(200,50,10,${alpha * 0.7})`);
      g1.addColorStop(1,   'rgba(0,0,0,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, 64, 64);

      // Smoke ring
      if (t > 0.3) {
        const sr    = (t - 0.3) * 80;
        const salpha = Math.max(0, (1 - (t - 0.3) * 2) * 0.5);
        ctx.strokeStyle = `rgba(80,80,100,${salpha})`;
        ctx.lineWidth   = 6;
        ctx.beginPath();
        ctx.arc(32, 32, sr, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }

  /** Fire tile animation */
  function _genFireAnim() {
    return _makeFrames(8, (ctx, t, i) => {
      const flicker = Math.sin(t * Math.PI * 4) * 0.3 + 0.7;

      const colors = ['#ff7c20', '#ff4400', '#ffd700', '#ff2200'];
      const col    = colors[i % colors.length];

      const g = ctx.createRadialGradient(32, 40, 2, 32, 32, 28 * flicker);
      g.addColorStop(0, col);
      g.addColorStop(0.5, '#ff6600');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);

      // Flame tongues
      ctx.fillStyle = `rgba(255,200,50,${flicker * 0.8})`;
      for (let j = 0; j < 3; j++) {
        const tx = 20 + j * 12 + Math.sin(t * Math.PI * 2 + j) * 5;
        const th = 20 + Math.sin(t * Math.PI * 2 + j * 1.5) * 8;
        ctx.beginPath();
        ctx.moveTo(tx, 50);
        ctx.lineTo(tx - 6, 50 - th);
        ctx.lineTo(tx + 6, 50 - th);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  // ── AnimationInstance ─────────────────────────────────────

  class AnimationInstance {
    constructor(frames, fps, loop) {
      this.frames  = frames;
      this.fps     = fps;
      this.loop    = loop;
      this.frame   = 0;
      this.elapsed = 0;
      this.done    = false;
    }

    update(dt) {
      if (this.done) return;
      this.elapsed += dt;
      const frameDur = 1 / this.fps;
      // FREEZE GUARD: a zero/NaN fps or a corrupted elapsed would spin
      // this loop forever and hang the whole game. Bail out + bound it.
      if (!(frameDur > 0) || !isFinite(this.elapsed)) { this.elapsed = 0; return; }
      let _guard = 0;
      while (this.elapsed >= frameDur && _guard++ < 240) {
        this.elapsed -= frameDur;
        this.frame++;
        /* A HELD STRETCH (update250): `hold` [from, to] loops while `holding` — the chewing of a meal — and once
           let go the frames run on past it to the end (the shield closing). */
        if (this.hold && this.holding && this.frame > this.hold[1]) this.frame = this.hold[0];
        if (this.frame >= this.frames.length) {
          if (this.loop) {
            this.frame = 0;
          } else {
            this.frame = this.frames.length - 1;
            this.done  = true;
          }
        }
      }
    }

    draw(ctx, x, y, w, h) {
      const f = this.frames[this.frame];
      if (!f) return;
      if (f instanceof HTMLCanvasElement || f instanceof ImageBitmap) {
        /* PIXEL ART STAYS PIXEL ART (update110). The screen is drawn at its
           real resolution since 109, so the frame is scaled up inside the
           canvas — with smoothing on, a 2-pixel helmet became a soft blob.
           Nearest-neighbour keeps every pixel a crisp square. */
        const sm = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        /* A crewman from crewart.js (update124) is drawn at his frame's
           own size, his (ax, ay) on (x, y) — the 32 the callers pass
           was the old sprite's size, and squeezing a 24 x 32 frame into
           it would undo the bigger man. */
        const n = this.native;
        /* update246: a man from LAYERS (crewlayers.js) is painted art at 3 px a unit, not pixel art — smoothed. */
        if (n?.smooth) ctx.imageSmoothingEnabled = true;
        if (n) ctx.drawImage(f, Math.round(x - n.ax), Math.round(y - n.ay), n.w, n.h);
        else ctx.drawImage(f, x - w/2, y - h/2, w, h);
        ctx.imageSmoothingEnabled = sm;
      }
    }

    reset() {
      this.frame   = 0;
      this.elapsed = 0;
      this.done    = false;
    }
  }

  // ── Factory functions ─────────────────────────────────────

  let _crewIdleFrames    = null;
  let _crewWalkFrames    = null;
  let _crewRepairFrames  = null;
  let _crewFightFrames   = null;
  let _crewDieFrames     = null;
  let _crewEnIdleFrames  = null;
  let _crewEnWalkFrames  = null;   // CACHED — regenerating per call leaked GPU memory
  let _weaponChargeFrames= null;
  let _shieldPulseFrames = null;
  let _explosionFrames   = null;
  let _fireAnimFrames    = null;

  function init() {
    _crewIdleFrames    = _genCrewIdle('#4db8ff');
    _crewWalkFrames    = _genCrewWalk('#4db8ff');
    _crewRepairFrames  = _genCrewRepair('#4db8ff');
    _crewFightFrames   = _genCrewFight('#4db8ff');
    _crewDieFrames     = _genCrewDie('#4db8ff');
    _crewEnIdleFrames  = _genCrewIdle('#ff2d44');
    _crewEnWalkFrames  = _genCrewWalk('#ff2d44');
    _weaponChargeFrames= _genWeaponCharge();
    _shieldPulseFrames = _genShieldPulse();
    _explosionFrames   = _genExplosion();
    _fireAnimFrames    = _genFireAnim();
  }

  function crewIdle(isEnemy = false) {
    const frames = isEnemy ? _crewEnIdleFrames : _crewIdleFrames;
    return new AnimationInstance(frames || [], 6, true);
  }

  function crewWalk(isEnemy = false) {
    const frames = isEnemy ? _crewEnWalkFrames : _crewWalkFrames;
    return new AnimationInstance(frames || [], 8, true);
  }

  // ── Color-keyed cache for corporation crew colors ──────────
  const _colorCache = new Map();   // 'idle_#hex' → frames

  // EVERY state is colour-keyed. Only walk/idle used to be, so a
  // crewman turned generic blue the moment he started repairing —
  // his corporation colour vanished exactly when you were watching him.
  function crewByColor(state, color) {
    const key = state + '_' + color;
    if (!_colorCache.has(key)) {
      let frames;
      switch (state) {
        case 'walk':   frames = _genCrewWalk(color);   break;
        case 'repair':  frames = _genCrewRepair(color);  break;
        case 'operate': frames = _genCrewOperate(color); break;
        case 'fight':   frames = _genCrewFight(color);   break;
        case 'die':     frames = _genCrewDie(color);     break;
        case 'idle': default: frames = _genCrewIdle(color); break;
      }
      _colorCache.set(key, frames);
    }
    const fps  = state === 'walk' ? 8 : state === 'fight' ? 8 : state === 'die' ? 10
               : state === 'operate' ? 5 : 6;
    const loop = state !== 'die';
    return new AnimationInstance(_colorCache.get(key), fps, loop);
  }

  /**
   * Egg sac — drawn straight to the ctx (no frame cache): a slumped,
   * translucent pouch with a dark shape curled inside that twitches.
   */
  function drawEggSac(ctx, x, y, t = 0) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    ctx.save();
    ctx.translate(x, y + 2);

    // Webbing anchoring it to the deck.
    ctx.strokeStyle = 'rgba(159,255,122,0.25)';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 4, 6);
      ctx.lineTo(i * 9, 13);
      ctx.stroke();
    }

    // Sac.
    ctx.fillStyle = `rgba(120,190,95,${(0.30 + 0.12 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, -1, 9 + pulse, 12 + pulse * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9fff7a';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // The thing inside.
    ctx.fillStyle = 'rgba(12,26,14,0.85)';
    ctx.beginPath();
    ctx.ellipse(pulse - 0.5, 1, 4.5, 6, 0.3 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Highlight.
    ctx.fillStyle = `rgba(220,255,200,${(0.20 + 0.2 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(-3, -5, 2.5, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const _spiderCache = new Map();
  function spiderAnim(state = 'idle', color = '#7fd86a') {
    const key = state + '_' + color;
    if (!_spiderCache.has(key)) _spiderCache.set(key, _genSpider(color, state));
    return new AnimationInstance(_spiderCache.get(key),
                                 state === 'fight' ? 9 : state === 'walk' ? 10 : 5, true);
  }

  const CAT_VISOR = 3;                  // steps of her helmet folding open (update387)
  const _ratCache = new Map();
  /* THE MOON CAT (update45).
   *
   * Deliberately NOT a recoloured rat. The rat is long, low and flat to
   * the deck because it reads as vermin; the cat sits UP on its
   * haunches when idle, has a tall upright tail and pointed triangular
   * ears, so that at sprite size the two silhouettes can never be
   * mistaken for one another — which matters, because one of them you
   * want aboard and the other you do not. */
  /* HER HELMET OPENS TOO (update387, jj 26.12: „kot jak atakuje otwiera mu się hełm i je tak jak załoganci"): `open`
     0…CAT_VISOR folds the bubble back into its ring, as the crew's shield does; a fighting cat bites with her mouth
     open, and 'eat' is her dinner: sitting, her head going down to it. */
  function _catHelmet(ctx, hx, hy, r, open) {
    const k = open / CAT_VISOR;
    if (k <= 0) { _helmet(ctx, hx, hy, r); return; }
    ctx.save();
    if (k < 1) {                                      // the glass sweeps back over her ears
      const a0 = Math.PI * (1.0 + 0.95 * k), a1 = Math.PI * (2.35 - 0.1 * k);
      ctx.globalAlpha = 1 - 0.45 * k;
      ctx.fillStyle = 'rgba(180,220,255,0.16)'; ctx.beginPath(); ctx.arc(hx, hy, r, a0, a1); ctx.fill();
      ctx.strokeStyle = 'rgba(200,232,255,0.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(hx, hy, r, a0, a1); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = 'rgba(159,180,204,0.95)'; ctx.lineWidth = 2;                       // the ring it folded into
    ctx.beginPath(); ctx.moveTo(hx - r * 0.55, hy + r * 0.86); ctx.lineTo(hx + r * 0.55, hy + r * 0.86); ctx.stroke();
    ctx.restore();
  }
  function _genCat(baseColor, mode = 'idle', open = 0) {
    return _makeFrames(6, (ctx, t) => {
      const step = Math.sin(t * Math.PI * 2);
      const eat  = mode === 'eat';
      const up   = mode === 'idle' || eat;   // sitting, tail curled
      ctx.save();
      ctx.translate(32, 40 + (up ? step * 0.4 : 0));

      /* THE CAT USED TO WALK BACKWARDS ONE WAY (update47).
         CrewMember.draw mirrors the sprite when _facing is -1, and
         _facing 1 means "heading right" — but this art was drawn with
         the head at negative x, i.e. facing LEFT. So the unmirrored
         frame, which is the one used walking RIGHT, showed a cat
         moonwalking tail-first, and only the mirrored one looked
         right. Draw the art facing RIGHT and both directions read
         correctly; the flip in draw() stays the single place that
         knows about direction. */
      ctx.scale(-1, 1);

      if (mode === 'fight') ctx.rotate(-0.2 * step);

      // Tail: upright and curling when sitting, streaming out when moving.
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(7, up ? 1 : 0);
      if (up) ctx.quadraticCurveTo(15, -6 + step, 12 + step, -13 - step);
      else    ctx.quadraticCurveTo(16 + step * 2, -4 + step * 2, 21 + step * 3, -7 - step * 2);
      ctx.stroke();

      if (up) {
        // Sitting: haunches on the deck, chest lifted.
        ctx.fillStyle = baseColor;
        ctx.beginPath(); ctx.ellipse(2, 1, 7, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#07080f'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(2, 1, 7, 6, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = baseColor;
        ctx.beginPath(); ctx.ellipse(-3, -5, 5, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#07080f';
        ctx.beginPath(); ctx.ellipse(-3, -5, 5, 6, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        // Prowling: four legs and a level back.
        ctx.strokeStyle = '#0f0d0a';
        ctx.lineWidth = 2;
        [[-6, 0], [-2, Math.PI], [3, Math.PI / 2], [6, -Math.PI / 2]].forEach(([lx, ph]) => {
          const sw = (mode === 'fight' ? 3.4 : 3.0) * Math.sin(t * Math.PI * 2 + ph);
          ctx.beginPath(); ctx.moveTo(lx, 2); ctx.lineTo(lx + sw * 0.6, 9); ctx.stroke();
        });
        ctx.fillStyle = baseColor;
        ctx.beginPath(); ctx.ellipse(0, -1, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#07080f'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, -1, 10, 5, 0, 0, Math.PI * 2); ctx.stroke();
      }

      // Head, high and round — never the rat's pointed snout.
      const hx = eat ? -9 : up ? -5 : -11, hy = eat ? -4 + step * 1.6 : up ? -12 : -4;
      if (eat) {                             // what is left of it, between her paws
        ctx.fillStyle = '#8a8f9c'; ctx.beginPath(); ctx.ellipse(-13, 6, 4, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#b8485a'; ctx.beginPath(); ctx.ellipse(-12, 5, 2, 1.1, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = baseColor;
      ctx.beginPath(); ctx.arc(hx, hy, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#07080f'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(hx, hy, 5, 0, Math.PI * 2); ctx.stroke();

      // TWO pointed ears — the whole silhouette hangs off these.
      ctx.fillStyle = baseColor;
      [[-3.2, -1.2], [1.2, -3.4]].forEach(([ex, tipx]) => {
        ctx.beginPath();
        ctx.moveTo(hx + ex, hy - 3);
        ctx.lineTo(hx + tipx, hy - 9);
        ctx.lineTo(hx + ex + 3.4, hy - 3.6);
        ctx.closePath(); ctx.fill();
      });

      // Eyes: a slit that catches the light, and blinks when idle.
      const blink = up && Math.sin(t * Math.PI * 2) > 0.93;
      ctx.fillStyle = blink ? '#07080f' : '#9dff6a';
      ctx.beginPath(); ctx.ellipse(hx - 2, hy - 0.5, 1.3, blink ? 0.4 : 1.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hx + 2.4, hy - 0.5, 1.3, blink ? 0.4 : 1.6, 0, 0, Math.PI * 2); ctx.fill();

      /* The cat gets a bubble too. It has a tank of its own in
         update47 and it walks through vented compartments the crew
         will not — so it had better be wearing something. Wide
         enough to clear the ears. */
      if (open > 0 && (mode === 'fight' || eat)) {        // the mouth, opening and shutting
        const gape = Math.max(0, step) * (eat ? 1.4 : 2.6) + 0.4;
        ctx.fillStyle = '#7a1522'; ctx.beginPath(); ctx.ellipse(hx - 3.6, hy + 2.6, 1.9, gape, 0, 0, Math.PI * 2); ctx.fill();
        if (gape > 1.4) { ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - 5, hy + 2.6 - gape, 1, 1.3); ctx.fillRect(hx - 3, hy + 2.6 - gape, 1, 1.3); }
      }
      _catHelmet(ctx, hx, hy - 1.5, 8.5, open);

      ctx.restore();
    });
  }

  const _catCache = new Map();
  function catFrames(state = 'idle', color = '#3a3a42', open = 0) {
    const key = state + '_' + color + (open ? '_' + open : '');
    if (!_catCache.has(key)) _catCache.set(key, _genCat(color, state, open));
    return _catCache.get(key);
  }
  function catAnim(state = 'idle', color = '#3a3a42', open = 0) {
    return new AnimationInstance(catFrames(state, color, open),
                                 state === 'fight' ? 10 : state === 'walk' ? 12 : 6, true);
  }

  /** A DUST HOPPER's animation (update293 — the name stays `ratAnim`, as the save's `rat` key does). `puff`: its
   *  cheeks blown up with held air. */
  function ratAnim(state = 'idle', color = '#9b9ea3', puff = false) {
    const key = state + '_' + color + (puff ? '_puff' : '');
    if (!_ratCache.has(key)) _ratCache.set(key, _genRat(color, state, puff));
    return new AnimationInstance(_ratCache.get(key),
                                 state === 'fight' ? 10 : state === 'walk' ? 12 : 6, true);
  }

  function crewRepair() {
    return new AnimationInstance(_crewRepairFrames || [], 6, true);
  }

  function crewFight() {
    return new AnimationInstance(_crewFightFrames || [], 8, true);
  }

  function crewDie() {
    return new AnimationInstance(_crewDieFrames || [], 10, false);
  }

  function weaponCharge() {
    return new AnimationInstance(_weaponChargeFrames || [], 8, false);
  }

  function shieldPulse() {
    return new AnimationInstance(_shieldPulseFrames || [], 10, false);
  }

  function explosion() {
    return new AnimationInstance(_explosionFrames || [], 12, false);
  }

  function fire() {
    return new AnimationInstance(_fireAnimFrames || [], 10, true);
  }

  // ── Tween helper ─────────────────────────────────────────

  class Tween {
    constructor(obj, props, duration, easing = 'linear', onDone = null) {
      this.obj      = obj;
      this.start    = {};
      this.end      = {};
      this.duration = duration;
      this.elapsed  = 0;
      this.easing   = easing;
      this.onDone   = onDone;
      this.done     = false;

      for (const k in props) {
        this.start[k] = obj[k];
        this.end[k]   = props[k];
      }
    }

    update(dt) {
      if (this.done) return;
      this.elapsed = Math.min(this.elapsed + dt, this.duration);
      const t = this._ease(this.elapsed / this.duration);
      for (const k in this.end) {
        this.obj[k] = Utils.lerp(this.start[k], this.end[k], t);
      }
      if (this.elapsed >= this.duration) {
        this.done = true;
        if (this.onDone) this.onDone();
      }
    }

    _ease(t) {
      switch (this.easing) {
        case 'easeIn':    return t * t;
        case 'easeOut':   return 1 - (1-t)*(1-t);
        case 'easeInOut': return t < 0.5 ? 2*t*t : 1 - 2*(1-t)*(1-t);
        case 'bounce':
          if (t < 0.364) return 7.5625 * t * t;
          if (t < 0.727) { t -= 0.545; return 7.5625*t*t + 0.75; }
          if (t < 0.909) { t -= 0.818; return 7.5625*t*t + 0.9375; }
          t -= 0.955; return 7.5625*t*t + 0.984375;
        default: return t;
      }
    }
  }

  // ── Public API ───────────────────────────────────────────

  return {
    init,
    crewIdle, crewWalk, crewRepair, crewFight, crewDie, crewByColor, ratAnim, catAnim, catFrames, CAT_VISOR, drawHopper, HOPPER_POSES,
    spiderAnim, drawEggSac,
    weaponCharge, shieldPulse, explosion, fire,
    AnimationInstance,
    Tween,
  };

})();
