/* ═════════════════════════════════════════════════════════════════
 * ISO — THE FIGHT IN 3D, ON TRIAL (update397)
 *
 * jj 29.12, with his old pictures of a ship seen from a corner: „mielibyśmy dodatkową powierzchnię, podłogę na statku dla
 * załogantów"; of the scene in view B: „dokładnie tak". One playable fight, Bastet against Bastet, behind a door of its own
 * (index.html?walka3d, OPTIONS → 3D FIGHT); the ordinary game is as it was.
 *
 * NOTHING IN THE RULES KNOWS IT. The ship stays what she is to them: a side view, x along her, y down her decks. The fight's
 * lens (lens.js) already stands between the world and the screen for every hit and every drawing; here it only learns to lean:
 *     screen = O + x·(a, b) + y·(0, d)        one matrix for the whole world, at the depth her people walk at (D0)
 * and what has a depth of its own — a wall, a post, a gun — is moved off that plane by `dep`.
 *
 * THE PICTURES come from her model (tools/blender/iso_scout.py → iso_layers.py → iso_to_game.py), all from one camera, so a
 * layer lies on a layer to the pixel: open, dark, shut, front (what stands nearer than her people), guns, the lift's car, a
 * door's leaf, her shadow, her people (grey, painted here), the Moon (it repeats along her course).
 * WHAT IS A HULL'S OWN — her decks, her sockets, her drives, her way out, her scars — stands in HULLS (Bastet, Anubis in update401, Ra with
 * her three decks in update402, Set, Sobek, Hathor and Nephthys in update404, Terra's Khnum and Montu in update406, the carriers Geb, Tefnut and Sopdet in update407); everything below asks it there and knows no ship by name.
 * ═════════════════════════════════════════════════════════════════ */
'use strict';

const Iso = (() => {
  const DOOR = true;                                                          // the testers' package shuts it (tools/testers/build.js): the trial is jj's
  const trial = DOOR && typeof location !== 'undefined' && /[?&]walka3d\b/i.test(location.search ?? '');
  /* A TRIAL TOUCHES NO SAVE: everything it writes goes to a copy that dies with the page. */
  if (trial && typeof window !== 'undefined') {
    try {
      const real = window.localStorage, M = new Map(); for (let i = 0; i < real.length; i++) M.set(real.key(i), real.getItem(real.key(i)));
      const mem = { getItem: (k) => (M.has(String(k)) ? M.get(String(k)) : null), setItem: (k, v) => { M.set(String(k), String(v)); }, removeItem: (k) => { M.delete(String(k)); }, clear: () => M.clear(), key: (i) => [...M.keys()][i] ?? null, get length() { return M.size; } };
      Object.defineProperty(window, 'localStorage', { value: mem, configurable: true });
    } catch (e) { /* a browser without storage: nothing to keep apart */ }
  }

  /* ── the camera: the same numbers as tools/blender/iso_layers.py ── */
  const RAD = Math.PI / 180, AZEL = [32, 24], cA = Math.cos(AZEL[0] * RAD), sA = Math.sin(AZEL[0] * RAD), cE = Math.cos(AZEL[1] * RAD), sE = Math.sin(AZEL[1] * RAD), C12 = Math.cos(12 * RAD);
  const PX = 103.2; let FHD = 1.5, K = PX / FHD;                                  // pixels to a metre: on the layers, on the 1280 screen
  const right = (p) => p[0] * cA - p[1] * sA, up = (p) => (p[0] * sA + p[1] * cA) * sE + p[2] * cE;
  const M3 = (px, py, d) => [px * 0.01, d * 0.01, (314 - py) * 0.01 / C12];   // a pixel of her side picture (js/ship.js, HULL_SHAPED) at depth d
  const LAYER = [4.4, 0, 1.55], EYE = [8.7, 1.3, 1.25], OX = 128, OY = 60;     // what the layers and the scene are centred on; her room box in the picture
  const D0 = -4.5, B0 = -46, B1 = 37, FLOOR = 56, DROP = FLOOR - 50;          // the middle row, the open side, the back wall; her deck under a ceiling, and how much lower it lies than in the side view
  /* A ROOM IS FIVE SQUARES BY THREE (update398, jj 29.12 04:30): the row by the wall is the module's, the middle one is the way
     through her, the front one is for standing, fighting and lying. */
  const WALL = 23, MID = D0, FRONT = -32, SQ = 30;
  const PUT = { x: -61, y: -56 }, FAR = { x: 575, y: -34 };                   // where our hull is on the screen against the model's own view; theirs against ours
  const RUSH = 132;                                                           // px of the world the Moon runs by in a second at the chase's own pace
  const HOME = { x: 100, y: 300 };                                            // where our room box stands in the world
  const at3 = (p) => ({ x: 640 + PUT.x + K * (right(p) - right(EYE)), y: 360 + PUT.y - K * (up(p) - up(EYE)) });
  const S0 = {}, MX = {}, DEP = {}, FOE = {};                                 // (DEP: one pixel deeper)
  const toS = (x, y) => ({ x: MX.a * x + MX.e, y: MX.b * x + MX.d * y + MX.f });
  const toW = (X, Y) => { const x = (X - MX.e) / MX.a; return { x, y: (Y - MX.f - MX.b * x) / MX.d }; };
  /* HOW FAR THE EYE STANDS (update408): 1 for ships; against a tower of five decks the whole scene is drawn smaller, ours and theirs, so that it is seen from its foot to its guns
     beside their panel. One number moves everything that lies in the world; signs and letters keep their size. */
  let _zoom = 1;
  function zoom(z = 1) {
    _zoom = z; FHD = 1.5 / z; K = PX / FHD; const ux = K * 0.015; Object.assign(S0, at3(M3(OX, OY, D0)));
    Object.assign(MX, { a: ux * cA, b: -ux * sA * sE, d: ux * cE / C12 }); MX.e = S0.x - MX.a * HOME.x; MX.f = S0.y - MX.b * HOME.x - MX.d * HOME.y;
    DEP.x = -K * 0.01 * sA; DEP.y = -K * 0.01 * cA * sE; const p = toS(HOME.x, HOME.y); Object.assign(FOE, toW(p.x + FAR.x, p.y + FAR.y));
  }
  zoom(1);

  /* THE HULLS (update401), each in the pixels of her side picture. `art`: what her layers are called (art/iso_<art>open.webp …); `house`: whose
     bays she has, so whose sheet of modules; `decks`: the walls of every deck, the upper one first; `lift`: the left wall of its bay (`lifts`: of all of them, if she has more: Horus, update407); `socks`: her gun
     sockets, `ring`: how deep on the roof they stand (-4 but for Bastet's), `gun`: the one her gun was painted in; `drives`: [x of the mouths (a list where they stand in steps: one for every height), their heights, their depths, radius, the flame's length]; `out`: where a
     man stands outside each deck's hatch and what the next one is moved by; `gone`: where a body leaves her (null for a deck with no hatch in the bow);
     `nose`: the point furthest ahead; `pad`: how much wider than others' her shield is, if it is; `rise`: px of the screen she stands higher than Bastet would, on our side and on theirs: a deck more needs the room; `left`:
     how much further left theirs stands: the longest of them; `still`: it stands on the ground, and stays there beaten; `zoom`: the scene is drawn that much smaller while she is in it. */
  const HULLS = {
    scout: { art: '', house: 'terra', ring: 0, decks: [[128, 278, 323, 473, 623, 773], [128, 278, 323, 473]], lift: 278, socks: [398, 548, 698], gun: 698,
      drives: [24, [102.8, 215.8], [34, -34], 18.6, 168], nose: [900, 94, -8], mid: 560, body: [170, 640],
      out: [[916, 116, 4, 14, 5, -9], [566, 268, -6, 19, 0, -9]], gone: [[905, 120, 0], [545, 246, -4]],
      scars: [[690, 262, 1], [330, 294, .8], [826, 74, .9], [492, 214, .7], [230, 34, .8], [180, 296, .8], [792, 254, .9], [604, 50, .7], [806, 142, .8], [440, 296, .7]] },
    enemy_raider: { art: 'raider_', house: 'phoenix', decks: [[128, 278, 323, 473, 623], [128, 278, 323, 473, 623]], lift: 278, socks: [398, 548], gun: 548,
      drives: [14, [108, 220], [-5], 34, 190], nose: [726, 107, -5], mid: 400, body: [130, 520],
      out: [[748, 150, -4, 22, 4, -9], [748, 258, -4, 22, 4, -9]], gone: [[728, 124, -4], [728, 234, -4]],
      scars: [[668, 262, 1], [300, 294, .8], [650, 74, .9], [440, 50, .7], [230, 34, .8], [180, 296, .8], [664, 170, .9], [560, 52, .7], [112, 150, .8], [440, 296, .7]] },
    enemy_ra: { art: 'ra_', house: 'aquarius', decks: [[128, 278, 323, 473, 623], [128, 278, 323], [128, 278, 323, 473, 623]], lift: 278, socks: [398, 548], gun: 548, rise: [50, 14],
      drives: [17, [107, 219, 331], [-5], 33, 180], nose: [727, 108, -5], mid: 400, body: [130, 520],
      out: [[754, 142, -4, 22, 4, -9], null, [754, 352, -4, 22, 4, -9]], gone: [[732, 124, -4], null, [732, 334, -4]],
      scars: [[668, 384, 1], [300, 392, .8], [660, 74, .9], [440, 172, .7], [230, 34, .8], [180, 392, .8], [664, 280, .9], [560, 262, .7], [108, 270, .8], [440, 386, .7]] },
    /* update404: Pegasus's two, Anubis's big sister, and the two ships in one */
    enemy_frigate: { art: 'set_', house: 'pegasus', decks: [[128, 278, 323, 473, 623], [128, 278, 323, 473, 623]], lift: 278, socks: [398, 548], gun: 548,
      drives: [13, [108, 222], [-5], 34, 180], nose: [744, 110, -5], mid: 400, body: [130, 520],
      out: [[766, 146, -4, 22, 4, -9], [766, 262, -4, 22, 4, -9]], gone: [[744, 124, -4], [744, 246, -4]],
      scars: [[668, 262, 1], [300, 294, .8], [650, 74, .9], [440, 50, .7], [230, 34, .8], [180, 296, .8], [646, 120, .9], [560, 52, .7], [112, 150, .8], [440, 296, .7]] },
    enemy_gunship: { art: 'sobek_', house: 'phoenix', decks: [[128, 278, 323, 473, 623, 773], [128, 278, 323, 473, 623]], lift: 278, socks: [398, 548, 698], gun: 698,
      drives: [14, [108, 220], [-5], 34, 190], nose: [882, 104, -5], mid: 480, body: [130, 640],
      out: [[900, 150, -4, 22, 4, -9], [726, 246, -6, 19, 0, -9]], gone: [[880, 124, -4], [704, 230, -4]],
      scars: [[668, 292, 1], [300, 294, .8], [800, 74, .9], [440, 50, .7], [230, 34, .8], [180, 296, .8], [760, 160, .9], [560, 52, .7], [112, 150, .8], [440, 296, .7]] },
    enemy_hathor: { art: 'hathor_', house: 'pegasus', decks: [[128, 278, 428, 473, 623, 773], [128, 278, 428, 473]], lift: 428, socks: [548, 698], gun: 698,
      drives: [13, [108, 222], [-5], 34, 180], nose: [902, 112, -5], mid: 520, body: [130, 670],
      out: [[924, 146, -4, 22, 4, -9], null], gone: [[902, 124, -4], null],
      scars: [[620, 288, 1], [300, 294, .8], [810, 80, .9], [440, 50, .7], [230, 34, .8], [180, 296, .8], [560, 172, .9], [700, 52, .7], [112, 150, .8], [440, 290, .7]] },
    enemy_nephthys: { art: 'nephthys_', house: 'aquarius', decks: [[128, 278, 428, 473, 623, 773], [428, 473], [128, 278, 428, 473, 623, 773]], lift: 428, socks: [353, 548, 698], gun: 698, rise: [50, 14],
      drives: [17, [109, 325], [-5], 33, 180], nose: [877, 108, -5], mid: 450, body: [130, 640],
      out: [[904, 142, -4, 22, 4, -9], null, [904, 352, -4, 22, 4, -9]], gone: [[882, 124, -4], null, [882, 334, -4]],
      scars: [[820, 360, 1], [300, 392, .8], [810, 84, .9], [440, 172, .7], [230, 34, .8], [180, 392, .8], [800, 282, .9], [600, 264, .7], [108, 312, .8], [560, 386, .7]] },
    /* update406: Terra's two; their decks stand in steps, and so do their drives */
    enemy_khnum: { art: 'khnum_', house: 'terra', decks: [[428, 473, 623, 773], [278, 428, 473, 623], [128, 278, 428, 473]], lift: 428, socks: [548, 698], gun: 698, rise: [50, -18],
      drives: [[324, 174, 24], [103, 208, 316], [29, -39], 18.6, 168], nose: [888, 94, -5], mid: 450, body: [130, 640],
      out: [[912, 142, -4, 22, 4, -9], [716, 268, -6, 19, 0, -9], null], gone: [[890, 124, -4], [695, 246, -4], null],
      scars: [[560, 172, 1], [220, 392, .8], [800, 84, .9], [340, 280, .7], [690, 50, .8], [410, 392, .8], [600, 280, .9], [450, 52, .7], [180, 262, .8], [540, 386, .7]] },
    enemy_montu: { art: 'montu_', house: 'terra', decks: [[278, 428, 473, 623, 773], [128, 278, 428, 473, 623]], lift: 428, socks: [548, 698], gun: 698, rise: [0, -14],
      drives: [[112, 24], [103, 214], [29, -39], 18.6, 168], nose: [888, 94, -5], mid: 480, body: [130, 640],
      out: [[912, 142, -4, 22, 4, -9], [716, 268, -6, 19, 0, -9]], gone: [[890, 124, -4], [695, 246, -4]],
      scars: [[640, 292, 1], [300, 294, .8], [800, 84, .9], [450, 52, .7], [220, 48, .8], [180, 296, .8], [690, 172, .9], [600, 52, .7], [200, 156, .8], [440, 296, .7]] },
    /* update407: the carriers. A hangar is two bays in one: no wall in its middle */
    enemy_geb: { art: 'geb_', house: 'terra', decks: [[278, 428, 473, 623, 773], [128, 278, 428, 473, 623, 773], [128, 428, 473, 623]], lift: 428, socks: [548, 698], gun: 698, rise: [50, -18],
      drives: [[174, 24, 24], [103, 208, 316], [29, -39], 18.6, 168], nose: [882, 104, -5], mid: 450, body: [130, 640],
      out: [[902, 142, -4, 22, 4, -9], [902, 250, -4, 22, 4, -9], [716, 373, -6, 19, 0, -9]], gone: [[882, 124, -4], [882, 232, -4], [695, 351, -4]],
      scars: [[560, 172, 1], [220, 392, .8], [790, 90, .9], [340, 280, .7], [690, 50, .8], [410, 392, .8], [600, 280, .9], [450, 52, .7], [180, 262, .8], [540, 386, .7]] },
    enemy_tefnut: { own: { rooms: 10, art: 'tefnutb_', decks: [[278, 428, 473, 623, 773], [128, 278, 428, 473, 623, 773], [128, 428, 473, 623, 773]] }, art: 'tefnut_', house: 'pegasus', decks: [[278, 428, 473, 623, 773], [128, 278, 428, 473, 623, 773], [128, 428, 473, 773]], lift: 428, socks: [548, 698], gun: 698, rise: [50, -18],
      drives: [13, [213, 327], [-5], 34, 180], nose: [894, 110, -5], mid: 450, body: [130, 640],
      out: [[916, 146, -4, 22, 4, -9], [846, 250, -4, 22, 4, -9], [908, 356, -4, 22, 4, -9]], gone: [[894, 124, -4], [812, 230, -4], [886, 336, -4]],
      scars: [[560, 172, 1], [220, 392, .8], [790, 90, .9], [340, 280, .7], [690, 50, .8], [410, 392, .8], [600, 280, .9], [450, 52, .7], [180, 262, .8], [640, 386, .7]] },
    enemy_sopdet: { art: 'sopdet_', house: 'phoenix', decks: [[128, 278, 323, 473, 623, 773, 923], [128, 278, 323, 623, 923]], lift: 278, socks: [398, 548, 698, 848], gun: 848, rise: [0, -10], left: 34, zoom: 0.94,
      drives: [14, [108, 220], [-5], 34, 190], nose: [987, 107, -5], mid: 540, body: [130, 800],
      out: [[1007, 150, -4, 22, 4, -9], [1007, 258, -4, 22, 4, -9]], gone: [[987, 124, -4], [987, 234, -4]],
      scars: [[668, 292, 1], [300, 294, .8], [900, 74, .9], [440, 50, .7], [230, 34, .8], [180, 296, .8], [860, 172, .9], [560, 52, .7], [112, 150, .8], [740, 296, .7]] },
    /* and whatever else a yard sells (update407): with them nearly every hull you can own has her model — not Horus (two lifts), nor Tefnut as Pegasus sells her (other rooms) */
    hauler: { art: 'hapi_', house: 'terra', decks: [[128, 278, 323, 473, 623, 773], [128, 278, 323, 473, 623, 773]], lift: 278, socks: [398, 548, 698], gun: 698,
      drives: [24, [103, 214], [29, -39], 18.6, 168], nose: [884, 104, -5], mid: 520, body: [130, 640],
      out: [[904, 142, -4, 22, 4, -9], [904, 250, -4, 22, 4, -9]], gone: [[884, 124, -4], [884, 232, -4]],
      scars: [[690, 262, 1], [330, 294, .8], [800, 84, .9], [492, 172, .7], [230, 34, .8], [180, 296, .8], [790, 230, .9], [604, 50, .7], [560, 262, .8], [440, 296, .7]] },
    customs_cruiser: { art: 'maat_', house: 'terra', decks: [[128, 278, 428, 473, 623, 773], [278, 428, 473, 623], [128, 278, 428, 473, 623]], lift: 428, socks: [353, 548, 698], gun: 698, rise: [50, -18],
      drives: [24, [103, 316], [29, -39], 18.6, 168], nose: [888, 94, -5], mid: 450, body: [130, 640],
      out: [[912, 142, -4, 22, 4, -9], [716, 268, -6, 19, 0, -9], [716, 373, -6, 19, 0, -9]], gone: [[890, 124, -4], [695, 246, -4], [695, 351, -4]],
      scars: [[560, 172, 1], [220, 392, .8], [800, 84, .9], [340, 280, .7], [690, 50, .8], [410, 392, .8], [600, 280, .9], [300, 52, .7], [180, 280, .8], [540, 386, .7]] },
    thoth: { art: 'thoth_', house: 'aquarius', decks: [[278, 428, 473, 623, 773], [128, 278, 428, 473], [278, 428, 473, 623, 773]], lift: 428, socks: [548, 698], gun: 698, rise: [50, -18],
      drives: [167, [103, 331], [-5], 33, 180], nose: [877, 108, -5], mid: 450, body: [130, 640],
      out: [[904, 142, -4, 22, 4, -9], null, [904, 352, -4, 22, 4, -9]], gone: [[882, 124, -4], null, [882, 334, -4]],
      scars: [[820, 360, 1], [300, 262, .8], [810, 84, .9], [440, 172, .7], [360, 34, .8], [330, 392, .8], [800, 282, .9], [600, 264, .7], [170, 250, .8], [560, 386, .7]] },
    isis: { art: 'isis_', house: 'pegasus', decks: [[128, 278, 428, 473, 623, 773], [278, 428, 473, 623], [128, 278, 428, 473, 623, 773]], lift: 428, socks: [548, 698], gun: 698, rise: [50, -18],
      drives: [13, [108, 322], [-5], 34, 180], nose: [902, 112, -5], mid: 450, body: [130, 640],
      out: [[924, 146, -4, 22, 4, -9], [716, 268, -6, 19, 0, -9], [908, 356, -4, 22, 4, -9]], gone: [[902, 124, -4], [695, 246, -4], [886, 336, -4]],
      scars: [[560, 172, 1], [220, 392, .8], [790, 90, .9], [340, 280, .7], [690, 50, .8], [410, 392, .8], [600, 280, .9], [450, 52, .7], [180, 280, .8], [720, 386, .7]] },
    osiris: { art: 'osiris_', house: 'phoenix', decks: [[128, 278, 428, 473, 623, 773], [128, 278, 428, 473], [128, 278, 428, 473, 623, 773]], lift: 428, socks: [353, 548, 698], gun: 698, rise: [50, -18],
      drives: [14, [108, 215, 322], [-5], 34, 190], nose: [868, 107, -5], mid: 450, body: [130, 640],
      out: [[890, 150, -4, 22, 4, -9], null, [890, 366, -4, 22, 4, -9]], gone: [[868, 124, -4], null, [868, 340, -4]],
      scars: [[820, 360, 1], [300, 392, .8], [800, 84, .9], [440, 172, .7], [230, 34, .8], [180, 392, .8], [790, 290, .9], [600, 264, .7], [112, 260, .8], [560, 386, .7]] },
    frigate: { art: 'horus_', house: 'aquarius', decks: [[128, 278, 323, 473, 518, 668], [128, 278, 323, 473, 518, 668], [128, 278, 323, 473, 518, 668]], lift: 278, lifts: [278, 473], socks: [398, 593], gun: 593, rise: [50, 14],
      drives: [17, [107, 219, 331], [-5], 33, 180], nose: [768, 223, -5], mid: 420, body: [130, 560],
      out: [[784, 142, -4, 22, 4, -9], [799, 247, -4, 22, 4, -9], [789, 352, -4, 22, 4, -9]], gone: [[762, 124, -4], [777, 229, -4], [767, 334, -4]],
      scars: [[704, 300, 1], [300, 392, .8], [716, 110, .9], [440, 386, .7], [230, 34, .8], [180, 392, .8], [704, 200, .9], [300, 166, .7], [108, 270, .8], [560, 392, .7]] },
    /* …and what stands on the ground (update407): Sekhmet the bunker, Ptah the digger turned war machine. They face us, so their bays run the other way round; their way out is
       behind them, on a landing. No drives; beaten, they stay where they stand (`still`) */
    bunker_small: { art: 'sekhmet_', house: 'terra', decks: [[128, 278, 428, 473, 623], [128, 278, 428, 473, 623]], lift: 428, socks: [203, 353, 548], gun: 548, still: true, rise: [0, 0],
      drives: [128, [], [], 0, 0], nose: [866, 340, -50], mid: 376, body: [0, 740],
      out: [[668, 142, -14, 15, 0, -8], [680, 247, -14, 24, 0, -8]], gone: [[690, 128, -10], [724, 236, -10]],
      scars: [[78, 208, 1], [330, 318, .9], [692, 130, .8], [590, 290, .7], [180, 286, .8], [762, 320, 1], [-46, 326, .9], [420, 44, .8], [500, 320, .8], [112, 96, .7]] },
    enemy_mech: { art: 'ptah_', house: 'terra', decks: [[278, 428, 473, 623], [128, 278, 428, 473, 623]], lift: 428, socks: [353], gun: 353, still: true, rise: [0, 0],
      drives: [128, [], [], 0, 0], nose: [740, 210, 20], mid: 440, body: [90, 560],
      out: [[666, 142, -28, 15, 0, -6], [666, 247, -28, 15, 0, -6]], gone: [[704, 128, -26], [704, 234, -26]],
      scars: [[180, 126, .9], [330, 286, .8], [600, 290, .8], [266, 90, .8], [500, 302, .9], [112, 210, .8], [420, 44, .7], [240, 302, .8], [570, 48, .7], [420, 288, .8]] },
    /* …and the tower at the end of the long contract (update408): five decks, a sixth bay out over the plain, a snake of armour round her. `zoom`: how far the eye stands back for her */
    boss_station: { art: 'apophis_', house: 'phoenix', decks: [[128, 278, 323, 473, 623], ...[1, 2, 3, 4].map(() => [128, 278, 323, 473])], lift: 278, socks: [203, 398, 548], gun: 548, still: true, rise: [16, 22], left: -60, zoom: 0.84,
      drives: [128, [], [], 0, 0], nose: [716, 640, -60], mid: 300, body: [40, 620],
      out: [[668, 142, -14, 15, 0, -8], ...[1, 2, 3, 4].map(k => [510, 142 + k * 105, -14, 20, 0, -8])], gone: [[700, 128, -10], ...[1, 2, 3, 4].map(k => [552, 128 + k * 105, -10])],
      scars: [[90, 420, 1], [220, 600, .9], [420, 602, .8], [632, 300, .9], [60, 230, .8], [430, 46, .8], [640, 500, 1], [120, 300, .7], [300, 44, .7], [40, 560, .9]] },
  };
  /** The left walls of her lifts' bays, and the one nearest to `px` of hers. */
  const lifts = (ship) => H(ship).lifts ?? [H(ship).lift], liftBy = (ship, px) => lifts(ship).reduce((a, b) => (Math.abs(b + 22 - px) < Math.abs(a + 22 - px) ? b : a));
  /** The x of her hindmost drive. */
  const stern = (ship) => Math.min(...[H(ship).drives[0]].flat());
  const has = (ship) => !!ship && !!HULLS[ship.layoutKey];
  /** What is written of her; `own`: a hull the yard sells rebuilt inside, by her number of rooms, has pictures and walls of her own (update407: Tefnut). */
  const H = (ship) => { const h = HULLS[ship?.layoutKey] ?? HULLS.scout; return h.own && ship.rooms?.length === h.own.rooms ? (h._own ??= { ...h, ...h.own }) : h; };
  const decks = (ship) => H(ship).decks, bowOf = (ship, k) => decks(ship)[k][decks(ship)[k].length - 1];
  /** How near she may come when we are the faster, in the world's px: any closer and her drives stand in our bow (update401). */
  const CLOSE = -12;
  /** How far ahead of us theirs may draw, in the world's px: her nose stays on the screen (update400: at the side view's 70 it was cut off). */
  const stay = (ship) => Math.max(0, Math.min(typeof CHASE !== 'undefined' ? CHASE.STAY_GAP : 70, (1268 - (at3(M3(...H(ship).nose)).x + FAR.x - (H(ship).left ?? 0))) / MX.a));
  /* THE FIGHT'S OWN CLOCK (update399): one step a frame, both ships alike, and none at all while the game is paused. It was read off the wall
     clock ship by ship: the second one drawn got the moment since the first, a hundredth of a frame, and her people crept after themselves. */
  let _T = 0, _dt = 0, _real = null;
  function tick(hold = false, r = performance.now() / 1000) { const d = _real == null ? 0 : Math.max(0, Math.min(0.05, r - _real)); _real = r; _dt = hold ? 0 : d; _T += _dt; return _dt; }
  let _on = trial, _ready = false, _coming = null;
  const on = () => _on && _ready;
  /** `fn` with the view off: a picture from the side in the middle of a 3D fight — the jump that led to it (update403). */
  function aside(fn) { const was = _on; _on = false; try { return fn(); } finally { _on = was; } }
  /** …and with it on, whatever is on the screen: she stands in her hangar in 3D, her people walk about the base (update407, js/isobase.js). */
  function ashore(fn) { const was = _on; _on = true; try { return fn(); } finally { _on = was; } }
  /** Has this module its block in her house's own sheet? */
  const block = (ship, type) => !!META?.house[H(ship).house]?.at[type];
  /** Does her model have a bay for every room of hers, and a machine for every module (her house's sheet)? A hull rebuilt with other rooms has not. */
  const fits = (ship) => has(ship) && !!META?.at[H(ship).art + 'open'] && ship.rooms.every(r => { const E = decks(ship)[roomDeck(ship, r)], x = pxOf(ship, r.x), i = E.findIndex(e => Math.abs(e - x) < 4); return i >= 0 && Math.abs((E[i + 1] ?? 0) - E[i] - r.w * 1.5) < 6 && (r.system?.type !== 'hangar' || r.w > 150) && (!r.system || block(ship, r.system.type)); });      // …and a hangar takes two bays
  /** Where the corner of a hull's room box stands in the world. */
  const station = (isPlayer, key) => { const p = isPlayer ? HOME : FOE, r = HULLS[key]?.rise?.[isPlayer ? 0 : 1] ?? 0, l = isPlayer ? 0 : HULLS[key]?.left ?? 0; return { x: p.x - l / MX.a, y: p.y - r / MX.d }; };

  /* ── the pictures ── */
  const IMG = {}; let META = null;
  /** Which version's pictures: on every file's address, so that no browser lays an old picture among new ones (update409: they are all from another angle now). */
  const VER = () => (typeof GAME_VERSION !== 'undefined' ? `?v=${GAME_VERSION}` : '');
  const pic = (n) => new Promise((ok) => { const i = new Image(); i.onload = () => { IMG[n] = i; ok(true); }; i.onerror = () => ok(false); i.src = META.sheet[n] ?? `art/iso_${n}.webp${VER()}`; });
  /** What the robots carry and the bay's drones: pictures of their own beside the sheets the game paints. */
  const TRADES = ['repair', 'operator', 'combat'], botsOf = () => Object.keys(META.sheet ?? {}).filter(k => /^b_[a-z]+$/.test(k)).map(k => k.slice(2)), extras = () => [...(META.cars ? ['lift'] : []), ...(META.scrap ? ['blast', ...Object.keys(META.scrap).map(h => 'scrap_' + h)] : []), ...(META.props ? ['props'] : []), ...Object.keys(META.guns ?? {}).map(h => 'guns_' + h), ...Object.keys(META.house).filter(h => META.house[h].at.hangar).map(h => 'fighter_' + h), ...(botsOf().length ? ['drone', ...botsOf().flatMap(m => TRADES.map(k => `bot_${m}_${k}`))] : [])];
  const load = () => (_ready ? Promise.resolve(true) : _coming ??= _fetch().catch(() => { _on = false; return false; }).finally(() => { _coming = null; }));      // asked for twice, fetched once (update403)
  async function _fetch() {
    if (!window.IsoData) await new Promise((ok) => { const e = document.createElement('script'); e.src = 'js/isodata.js' + VER(); e.onload = e.onerror = ok; document.head.appendChild(e); });
    META = window.IsoData ?? null; if (!META) { _on = false; return false; }
    const r = await Promise.all(['ground', 'vermin', 'cat', 'cat_mask', ...extras(), ...Object.values(META.house).map(q => q.sheet), ...Object.keys(META.at), ...Object.keys(META.sheet ?? {})].map(pic));
    _ready = r.every(Boolean); if (!_ready) _on = false; return _ready;
  }

  /* ── drawing on a hull ── */
  const P = (ship, px, py, d = D0) => { const b = ship.roomBounds(), s = toS(b.x, b.y), q = at3(M3(px, py, d)); return { x: q.x - S0.x + s.x, y: q.y - S0.y + s.y }; };
  const pxOf = (ship, x) => OX + (x - ship.roomBounds().x) * 1.5, pyOf = (ship, y) => OY + (y - ship.roomBounds().y) * 1.5;
  /** The deck a height of her side picture lies on: 0 the upper one. */
  const deckAt = (ship, py) => Math.max(0, Math.min(decks(ship).length - 1, Math.floor((py - 60) / 105)));
  const roomDeck = (ship, r) => deckAt(ship, pyOf(ship, r.y) + 20);
  /** Her own picture `n`, and where it lies in the frame. */
  const own = (ship, n) => ship._isoDress?.[n] ?? IMG[H(ship).art + n], ownAt = (ship, n) => META.at[H(ship).art + n.replace(/dark$/, '')] ?? META.at[H(ship).art + n];
  /** A layer of hers, `dx`, `dy` further on the screen. */
  function layer(c, ship, n, dx = 0, dy = 0, i = own(ship, n)) {
    const m = ownAt(ship, n); if (!i) return;
    const b = ship.roomBounds(), s = toS(b.x, b.y), o = at3(LAYER), x = o.x - S0.x + s.x - m.cx / FHD + m.x / FHD, y = o.y - S0.y + s.y - m.cy / FHD + m.y / FHD;
    c.drawImage(i, x + dx, y + dy, m.w / FHD, m.h / FHD);
  }
  /** A picture that belongs to a bay (`q`: rx, ry from its corner, w, h, all in the layers' pixels) on the screen, to the pixel where `dress` lays the still ones. */
  function lay(c, ship, x, yt, S, sx, sy, q, dx = 0, dy = 0) { const O = ownAt(ship, 'open'), b = ship.roomBounds(), s = toS(b.x, b.y), o = at3(LAYER), f = _fp(x, yt, 0, O); c.drawImage(S, sx, sy, q.w, q.h, o.x - S0.x + s.x + (Math.round(f.x + q.rx) - O.cx) / FHD + dx, o.y - S0.y + s.y + (Math.round(f.y + q.ry) - O.cy) / FHD + dy, q.w / FHD, q.h / FHD); }
  /** What turns on her outside (update407: the bucket wheel of Ptah): one tooth's step in five pictures, over and over; `t` null: it stands. */
  function wheel(c, ship, t) {
    const n = H(ship).art + 'wheel', i = IMG[n], m = META.at[n]; if (!i || !m) return; const b = ship.roomBounds(), s = toS(b.x, b.y), o = at3(LAYER), k = t == null ? 0 : Math.floor(t * 11) % m.n;
    c.drawImage(i, k * m.w, 0, m.w, m.h, o.x - S0.x + s.x - m.cx / FHD + m.x / FHD, o.y - S0.y + s.y - m.cy / FHD + m.y / FHD, m.w / FHD, m.h / FHD);
  }
  /** The part of a layer inside a box of her side picture (px, py, depth): the walls are drawn again one by one. */
  function piece(c, ship, n, x0, x1, y0, y1, d0, d1, i = own(ship, n)) {
    const m = ownAt(ship, n); if (!i) return; const o = at3(LAYER); let a = 1e9, b = 1e9, A = -1e9, B = -1e9;
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const d of [d0, d1]) { const q = at3(M3(x, y, d)), X = (q.x - o.x) * FHD + m.cx - m.x, Y = (q.y - o.y) * FHD + m.cy - m.y; a = Math.min(a, X); A = Math.max(A, X); b = Math.min(b, Y); B = Math.max(B, Y); }
    a = Math.max(0, Math.floor(a)); b = Math.max(0, Math.floor(b)); A = Math.min(m.w, Math.ceil(A)); B = Math.min(m.h, Math.ceil(B)); if (A <= a || B <= b) return;
    const r = ship.roomBounds(), s = toS(r.x, r.y); c.drawImage(i, a, b, A - a, B - b, o.x - S0.x + s.x + (m.x - m.cx + a) / FHD, o.y - S0.y + s.y + (m.y - m.cy + b) / FHD, (A - a) / FHD, (B - b) / FHD);
  }
  /* ── HER INSIDES, BUILT OF BLOCKS (update400) ── her bays are empty on the hull's picture; a module is a picture of its own (art/iso_mods.webp,
     tools/blender/iso_parts.py), cut out of its bay with the light it throws, and lies in whatever bay of whatever ship it stands in; every house builds
     its bays its own way, so it has a sheet of its own (update401: Phoenix's, art/iso_mods_phoenix.webp). She is put
     together once — again only when a module comes or goes — lit and without power, and every layer drawn over her people is cut from that. */
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const _fp = (() => { const o = [right(LAYER), up(LAYER)]; return (px, py, d, f) => { const p = M3(px, py, d); return { x: f.cx + (right(p) - o[0]) * PX, y: f.cy - (up(p) - o[1]) * PX }; }; })();      // a point of hers in the frame `f` of her layers
  /** Picture `src` (it lies at `at`) as far as mask `n` reaches. */
  function masked(n, src, at) { const m = META.at[n], k = canvas(m.w, m.h), g = k.getContext('2d'); g.drawImage(IMG[n], 0, 0); g.globalCompositeOperation = 'source-in'; g.drawImage(src, at.x - m.x, at.y - m.y); return k; }
  const mods = (ship) => META.house[H(ship).house], kindOf = (ship, r) => (r.system && mods(ship).at[r.system.type] ? r.system.type : 'hold');
  function dress(ship) {
    const own_ = H(ship).art, U = mods(ship), DK = decks(ship), kinds = DK.map((E, k) => E.slice(0, -1).map(x => { const r = bay(ship, x, 60 + k * 105); return r ? kindOf(ship, r) : null; })), key = kinds.join(); if (ship._isoDress?.key === key) return ship._isoDress;
    const D = { key };
    for (const L of ['open', 'dark']) {
      const O = META.at[own_ + 'open'], m = META.at[own_ + L], k = canvas(O.w, O.h), g = k.getContext('2d'), S = IMG[U.sheet], dy = L === 'dark' ? U.h : 0; g.drawImage(IMG[own_ + L], m.x - O.x, m.y - O.y);
      const W = { wall: masked(own_ + 'wall', IMG[own_ + L], m), near: masked(own_ + 'near', IMG[own_ + L], m) };
      const over = (n, x0, x1, yt, d0, d1) => { const q = META.at[own_ + n]; let a = 1e9, b = 1e9, A = -1e9, B = -1e9; for (const x of [x0, x1]) for (const y of [yt - 2, yt + 86]) for (const d of [d0, d1]) { const p = _fp(x, y, d, q); a = Math.min(a, p.x - q.x); A = Math.max(A, p.x - q.x); b = Math.min(b, p.y - q.y); B = Math.max(B, p.y - q.y); } a = Math.max(0, Math.floor(a)); b = Math.max(0, Math.floor(b)); A = Math.min(q.w, Math.ceil(A)); B = Math.min(q.h, Math.ceil(B)); if (A > a && B > b) g.drawImage(W[n], a, b, A - a, B - b, q.x + a - O.x, q.y + b - O.y, A - a, B - b); };
      kinds.forEach((K, k_) => { const E = DK[k_], yt = 60 + k_ * 105; for (let i = K.length - 1; i >= 0; i--) { const q = K[i] && U.at[K[i]]; if (q) { const o = _fp(E[i], yt, 0, O); g.drawImage(S, q.sx, dy, q.w, q.h, Math.round(o.x + q.rx) - O.x, Math.round(o.y + q.ry) - O.y, q.w, q.h); over('near', E[i + 1] - 14, E[i + 1] + 5, yt, -49, 9.2); } over('wall', E[i] - 14, E[i] + 5, yt, -49, B1 + 2); } });
      const end = L === 'dark' ? 'dark' : ''; D[L] = k; for (const n of ['walls', 'wall', 'bars', 'slab']) D[n + end] = masked(own_ + n, k, O);
    }
    return ship._isoDress = D;
  }
  /** A layer in one colour: what lies over a wall or a door of a room in trouble reaches exactly as far as the wall or the door. */
  const _flat = new Map();
  function solid(ship, n_, col) { const n = H(ship).art + n_, key = n + col; if (_flat.has(key)) return _flat.get(key); const i = IMG[n]; if (!i) return null; const k = canvas(i.width, i.height), g = k.getContext('2d'); g.drawImage(i, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, k.width, k.height); _flat.set(key, k); return k; }
  const RED = 'rgb(255,40,60)', NIGHT = 'rgb(9,11,19)';
  /** Things written in the ship's own side view, on the plane at depth `d`. */
  function plane(c, d, fn, dy = 0) { c.save(); c.transform(MX.a, MX.b, 0, MX.d, MX.e + DEP.x * (d - D0), MX.f + DEP.y * (d - D0) + dy * MX.d); try { _straight(c, fn); } finally { c.restore(); } }
  const flat = (c, fn) => (typeof Lens !== 'undefined' && Lens.depth ? Lens.flat(c, fn) : fn());

  /* PICTURES AND WORDS STAND UP. A thing drawn in the world's own pixels leans with her side; a flame, a spark, a number must
     not. While the world is being drawn, drawImage and the words straighten themselves about their own middle. */
  let _depth = 0;
  /** The three ways of writing on the pen `c`, to be put back as they were: its own, if somebody had lent it others already (update407). */
  const HANDS = ['drawImage', 'fillText', 'strokeText'], held = (c) => HANDS.map(k => (Object.prototype.hasOwnProperty.call(c, k) ? c[k] : null)), back = (c, was) => HANDS.forEach((k, i) => { if (was[i]) c[k] = was[i]; else delete c[k]; });
  function _straight(c, fn) {
    if (_depth || !c.getTransform || !c.setTransform || typeof DOMMatrix === 'undefined') return fn();
    _depth = 1; const was = held(c), img = c.drawImage, fT = c.fillText, sT = c.strokeText;
    const stand = (mx, my, go) => {
      const t = c.getTransform(); if (Math.abs(t.c) > 0.02 * Math.abs(t.d) || Math.abs(t.b) < 0.02 * Math.abs(t.a)) return go();
      const X = t.a * mx + t.c * my + t.e, Y = t.b * mx + t.d * my + t.f, k = Math.abs(t.d); c.setTransform(Math.sign(t.a) * k, 0, 0, t.d, X - Math.sign(t.a) * k * mx, Y - t.d * my); try { go(); } finally { c.setTransform(t); }
    };
    c.drawImage = function (i, ...a) { const [x, y, w, h] = a.length >= 8 ? a.slice(4) : a.length >= 4 ? a : [a[0], a[1], i.width, i.height]; stand(x + w / 2, y + h / 2, () => img.call(c, i, ...a)); };
    c.fillText = function (s, x, y, ...r) { stand(x, y, () => fT.call(c, s, x, y, ...r)); };
    c.strokeText = function (s, x, y, ...r) { stand(x, y, () => sT.call(c, s, x, y, ...r)); };
    try { return fn(); } finally { back(c, was); _depth = 0; }
  }
  /** The world between Lens.begin and Lens.end: everything stands up for as long as it is drawn. */
  let _undo = null, _lent = [];
  function worldOpen(c) { if (!c.getTransform || _undo) return; let go; _straight(c, () => { go = { i: c.drawImage, f: c.fillText, s: c.strokeText }; }); if (!go || go.i === CanvasRenderingContext2D.prototype.drawImage) return; _undo = c; _lent = held(c); Object.assign(c, { drawImage: go.i, fillText: go.f, strokeText: go.s }); _depth = 1; }
  function worldShut(c) { if (!_undo) return; back(c, _lent); _undo = null; _depth = 0; }

  /* ── the Moon ── it runs by under them (jj: „musi wyglądać, że podłoże się przesuwa"), and dust over it, quicker */
  const DUST = Array.from({ length: 34 }, (_, i) => ({ a: (i * 397) % 1600, y: (i * 233) % 1040 - 60, l: 26 + (i * 71) % 60, k: 1.5 + ((i * 53) % 10) / 9, w: 0.7 + ((i * 37) % 10) / 12 }));
  let _run = { s: null, t: 0, v: 0 };
  /* EVERY SECTOR ITS OWN MOON (update407), as on the chart and in the ordinary fight (MapTerrain.TINTS): grey in the first, warm dust in the second, dark and
     rusty in the third; what lies on it is coloured with it. */
  const SOIL = { 2: 'rgb(250,236,214)', 3: 'rgb(222,195,186)' }, soil = () => SOIL[Math.min(3, Math.max(1, (typeof Save !== 'undefined' ? Save.getRun?.()?.sector : 1) | 0))] ?? null;
  /* WHAT LIES ON IT (update407, jj 30.12 18:17: „ogolnie wiecej detali i lepsza grafika"): basalt, wrecks, an old lander, somebody's dome with the light on
     (tools/blender/iso_props.py). One every STEP pixels of her course; which it is and how far out it lies comes of its number, so it is the same thing all the
     way across the screen. LANES: where its foot stands at the middle of the picture (Full HD). No keel is over any of them: behind both hulls, and so far
     that nothing seems to stand on our roof among the guns; between the two; where she flies alone, this side of her; under a bunker's
     walls (`siege`) behind only. What is TALL keeps
     behind: nearer than a hull it would stand before her side. */
  const LANES = { two: [110, 165, 215, 262, 880], one: [165, 250, 335, 1015, 1075], siege: [110, 165, 215, 262, 300] }, STEP = 1150, TALL = 190,
    WILD = ['bazalt', 'glazy', 'wrak', 'glazy', 'bazalt'],            // stone and, now and then, a wreck (update408, jj 31.12: „dużo tych rzeczy na księżycu, jakieś budynki, anteny — po walce słabo to wygląda”)
    LOT = Date.now() % 997;
  const hash = (n) => { let h = Math.imul(n ^ 0x9e37, 0x45d9f3b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ h >>> 13) >>> 0; };
  function strewn(run, how = 'two') {
    const J = META?.props, G = META?.ground; if (!J || !IMG.props) return []; const N = WILD.filter(n => J[n]), L = LANES[how] ?? LANES.two, out = [];
    for (let n = Math.ceil((run - 520) / STEP); n * STEP - run < 1920 + 360; n++) { const h = hash(n + LOT), x = n * STEP - run + h % 150, name = N[(((n + LOT) * 7) % N.length + N.length) % N.length], l = L[(h >>> 9) % L.length], lane = l > 600 && -J[name].ry > TALL ? L[(h >>> 9) % 3] : l; out.push({ n, name, x, y: lane + (960 - x) * G.dy / G.dx, lane }); }
    return out.sort((a, b) => a.lane - b.lane);
  }
  /* The Moon and what lies on it keep their size when the eye stands back (update408): the picture just covers the screen. `RUN_PX`: the ground's own pixels to one of the world. */
  const RUN_PX = PX * 0.015 * cA;
  function props(c, run, how) {
    for (const o of strewn(run, how)) {
      const q = META.props[o.name], X = Math.round(o.x + q.rx) / 1.5, Y = Math.round(o.y + q.ry) / 1.5; if (X > 1280 || X + q.w / 1.5 < 0 || Y > 720 || Y + q.h / 1.5 < 0) continue; c.drawImage(IMG.props, q.sx, q.sy, q.w, q.h, X, Y, q.w / 1.5, q.h / 1.5);
      if ((_T * 0.8 + o.n * 0.37) % 1 < 0.28) for (const [bx, by] of q.blink ?? []) { const x = (o.x + bx) / 1.5, y = (o.y + by) / 1.5, g = c.createRadialGradient(x, y, 0.5, x, y, 13); g.addColorStop(0, 'rgba(255,120,90,0.95)'); g.addColorStop(0.3, 'rgba(255,50,30,0.45)'); g.addColorStop(1, 'rgba(255,40,20,0)'); c.fillStyle = g; c.fillRect(x - 13, y - 13, 26, 26); }      // the lamp on a mast
    }
  }
  function ground(c, scroll, how = 'two') {
    const i = IMG.ground, G = META.ground; if (!i) return;
    const p = ((scroll * RUSH * RUN_PX) % G.dx + G.dx) % G.dx, y = (-G.dy + p * G.dy / G.dx);
    for (const k of [0, 1]) { const X = Math.round(k * G.dx - p), Y = Math.round(y - k * G.dy); c.drawImage(i, (X - (k ? 1.5 : 0)) / 1.5, Y / 1.5, (i.width + (k ? 1.5 : 0)) / 1.5, i.height / 1.5); }
    props(c, scroll * RUSH * RUN_PX, how); const dye = soil(); if (dye) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = dye; c.fillRect(-160, -120, 1600, 960); c.restore(); }
    const t = _T, dt = _dt; if (_run.s != null && dt > 0.004) _run.v += ((scroll - _run.s) / dt - _run.v) * Math.min(1, dt * 4); if (dt > 0.004) { _run.s = scroll; _run.t = t; }
    const v = Math.max(0, Math.min(1.6, _run.v)); if (v < 0.05) return;
    const e = MX.b / MX.a; c.save(); c.lineCap = 'round';
    for (const q of DUST) { const x = 1440 - (((scroll * RUSH * MX.a * q.k + q.a) % 1600) + 1600) % 1600, y0 = q.y + (x - 640) * e, l = q.l * v * q.k; const g = c.createLinearGradient(x, y0, x + l, y0 + l * e); g.addColorStop(0, `rgba(214,218,228,${0.20 * v})`); g.addColorStop(1, 'rgba(214,218,228,0)'); c.strokeStyle = g; c.lineWidth = q.w; c.beginPath(); c.moveTo(x, y0); c.lineTo(x + l, y0 + l * e); c.stroke(); }
    c.restore();
  }

  /** WHAT BURNS LIGHTS THE MOON UNDER IT (update407): where the foot of a light at (x, y) of the world lies on the screen. The ground is as far under each hull as in her
   *  shadow's picture (GROUND, tools/blender/iso_layers.py); between the two it runs from one's to the other's. `far`: 0 on the ground … 0.7 high over it. */
  function pools(...ships) {
    const S = ships.filter(s => s?.roomBounds).map(s => { const b = s.roomBounds(); return { x0: b.x, x1: b.x + b.w, y: b.y + (314 - OY) / 1.5 }; }), A = S[0] ?? { x0: HOME.x, x1: HOME.x, y: HOME.y }, B = S[1] ?? A, wide = Math.max(1, B.x0 - 60 - A.x1);
    return (l) => { const k = Math.max(0, Math.min(1, (l.x - A.x1) / wide)), x = l.x - (l.kind === 'drive' ? 34 : 0), s = toS(x, l.y), h = Math.max(0, (A.y + (B.y - A.y) * k - l.y) * MX.d + 1.5 * cE * K); return { x: s.x + HIGH.x, y: s.y + h + HIGH.y, far: Math.min(0.7, h / 520), flat: sE }; };
  }

  /* ── fire out of her drives ── */
  function flames(c, ship, t, burning) {
    if (!burning) return;
    const k = 1 + 0.6 * (ship._burnGlow ?? 0), [MXS, CY, DD, r, len] = H(ship).drives; c.save(); c.globalCompositeOperation = 'lighter';      // blue whoever built her (jj 17.11)
    for (const d of DD) for (const [i, cy] of CY.entries()) {
      const mx = MXS[i] ?? MXS;
      const fl = 0.86 + 0.10 * Math.sin(t * 31 + cy + d) + 0.05 * Math.sin(t * 53 + d * 2), m = P(ship, mx, cy, d), e = P(ship, mx - len * fl * k, cy, d), rx = r * sA * 0.98, ry = r * cE;
      for (const [s, l, col] of [[1, 1, ['rgba(70,140,255,0.60)', 'rgba(45,100,255,0.34)']], [0.66, 0.72, ['rgba(190,232,255,0.95)', 'rgba(90,170,255,0.30)']]]) {
        const ex = m.x + (e.x - m.x) * l, ey = m.y + (e.y - m.y) * l, g = c.createLinearGradient(m.x, m.y, ex, ey); g.addColorStop(0, col[0]); g.addColorStop(0.5, col[1]); g.addColorStop(1, 'rgba(30,60,255,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(m.x, m.y, rx * s, ry * s, 0, -Math.PI / 2, Math.PI / 2); c.moveTo(m.x, m.y - ry * s); c.quadraticCurveTo(m.x + (ex - m.x) * 0.45, m.y - ry * s * 0.82 + (ey - m.y) * 0.45, ex, ey); c.quadraticCurveTo(m.x + (ex - m.x) * 0.45, m.y + ry * s * 0.82 + (ey - m.y) * 0.45, m.x, m.y + ry * s); c.closePath(); c.fill();
      }
    }
    c.restore();
  }

  /* ── her people ── one model for the man on her deck and for his face in the list (tools/blender/iso_people.py): a grey body and
     the layers over it — hair, beard, glasses, the cyborg's eye, a helmet — painted once in his own colours. What he looks like is
     CrewArt's to say (his seed), as everywhere. */
  const rgb = (v) => (Array.isArray(v) ? v : (() => { const s = String(v ?? '#8899aa').replace('#', ''), n = parseInt(s.length === 3 ? [...s].map(q => q + q).join('') : s, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; })());
  const _px = new Map(), _done = new Map();
  function look(c) {
    const has = typeof CrewArt !== 'undefined' && CrewArt.faceOf, seed = has ? CrewArt.seedOf(c) : 1, F = has ? CrewArt.faceOf(seed, c.race ?? null) : {}, her = has && CrewArt.femaleSeed ? CrewArt.femaleSeed(seed) : false, cy = !!F.cyborg && (Math.abs(seed) % 100) < 45;
    return { suit: rgb(c.suitColor?.() ?? (typeof CORP_DEFS !== 'undefined' ? CORP_DEFS[c.race]?.color : null) ?? '#4db8ff'), skin: rgb(F.skin ?? [214, 160, 124]), hair: rgb(F.hair ?? [70, 48, 34]), eye: rgb(F.eyes ?? [106, 64, 34]), hairdo: F.hairdo ?? 'short', beard: her ? 'none' : F.beard ?? 'none', glasses: cy ? 'none' : F.glasses ?? 'none', cyborg: cy, her,
      mouth: { smile: 'smile', open: 'smile', frown: 'frown' }[F.mouth] ?? 'flat' };
  }
  const helmeted = (c) => !!c._isoHelm;
  function pixels(n) { if (_px.has(n)) return _px.get(n); const i = IMG[n]; if (!i) return null; const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, k.width, k.height); _px.set(n, d); return d; }
  /** A layer in a colour: grey `half` of it becomes the colour itself. `mask`: only where its red (green) is. */
  function tint(n, cols, mask = null) {
    const D = pixels(n); if (!D) return null; const M = mask ? pixels(mask)?.data : null, k = document.createElement('canvas'); k.width = D.width; k.height = D.height; const g = k.getContext('2d'), o = g.createImageData(D.width, D.height), q = o.data, a = D.data;
    for (let i = 0; i < a.length; i += 4) {
      const al = a[i + 3]; if (!al) continue; q[i + 3] = al; const f0 = M ? M[i] / 255 : 1, f1 = M && cols[1] ? M[i + 1] / 255 : 0, z = Math.max(0, 1 - f0 - f1);
      for (let j = 0; j < 3; j++) { const v = a[i + j]; let r = v * z; if (cols[0]) r += Math.min(255, v * cols[0][j] / cols[0].half) * f0; else r += v * f0; if (f1) r += Math.min(255, v * cols[1][j] / cols[1].half) * f1; q[i + j] = r; }
    }
    g.putImageData(o, 0, 0); return k;
  }
  const paintOf = (v, half, up = 1) => Object.assign(v.slice(), { half: half / up });
  /** A thin dark line round all of him, so he stands off the deck. */
  function lined(k) { const out = canvas(k.width, k.height), o = out.getContext('2d'); for (let i = 0; i < 8; i++) o.drawImage(k, Math.cos(i * Math.PI / 4) * 1.15, Math.sin(i * Math.PI / 4) * 1.15); o.globalCompositeOperation = 'source-in'; o.fillStyle = 'rgba(9,8,11,0.92)'; o.fillRect(0, 0, k.width, k.height); o.globalCompositeOperation = 'source-over'; o.drawImage(k, 0, 0); return out; }
  /* ROBOTS (update407, jj 30.12 18:17: „mamy jeszcze … roboty”): a model a maker (tools/blender/iso_robots.py) on the men's own sheet of poses, its plates
     in the colour of whose it is, its visor lit while there is anything in its cell; its trade is a layer over it. */
  const makerOf = (m) => (META.sheet?.['b_' + m.race] ? m.race : META.sheet?.b_aquarius ? 'aquarius' : null);
  function botSheet(m) {
    const w = makerOf(m); if (!w) return null; const off = (m.energy ?? 1) <= 0 || m.down || m.dead, col = rgb(m.isPlayer === false ? (CrewMember.ENEMY_COLOR ?? '#ff2d44') : typeof crewColor === 'function' ? crewColor(m) : '#4db8ff'), key = ['b', w, off, col].join('|'); if (_done.has(key)) return _done.get(key);
    const G = META.crew.greys, n = 'b_' + w, i = tint(n, [paintOf(col.map(v => v * 0.86 + 20), G[n + '_suit']), paintOf(off ? [40, 44, 54] : col.map(v => Math.min(255, v * 0.55 + 135)), G[n + '_visor'])], n + '_mask'); if (!i) return null; const o = lined(i); _done.set(key, o); return o;
  }
  /** The whole man on one sheet (`s`) or his face (`f`), as he is now: bare-headed or in his helmet. */
  function made(kind, c, helm, blink = false) {
    const F = look(c), key = [kind, Number(helm) || 0, blink ? 1 : 0, F.suit, F.skin, F.hair, F.eye, F.hairdo, F.beard, F.glasses, F.cyborg, F.her, F.mouth].join('|'); if (_done.has(key)) return _done.get(key);
    const G = META.crew.greys, b = pixels(kind + '_body'); if (!b) return null; const k = document.createElement('canvas'); k.width = b.width; k.height = b.height; const g = k.getContext('2d'), P = kind + '_', H = (up = 1) => [paintOf(F.hair, G[P + 'hair'], up)], put = (i) => { if (i) g.drawImage(i, 0, 0); };
    put(tint(P + 'body', [paintOf(F.suit, G[P + 'suit']), paintOf(F.skin, G[P + 'skin'])], P + 'mask')); if (kind === 'f') put(tint('f_iris', [paintOf(F.eye, G.f_hair, 1.15)]));
    if (blink && kind === 'f') put(tint('f_blink', [paintOf(F.skin, G.f_skin)])); put(tint(P + 'brows', H())); if (F.her) put(IMG[P + 'lash']); if (kind === 'f') put(IMG['f_mouth_' + F.mouth]);
    if (F.beard !== 'none') put(tint(P + 'beard_' + F.beard, F.beard === 'stubble' ? [paintOf(F.hair.map((v, i) => v * 0.45 + F.skin[i] * 0.55), G[P + 'hair'])] : H()));
    if (!helm && F.hairdo !== 'bald') put(tint(P + 'hair_' + F.hairdo, H())); if (F.cyborg) put(IMG[P + 'cyborg']); if (F.glasses !== 'none') put(IMG[P + 'glasses_' + F.glasses]);
    if (helm) { put(tint(P + 'helmet', [paintOf(F.suit, G[P + 'suit'])], P + 'helmet_mask')); if (helm !== 2) { g.globalAlpha = 0.55; put(IMG[P + 'visor']); g.globalAlpha = 1; } }
    const out = kind === 's' ? lined(k) : k;
    if (_done.size > 90) _done.clear(); _done.set(key, out); return out;
  }
  /** Bare-headed, in his helmet, or between the two: the shell is on and the glass still up (jj asked for helmets that open). */
  const HELM = 0.30, sheet = (c) => made('s', c, _T - (c._isoHelmT ?? -9) < HELM ? 2 : helmeted(c));
  const MOUTH = { at: null };
  /** His picture in the list, in the captain's plate, beside his words: the same head. */
  function face(ctx, who, x, y, s, frame = null) {
    if (on() && who?.isPet && IMG.cat) {                                      // her own head, as she sits on the deck
      const i = catSheet(who); if (!i) return false; ctx.save(); const g = ctx.createLinearGradient(x, y, x, y + s); g.addColorStop(0, '#4a4038'); g.addColorStop(1, '#16110d'); ctx.fillStyle = g; ctx.fillRect(x, y, s, s); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(i, 18, 101, 21, 21, x + 1, y + 1, s - 2, s - 2); if (who.dead) { ctx.fillStyle = 'rgba(10,12,18,0.55)'; ctx.fillRect(x, y, s, s); } ctx.restore(); if (frame) { ctx.save(); ctx.strokeStyle = frame; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, s, s); ctx.restore(); } return true;
    }
    if (on() && who?.isRobot) {                                                // the robot in the list is the robot on the deck (update407)
      const i = botSheet(who), T_ = IMG[`bot_${makerOf(who)}_${who.robotKind ?? 'repair'}`]; if (!i) return false; ctx.save(); const g = ctx.createLinearGradient(x, y, x, y + s); g.addColorStop(0, '#26303f'); g.addColorStop(1, '#0c1018'); ctx.fillStyle = g; ctx.fillRect(x, y, s, s); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      for (const q of [i, T_]) if (q) ctx.drawImage(q, 320 + 21, 160 + 24, 38, 38, x, y, s, s); if (who.dead) { ctx.fillStyle = 'rgba(10,12,18,0.55)'; ctx.fillRect(x, y, s, s); } ctx.restore(); if (frame) { ctx.save(); ctx.strokeStyle = frame; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, s, s); ctx.restore(); } return true;
    }
    if (!on() || !who || who.isPet || who.isRobot || !META.crew.greys?.f_suit) return false; const t = performance.now() / 1000, n = Math.abs(typeof CrewArt !== 'undefined' ? CrewArt.seedOf(who) : 7) % 97, blink = !who.dead && frame !== false && ((t + n * 0.37) % 4.3) < 0.13, i = made('f', who, helmeted(who), blink); if (!i) return false;
    const col = look(who).suit; ctx.save(); const g = ctx.createLinearGradient(x, y, x, y + s); g.addColorStop(0, `rgb(${col.map(v => Math.round(v * 0.30 + 14)).join()})`); g.addColorStop(1, `rgb(${col.map(v => Math.round(v * 0.10 + 6)).join()})`); ctx.fillStyle = g; ctx.fillRect(x, y, s, s); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; const k = helmeted(who) ? 1.0 : 1.10; ctx.drawImage(i, x + s / 2 - s * k / 2, y - s * (k - 1) * 0.55, s * k, s * k); if (who._talk === 'a' || who._talk === 'b') {      // he speaks: his mouth open over the shut one (update411)
      const M = MOUTH.at ??= (() => { const d = pixels('f_mouth_flat'); if (!d) return null; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (let j = 0; j < d.height; j++) for (let q = 0; q < d.width; q++) if (d.data[(j * d.width + q) * 4 + 3] > 60) { x0 = Math.min(x0, q); x1 = Math.max(x1, q); y0 = Math.min(y0, j); y1 = Math.max(y1, j); } return { x: (x0 + x1) / 2 / d.width, y: (y0 + y1) / 2 / d.height, w: (x1 - x0) / d.width }; })();
      if (M) { const X = x + s / 2 - s * k / 2 + M.x * s * k, Y = y - s * (k - 1) * 0.55 + M.y * s * k, w = Math.max(3, M.w * s * k * (who._talk === 'b' ? 0.46 : 0.40)), h = s * (who._talk === 'b' ? 0.042 : 0.022); ctx.fillStyle = '#3a1015'; ctx.beginPath(); ctx.ellipse(X, Y, w, h, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(120,48,44,0.85)'; ctx.lineWidth = Math.max(0.6, s / 110); ctx.stroke(); ctx.fillStyle = 'rgba(240,236,228,0.9)'; ctx.fillRect(X - w * 0.55, Y - h * 0.75, w * 1.1, Math.max(0.8, h * 0.4)); }
    } if (who.dead) { ctx.fillStyle = 'rgba(10,12,18,0.55)'; ctx.fillRect(x, y, s, s); } ctx.restore();
    if (frame) { ctx.save(); ctx.strokeStyle = frame; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, s, s); ctx.restore(); } return true;
  }

  /* what he is doing, on the sheet (iso_people.py, SHEET) */
  const POSE = { kneel: 'kneel', snipe: 'snipe', haul: 'haul', slung: 'slung', walk: 'walk', operate: 'work', repair: 'work', extinguish: 'aim', heal: 'dose', eat: 'eat', salute: 'idle', idle: 'idle', fight: 'fight', shoot: 'aim', die: 'lie', weld: 'weld', fly: 'fly' };
  const BLOW = { wind: 0.30, hit: 0.24, hurt: 0.28, block: 0.32 };           // seconds of a duel's pictures: one blow at a time, seen coming
  function frame(c, state, t) {
    const L = (c._facing ?? 1) === -1 ? 1 : 0, n = Number(c.id) || 0, p = POSE[state] ?? 'idle';
    if (p === 'walk') return L * 8 + (((Math.floor((L ? -1 : 1) * (c._isoP?.px ?? c.x) / 38 * 8)) % 8) + 8) % 8;
    if (p === 'haul') return 48 + L * 8 + (((Math.floor((L ? -1 : 1) * (c._isoP?.px ?? c.x) / 34 * 8)) % 8) + 8) % 8;
    if (p === 'snipe') return 64 + L * 2 + (t - (c._isoShot ?? -9) < 0.16 ? 1 : 0);
    if (p === 'slung') return 68 + L * 2 + (Math.floor((c._isoP?.px ?? c.x) / 17) % 2 ? 1 : 0);      // `_facing` is the way he who carries him goes
    if (p === 'work') return 16 + Math.floor(t * 4 + n * 1.7) % 4;
    if (p === 'aim') return 32 + L * 2 + (t - (c._isoShot ?? -9) < 0.16 || (state === 'extinguish' && Math.floor(t * 9 + n) % 2) ? 1 : 0);
    if (p === 'fight') { const o = 24 + L * 4; return t - (c._isoBlow ?? -9) < BLOW.hit ? o + 1 : t - (c._isoHurt ?? -9) < BLOW.hurt ? o + 3 : t - (c._isoBlock ?? -9) < BLOW.block ? o + 2 : (c._isoNext ?? 9) < BLOW.wind ? o : o + 2; }
    if (p === 'lie') return 36 + (n % 2 ? 2 : L);
    if (p === 'kneel') return 40 + L * 2;
    if (p === 'weld') return 40 + L * 2 + Math.floor(t * 3 + n) % 2;
    if (p === 'eat' || p === 'dose') { if (!IMG.s_food || c.isRobot) return 20 + Math.floor(t * 1.2 + n * 0.37) % 2; return p === 'dose' ? 77 + Math.floor(t * 2 + n) % 2 : 72 + [0, 0, 1, 2, 3, 4, 0][Math.floor(t * 4.6 + n * 1.3) % 7]; }      // a fork to his mouth and back (update408, jj 31.12: „nie ma animacji jedzenia”)
    if (p === 'fly') return 44 + L * 2 + Math.floor(t * 1.6 + n) % 2;
    return 20 + Math.floor(t * 1.2 + n * 0.37) % 2;
  }
  /** What is in his hand in this picture: a layer of the sheet, or none. */
  function inHand(c, state) {
    if (state === 'extinguish') return 's_ext'; if ((state === 'eat' || state === 'heal') && IMG.s_food && !c.isRobot) return 's_food'; if (state === 'weld') return 's_torch'; const d = typeof CrewArms !== 'undefined' && CrewArms.of(c) ? CrewArms.def?.(c.sidearm) ?? null : null; if (!d) return null;
    if (d.kind === 'ranged') return state === 'snipe' || state === 'shoot' || state === 'fight' && c.shooter ? (d.cells > 2 ? 's_rifle' : 's_pistol') : null; return state === 'fight' ? 's_knife' : null;
  }
  const FEET = 14;                                                            // his feet under c.y in the side view
  const deckOf = (ship, m) => deckAt(ship, pyOf(ship, m.y));
  /** The control he stands at, from the left wall of the bay (iso_scout.py `station`). */
  const deskOf = (room) => (room.system?.type === 'piloting' ? 115 : 69);
  /* WHERE EVERYBODY STANDS: one man to a square. He walks in the middle row; at work he is at the module's desk; otherwise he takes the
     nearest free square of the two rows, a pair in a fight takes two side by side. The rules know only how far along her he is — this
     is where that is shown. */
  let _helmSaid = -9;
  const PAIRS = [[1, 2, 0], [3, 4, 1], [3, 4, 0], [1, 2, 1], [0, 0, 1]];
  function stand(ship, t, dt) {
    ship.rooms.forEach(r => {
      const x0 = pxOf(ship, r.x), taken = new Set(), men = ship.crew.filter(m => m && m.roomId === r.id && !m._ridingShaft && !m.carriedBy && !(m.isPet && m._ductY != null)), key = (c, row) => c + ':' + row, sq = (c, row) => ({ px: x0 + SQ * (c + 0.5), d: row ? FRONT : MID });
      const go = (m) => m._waypoints?.length > 0 || (m._animKey ?? m._animState) === 'walk' && !m._duel, state = (m) => m._animKey ?? m._animState, pit = hangarOf(r); if (pit) for (let c = 3; c < 10; c++) taken.add(key(c, 0));      // (its lift is no floor to stand on: past the desk they keep to her open side)
      men.forEach(m => { m._isoTo = null; m._isoN = 0; m._isoBed = false; });
      men.forEach(m => {
        /* he eats, he dresses a wound where he is (update406, jj 30.12: „robią to w miejscu, co stoją, nie robią ruchów do przodu"): no step off the desk and back */
        if (!go(m) && !m.down && !m.dead && !m.isPet && m._isoP && !m._isoCarried && Math.abs(m._isoP.deck - pyOf(ship, m.y)) < 30 && m._isoP.px > x0 && m._isoP.px < x0 + r.w * 1.5 && (['eat', 'heal'].includes(state(m)) || m._busyT > 0 && ['eat', 'heal', 'thaw'].includes(m._busyAct))) { const k = m._isoP; taken.add(key(Math.max(0, Math.min(4, Math.floor((k.px - x0) / SQ))), k.d < (MID + FRONT) / 2 ? 1 : 0)); m._isoTo = { px: k.px, d: k.d }; return; }
        if (m._climbing) { m._isoTo = { px: x0 + CRAFT.x + 46, d: -20 }; m._isoTile = null; return; }      // up the ladder into her cockpit, or down
        if (go(m)) { const px = pxOf(ship, m.x); m._isoTo = { px, d: pit && px > x0 + 84 ? FRONT - 4 : MID, walk: true }; m._isoTile = null; return; }
        if (m._onBed && !m.dead && !m.isPet && !m._zeroG && r.system?.type === 'medbay' && state(m) !== 'fight') { m._isoBed = true; m._isoTo = { px: x0 + 117, d: 21 }; m._isoTile = null; return; }      // the bed is there to lie on (update400)
        if (!m.down && m._duel && state(m) === 'fight' && !m.shooter) { const D = m._duel, P = PAIRS[D.pair % PAIRS.length], k = D.rank ?? 0, c = Math.max(0, Math.min(4, (D.ours ? P[0] : P[1]) + (k ? (D.ours ? -1 : 1) : 0))), row = pit && c > 2 ? 1 : k % 2 ? 1 - P[2] : P[2]; taken.add(key(c, row)); const q = sq(c, row); m._isoTo = { px: q.px + (k ? 0 : D.ours ? 2.5 : -2.5), d: q.d }; m._isoTile = { r: r.id, c, row }; return; }
        if (!m.down && !m._aimAcross && (state(m) === 'operate' || state(m) === 'repair') && r.system) { const px = x0 + deskOf(r) + (taken.has('desk') ? 26 : 0); taken.add('desk'); taken.add(key(Math.min(4, Math.floor((px - x0) / SQ)), 0)); m._isoTo = { px, d: MID + 3 }; m._isoTile = null; }
      });
      const fires = ship.fires.getFiresInRoom?.(r.id) ?? []; fires.forEach(f => { const q = fireAt(f); if (q.row < 2) taken.add(key(q.c, q.row)); });
      men.forEach(m => {
        if (m._isoTo) return; const T = m._isoTile, st = state(m), want = Math.max(0, Math.min(Math.round(r.w * 1.5 / SQ) - 1, Math.floor((pxOf(ship, m.x) - x0) / SQ)));
        if (T && T.r === r.id && !(m._aimAcross && T.row) && !taken.has(key(T.c, T.row)) && !((m.down || m.dead) && (T.row === 0 || r.w > 60 && (T.c < 1 || T.c > 3))) && Math.abs(T.c - want) <= 2) { taken.add(key(T.c, T.row)); m._isoTo = sq(T.c, T.row); return; }
        /* (a man on the floor is two squares long: not half behind a wall) */
        const first = m._aimAcross ? 0 : m.down || (Number(m.id) || 0) % 3 !== 0 ? 1 : 0, edge = m.shooter && st === 'shoot'; let best = null;
        for (let c = 0; c < Math.max(1, Math.round(r.w * 1.5 / SQ)); c++) for (const row of [0, 1]) { if (taken.has(key(c, row))) continue; const w = Math.abs(c - want) + (row === first ? 0 : m._aimAcross ? 6 : edge ? 0.2 : 0.8) + ((m.down || m.dead) && row === 0 ? 5 : 0) + ((m.down || m.dead) && r.w > 60 && (c < 1 || c > 3) ? 4 : 0); if (!best || w < best.w) best = { c, row, w }; }
        if (!best) best = { c: Math.min(want, 4), row: 1 }; taken.add(key(best.c, best.row)); m._isoTile = { r: r.id, c: best.c, row: best.row }; m._isoTo = sq(best.c, best.row);
      });
    });
    carry(ship, t);
    ship.crew.forEach(m => {
      if (!m) return; if (m.carriedBy) { m._isoTile = null; m._isoCarried = true; return; }      // on another's shoulder: drawn with him (`man`)
      if (m._isoCarried) { m._isoCarried = false; const b = m._isoTo ?? null; if (b) m._isoP = { px: b.px, d: b.d, deck: pyOf(ship, m.y) }; }      // laid down where he will lie
      const px = pxOf(ship, m.x), inShaft = lifts(ship).some(L => px > L && px < L + 45), waits = inShaft && !m._ridingShaft && !m._elevatorArrived && !m.down && !m.dead && !m.isPet && (!m._waypoints?.length || !!m._waypoints[0].elevator), to = m._ridingShaft ? { px: liftBy(ship, pxOf(ship, m._ridingShaft.x ?? m.x)) + CAR.px, d: CAR.d } : waits ? byLift(ship, m) : m._isoTo ?? { px, d: MID, walk: true };      // who waits for the lift waits beside its door, and steps in when it is there (update410)
      if (!inShaft) m._isoSide = 0
      if (!m._isoP || Math.abs(m._isoP.deck - pyOf(ship, m.y)) > 60 && !m._ridingShaft) m._isoP = { px: to.px, d: to.d }; const p = m._isoP, dx = to.px - p.px, dd = to.d - p.d, sp = (t - (m._isoLift ?? -9) < LIFT_ ? 0 : m._ridingShaft ? 105 : to.walk ? 190 : 62) * dt; m._isoGo = !to.walk && Math.hypot(dx, dd) > 2.5 && !m.down;
      if (to.walk) { p.px += Math.abs(dx) <= sp ? dx : Math.sign(dx) * sp; } else { const n = Math.hypot(dx, dd); if (n <= sp || n < 0.01) { p.px = to.px; p.d = to.d; } else { p.px += dx / n * sp; p.d += dd / n * sp; } }
      if (to.walk) p.d += Math.abs(dd) <= 90 * dt ? dd : Math.sign(dd) * 90 * dt; p.deck = pyOf(ship, m.y);
      if (m._isoGo && Math.abs(dx) > 1) m._facing = dx > 0 ? 1 : -1; if (m.attackTimer) m._isoNext = Math.max(0, (m.attackTimer.interval ?? 1) - (m.attackTimer.acc ?? 0));
      const ro = ship.oxygen.getRoom(m.roomId), air = ro ? (ro.level ?? 1) : 1; const helm = m._isoHelm ? air < 0.75 : air < 0.5; if (m._isoHelm !== undefined && helm !== m._isoHelm && !m.isPet && !m.isRobot && !m.dead) { m._isoHelmT = t; if (m.isPlayer && t - _helmSaid > 0.4) { _helmSaid = t; (helm ? Audio.sfx.helmetClose : Audio.sfx.helmetOpen)?.(); } } m._isoHelm = helm;
    });
  }
  /* A BODY CARRIED (update400, jj 29.12 08:33: „transport ciał słabo wygląda"): he goes down on one knee by it, stands up with it over his shoulder and
     walks bent under it. Out of the hatch it drifts away over her bow. */
  const LIFT_ = 0.55;
  function carry(ship, t) {
    const L = ship._isoLoads ??= new Map();
    ship.crew.forEach(m => { const b = m?.carrying; if (!b) return; if (L.get(m.id)?.b !== b) { m._isoLift = t; m._facing = (b._isoP?.px ?? 0) >= (m._isoP?.px ?? 0) ? 1 : -1; L.set(m.id, { b, m }); } b._isoP = { ...(m._isoP ?? b._isoP) }; b._facing = m._facing ?? 1; });
    for (const [id, q] of L) if (q.m.carrying !== q.b) { L.delete(id); if (q.b.ejected) (ship._isoGone ??= []).push({ c: q.b, t, k: deckOf(ship, q.m), n: (Number(q.b.id) || 3) % 5 }); }
  }
  function burial(c, ship, t) {
    const L = ship._isoGone; if (!L?.length) return; ship._isoGone = L.filter(q => t - q.t < 7);
    const out = H(ship).gone, any = out.find(Boolean); L.forEach(q => {
      const u = t - q.t, o = P(ship, ...(out[q.k] ?? any)), x = o.x + 7 * u + 1.1 * u * u, y = o.y + 3 * u + 1.6 * u * u, i = made('s', q.c, true), W = META.crew.w, H = META.crew.h, f = 38; if (!i || u < 0.25) return;
      c.save(); c.globalAlpha *= Math.min(1, (u - 0.25) * 4) * Math.max(0, Math.min(1, (7 - u) / 2.5)); c.translate(x, y); c.rotate(0.3 + u * (0.32 + q.n * 0.05)); c.filter = 'brightness(0.74) saturate(0.6)'; c.drawImage(i, (f % META.crew.cols) * W, Math.floor(f / META.crew.cols) * H, W, H, -W / 2 / FHD, -58 / FHD, W / FHD, H / FHD); c.restore();
    });
  }
  /** Weightless (js/zerog.js has his float, for the rules' side view): how far off the deck, off his square, and how he is turned. */
  function weightless(ship, m, t) {
    const z = typeof ZeroG !== 'undefined' ? ZeroG.offset(m) : { x: 0, y: 0, rot: 0 }, n = (Number(m.id) || String(m.name ?? '').length * 3) % 11; if (!m._zeroG || m._ridingShaft || m.frozen) { m._isoZ = (m._isoZ ?? 0) * Math.max(0, 1 - _dt * 7); return m._isoZ < 0.02 ? null : { x: 0, y: 9 * m._isoZ, rot: 0.4 * m._isoZ * Math.sin(n) }; }
    m._isoZ = Math.min(1, (m._isoZ ?? 0) + _dt * 1.4); const k = m._isoZ, go = m._isoGo || m._waypoints?.length > 0;
    return { x: z.x * 0.8 * k, y: k * (6 + 3 * Math.sin(t * 0.9 + n) + Math.min(5, Math.max(0, -z.y - 6) * 0.4)), rot: k * (go ? 0 : z.rot * 0.7 + 0.34 * Math.sin(t * 0.42 + n * 1.7)), go };
  }
  /** Which picture he is now: the sheet, the cell in it, where his feet are in the cell. */
  function posed(m, key, t) {
    if (m.isPet) {
      const i = catSheet(m), n = Number(m.id) || 0, L = (m._facing ?? 1) === -1 ? 1 : 0, st = m._isoGo ? 'walk' : m._animState ?? 'idle', px = m._isoP?.px ?? m.x; let f;
      if (m.dead || m.down) f = 25; else if (m._ductY != null) f = 8 + L * 4 + (((Math.floor((L ? -1 : 1) * m.x / 6)) % 4) + 4) % 4; else if (st === 'walk') f = L * 4 + (((Math.floor((L ? -1 : 1) * px / 9)) % 4) + 4) % 4; else if (st === 'fight') f = 20 + L * 2 + Math.floor(t * 4 + n) % 2; else { const q = Math.floor((t + n * 3) / 7) % 4; f = q === 1 ? 18 + Math.floor(t * 3) % 2 : q === 3 ? 24 : 16 + (Math.floor(t * 0.8) % 2); }
      return i && { i, X: (f % 8) * 56, Y: Math.floor(f / 8) * 44, W: 56, H: 44, foot: 36 };
    }
    if (m.isRobot) { const i = botSheet(m), f = frame(m, key === 'fight' && m.robotKind === 'combat' ? 'shoot' : key, t), W = META.crew.w, H = META.crew.h; return i && { i, X: (f % META.crew.cols) * W, Y: Math.floor(f / META.crew.cols) * H, W, H, foot: META.crew.foot, hand: `bot_${makerOf(m)}_${m.robotKind ?? 'repair'}` }; }
    if (key === 'fight' && m.shooter) key = 'shoot';                          // he has his gun up, not his fists (update399)
    const f = frame(m, key, t), W = META.crew.w, H = META.crew.h; const i = sheet(m); return i && { i, X: (f % META.crew.cols) * W, Y: Math.floor(f / META.crew.cols) * H, W, H, foot: META.crew.foot, hand: inHand(m, key), glow: key === 'fight' || key === 'shoot' || key === 'snipe' ? CrewArms?.def?.(m.sidearm)?.col ?? null : null };
  }
  const _cats = new Map();
  function catSheet(m) {
    const col = /ging|rud/i.test(m.catKind ?? '') ? [214, 122, 44] : [52, 50, 58], key = col.join(); if (_cats.has(key)) return _cats.get(key); if (!IMG.cat) return null;
    const k = tint('cat', [paintOf(col, META.crew.greys.cat ?? 190)], 'cat_mask'); _cats.set(key, k); return k;
  }
  const put = (c, q, k = 1 / FHD) => { c.drawImage(q.i, q.X, q.Y, q.W, q.H, -q.W / 2 * k, -q.foot * k, q.W * k, q.H * k); if (q.hand && IMG[q.hand]) { const go = () => c.drawImage(IMG[q.hand], q.X, q.Y, q.W, q.H, -q.W / 2 * k, -q.foot * k, q.W * k, q.H * k); if (q.glow) { c.save(); c.shadowColor = q.glow; c.shadowBlur = 5; go(); go(); c.restore(); } go(); } };      // a blade and a barrel glow, or nobody sees them on a man this small
  /** A man, a cat, a robot where he stands. What is written about him comes last of all (`tags`): no wall and no deck lies on that. */
  function man(c, ship, m, t) {
    const P0 = m._isoP, s = P(ship, P0.px, m._ridingShaft ? pyOf(ship, m.y + FEET + DROP - 2) : 60 + deckOf(ship, m) * 105 + 85, P0.d), z = weightless(ship, m, t), bed = m._isoBed && !m._isoGo, rung = m._climbing && m._isoFloor != null ? Math.max(0, (m._isoFloor - m.y) * MX.d) : 0, x = s.x + (z?.x ?? 0), y = s.y - (z?.y ?? 0) - (bed ? 12.2 : 0) - rung; if (!m._climbing) m._isoFloor = m.y; m._isoAt = { x, y, t, rot: z?.rot ?? 0, gy: s.y, ship };
    const low = m.down || m.dead || bed, a = 0.34 / (1 + (z?.y ?? 0) * 0.22); if (!bed) { c.save(); c.fillStyle = `rgba(6,5,8,${a})`; c.beginPath(); c.ellipse(s.x, s.y - 0.4, low ? 15 : m.isPet ? 7 : 8, low ? 4.5 : m.isPet ? 2.4 : 3, 0, 0, 7); c.fill(); c.restore(); }      // he stands on something
    if (m.isRobot && !makerOf(m)) { c.save(); c.translate(x - m.x, y - (m.y + FEET)); m.draw(c); c.restore(); return; }
    const body = m.carrying && !m.carrying.isPet ? m.carrying : null, up = body ? t - (m._isoLift ?? -9) : 9;
    const key = m._isoKey = low ? 'die' : body && up >= LIFT_ ? (z?.go ? 'fly' : 'haul') : body ? 'kneel' : m._aimAcross && !m._isoGo ? 'snipe' : z?.go ? 'fly' : m._isoGo ? 'walk' : m._animKey ?? m._animState ?? 'idle', q = posed(m, key, t); if (!q) return;
    c.save(); c.translate(x, y); if (z?.rot) { c.translate(0, -17); c.rotate(z.rot); c.translate(0, 17); } if (m.dead) c.globalAlpha *= 0.86;
    const load = body && posed(body, up < LIFT_ ? 'die' : 'slung', t); if (load && up < LIFT_) { c.save(); c.translate((m._facing ?? 1) * 9, 1.5); put(c, load); c.restore(); }
    put(c, q); if (load && up >= LIFT_) { c.save(); c.translate(-(m._facing ?? 1) * 3.2, -6.5); put(c, load); c.restore(); body._isoAt = { x, y: y - 20, t, rot: 0, gy: s.y, ship }; } c.restore();
    if (m._smashing && !m.dead) { const b = t * 2.2 + (Number(m.id) || 0) * 0.37, u = b - Math.floor(b); if (u < 0.35) { const f = m._facing ?? 1, w = 1 - u / 0.35; c.save(); c.globalAlpha = w; c.fillStyle = '#fff4c8'; c.beginPath(); c.arc(x + f * 13, y - 20, 2 + 2 * w, 0, 7); c.fill(); c.strokeStyle = '#ff8a1e'; c.lineWidth = 1; for (let n = 0; n < 5; n++) { const g = -1.6 + f * (0.3 + n * 0.45), l = 4 + 8 * (1 - w) + n; c.beginPath(); c.moveTo(x + f * 13, y - 20); c.lineTo(x + f * 13 + Math.cos(g) * l * f, y - 20 + Math.sin(g) * l); c.stroke(); } c.restore(); } }
    if (m._stunT > 0) { c.save(); if (m._stunKind === 'freeze') { c.fillStyle = 'rgba(170,230,255,0.30)'; c.strokeStyle = 'rgba(210,245,255,0.85)'; c.lineWidth = 1; c.beginPath(); c.roundRect(x - 10, y - 39, 20, 41, 4); c.fill(); c.stroke(); } c.fillStyle = m._stunKind === 'shock' ? '#c58bff' : '#bfe8ff'; for (let i = 0; i < 3; i++) { const g = t * 5 + i * 2.094; c.beginPath(); c.arc(x + Math.cos(g) * 9, y - 36 + Math.sin(g) * 3, 1.4, 0, 7); c.fill(); } c.restore(); }
    if (m._onBed && !m.dead && !m._isoGo) { const h = low ? 12 : 40, u = Math.abs((t * 0.7) % 2 - 1), g = c.createLinearGradient(0, y - u * h - 4, 0, y - u * h + 4); g.addColorStop(0, 'rgba(110,200,255,0)'); g.addColorStop(0.5, 'rgba(160,225,255,0.85)'); g.addColorStop(1, 'rgba(110,200,255,0)'); c.save(); c.fillStyle = g; c.fillRect(x - 12, y - u * h - 4, 24, 8); c.restore(); }
    /* a body that rots: thin green breath going up from it, no ball and no word (jj 29.12 06:32) */
    if (m.decaying) { c.save(); for (let i = 0; i < 5; i++) { const u = (t * 0.28 + i * 0.2 + (Number(m.id) || 0) * 0.13) % 1, X = x - 9 + i * 4.6 + Math.sin(t * 1.3 + i * 2) * 3, Y = y - 5 - 27 * u, r = 2.2 + 5 * u, g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(120,245,130,${0.66 * (1 - u) * Math.min(1, u * 6)})`); g.addColorStop(1, 'rgba(70,200,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); } c.restore(); }
  }
  /** One of the repair bay's drones, where the rules have it (js/drones.js): its rotors go, a cone of light lies on what it mends. */
  function drone(c, ship, d, t) {
    const i = IMG.drone, b = Math.sin(t * 3.4 + (d._phase ?? 0)) * (d.flying ? 1.6 : 0), s = toS(d.x, d.y + DROP), y = s.y + b, f = d.flying ? Math.floor(t * 26 + (d.index ?? 0)) % 4 : 4; if (!d.flying) { c.save(); c.globalAlpha *= 0.62; c.drawImage(i, f * 48, 0, 48, 40, s.x - 16, y - 13.3, 32, 26.7); c.restore(); return; }
    if (d.working) { const r = ship.getRoomById?.(d.roomId), h = d.onFire ? 14 : r ? Math.max(10, toS(d.x, r.floorTop + r.floorH + DROP).y - y - 4) : 18, g = c.createLinearGradient(0, y, 0, y + h), q = d.onFire ? '170,225,255' : '150,255,175'; g.addColorStop(0, `rgba(${q},0.55)`); g.addColorStop(1, `rgba(${q},0)`); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.moveTo(s.x - 1.5, y + 3); c.lineTo(s.x + 1.5, y + 3); c.lineTo(s.x + 8, y + h); c.lineTo(s.x - 8, y + h); c.closePath(); c.fill(); if (!d.onFire && Math.sin(t * 31 + d.index) > 0.2) shine(c, { x: s.x + 3 * Math.sin(t * 17), y: y + h - 2 }, 5, '255,225,140', 0.9); c.restore(); }
    c.drawImage(i, f * 48, 0, 48, 40, s.x - 16, y - 13.3, 32, 26.7); c.save(); c.globalCompositeOperation = 'lighter'; shine(c, { x: s.x + 2, y }, 7, d.working ? (d.onFire ? '140,225,255' : '255,215,90') : '110,255,150', 0.6); c.restore();
  }
  /* ══ THE FIGHTERS (update407, jj 30.12 18:17: „mamy jeszcze lotniskowce i myśliwce") ══ one machine in the metals of the house that flies it
     (tools/blender/iso_fighter.py), seventeen pictures: she turns about, she dives and climbs. The rules (js/fighters.js) keep her in the side view;
     here she stands on the lift in her bay, rides down through her ship and out under the keel, and flies where they have her. */
  const CRAFT = { w: 240, h: 170, cols: 6, x: 190, y: 59, d: 9, tail: -1.0, pit: [92, 292, -16.3, 34], turn: 300 };
  const hangarOf = (r) => r?.system?.type === 'hangar' && r.w > 150, craftImg = (ship) => IMG['fighter_' + H(ship).house] ?? null;
  /** Which picture: `yaw` 0 (her nose right) .. 180, `up` how many degrees her nose is raised. */
  function pose(yaw, up_) { if (yaw > 11 && yaw < 169) return Math.round(yaw / 22.5); const n = Math.max(-2, Math.min(2, Math.round(up_ / 10))), L = yaw < 90 ? 0 : 1; return n === 0 ? L * 8 : 9 + L * 4 + (n < 0 ? n + 2 : n + 1); }
  /** She, about (x, y) of the screen; `burn` how hard her drive burns. Always a blue flame, whoever built her (jj 17.11). */
  function craft(c, ship, x, y, yaw, up_, burn, t, spin = 0) {
    const i = craftImg(ship); if (!i) return false; const n = pose(yaw, up_), a = (n < 9 ? n * 22.5 : n < 13 ? 0 : 180) * RAD, e = (n < 9 ? 0 : [-20, -10, 10, 20][(n - 9) % 4]) * RAD, v = [CRAFT.tail * Math.cos(a) * Math.cos(e), -CRAFT.tail * Math.sin(a) * Math.cos(e), CRAFT.tail * Math.sin(e)], near_ = -v[0] * sA - v[1] * cA > 0, tx = right(v) * K, ty = -up(v) * K, len = Math.hypot(tx, ty) || 1;
    const fire = () => { if (burn <= 0.02) return; const l = (15 + 26 * burn) * (0.86 + 0.14 * Math.sin(t * 41 + x * 0.1)) * Math.max(0.35, len / 60), r = 5.4 * (0.8 + 0.3 * burn), ux_ = tx / len, uy = ty / len; c.save(); c.globalCompositeOperation = 'lighter'; for (const [k, m, col] of [[1, 1, ['rgba(80,150,255,0.75)', 'rgba(40,90,255,0)']], [0.6, 0.6, ['rgba(220,242,255,0.95)', 'rgba(90,170,255,0)']]]) { const g = c.createLinearGradient(tx, ty, tx + ux_ * l * m, ty + uy * l * m); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; c.beginPath(); c.moveTo(tx - uy * r * k, ty + ux_ * r * k); c.quadraticCurveTo(tx + ux_ * l * m * 0.5 - uy * r * k * 0.8, ty + uy * l * m * 0.5 + ux_ * r * k * 0.8, tx + ux_ * l * m, ty + uy * l * m); c.quadraticCurveTo(tx + ux_ * l * m * 0.5 + uy * r * k * 0.8, ty + uy * l * m * 0.5 - ux_ * r * k * 0.8, tx + uy * r * k, ty - ux_ * r * k); c.closePath(); c.fill(); } shine(c, { x: tx, y: ty }, 9 + 5 * burn, '120,190,255', 0.8 * burn); c.restore(); };
    c.save(); c.translate(x, y); if (spin) c.rotate(spin); if (!near_) fire(); c.drawImage(i, (n % CRAFT.cols) * CRAFT.w, Math.floor(n / CRAFT.cols) * CRAFT.h, CRAFT.w, CRAFT.h, -CRAFT.w / 2 / FHD, -CRAFT.h / 2 / FHD, CRAFT.w / FHD, CRAFT.h / FHD); if (near_) fire(); c.restore(); return true;
  }
  /** Where she is drawn. She leaves the lift from where she stood on it and comes back to it: the step between the two views is worn off as she flies. */
  function seat(f, home, x, y, dt) { if (f._isoAt && f._isoAt.home !== home) f._isoOff = { x: f._isoAt.x - x, y: f._isoAt.y - y }; const o = f._isoOff ??= { x: 0, y: 0 }, k = Math.exp(-2.6 * dt); o.x *= k; o.y *= k; f._isoAt = { home, x: x + o.x, y: y + o.y }; return f._isoAt; }
  /** Her bay: the lift where it is now, on its two posts, and she on it. Drawn before anybody who stands there. */
  function berth(c, ship, r, q, t) {
    const L = mods(ship).at.hangar?.lift, S = IMG[mods(ship).sheet], f = typeof Fighters !== 'undefined' ? Fighters.of(r.system) : null; if (!L || !S || !f || !q) return; const G = f._G ?? Fighters.geom(ship, r), x0 = pxOf(ship, r.x), yt = pyOf(ship, r.y), low = (Fighters.platformY(G, f.lift) - G.rest) * MX.d, side = (Fighters.platformY(G, f.lift) - G.rest) * 1.5, on_ = f.state === 'docked', B = P(ship, x0 + CRAFT.x, yt + CRAFT.y, CRAFT.d), face = (ship.facesRight ?? ship.isPlayer) ? 0 : 180; f._isoYaw ??= face; if (on_) f._isoYaw = face;
    const all = () => {
      if (side > 1) for (const x of [122, 262]) { const a = P(ship, x0 + x, yt + 46, 32), b = P(ship, x0 + x, yt + 84 + side, 32); for (const [w, col] of [[4.4, '#0c0d11'], [3, '#8b8f98'], [1, '#d5d8de']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); } }
      lay(c, ship, x0, yt, S, L.sx, L.sy, L, 0, low); if (on_) { const p = seat(f, true, B.x, B.y + low, _dt); craft(c, ship, p.x, p.y, f._isoYaw, 0, f.lift > 0.85 ? (f.lift - 0.85) * 3 : 0, t); }
    };
    c.save(); c.beginPath(); hole(c, ship, q, 84.5); c.clip(); all(); c.restore();
    if (side > 1) {                                                             // under the deck: behind the duct, behind her side, out below the keel
      c.save(); c.beginPath(); [[q.x0 - 40, q.yt + 84.5], [q.x1 + 40, q.yt + 84.5], [q.x1 + 40, q.yt + 640], [q.x0 - 40, q.yt + 640]].forEach(([x, y], i) => { const p = P(ship, x, y, B0 - 2); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); c.clip(); all(); c.restore();
      c.save(); c.beginPath(); hole(c, ship, q, 106.5); c.clip(); piece(c, ship, (q.dim ?? 0) > 0.5 ? 'barsdark' : 'bars', q.x0, q.x1, q.yt + 78, q.yt + 106.5, B0 - 2, CRAFT.pit[2]); c.restore();
    }
    if (f.lift > 0.02 && f.lift < 0.98 && !q.dark) { c.save(); c.globalCompositeOperation = 'lighter'; for (const [x, d] of [[90, -19], [294, -19]]) shine(c, P(ship, x0 + x, yt + 81, d), 13, '255,170,40', 0.5 + 0.5 * Math.sin(t * 9)); c.restore(); }
  }
  /** In the air (js/fighters.js, drawAir): between Lens.begin and end. False: no picture of her, the side view's is drawn. */
  function craftAir(ctx, ship, f, t) {
    if (!on() || !has(ship) || !craftImg(ship)) return false; const s = toS(f.x, f.y), p = seat(f, false, s.x, s.y + Math.sin(t * 3) * 1.2, _dt), to = f.face > 0 ? 0 : 180, y0 = f._isoYaw ??= to, st = CRAFT.turn * _dt; f._isoYaw = Math.abs(to - y0) <= st ? to : y0 + Math.sign(to - y0) * st;
    const sp = Math.hypot(f.vx ?? 0, f.vy ?? 0), want = sp > 20 ? Math.max(-24, Math.min(24, -Math.atan2(f.vy, Math.max(30, Math.abs(f.vx))) / RAD * 0.8)) : 0; f._isoUp = (f._isoUp ?? 0) + (want - (f._isoUp ?? 0)) * Math.min(1, _dt * 3);
    const eng = (f.mods?.[0]?.hp ?? 1) > 0; flat(ctx, () => craft(ctx, ship, p.x, p.y, f._isoYaw, f._isoUp, f.state === 'crashing' ? 0.1 : eng ? 0.35 + 0.65 * Math.min(1, sp / 150) : 0.12, t, f.state === 'crashing' ? (f.crash?.spin ?? 0) : 0)); f._isoSeen = { x: p.x, y: p.y, t }; return true;
  }
  /** What the player reads about a man: his boxes, his troubles, his name. All of it inside his own module: under its ceiling, over its deck. */
  const TROUBLE = ['virus', 'plague', 'air', 'starving', 'hungry', 'bleeding', 'stable'];
  /** The screen height just under the ceiling over a spot: what is written about him starts there at the highest. */
  const under = (ship, px, k, d) => P(ship, px, 60 + k * 105 + (d + 49) * 0.378, d).y + 1.5;
  function tags(c, ship, m, t) {
    if (m.carriedBy && !(m.decaying || !m.dead)) return; const a = m._isoAt; if (!a || a.t !== t || a.ship !== ship || m._ductY != null || m._ridingShaft) return; const d = m._isoP?.d ?? MID, k = deckOf(ship, m), top = under(ship, m._isoP.px, k, d), h = m.isPet || m._isoBed && !m._isoGo ? 17 : m._isoKey === 'snipe' ? 35 : 41, low = m.down || m.dead;
    const quiet = m._animKey === 'operate' && (m.hp ?? 0) >= (m.maxHp || 1) || m._noHpBar || m.isPet && (m.hp ?? 0) >= (m.maxHp || 1); let y = Math.max(top, a.y - h);
    if (!low && !quiet) { const f = Math.max(0, Math.min(1, (m.hp ?? 0) / (m.maxHp || 1))); c.save(); Renderer.drawPips(c, a.x - 11, y, 22, 3, m.hp, m.maxHp, Renderer.hpCol ? Renderer.hpCol(f) : '#1aff8c', undefined, m.isPlayer ? null : CrewMember.ENEMY_COLOR); c.restore(); y += 5; }
    if (m.isRobot && m._charging && !low) { c.save(); c.fillStyle = '#ffd700'; c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 2; c.font = 'bold 11px monospace'; c.textAlign = 'center'; c.fillText('⚡', a.x + 16, y + 6 - Math.sin(t * 4)); c.restore(); }
    if (m._aimAcross && !low) { const f = Math.max(0, Math.min(1, m._aimK ?? 0)), col = CrewArms.def?.(m.sidearm)?.col ?? '#ff5566', X = a.x - 11; c.save(); c.fillStyle = 'rgba(8,8,14,0.78)'; c.beginPath(); c.roundRect(X - 0.6, y - 0.6, 23.2, 3.4, 1.7); c.fill(); c.fillStyle = m._reloadT > 0 ? '#8f97a8' : col; c.beginPath(); c.roundRect(X, y, Math.max(1.5, 22 * f), 2.2, 1.1); c.fill(); c.restore(); y += 5; }      // his gun comes to bear
    const L = m.dead ? [m.decaying ? { icon: 'plague', col: '#57e36f' } : { skull: 1 }] : m._hullDown ? [] : (Renderer.crewMarks?.(m, null) ?? []).filter(q => TROUBLE.includes(q.key));
    L.slice(0, 3).forEach((q, i) => { const S = 10, X = low ? a.x - (L.length * 12 - 2) / 2 + i * 12 : a.x + 11, Y = low ? Math.max(top, a.y - 21) : y + i * 11.5; c.save(); c.globalAlpha = q.pulse ? 0.62 + 0.38 * Math.sin(t * 5) : 1; c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 2.5; if (q.skull) { c.font = '10px monospace'; c.textAlign = 'left'; c.fillStyle = '#c4cadb'; c.fillText('☠', X, Y + 9); } else Renderer.drawStatIcon(c, q.icon, X, Y, S, q.col); c.restore(); });
    if (m.isPassenger && !m.nameShown()) { c.save(); c.fillStyle = '#ffd700'; c.translate(a.x - 14, y + 3); c.rotate(Math.PI / 4); c.fillRect(-2.4, -2.4, 4.8, 4.8); c.restore(); }
    if (m.isPlayer && !m.carriedBy && (low || m.nameShown())) { c.save(); c.font = '9px Share Tech Mono, monospace'; const w = c.measureText(m.name).width + 7, Y = a.gy + 3.5, r_ = ship.getRoomById(m.roomId), B = r_?.system && plateRect(ship, r_.system), X = B && a.x - w / 2 < B.x + B.w && a.x + w / 2 > B.x && Y < B.y + B.h && Y + 10.5 > B.y ? B.x + B.w + 2 + w / 2 : a.x;      /* never over his module's plate */ c.shadowColor = 'rgba(0,0,0,0.95)'; c.shadowBlur = 3; c.fillStyle = m.dead ? '#a5adc0' : m.labelColor(); c.textAlign = 'center'; c.fillText(m.name, X, Y + 8.4); c.fillText(m.name, X, Y + 8.4); c.restore(); }
    if (!m.dead && typeof CrewArms !== 'undefined' && (m.sidearm || m._shot)) { shot(c, ship, m); const S = m._shot; m._shot = null; if (!m._aimAcross) { c.save(); c.translate(a.x - m.x, a.y - (m.y + FEET)); CrewArms.drawOver(c, m); c.restore(); } m._shot = S; }
  }
  /** His shot, from the end of his barrel to the man he fired at — where the two are drawn, not where the side view has them. */
  function shot(c, ship, m) {
    const S = m._shot, a = m._isoAt; if (!S || !CrewArms.paintShot) return; const w = S.who && ship.crew.find(q => q.id === S.who), b = w?._isoAt?.ship === ship ? w._isoAt : null, f = m._facing ?? 1, low = m._isoKey === 'snipe', x0 = a.x + f * (S.key === 'laser_rifle' ? 19 : 12), y0 = a.y - (low ? 18.5 : 24.5) - f * 3.2;
    CrewArms.paintShot(c, S.key, x0, y0, b ? b.x : x0 + f * 60, b ? b.y - (w.down ? 5 : 21) : y0 - f * 20, Math.max(0, Math.min(1, S.t / S.life)), S.rar);
  }
  /* FIRE GOES SQUARE BY SQUARE (jj): fifteen of them, numbered so that the next one always lies beside the last */
  const fireAt = (f) => { const i = f.cell ?? 7, c = Math.floor(i / 3), k = i % 3; return { c, row: [2, 0, 1][c % 2 ? 2 - k : k] }; };
  function flame(c, ship, f, t) {
    const r = ship.getRoomById(f.roomId); if (!r) return; const q = fireAt(f), s = P(ship, pxOf(ship, r.x) + SQ * (q.c + 0.5), pyOf(ship, r.y) + 84, [MID, FRONT, WALL - 6][q.row]), k = 0.55 + 0.25 * Math.min(2, f.intensity ?? 1), name = f.pixName?.(), hot = f.starved ? '70,130,255' : '255,130,30';
    if (f.zeroG) {                                                            // no up, no tongue: a ball that hangs and breathes
      const y = s.y - 13 - 3 * Math.sin(t * 1.1 + q.c * 1.9 + q.row), R = 9 * k * (1 + 0.10 * Math.sin(t * 7 + q.c)), g = c.createRadialGradient(s.x, y, 0, s.x, y, R * 1.7), w = f.starved ? ['225,240,255', '90,160,255', '50,90,255'] : ['255,246,200', '255,160,50', '255,70,20']; g.addColorStop(0, `rgba(${w[0]},0.95)`); g.addColorStop(0.35, `rgba(${w[1]},0.75)`); g.addColorStop(1, `rgba(${w[2]},0)`); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(s.x, y, R * 1.7, 0, 7); c.fill(); c.restore(); return;
    }
    c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(s.x, s.y, 1, s.x, s.y, 21 * k); g.addColorStop(0, `rgba(${hot},${0.55 + 0.12 * Math.sin(t * 13 + q.c * 2)})`); g.addColorStop(1, `rgba(${hot},0)`); c.fillStyle = g; c.beginPath(); c.ellipse(s.x, s.y, 21 * k, 10 * k, 0, 0, 7); c.fill(); c.restore();
    if (name) PixFX.drawAt(c, name, (f.age ?? t) + (f.id * 0.37 % 1), s.x, s.y + 2, { alpha: 1, scale: 0.72 * k }); else { c.fillStyle = `rgba(${hot},0.8)`; c.beginPath(); c.ellipse(s.x, s.y - 6 * k, 5 * k, 9 * k, 0, 0, 7); c.fill(); }
  }
  const bay = (ship, x, yt) => ship.rooms.find(q => Math.abs(pxOf(ship, q.x) - x) < 4 && Math.abs(pyOf(ship, q.y) - yt) < 20) ?? null;
  /** Everybody and everything that stands on one deck, the far ones first: bay by bay from the bow, after each the wall this side of it. */
  function deck(c, ship, k, t) {
    const E = decks(ship)[k], yt = 60 + k * 105, men = ship.crew.filter(m => m && m._isoP && !m._ridingShaft && !m.carriedBy && deckOf(ship, m) === k && !(m.isPet && m._ductY != null && !m.dead));
    for (let i = E.length - 2; i >= 0; i--) {
      const at = (px) => (px <= E[0] - 3 ? 0 : Math.min(E.length - 2, E.findIndex((x, j) => px > x - 3 && (j === E.length - 1 || px <= E[j + 1] - 3)))), L = men.filter(m => at(m._isoP.px) === i).map(m => ({ d: m._isoP.d, x: m._isoP.px, go: () => man(c, ship, m, t) })), r = bay(ship, E[i], yt);
      if (r) ship.fires.getFiresInRoom?.(r.id).forEach(f => { const q = fireAt(f); L.push({ d: [MID, FRONT, WALL - 6][q.row] - 1, x: E[i] + SQ * (q.c + 0.5), go: () => flame(c, ship, f, t) }); });
      if (r && hangarOf(r)) berth(c, ship, r, ship._isoCells[k][i], t);
      L.sort((a, b) => (b.d * cA + b.x * sA) - (a.d * cA + a.x * sA)).forEach(q => q.go());
      door(c, ship, E[i], yt, t); const left = i ? ship._isoCells[k][i - 1] : null; /* the wall down to her deck and no lower: nobody walks in front of the duct, and what is seen of it through the bars would wipe the room's colour off them */
      c.save(); c.beginPath(); [[E[i] - 70, yt - 50], [E[i] + 70, yt - 50], [E[i] + 70, yt + 84.5], [E[i] - 70, yt + 84.5]].forEach(([x, y], j) => { const p = P(ship, x, y, B0); j ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); c.clip();
      wallAt(c, ship, left, 'walls', E[i], yt, MID); c.restore(); if (left?.r) air(c, ship, E[i], yt);
    }
  }

  /** Is this point of the world on him, as he is drawn? */
  function hits(c, wx, wy, k = 1) { const p = toS(wx, wy), a = c._isoAt, low = c.down || c.dead, dx = (p.x - a.x) / ((low ? 20 : c.isPet ? 13 : 11) * k), dy = (p.y - a.y + (low ? 4 : c.isPet ? 8 : 18)) / ((low ? 9 : c.isPet ? 11 : 21) * k); return dx * dx + dy * dy <= 1; }
  const far = (c, wx, wy) => { const p = toS(wx, wy); return Math.hypot(p.x - c._isoAt.x, p.y - c._isoAt.y + 18); };
  /** The line round the man you picked. */
  const _lines = new WeakMap();
  function outline(ctx, c, col) {
    const a = c._isoAt, t = _T, q = posed(c, c._isoKey ?? (c.down ? 'die' : c._animKey ?? c._animState), t), k = 1 / FHD, sh = q?.i; if (t - a.t > 0.06 || !sh) return false;
    let Q = _lines.get(sh); if (!Q) _lines.set(sh, Q = {}); let o = Q[col]; if (!o) { o = Q[col] = document.createElement('canvas'); o.width = sh.width; o.height = sh.height; const g = o.getContext('2d'); for (let i = 0; i < 12; i++) g.drawImage(sh, Math.cos(i * Math.PI / 6) * 2, Math.sin(i * Math.PI / 6) * 2); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, o.width, o.height); g.globalCompositeOperation = 'destination-out'; g.drawImage(sh, 0, 0); g.drawImage(sh, 0, 0); }
    flat(ctx, () => { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 6; ctx.translate(a.x, a.y); if (a.rot) { ctx.translate(0, -17); ctx.rotate(a.rot); ctx.translate(0, 17); } ctx.drawImage(o, q.X, q.Y, q.W, q.H, -q.W / 2 * k, -q.foot * k, q.W * k, q.H * k); ctx.restore(); }); return true;
  }

  /* ── her rooms ── */
  const lit = (ship, r) => { if (ship._lampsOf && !ship._lampsOf(r)) return false; if (!ship.lightsOn()) return false; const s = r.system; return !s || (s.type === 'reactor' ? s.workingLevels > 0 && !s._offline : !s.isDisabled()); };
  /* A CELL IS WHAT IS SEEN BETWEEN TWO POSTS (update400, jj 08:39, with a picture: the red and the dark ended short of the wall on the right): a
     bay or the lift, everything through its open side — the back wall, the module, the deck, the near face of the wall on its right with its
     lamps — but not what is seen through that wall's door: that is the next one's. Posts, ceilings and ducts keep their own light. */
  const post = 3.4;
  function hole(c, ship, q, h = 84.5) { [[q.x0 + post, q.yt - 1], [q.x1 - post, q.yt - 1], [q.x1 - post, q.yt + h], [q.x0 + post, q.yt + h]].forEach(([x, y], i) => { const p = P(ship, x, y, B0 - 2); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); }
  /** The opening of the door in the wall at x, on that wall's near face: the frame stands round it, not under it. */
  function doorway(c, ship, x, yt, y1 = 84) { [[-17.8, 25.5], [9.8, 25.5], [9.8, y1], [-17.8, y1]].forEach(([d, y], i) => { const p = P(ship, x - 4.4, yt + y, d); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); }
  /** `fn` over all that is seen of a cell and nothing else. */
  function inCell(c, ship, q, h, fn) {
    c.save(); c.beginPath(); hole(c, ship, q, h); if (q.next) doorway(c, ship, q.x1, q.yt); c.clip('evenodd'); fn(); c.restore();
    if (q.prev) { c.save(); c.beginPath(); hole(c, ship, q.prev, h); c.clip(); c.beginPath(); doorway(c, ship, q.x0, q.yt); c.clip(); fn(); c.restore(); }
  }
  /** Her cells as they are now: `red` how much of it (no air), `dark` (no power). The lift is as its two neighbours are. */
  /* THE LIGHTS OF A ROOM TAKE THEIR TIME (update408, jj 31.12: „musi się wygaszać i rozpalać powoli, tak jak na statku kosmicznym … nie że pyk i jest albo nie”): they sink in a
     second and a half, and come up in two, without a flicker. `_isoLux`: 0 dark … 1 lit; what is seen of it: `dim`. */
  const LUX = { on: 1, up: 1 / 1.9, down: 1 / 1.5 };
  function dimOf(ship, key, want) {
    const L = ship._isoLux ??= {}, v0 = L[key] ?? want; if (!LUX.on) { L[key] = want; return 1 - want; } const v = L[key] = v0 < want ? Math.min(want, v0 + LUX.up * _dt) : Math.max(want, v0 - LUX.down * _dt); if (v >= 1) return 0; if (v <= 0) return 1;
    return 1 - v * v * (3 - 2 * v);
  }
  function cells(ship) {
    return ship._isoCells = decks(ship).map((E, k) => {
      const L = E.slice(0, -1).map((x0, i) => { const r = bay(ship, x0, 60 + k * 105), f = r ? airOf(ship, r) : 1; return { x0, x1: E[i + 1], yt: 60 + k * 105, k, r, red: r && f < 0.7 ? 0.50 * (1 - f / 0.7) : 0, dim: r ? dimOf(ship, r.id, lit(ship, r) ? 1 : 0) : 0, dark: false, hit: r?._hitFlash ?? 0 }; });
      L.forEach((q, i) => { q.prev = L[i - 1] ?? null; q.next = L[i + 1] ?? null; if (!q.r) { q.red = ((q.prev?.red ?? 0) + (q.next?.red ?? 0)) / 2; q.dim = Math.max(dimOf(ship, 'x' + k + ':' + i, ship.lightsOn() ? 1 : 0), Math.min(q.prev?.dim ?? 0, q.next?.dim ?? 0)); } q.dark = q.dim > 0.01; }); return L;
    });
  }
  /** A wall drawn again over her people, in the light and the air of the cell on its left: its face looks there. */
  function wallAt(c, ship, q, n, x, yt, d1) {
    const go = (name, img) => piece(c, ship, name, x - 14, x + 5, yt - 2, yt + 107, -49, d1, img); go(n); if (!q) return;
    if (q.dark) { c.save(); c.beginPath(); hole(c, ship, q); c.clip(); c.globalAlpha *= q.dim ?? 1; go(n + 'dark'); c.restore(); } if (q.red > 0) { c.save(); c.beginPath(); hole(c, ship, q); c.clip(); c.globalAlpha *= q.red; go(n, solid(ship, n, RED)); c.restore(); }
  }
  function opening(c, ship, r, h = 84.5) { const x0 = pxOf(ship, r.x); c.beginPath(); hole(c, ship, { x0, x1: x0 + r.w * 1.5, yt: pyOf(ship, r.y) }, h); }      // the hole she is looked into through
  /** The frame round one of her rooms (the pen is the caller's). False: not in 3D. */
  function frameRoom(c, ship, r, fill = null) { if (!on() || !has(ship) || !r) return false; opening(c, ship, r); c.stroke(); if (fill) { c.fillStyle = fill; c.fill(); } return true; }
  const signs = { on: true };
  const airOf = (ship, r) => { const ro = ship.oxygen.getRoom(r.id), a = ro ? (ro.level ?? ro.o2 ?? ro.oxygen ?? 100) : 100; return a > 1 ? a / 100 : a; };
  /** The colour of a room in trouble lies on all of it (jj): grey without power (the dark picture), red without air. */
  function rooms(c, ship) { ship._isoCells.flat().forEach(q => { if (q.dark) inCell(c, ship, q, 105, () => { const g = c.globalAlpha; c.globalAlpha = g * q.dim; layer(c, ship, 'dark'); c.globalAlpha = g; }); }); }
  function tints(c, ship, k) {
    ship._isoCells[k].forEach(q => {
      const wash = (col) => inCell(c, ship, q, 84.5, () => { c.fillStyle = col; const p = P(ship, q.x0, q.yt, 0); c.fillRect(p.x - 90, p.y - 90, 330, 260); });
      if (q.red > 0) wash(`rgba(255,40,60,${q.red})`); if (q.hit > 0) { wash(`rgba(255,255,255,${0.6 * q.hit})`); c.save(); opening(c, ship, q.r); c.strokeStyle = `rgba(255,90,110,${q.hit})`; c.lineWidth = 2; c.stroke(); c.restore(); }
    });
  }
  /* ══ HER MACHINES RUN (update407, jj 30.12 18:17: „do każdego modułu małą animację, powietrze — kręcenie się wentylacji itd."). Every part of a machine
     that moves has its pictures on the house's sheet (tools/blender/iso_mods.py), cut to where it moves and lit as it stands there; they lie over the still
     one in its bay, under her people. A module runs as hard as the power in it, winds up, winds down, and stands without any. ══ */
  const RUN = { on: true, up: 1.6, down: 0.8 };
  /** How hard it runs now: 0 stands, 1 is its own pace. */
  const DODGE = 0.9, _wall = () => (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  function urge(ship, r, k) {
    const s = r.system; if (k === 'hold' || !s) return 0.8; if (s.type === 'reactor') return 1; const p = s.power ?? 0; if (!p) return 0; const n = 0.55 + 0.45 * Math.min(1, p / Math.max(1, s.level ?? 1));
    if (k === 'piloting') return s._dodge && _wall() - s._dodge.t < DODGE ? 2.4 : 0;      // the yoke is swung in a dodge and at no other time (update408, jj 31.12)
    if (k === 'engines') return ship.enginesRunning() ? n * (1 + 0.8 * (ship._burnGlow ?? 0)) : 0.12; if (k === 'cloaking') return s.cloakActive ? 2.6 : n * 0.7; if (k === 'medbay') return ship.crew.some(m => m && m._isoBed && m.roomId === r.id) ? 1.3 : n * 0.6;
    if (k === 'autorepair') return ship.drones.some(d => d.working) ? 1.4 : n * 0.6; if (k === 'artillery') return (ship.missileCount?.() ?? 0) > 0 ? (gunIn(ship, r) ? 0.9 : 0.4) : 0; if (k === 'shields') return (ship.shieldBars ?? 0) < (ship.shieldMax ?? 0) ? 1.6 : n; return n;
  }
  const gunIn = (ship, r) => ship.weapons?.find(w => w && ship.weaponRoomFor?.(w) === r) ?? null;
  /** What is not a matter of time: how far the gun of this bay is charged, how many lie in the ice (0 .. 1). */
  const stateOf = (ship, r, k) => (k === 'carbonite' ? Math.min(2, ship.crew.filter(m => m && !m.dead && (m.frozen || m.isPrisoner) && (m.roomId === r.id || m.frozen)).length) / 2 : gunIn(ship, r)?._isoCh ?? 0);
  /** A round light of this colour, painted once. */
  const _halo = new Map();
  function halo(col) { if (_halo.has(col)) return _halo.get(col); const k = canvas(64, 64), g = k.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${col},1)`); q.addColorStop(0.35, `rgba(${col},0.42)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); _halo.set(col, k); return k; }
  function shine(c, p, R, col, a) { if (a <= 0.01) return; const g = c.globalAlpha; c.globalAlpha = g * Math.min(1, a); c.drawImage(halo(col), p.x - R, p.y - R, R * 2, R * 2); c.globalAlpha = g; }
  /* the breath of light round what burns in it: x from the bay's left wall, px over the deck, depth, how wide, its colour, how strong, beats a second */
  const LIGHTS = { reactor: [[111, 24, 22, 27, '255,170,70', 0.46, 0.9]], shields: [[114, 26, 22, 25, '80,155,255', 0.42, 0.55], [138, 46, 26, 9, '120,185,255', 0.5, 1.1], [91, 46, 26, 9, '120,185,255', 0.5, 1.1]], cloaking: [[115, 22, 22, 26, '200,80,255', 0.34, 0.4]], engines: [[117, 13.6, 20, 19, '255,95,60', 0.34, 2.1], [117, 35.4, 20, 19, '255,95,60', 0.34, 2.5]],
    oxygen: [[138.5, 22, 18, 15, '90,190,255', 0.26, 0.5]], tractor: [[115, 25, 16, 22, '70,240,230', 0.34, 0.8]], carbonite: [[116, 28, 18, 26, '130,215,255', 0.15, 0.25]], medbay: [[144, 37, 30, 9, '130,235,255', 0.4, 0.7]], piloting: [[137, 35, 22, 12, '120,225,255', 0.4, 0.45]], autorepair: [[134, 22, 22, 8, '110,255,170', 0.42, 1]], artillery: [[138, 5, 16, 9, '255,190,70', 0.34, 1.2]], hangar: [[242, 23, 30, 24, '95,150,255', 0.22, 0.3]] };
  const _cellOf = (ship, r) => ship._isoCells?.flat().find(q => q.r === r);
  function machines(c, ship, t, dt) {
    if (!RUN.on) return; const U = mods(ship), S = IMG[U.sheet]; if (!S) return;
    ship.rooms.forEach((r, n) => {
      const k = kindOf(ship, r), cell = U.at[k]; const on_ = lit(ship, r); if (!cell || !on_ && !((r._isoRun?.v ?? 0) > 0.01)) { if (r._isoRun) r._isoRun.v = 0; return; }
      const x0 = pxOf(ship, r.x), yt = pyOf(ship, r.y), q = r._isoRun ??= { v: 0, u: [] }, want = on_ ? urge(ship, r, k) : 0, go = cell.go, lux = 1 - (ship._isoLux?.[r.id] == null ? 0 : (_cellOf(ship, r)?.dim ?? 0)); q.v += Math.max(-RUN.down * dt, Math.min(RUN.up * dt, want - q.v));
      c.save(); c.globalAlpha *= lux; if (go) go.forEach((p, i) => {
        const L = p.at.length / 2; let f; if (p.mode === 'state') f = Math.round(stateOf(ship, r, k) * (L - 1)); else { q.u[i] = (q.u[i] ?? n * 1.7) + dt * p.fps * q.v; f = Math.floor(q.u[i]) % (p.mode === 'swing' ? 2 * L - 2 : L); if (f >= L) f = 2 * L - 2 - f; }
        if (f || p.mode === 'state') lay(c, ship, x0, yt, S, p.at[f * 2], p.at[f * 2 + 1], { rx: cell.rx, ry: cell.ry, w: p.w, h: p.h }, p.x / FHD, p.y / FHD); (q.f ??= [])[i] = f / Math.max(1, L - 1);
      }); c.restore();
      const at = (x, h, d) => P(ship, x0 + x, yt + 84 - h, d); c.save(); c.globalCompositeOperation = 'lighter';
      (LIGHTS[k] ?? []).forEach(([x, h, d, R, col, a, f], i) => shine(c, at(x, h, d), R, col, a * Math.min(1.25, q.v) * (0.74 + 0.26 * Math.sin(t * f * 6.28 + n * 1.3 + i))));
      if (k === 'oxygen') { c.globalCompositeOperation = 'source-over'; water(c, ship, at, t); c.globalCompositeOperation = 'lighter'; }
      if (k === 'weapons') { const w = gunIn(ship, r), e = w?._isoCh ?? 0, z = w ? Math.max(0, 1 - (t - (w._isoShot ?? -9)) / 0.35) : 0, p = at(128.5, 24, 22); shine(c, p, 14 + 12 * e, '255,60,95', q.v * (0.10 + 0.5 * e * e) * (0.8 + 0.2 * Math.sin(t * (4 + 9 * e)))); if (z > 0) { shine(c, p, 40, '255,170,180', z); const m = at(128.5, 46, 22); c.strokeStyle = `rgba(255,220,225,${z})`; c.lineWidth = 5 * z; c.beginPath(); c.moveTo(p.x, p.y + 9); c.lineTo(m.x, m.y); c.stroke(); } }
      if (k === 'autorepair' && q.f?.[0] > 0.93 && q.v > 0.1) { const p = at(134, 24, 16); shine(c, p, 13, '255,235,170', 0.9); c.strokeStyle = '#ffe7a0'; c.lineWidth = 0.9; for (let i = 0; i < 5; i++) { const g = t * 13 + i * 1.257, l = 3 + (t * 70 + i * 23) % 9; c.beginPath(); c.moveTo(p.x + Math.cos(g) * l * 0.5, p.y + Math.sin(g) * l * 0.35); c.lineTo(p.x + Math.cos(g) * l, p.y + Math.sin(g) * l * 0.7 + l * 0.2); c.stroke(); } }
      c.globalCompositeOperation = 'source-over'; if (k === 'carbonite') for (let i = 0; i < 6; i++) { const u = (t * 0.16 + i / 6) % 1, p = at((i % 2 ? 131 : 100) + 7 * Math.sin(i * 2.6) + 5 * u, 7 - 6 * u, 12 - 16 * u); shine(c, p, 5 + 6 * u, '225,240,250', 0.30 * q.v * Math.sin(Math.PI * u)); }      // cold comes off it and lies down on the floor
      if (r.system && !signs.on) monitor(c, ship, r, k, at(54.4, 43, B1 - 8.4), t, q.v); c.restore();
    });
  }
  /* THE GLASS SAYS HOW MUCH AIR SHE HAS (update411, jj 1.01: „zbiornik powinien być błękitny i jego poziom = % zbiornika O2”): the picture is a full glass of blue water; what her air tank lacks is taken out of
     it from above, with a surface that rocks a little and turns red and quick when there is next to nothing. */
  function water(c, ship, at, t) {
    if (typeof Tanks === 'undefined' || !(Tanks.capacity(ship, 'air') > 0)) return; const f = Math.max(0, Math.min(1, Tanks.frac(ship, 'air'))), v = ship._isoWater = ship._isoWater == null ? f : ship._isoWater + (f - ship._isoWater) * Math.min(1, _dt * 2), low = v < 0.25;
    const H0 = 7.4, H1 = 37.6, R = 6.3, D = 20.3, top = at(138.5, H1, D), lev = at(138.5, H0 + (H1 - H0) * v + 0.35 * Math.sin(t * 1.7), D), bot = at(138.5, H0, D), rx = R * K * 0.01, ry = rx * sE;
    c.save(); if (v < 0.985) {
      c.beginPath(); c.moveTo(top.x - rx, top.y); c.lineTo(lev.x - rx, lev.y); c.ellipse(lev.x, lev.y, rx, ry, 0, Math.PI, 0, true); c.lineTo(top.x + rx, top.y); c.ellipse(top.x, top.y, rx, ry, 0, 0, Math.PI, false); c.closePath(); const g = c.createLinearGradient(top.x - rx, 0, top.x + rx, 0); g.addColorStop(0, 'rgba(16,24,36,0.96)'); g.addColorStop(0.3, 'rgba(66,86,108,0.90)'); g.addColorStop(0.45, 'rgba(26,36,50,0.94)'); g.addColorStop(1, 'rgba(8,12,20,0.97)'); c.fillStyle = g; c.fill();
      c.beginPath(); c.ellipse(lev.x, lev.y, rx, ry, 0, 0, 7); c.fillStyle = low ? '#ff7a86' : '#9fe0ff'; c.fill(); c.strokeStyle = low ? '#ffd0d5' : '#e6f8ff'; c.lineWidth = 0.6; c.stroke();
    }
    if (low && v > 0.01) { c.globalAlpha *= 0.35 + 0.25 * Math.sin(t * 7); c.fillStyle = '#ff3a4a'; c.fillRect(bot.x - rx, lev.y, rx * 2, bot.y - lev.y + ry); }
    c.restore();
  }
  /** What its screen on the wall says: lines of light, small, never the same twice. 26 x 14 px of her side. */
  function monitor(c, ship, r, k, p0, t, v) {
    if (v < 0.05) return; const s = r.system, z = K * 0.01, col = tone(s), L = (n, fn) => { c.beginPath(); for (let i = 0; i <= n; i++) { const x = 1.5 + 23 * i / n, y = 7 + fn(i / n, x); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }, bar = (x, h, w = 2.4) => c.fillRect(x, 12.5 - h, w, h), arc = (x, y, R, a = 0, b_ = 7) => { c.beginPath(); c.arc(x, y, R, a, b_); c.stroke(); };
    c.save(); c.transform(z * cA, -z * sA * sE, 0, z * cE / C12, p0.x, p0.y); c.globalAlpha *= Math.min(1, v) * (0.86 + 0.14 * Math.sin(t * 23 + p0.x)); c.fillStyle = `rgba(${rgb(col)},0.16)`; c.fillRect(0, 0, 26, 14); c.strokeStyle = c.fillStyle = col; c.lineWidth = 1.25; c.lineJoin = 'round';
    if (k === 'medbay') L(23, (u) => { const w = (u * 2 - t * 0.9 % 1 + 2) % 1; return w > 0.40 && w < 0.46 ? -5 : w >= 0.46 && w < 0.52 ? 4 : w > 0.66 && w < 0.76 ? -1.6 : 0; });
    else if (k === 'cloaking') { L(20, (u) => Math.sin(u * 9 + t * 5) * 3.6); c.globalAlpha *= 0.5; L(20, (u) => Math.sin(u * 14 - t * 3) * 2.6); }
    else if (k === 'oxygen') { const f = Math.max(0, Math.min(1, ship.oxygen?.averageO2?.() ?? airOf(ship, r))); L(16, (u) => 5 - 9.5 * f * (0.82 + 0.18 * Math.sin(u * 7 + t * 2.4))); c.globalAlpha *= 0.35; c.fillRect(1.5, 12.5 - 9.5 * f, 23, 9.5 * f); }
    else if (k === 'reactor' || k === 'engines') for (let i = 0; i < 6; i++) bar(2 + i * 3.9, 3 + 7.5 * Math.abs(Math.sin(t * (1.1 + i * 0.23) + i * 1.9)) * Math.min(1, v));
    else if (k === 'weapons') { const f = gunIn(ship, r)?._isoCh ?? 0; arc(8, 7, 4.2); c.beginPath(); c.moveTo(8, 0.8); c.lineTo(8, 13.2); c.moveTo(1.8, 7); c.lineTo(14.2, 7); c.stroke(); c.fillRect(17, 12.5 - 11 * f, 6.5, 11 * f); }
    else if (k === 'artillery') for (let i = 0; i < Math.min(5, ship.missileCount?.() ?? 0); i++) { c.fillRect(2.5 + i * 4.6, 5, 2.6, 7.5); c.beginPath(); c.moveTo(2.5 + i * 4.6, 5); c.lineTo(3.8 + i * 4.6, 1.5); c.lineTo(5.1 + i * 4.6, 5); c.fill(); }
    else if (k === 'shields') { c.beginPath(); c.moveTo(8, 7); c.lineTo(13, 5); c.lineTo(18, 7); c.lineTo(13, 9); c.closePath(); c.fill(); for (let i = 0; i < Math.max(0, ship.shieldBars ?? 0); i++) { c.beginPath(); c.ellipse(13, 7, 7.4 + i * 2.2, 3.9 + i * 1.1, 0, 0, 7); c.stroke(); } }
    else if (k === 'piloting') { for (let i = 0; i < 5; i++) c.fillRect(25 - (t * 5 + i * 5.3) % 24, 2 + (i * 4.7) % 10, 1.5, 1.5); c.beginPath(); c.moveTo(5, 3.5); c.lineTo(11.5, 7); c.lineTo(5, 10.5); c.closePath(); c.fill(); }
    else if (k === 'tractor') for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; c.beginPath(); c.ellipse(13, 7, 11.5 * (1 - u) + 0.5, 6 * (1 - u) + 0.4, 0, 0, 7); c.stroke(); }
    else if (k === 'hangar') { const f = typeof Fighters !== 'undefined' ? Fighters.of(s) : null, u = f?.lift ?? 0; c.fillRect(3, 3 + 7 * u, 14, 2.2); c.beginPath(); c.moveTo(20.5, u > 0.02 && u < 0.98 && Math.sin(t * 8) < 0 ? 7 : 3); c.lineTo(23.5, 7); c.lineTo(20.5, 11); c.stroke(); c.globalAlpha *= 0.4; c.strokeRect(2, 2, 16, 10); }
    else if (k === 'carbonite') for (let i = 0; i < 3; i++) { const g = t * 0.5 + i * 1.047; c.beginPath(); c.moveTo(13 - Math.cos(g) * 5.4, 7 - Math.sin(g) * 5.4); c.lineTo(13 + Math.cos(g) * 5.4, 7 + Math.sin(g) * 5.4); c.stroke(); }
    else { arc(7.5, 7, 4.6, t * 3, t * 3 + 4.4); for (let i = 0; i < 3; i++) { const w = 3 + 7 * Math.abs(Math.sin(t * 0.8 + i * 1.4)); c.fillRect(14.5, 2.4 + i * 3.8, w, 1.8); } }
    c.restore();
  }
  const tone = (s) => (typeof ShipConsole !== 'undefined' ? ShipConsole.modColor(s.type) : '#c8e8ff');
  /* THE MODULE'S SIGN AND ITS PLATE (406: on the face of the deck; 410: on the wall, with its bars). Since update411 they are two things (jj 1.01: „ikonka tylko mała, aby nie wystawała, na ścianie, bez info
     pipów, tam gdzie jest na nią miejsce” and „info o module — ikona i pipy — na podłodze, na kanale wentylacyjnym: TAB włącza i wyłącza nasze i wroga; najeżdżając na moduł, tylko info tego modułu; najeżdżając
     na info, więcej info w oknie”): a small sign flat on the back wall over the desk, always there; and the plate — the sign, a bar for each level — on the near face of the deck, over the vent, when the
     pointer is on its module or TAB has called them all. A module with nothing left of it shows its plate unasked. */
  const SIGN = { x: 65, y: 41.5, s: 12.5, d: 34 }, PLATE = { x: 9, y: 86.4, h: 17, icon: 18.5, bar: 6.2, d: -47.5, row: 8 }, SHOW = { all: false };
  const plateW = (s) => PLATE.icon + Math.min(PLATE.row, s.level ?? 0) * PLATE.bar + 3;
  /** Its four corners on the screen. */
  function plateOf(ship, r) { if (!r?.system || !has(ship)) return null; const x = pxOf(ship, r.x) + PLATE.x, y = pyOf(ship, r.y) + PLATE.y, w = plateW(r.system); return [[x, y], [x + w, y], [x + w, y + PLATE.h], [x, y + PLATE.h]].map(([a, b]) => P(ship, a, b, PLATE.d)); }
  const boundsOf = (L) => { const x = L.map(p => p.x), y = L.map(p => p.y), x0 = Math.min(...x), y0 = Math.min(...y); return { x: x0, y: y0, w: Math.max(...x) - x0, h: Math.max(...y) - y0, poly: L }; };
  /** The plate of a module of hers on the screen; null when it is not a 3D view. */
  function plateRect(ship, sys) { const r = on() && sys && ship?.rooms?.find(q => q.system === sys), L = r && plateOf(ship, r); if (r) sys._isoCall = _wall(); return L ? boundsOf(L) : null; }
  /** A room as it is seen: the whole opening of the bay, leaning as she does. */
  function bayRect(ship, r) { if (!on() || !has(ship) || !r) return null; const x = pxOf(ship, r.x), y = pyOf(ship, r.y), w = r.w * 1.5; return boundsOf([[x + post, y - 1], [x + w - post, y - 1], [x + w - post, y + 84.5], [x + post, y + 84.5]].map(([a, b]) => P(ship, a, b, B0 - 2))); }
  const plane2 = (c, p) => { const k = K * 0.01; c.transform(k * cA, -k * sA * sE, 0, k * cE / C12, p.x, p.y); };      // her side's own plane: x along her, y down
  const stateSign = (ship, r, s) => { const n = s.level ?? 0, bad = s.damagedLevels ?? 0, run = lit(ship, r) && (s.type === 'reactor' || (s.power ?? 0) > 0); return { n, bad, run, gone: n > 0 && bad >= n, live: s.type === 'reactor' ? n - bad : Math.min(n - bad, s.power ?? 0), col: tone(s) }; };
  /** The small signs on the walls: people walk before them. */
  function wallSigns(c, ship, t) {
    if (!signs.on || typeof Renderer === 'undefined' || !Renderer.drawSystemIcon) return; const z = SIGN.s;
    ship.rooms.forEach(r => {
      const s = r.system; if (!s || !has(ship)) return; const q = stateSign(ship, r, s), p = P(ship, pxOf(ship, r.x) + SIGN.x, pyOf(ship, r.y) + SIGN.y, SIGN.d); c.save(); plane2(c, p);
      c.fillStyle = q.gone ? 'rgba(58,13,20,0.92)' : 'rgba(10,14,22,0.86)'; c.beginPath(); c.roundRect(0, 0, z, z, 2); c.fill(); c.strokeStyle = q.gone ? '#ff4a5a' : q.run ? q.col : '#4a5464'; c.globalAlpha *= 0.8; c.lineWidth = 0.7; c.stroke(); c.globalAlpha /= 0.8;
      if (q.gone) c.globalAlpha *= Math.sin(t * 9) > -0.3 ? 1 : 0.3; try { Renderer.drawSystemIcon(c, s.type, z / 2, z / 2, z - 1.5, q.gone ? '#ff6a78' : q.run ? '#ffffff' : '#8390a2', 1, true); } catch (e) { /* a picture */ } c.restore();
    });
  }
  /** Is her plate of this room up now? */
  const known = () => { if (SHOW.got) return; SHOW.got = true; try { SHOW.all = !!Save.getSetting?.('modulePlates'); } catch (e) { /* off */ } };
  const plateUp = (ship, r) => !!r?.system && (SHOW.all || (ship._isoHot?.r === r && _T - ship._isoHot.t < 0.10) || (r.system._isoCall ?? -9) > _wall() - 0.25);
  function plates(c, ship, t) {
    if (!signs.on || typeof Renderer === 'undefined' || !Renderer.drawSystemIcon) return;
    known(); ship.rooms.forEach(r => {
      const s = r.system, L = s && plateOf(ship, r); if (!L) return; const was = r._isoPl ?? 0, up = plateUp(ship, r), v = r._isoPl = Math.max(0, Math.min(1, was + (up ? 9 : -6) * Math.max(_dt, 0.008))); if (v <= 0.02) return;
      const q = stateSign(ship, r, s), w = plateW(s), h = PLATE.h, hot = ship._isoOver?.r === r && t - ship._isoOver.t < 0.10, two = q.n > PLATE.row;
      c.save(); c.globalAlpha *= v; plane2(c, L[0]);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.roundRect(-1.4, -1, w + 2.8, h + 2.8, 3.4); c.fill(); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, q.gone ? '#4a121b' : hot ? '#33445f' : '#232e42'); g.addColorStop(1, q.gone ? '#26090e' : hot ? '#1b2638' : '#0e131d'); c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h, 2.6); c.fill();
      c.strokeStyle = hot ? '#ffffff' : q.gone ? '#ff4a5a' : q.run ? q.col : '#5a6474'; c.lineWidth = hot ? 1.5 : 1; c.beginPath(); c.roundRect(0.4, 0.4, w - 0.8, h - 0.8, 2.4); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(2.4, 1.2, w - 4.8, 0.8);
      c.save(); if (q.gone) c.globalAlpha *= Math.sin(t * 9) > -0.3 ? 1 : 0.3; try { Renderer.drawSystemIcon(c, s.type, PLATE.icon / 2 + 0.3, h / 2 + 0.2, 15.5, q.gone ? '#ff6a78' : q.run ? '#ffffff' : '#93a0b2', 1, true); } catch (e) { /* a picture */ } c.restore();
      const H_ = two ? (h - 7) / 2 : h - 7.4; for (let i = 0; i < q.n; i++) { const X = PLATE.icon + i % PLATE.row * PLATE.bar, Y = 3.7 + (i >= PLATE.row ? H_ + 0.9 : 0), on_ = i < q.live && i < q.n - q.bad; c.fillStyle = i >= q.n - q.bad ? '#ff2d44' : on_ ? '#2dffa0' : '#3a4558'; c.fillRect(X, Y, PLATE.bar - 1.7, H_); c.fillStyle = `rgba(255,255,255,${on_ ? 0.45 : 0.14})`; c.fillRect(X, Y, PLATE.bar - 1.7, 1); }
      c.restore();
    });
  }
  /* WHAT THE POINTER IS ON (update400: „info na modułach jak najedziemy”; update411): a module — its plate comes up and nothing else opens; the plate itself — the window with more. Returns the module whose
     window should be open. */
  function moduleAt(ship, X, Y) {
    if (!on() || !has(ship)) return null; const inside = (L) => { let n = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if ((L[i].y > Y) !== (L[j].y > Y) && X < (L[j].x - L[i].x) * (Y - L[i].y) / (L[j].y - L[i].y) + L[i].x) n = !n; return n; };
    const box = (r, x0, x1, y0, y1, d) => { const x = pxOf(ship, r.x), y = pyOf(ship, r.y); return inside([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([a, b]) => P(ship, x + a, y + b, d))); };
    const over = ship.rooms.find(r => r.system && (r._isoPl ?? 0) > 0.3 && inside(plateOf(ship, r))); if (over) { ship._isoHot = { r: over, t: _T }; ship._isoOver = { r: over, t: _T }; return over.system; }
    const r = ship.rooms.find(q => q.system && box(q, 2, q.w * 1.5 - 2, 2, 105, B0)); if (r) ship._isoHot = { r, t: _T }; return null;
  }
  /** TAB: all the plates, hers and theirs, or none but the one under the pointer. */
  function showPlates(v = !SHOW.all) { SHOW.all = !!v; try { Save.setSetting?.('modulePlates', SHOW.all); } catch (e) { /* for this time only */ } return SHOW.all; }
  /** The air of the room, five lamps on the wall by its door: blue, then yellow, then the last one red. */
  function air(c, ship, x, yt) {
    const r = ship.rooms.find(q => Math.abs(pxOf(ship, q.x + q.w) - x) < 5 && Math.abs(pyOf(ship, q.y) - yt) < 20) ?? null; if (!r) return;
    const f = airOf(ship, r), n = f <= 0.02 ? 0 : Math.max(1, Math.round(f * 5)), col = n > 3 ? '#5fd0ff' : n > 1 ? '#ffc53a' : '#ff3448', X = x - 5.4, D0_ = -38, D1_ = -28, q = (y, d) => P(ship, X, y, d), low = n < 2 && Math.sin(_T * 9) > 0;
    const quad = (y0, y1, a, b) => { c.beginPath(); [[y0, a], [y0, b], [y1, b], [y1, a]].forEach(([y, d], i) => { const p = q(y, d); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); c.fill(); };
    c.save(); c.fillStyle = 'rgba(5,8,13,0.95)'; quad(yt + 32, yt + 72, D0_ - 2, D1_ + 2);
    for (let i = 0; i < 5; i++) { const y = yt + 64.6 - i * 7.6, on_ = i < n && !(low && i === 0); c.fillStyle = on_ ? col : 'rgba(70,84,104,0.55)'; quad(y, y + 5.4, D0_, D1_); } c.restore();
  }
  const near = (x, E) => E.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  /** The door in the wall at x: a leaf that goes up; at the bow a hatch as thick as her side, that slides into the wall. */
  function door(c, ship, x, yt, t) {
    ship.doors.forEach(d => {
      const deck = deckAt(ship, pyOf(ship, d.y)), y0 = 60 + deck * 105, px = near(pxOf(ship, d.x), decks(ship)[deck]); if (px !== x || y0 !== yt) return; const k0 = Math.max(0, Math.min(1, d.openness ?? (d.open ? 1 : 0)), d._isoPass > _T ? 1 : 0); d._isoK ??= k0; d._isoK += Math.max(-1, Math.min(1, (k0 - d._isoK) * 1e3)) * Math.min(Math.abs(k0 - d._isoK), _dt * (d.isAirlock ? 1.9 : 3.6)); const k = d._isoK;
      if (d.isAirlock && x === 128) { const m = P(ship, 133, y0 + 44, B0 - 8); c.fillStyle = 'rgba(6,9,16,0.85)'; c.beginPath(); c.roundRect(m.x - 5, m.y - 4, 10, 8, 2); c.fill(); c.fillStyle = k > 0.5 ? '#ff2d44' : '#22f08e'; c.beginPath(); c.arc(m.x, m.y, 2.2, 0, 7); c.fill(); return; }
      const q = ship._isoCells[deck].find(z => z.x1 === px) ?? null, veil = (n, go) => { if (q?.dark) { c.save(); c.globalAlpha *= 0.60; go(solid(ship, n, NIGHT)); c.restore(); } if (q?.red > 0) { c.save(); c.globalAlpha *= q.red; go(solid(ship, n, RED)); c.restore(); } };      // the door in the light and the air of the room it is seen from
      const mouth = (L) => { c.beginPath(); L.forEach(([X, y, dd], i) => { const p = P(ship, X, y0 + y, dd); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); }, bowl = [[px - 4, 25, -18.6], [px - 8.6, 25, 10.6], [px - 8.6, 80.4, 10.6], [px - 4, 80.4, -18.6]];
      if (d.isAirlock) {
        if (k > 0.02) { const m = P(ship, px + 12, y0 + 56, -4), g = c.createRadialGradient(m.x, m.y, 2, m.x, m.y, 20); g.addColorStop(0, `rgba(255,60,70,${0.50 * k * (0.7 + 0.3 * Math.sin(t * 7))})`); g.addColorStop(1, 'rgba(255,60,70,0)'); c.save(); mouth(bowl); c.clip(); c.fillStyle = g; c.fillRect(m.x - 22, m.y - 30, 44, 60); c.restore(); }
        if (k < 0.995) { const o = P(ship, px, y0, 0), base = P(ship, bowOf(ship, 0), 60, 0), go = (i) => layer(c, ship, 'hatch', o.x - base.x + DEP.x * 31 * k, o.y - base.y + DEP.y * 31 * k, i); c.save(); mouth(bowl); c.clip(); go(); veil('hatch', go); c.restore(); }
        lamp(c, P(ship, px - 12.6, y0 + 33, -23), k > 0.5 ? '#ff2d44' : '#22f08e', 1.9); return;
      }
      if (k < 0.995) {                                                        // two halves (update400): one goes up behind the lintel, one down behind the sill, and the frame stays clear of both
        const o = P(ship, px, y0, 0), base = P(ship, H(ship).lift + 45, 60, 0), u = k * k * (3 - 2 * k) * K * 0.01 * cE / C12, half = (n, dy) => { const go = (i) => layer(c, ship, n, o.x - base.x, o.y - base.y + dy, i); go(); veil(n, go); };
        c.save(); c.beginPath(); doorway(c, ship, px, y0, 82.6); c.clip(); half('leaf_down', 42 * u); half('leaf_up', -38 * u); c.restore();
      }
      lamp(c, P(ship, px - 5, y0 + 33, -21), d.hackT > 0 ? '#ffb020' : d.mode === 'closed' ? '#ff2d44' : '#22f08e', 1.7);
    });
  }
  const lamp = (c, p, col, r) => { c.save(); c.fillStyle = col; c.globalAlpha *= 0.28; c.beginPath(); c.ellipse(p.x, p.y, r * 2, r * 1.3, 0, 0, 7); c.fill(); c.globalAlpha /= 0.28; c.beginPath(); c.ellipse(p.x, p.y, r, r * 0.62, 0, 0, 7); c.fill(); c.restore(); };      // no blur: it is the slowest thing a canvas does
  /* THE LIFT IN ITS OWN SHAFT (update410, jj 1.01: „winda i ściana po lewej koło windy zła, ściana jest przezroczysta, widać kreski … winda jak jedzie w dół, powinna znikać pod podłogą"). The wall
     on its left is a wall again, the car stands in the opening of the bay and is seen through it and nowhere else. Its floor is a hatch: shut, and people walk over it; open while the car goes through,
     and what of the car is under that deck is under it. */
  /* BY THE WALL (update411, jj 1.01: „winda jeździ na środku, a powinna pod ścianą”): a car of its own (tools/blender/iso_lift.py) on two rails of the near half of the wall at its right, between the doorway and
     the open side — in plain sight, the middle of the bay free for whoever crosses it, a hole as big as the car in the floor while it goes through. */
  const CAR = { x: 41.2, d: -31, px: 29, rim: -43.5, w: 25, back: -18.5 };      // the wall it hangs on, the depth of its middle; where he who rides stands; the edges of the hole
  function lift(c, ship, t, k) {
    (ship.elevators?.shafts ?? []).forEach(s => {
      const X = liftBy(ship, pxOf(ship, s.x)), levels = decks(ship).map((E, i) => (E.includes(X) ? i : -1)).filter(i => i >= 0); if (!levels.includes(k)) return;
      const cy = pyOf(ship, s._cabinY + FEET + DROP - 2), G = META.cars?.[H(ship).house], S = IMG.lift, riders = ship.crew.filter(m => m && m._ridingShaft === s && m._isoP && !m.carriedBy), top = 61 + k * 105, fl = 145 + k * 105, under = cy - fl, last = k === levels[levels.length - 1];
      const quad = (Q) => { Q.forEach((q, i) => { const p = P(ship, ...q); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); }, open = !last && under > 1.5 && under < 88 ? Math.min(1, under / 8, (88 - under) / 10) : 0;
      c.save(); c.beginPath(); quad([[X + 3, top, B0], [X + 42, top, B0], [X + 42, fl - 1, B0], [X + 3, fl - 1, B0]]); c.clip();
      for (const d of [-39.5, -22.5]) { const a = P(ship, X + CAR.x + 0.6, top, d), b = P(ship, X + CAR.x + 0.6, fl, d); c.lineCap = 'butt'; c.strokeStyle = '#0b0e14'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.strokeStyle = '#8f98a6'; c.lineWidth = 1.1; c.stroke(); }
      if (open) { c.save(); c.globalAlpha *= open; c.beginPath(); quad([[X + CAR.x - CAR.w, fl, CAR.rim], [X + CAR.x, fl, CAR.rim], [X + CAR.x, fl, CAR.back], [X + CAR.x - CAR.w, fl, CAR.back]]); c.fillStyle = '#05070b'; c.fill(); c.strokeStyle = '#d9a92e'; c.lineWidth = 1.5; c.stroke(); c.restore(); }
      if (under > -90 && under < 88) {
        c.beginPath(); quad([[X + 3, top, B0], [X + 42, top, B0], [X + 42, fl, under > 1.5 ? CAR.rim : B0 - 6], [X + 3, fl, under > 1.5 ? CAR.rim : B0 - 6]]); c.clip(); c.globalAlpha *= s.powered ? 1 : 0.6;
        const o = P(ship, X + CAR.x - 12, cy - 28, CAR.d); if (G && S) c.drawImage(S, G.sx, G.sy, G.w, G.h, o.x + G.rx / FHD, o.y + G.ry / FHD, G.w / FHD, G.h / FHD); riders.forEach(m => man(c, ship, m, t));
      }
      c.restore();
    });
  }
  /** Beside which door of the lift he waits for it: the one he came to, if there is a room behind it. */
  function byLift(ship, m) {
    const X = liftBy(ship, pxOf(ship, m.x)), E = decks(ship)[deckOf(ship, m)] ?? [], left = E.indexOf(X) > 0, right = E.includes(X + 45) && E.indexOf(X + 45) < E.length - 1, n = (Number(m.id) || 0) % 2; if (!left && !right) return { px: X + 30, d: FRONT };
    m._isoSide = m._isoSide && (m._isoSide < 0 ? left : right) ? m._isoSide : left && ((m._isoP?.px ?? X) < X + 22 || !right) ? -1 : 1; return { px: m._isoSide < 0 ? X - 15 - 16 * n : X + 61 + 16 * n, d: MID - 6 * n };
  }
  /* HOW THEY MOVE (update400, jj 29.12 08:33: „przemieszczanie się szczurów i pająków do poprawienia"). The rules put a rat half a module further
     in one jump and through a wall in none; what is seen runs after that place on its own feet: along the duct, under the lift, up its rail to the
     other deck, quicker when it is behind, and its legs go as far as it does. It changes its lane only as it runs, and sits when it is there. */
  const GAIT = { rat: { v: 92, step: 25 }, mouse: { v: 108, step: 17 }, spider: { v: 62, step: 15 } };
  const breed = (p) => (p.kind === 'spider' ? 'spider' : (p.level ?? 1) < 2 ? 'mouse' : 'rat');
  const laneOf = (p, t) => (Math.sin(t * 0.23 + String(p.id ?? '').split('').reduce((a, b) => (a * 31 + b.charCodeAt(0)) % 997, 7)) > 0 ? 27 : -33);
  function scurry(ship, t, dt) {
    ship.pests.forEach(p => {
      if (!p || p.dead || p.dormant || p.big) return; const r = ship.getRoomById(p.roomId); if (!r) return; const G = GAIT[breed(p)], to = p._climb ? ship.getRoomById(p._climb.to) ?? r : r, K_ = roomDeck(ship, to), was_ = p._isoV, rail = (was_?.climb != null && was_.rail != null ? was_.rail : liftBy(ship, was_?.x ?? pxOf(ship, p.x))) + 11, X = p._climb ? rail + 11 : Math.max(pxOf(ship, r.x) + 9, Math.min(pxOf(ship, r.x + r.w) - 9, pxOf(ship, p.x)));
      const q = p._isoV ??= { k: roomDeck(ship, r), x: X, d: laneOf(p, t), run: 0, f: p._facing ?? 1, v: 0 };
      if (p._pounce) { q.leap = Math.max(0, Math.min(1, p._pounce.t / PEST_TUNING.POUNCE_SECONDS)); q.k = K_; return; } q.leap = 0;
      if (q.climb != null) { const y1 = 161 + K_ * 105, dy = y1 - q.y, s = G.v * 0.75 * dt; q.run += s / G.step; q.climb = Math.sign(dy) || 1; if (Math.abs(dy) <= s) { q.k = K_; q.climb = null; q.d = 27; } else q.y += Math.sign(dy) * s; return; }
      const shaft = q.k !== K_ && (ship.elevators?.shafts ?? []).length > 0, tx = shaft ? rail : X, dx = tx - q.x, want = Math.min(G.v * (Math.abs(dx) > 90 ? 1.6 : 1), Math.abs(dx) * 5); q.v += (want - q.v) * Math.min(1, dt * 9); const s = Math.min(Math.abs(dx), q.v * dt);
      if (Math.abs(dx) > 0.8) { q.x += Math.sign(dx) * s; q.f = dx > 0 ? 1 : -1; q.run += s / G.step; const lane = shaft ? 27 : laneOf(p, t); q.d += Math.max(-1, Math.min(1, lane - q.d)) * Math.min(Math.abs(lane - q.d), s * 0.55); q.rest = 0; }
      else { q.rest = (q.rest ?? 0) + dt; if (shaft) { q.climb = K_ > q.k ? 1 : -1; q.rail = rail - 11; q.y = 161 + q.k * 105; } }
    });
  }
  /** Its picture now: eight to a row — six of a run, sitting, looking up (a spider: standing, ready to spring). */
  function vermin(p, q, leap = false) {
    const b = breed(p), z = (b === 'spider' ? 0.86 : b === 'mouse' ? 0.76 : 1.14) / FHD, still = (q.rest ?? 0) > 0.12 && q.climb == null && !leap, f = leap ? 7 : still ? 6 + (Math.sin(_T * 1.3 + q.x) > 0.72 ? 1 : 0) : ((Math.floor(q.run * 6) % 6) + 6) % 6, row = (b === 'spider' ? 2 : 0) + (q.f < 0 ? 1 : 0);
    return (c, x, y, up) => c.drawImage(IMG.vermin, f * 48, (up ? row - row % 2 : row) * 32, 48, 32, x - 24 * z, y - 24 * z, 48 * z, 32 * z);
  }
  /** Out through the grating onto a man, and back. */
  function leaps(c, ship, t) {
    ship.pests.forEach(p => {
      const q = p?._isoV; if (!q?.leap || p.dead || !p._pounce) return; const w = ship.crew.find(m => m.id === p._pounce.victimId), a = w?._isoAt?.ship === ship ? w._isoAt : null; if (!a) return;
      const o = P(ship, q.x, 146 + q.k * 105, MID), u = q.leap, k = Math.sin(Math.PI * u), x = o.x + (a.x - o.x) * Math.min(1, k * 1.15), y = o.y + (a.y - 19 - o.y) * k - 10 * Math.sin(Math.PI * Math.min(1, u * 2)) * (u < 0.5 ? 1 : 0); q.f = (a.x >= o.x) === (u < 0.5) ? 1 : -1; vermin(p, q, true)(c, x, y + 6);
    });
  }
  /** WHAT RUNS UNDER HER DECKS: rats, mice, spiders, and the cat after them. They wander across the duct: by the open side they are seen
   *  behind the bars, further in through the grating people walk on (jj). The rules keep them in the duct over the room; here it is the one under it. */
  function ducts(c, ship, k, t) {
    const seen = (id) => trial || !ship.pestVisible || ship.pestVisible(id), L = [];      // the trial shows them all: that is what they are there for
     /* two lanes: by the open side, behind the bars (-33), and right under the grating (+27: what runs there is seen down through it) */
    const add = (x, d, go) => {
      const s = P(ship, x, 161 + k * 105, d), near_ = Math.max(0, 1 - Math.min(Math.abs(d + 33), Math.abs(d - 27)) / 12), E = decks(ship)[k], i = Math.max(0, E.findIndex((e, j) => x < (E[j + 1] ?? 1e9)));
      const in_ = (fn) => { const q = ship._isoCells[k][i]; c.save(); if (q) { c.beginPath(); hole(c, ship, q, 106.5); c.clip(); } fn(); c.restore(); };      // seen in its own bay only: behind a post it is behind the post
      L.push({ d, i, go: () => in_(() => { const g = c.createRadialGradient(s.x, s.y - 5, 1, s.x, s.y - 5, 22); g.addColorStop(0, 'rgba(255,186,96,0.95)'); g.addColorStop(0.5, 'rgba(255,150,60,0.45)'); g.addColorStop(1, 'rgba(255,130,40,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.ellipse(s.x, s.y - 5, 22, 10, -0.18, 0, 7); c.fill(); c.restore(); go(s); }), over: () => { if (near_ > 0) in_(() => { c.globalAlpha *= 0.42 * near_; go(s); }); } });
    };
    const on_ = (r) => r && roomDeck(ship, r) === k;
    ship.pests.forEach(p => {
      if (!p || p.dead || p.big) return; const r = ship.getRoomById(p.roomId); if (!r || !seen(p.roomId)) return;
      if (p.dormant) { if (p.revealed && on_(r)) L.push({ d: 0, i: Math.max(0, decks(ship)[k].indexOf(near(pxOf(ship, r.x), decks(ship)[k]))), go: () => plane(c, B0 + 12, () => p.draw(c, ship), (pyOf(ship, r.y) + 102 - pyOf(ship, Pest.ductFloor(r))) / 1.5) }); return; }
      const q = p._isoV; if (!q || q.k !== k || q.leap) return; const v = vermin(p, q);
      if (q.climb != null) { const s = P(ship, (q.rail ?? H(ship).lift) + 11, q.y, 30); c.save(); c.translate(s.x, s.y); c.rotate(q.climb < 0 ? -Math.PI / 2 : Math.PI / 2); v(c, 0, 0, true); c.restore(); return; }
      add(q.x, q.d, (s) => v(c, s.x, s.y));
    });
    ship.crew.forEach(m => { const r = m && m.isPet && m._ductY != null && !m.dead ? ship.getRoomById(m.roomId) : null; if (!on_(r)) return; const E = decks(ship)[k], z = m._isoV ??= { d: -33, x: pxOf(ship, m.x) }, x = Math.max(E[0] + 10, Math.min(E[E.length - 1] - 10, pxOf(ship, m.x))), gone = Math.abs(x - z.x); z.x = x; if (gone > 0.05) z.d += Math.max(-1, Math.min(1, laneOf(m, t) - z.d)) * Math.min(Math.abs(laneOf(m, t) - z.d), gone * 0.5); add(x, z.d, (s) => { const q = posed(m, 'walk', t); m._isoAt = { x: s.x, y: s.y, t, rot: 0, gy: s.y, ship }; if (q) { c.save(); c.translate(s.x, s.y); put(c, q, 0.86 / FHD); c.restore(); } }); });
    if (!L.length) return; L.sort((a, b) => b.d - a.d).forEach(q => q.go());
    new Set(L.map(q => q.i)).forEach(i => { const q = ship._isoCells[k][i]; if (!q) return; c.save(); c.beginPath(); hole(c, ship, q, 106.5); c.clip(); piece(c, ship, (q.dim ?? 0) > 0.5 ? 'barsdark' : 'bars', q.x0, q.x1, q.yt + 81, q.yt + 106.5, B0 - 2, B1); c.restore(); }); L.forEach(q => q.over?.());      // a hint of them on the bars themselves, or the bars are all one sees
  }
  /* EVERY KIND OF GUN ITS OWN (update407, jj 30.12 18:17: „bardziej jako lasery … ogolnie wiecej detali"): nine of them in the metals of her house (tools/blender/iso_guns.py,
     art/iso_guns_<house>.webp), pointing ahead (`f`) and back (`b`); without the sheet the one gun her layers were shot with. `m`: how far ahead of its socket and how high
     its muzzle is, how far to each side its barrels lie. */
  const KIN = { laser: 'laser_basic', missile: 'missile_basic', torpedo: 'torpedo_launcher', cannon: 'cannon_basic', flak: 'flak_basic', ion: 'ion_basic', beam: 'beam_basic' }, GLOW = { laser: '255,60,70', missile: '255,150,60', torpedo: '70,225,200', cannon: '255,140,50', flak: '255,205,90', ion: '110,140,255', beam: '255,60,110' };
  const ringAt = (ship) => H(ship).ring ?? -4, gunOf = (ship, w) => { const h = H(ship).house, G = IMG['guns_' + h] ? META.guns?.[h] : null; return G ? G[w?.defKey] ?? G[KIN[w?.def?.type]] ?? G.laser_basic : null; };
  /* HOW FAR SHE IS CHARGED, ON THE GUN ITSELF (update411, jj 1.01: „nie belka nad działem, tylko małe kwadraciki, pipy na broni”): five small squares on the turret's own side, filling one after another —
     amber while it charges, all green when it may fire. They lean with her; the same five are on the gun's card by the console (GunPips in flightkit.js). */
  const BACK = 8, GAUGE = { n: 5, x: -14.5, y: -3.4, s: 4.6, h: 5, g: 1.15, d: -19.6 };
  const gaugeAt = (ship, x, ring) => P(ship, x + GAUGE.x, GAUGE.y, ring + GAUGE.d);
  function gauge(c, ship, x, ring, ch, armed, t) {
    const p = gaugeAt(ship, x, ring), k = K * 0.01, W = GAUGE.n * (GAUGE.s + GAUGE.g) - GAUGE.g; c.save(); c.transform(k * cA, -k * sA * sE, 0, k * cE / C12, p.x, p.y);
    c.fillStyle = '#05080e'; c.beginPath(); c.roundRect(-1.7, -1.7, W + 3.4, GAUGE.h + 3.4, 1.6); c.fill(); c.strokeStyle = armed ? 'rgba(45,255,160,0.75)' : 'rgba(255,190,90,0.45)'; c.lineWidth = 0.7; c.stroke();
    for (let i = 0; i < GAUGE.n; i++) { const f = armed ? 1 : Math.max(0, Math.min(1, ch * GAUGE.n - i)), X = i * (GAUGE.s + GAUGE.g); c.fillStyle = '#2b3240'; c.fillRect(X, 0, GAUGE.s, GAUGE.h); if (f > 0) { c.globalAlpha = armed ? 0.86 + 0.14 * Math.sin(t * 6) : f >= 1 ? 1 : 0.55 + 0.25 * Math.sin(t * 8); c.fillStyle = armed ? '#2dffa0' : '#ffb52e'; c.fillRect(X, GAUGE.h * (1 - f), GAUGE.s, GAUGE.h * f); c.globalAlpha = 1; } }
    c.restore();
  }
  /** Her guns where her sockets are, their muzzles where the barrels end: the side view's own list, for the shots (ship.js). */
  function mounts(ship, list) {
    const b = ship.roomBounds(), S = H(ship).socks; return list.map((m, i) => {
      const cx = S[S.length - 1 - (i % S.length)], dir = m.dir, [mx, my, mz] = gunOf(ship, m.weapon)?.m ?? [78, 1, 0], at = (z) => { const q = P(ship, cx + dir * mx, my, ringAt(ship) + z); return toW(q.x, q.y); }, w = at(0), o = toW(P(ship, cx, 10, 0).x, P(ship, cx, 10, 0).y);
      return { ...m, iso: cx, x: o.x - 22, y: o.y - 9, w: 44, h: 18, muzzleX: w.x, muzzleY: w.y, muzzles: mz ? [at(-mz), at(mz)] : [w, w], bx: b.x };
    });
  }
  function guns(c, ship, t) {
    const o = P(ship, H(ship).gun, 0, 0); ship.weaponMounts().forEach(m => {
      const p = P(ship, m.iso, 0, 0), w = m.weapon; w._isoShot = w._isoShot ?? 0; const was = w._isoCh ?? 0, ch = w.armed ? 1 : Math.max(0, Math.min(1, w.charge > 1 ? w.charge / (w.chargeSeconds?.() ?? w.def.chargeTime ?? 1) : w.charge ?? 0)); if (was > 0.9 && ch < 0.3) w._isoShot = t; w._isoCh = ch;
      const kick = Math.max(0, 1 - (t - w._isoShot) / 0.28), G = gunOf(ship, w), a = P(ship, m.iso, 0, G ? ringAt(ship) : 0);
      if (!G) layer(c, ship, m.dir > 0 ? 'gun' : 'gunback', a.x - o.x, a.y - o.y);
      else {
        /* THE TURRET STANDS IN ITS RING, ONLY THE BARREL SLIDES (update411, jj 1.01: „podczas strzału nie powinny się ruszać działa, chyba że jak sama lufa jest animowana”) */
        const g = m.dir > 0 ? G.f : G.b, x = m.dir > 0 ? G.fx : G.bx, go = (q, v) => q && c.drawImage(IMG['guns_' + H(ship).house], q.sx, q.sy, q.w, q.h, v.x + q.rx / FHD, v.y + q.ry / FHD, q.w / FHD, q.h / FHD); go(g, a); go(x, kick > 0 ? P(ship, m.iso - m.dir * BACK * kick * kick, 0, ringAt(ship)) : a);
        const hot = Math.max(kick, ship._isoDock ? 0 : Math.max(0, ch - 0.55) / 0.45 * (w.armed ? 0.72 + 0.12 * Math.sin(t * 9 + m.iso) : 0.55)); if (hot > 0.02) { const p = P(ship, m.iso + m.dir * (G.m[0] - 2 - 7 * kick), G.m[1], ringAt(ship)), R = 9 + 15 * kick, col = GLOW[w.def?.type] ?? GLOW.laser, l = c.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, R); l.addColorStop(0, `rgba(255,245,235,${0.75 * hot})`); l.addColorStop(0.3, `rgba(${col},${0.6 * hot})`); l.addColorStop(1, `rgba(${col},0)`); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = l; c.fillRect(p.x - R, p.y - R, R * 2, R * 2); c.restore(); }      // the muzzle warms up with the charge and flares with the shot
      }
      if (ship._isoDock) return;      // nothing to charge for in the hangar
gauge(c, ship, m.iso, G ? ringAt(ship) : 0, ch, !!w.armed, t);
    });
  }
  /** What the fight has done to her side. */
  function scars(c, ship) {
    const f = ship.hull / ship.hullMax, S = H(ship).scars, n = Math.round((1 - f) * S.length); c.save();
    S.slice(0, n).forEach(([x, y, k]) => { const p = P(ship, x, y, -62), g = c.createRadialGradient(p.x, p.y, 1, p.x, p.y, 17 * k); g.addColorStop(0, 'rgba(8,6,5,0.92)'); g.addColorStop(0.45, 'rgba(16,11,8,0.62)'); g.addColorStop(1, 'rgba(20,14,10,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(p.x, p.y, 17 * k, 12 * k, -0.2, 0, 7); c.fill(); }); c.restore();
  }

  /* ── out in the wreckage: the crates she spills, the man who cuts them open ── drawn between Lens.begin and end, upright */
  function thing(ctx, n, x, y, k = 1, turn = 0, hot = false) {
    const i = IMG[n], m = META.at[n]; if (!i) return false; const s = toS(x, y);
    flat(ctx, () => { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(turn); const X = (m.x - m.cx) / FHD * k, Y = (m.y - m.cy) / FHD * k, W = m.w / FHD * k, H = m.h / FHD * k; if (hot) { ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 14; } ctx.drawImage(i, X, Y, W, H); if (hot) ctx.drawImage(i, X, Y, W, H); ctx.restore(); }); return true;
  }
  /** One of the wreck's crates, as the game's own (`k.state`: sealed, open, taken). Its light blinks while it is shut. */
  /* THE HOUSE'S OWN CASE (update411, jj 1.01: „skrzynki, kontenery, które otwieramy, muszą być ładne”): the armoured one with the seal on it, the same that is opened at the base — shut, its seam burning while a man
     cuts it, its side let down and lit from inside. It turns a little as it drifts; the grey pod of update408 only where a house has no case. */
  const CASE = { w: 78, tilt: 0.16 };
  function crate(ctx, k, x, y, t, hot) {
    const open = k.state === 'open' || k.state === 'taken', st = open ? 'open' : k.cutT > 0 ? 'cut' : 'sealed', im = typeof Assets !== 'undefined' && Assets.has?.(`crate_hd_${k.house ?? 'terra'}_${st}`) ? Assets.get(`crate_hd_${k.house ?? 'terra'}_${st}`) : null;
    const s = toS(x, y), turn = Math.sin(t * 0.5 + (k.phase ?? 0)) * 0.10;
    if (!(im?.width > 0)) return thing(ctx, open ? 'crate_open' : 'crate', x, y, 1.18, turn, hot);
    flat(ctx, () => {
      const W = CASE.w, H = W * im.height / im.width; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(turn - 0.02); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      if (open) { const g = ctx.createRadialGradient(0, 4, 2, 0, 4, 52); g.addColorStop(0, `rgba(255,190,90,${k.state === 'taken' ? 0.10 : 0.42 + 0.10 * Math.sin(t * 4)})`); g.addColorStop(1, 'rgba(255,170,60,0)'); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(-54, -50, 108, 108); ctx.globalCompositeOperation = 'source-over'; }
      if (hot) { ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = 16; } ctx.drawImage(im, -W / 2, -H / 2, W, H); ctx.shadowBlur = 0;
      if (st === 'sealed') { const b = (t * 0.9 + (k.phase ?? 0)) % 1.6; if (b < 0.5) { const a = Math.sin(b / 0.5 * Math.PI); ctx.globalCompositeOperation = 'lighter'; puff(ctx, -1, 1, 15, '255,190,110', 0.55 * a); } }
      ctx.restore();
    });
    return true;
  }
  /* WHAT A CLICK WOULD TAKE, AND WHO GOES (update411, jj 1.01: „zaznaczenie obramowania, jak wysyłamy do lutu, słabe”): a sight that closes on it — four corners of light, a broken ring turning round it, the word of
     what will be done on a plate — and the road he will fly, from his hatch to it, as running dashes. `w`, `h` its size, `from` where he leaves from (the world's px). */
  function sight(ctx, x, y, w, h, t, word = null, from = null, col = '255,214,106') {
    const s = toS(x, y), f = from ? toS(from.x, from.y) : null, p = 0.5 + 0.5 * Math.sin(t * 5), W = w / 2 + 5 + 2 * p, H = h / 2 + 5 + 2 * p, L = (a) => `rgba(${col},${a})`; flat(ctx, () => {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (f) { const mx = (f.x + s.x) / 2, my = Math.min(f.y, s.y) - 34; for (const [lw, a, d] of [[4, 0.12, null], [1.5, 0.75, [7, 7]]]) { ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo(mx, my, s.x, s.y); ctx.setLineDash(d ?? []); ctx.lineDashOffset = -t * 34; ctx.strokeStyle = L(a); ctx.lineWidth = lw; ctx.stroke(); } ctx.setLineDash([]); }
      ctx.translate(s.x, s.y); ctx.strokeStyle = L(0.30); ctx.lineWidth = 1.2; for (let i = 0; i < 4; i++) { const a = t * 0.9 + i * Math.PI / 2; ctx.beginPath(); ctx.ellipse(0, 0, W * 1.18, H * 1.32, 0, a, a + 0.95); ctx.stroke(); }
      for (const [lw, c] of [[5, 'rgba(20,12,0,0.5)'], [2.6, L(0.8 + 0.2 * p)], [0.9, 'rgba(255,252,236,0.95)']]) { ctx.strokeStyle = c; ctx.lineWidth = lw; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(a * W, b * (H - 11)); ctx.lineTo(a * W, b * H); ctx.lineTo(a * (W - 11), b * H); ctx.stroke(); } }
      if (word) { ctx.font = 'bold 10.5px Orbitron, monospace'; ctx.textAlign = 'center'; const tw = (ctx.measureText(word).width ?? 50) + 22, Y = -H - 24; if (typeof UITrim !== 'undefined' && UITrim.on?.()) UITrim.plate(ctx, -tw / 2, Y, tw, 20, { accent: '#e0a63a' }); else { ctx.fillStyle = 'rgba(6,9,16,0.9)'; ctx.fillRect(-tw / 2, Y, tw, 20); } ctx.fillStyle = '#ffeec4'; ctx.fillText(word, 0, Y + 13.6); }
      ctx.restore();
    });
  }
  /** A man in the open, in his helmet: `how` fly, weld, drift (a body, turning). The torch throws light on what he cuts. */
  function outside(ctx, c, x, y, how, t, turn = 0) {
    if (!on() || c.isPet || c.isRobot && !makerOf(c) || !META.crew.greys?.s_suit) return false; t = _T; const was = c._isoHelm; c._isoHelm = true; const s = toS(x, y), k = 1.12 / FHD, W = META.crew.w, H = META.crew.h, f = frame(c, how === 'drift' ? 'fly' : how, t), i = c.isRobot ? botSheet(c) : sheet(c); c._isoHelm = was; c._isoAt = { x: s.x, y: s.y + 20, t, rot: 0 }; c._isoKey = how === 'drift' ? 'fly' : how; if (!i) return false;
    flat(ctx, () => {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(turn); const X = (f % META.crew.cols) * W, Y = Math.floor(f / META.crew.cols) * H, put = (q) => ctx.drawImage(q, X, Y, W, H, -W / 2 * k, -44 * k, W * k, H * k); if (how === 'drift') ctx.filter = 'brightness(0.72) saturate(0.6)'; put(i); if (how === 'weld' && IMG.s_torch) put(IMG.s_torch); ctx.restore();
      if (how === 'weld') { const q = (c._facing ?? 1) * 17, on_ = 0.78 + 0.22 * Math.sin(t * 47) * Math.sin(t * 31), g = ctx.createRadialGradient(s.x + q, s.y - 1, 1, s.x + q, s.y - 1, 32); g.addColorStop(0, `rgba(235,250,255,${0.95 * on_})`); g.addColorStop(0.2, `rgba(120,200,255,${0.65 * on_})`); g.addColorStop(1, 'rgba(60,140,255,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(s.x + q - 32, s.y - 33, 64, 64); ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1; for (let n = 0; n < 7; n++) { const a = (t * 9 + n * 2.399) % 6.283, l = 5 + ((t * 60 + n * 37) % 16); ctx.globalAlpha = 1 - l / 22; ctx.beginPath(); ctx.moveTo(s.x + q + Math.cos(a) * l * 0.6, s.y - 1 + Math.sin(a) * l * 0.6); ctx.lineTo(s.x + q + Math.cos(a) * l, s.y - 1 + Math.sin(a) * l + l * 0.12); ctx.stroke(); } ctx.restore(); }
    }); return true;
  }

  /* ══ THE END OF A HULL (update408, jj 31.12: „wybuch zrób jak wybuch na strzępy, teraz to złamanie wyglądało słabo; niech wybucha i zostają tylko szczątki, trupy i kontenery") ══ She is
     struck through by blasts for most of a second, the last of them takes her apart, and her own armour flies off in pieces, turning, glowing where it was torn; what is left is scrap,
     the crates and the dead. A tower does not fly off: its foot is blown out, it comes down on itself deck by deck into its own dust, and rubble is left (`_tower`). */
  const FALL = { fuse: 0.85, gone: 9, nx: 9, ny: 5 }, TOWER = { fuse: 1.7, row: 0.30, g: 210, end: 7.5 };
  const rnd_ = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  /** Her shut hull cut into pieces with torn edges, once a hull: where each lay (from her middle, on the screen), its picture, the row it was in. */
  function shards(ship) {
    if (ship._isoShards) return ship._isoShards; const m = ownAt(ship, 'shut'), im = own(ship, 'shut'); if (!im) return []; const still = !!H(ship).still, nx = FALL.nx, ny = still ? decks(ship).length + 2 : FALL.ny, V = [], out = [];
    for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) V.push([m.w * (x + (x && x < nx ? (rnd_(x * 7 + y * 31) - 0.5) * 0.75 : 0)) / nx, m.h * (y + (y && y < ny ? (rnd_(x * 13 + y * 17) - 0.5) * 0.7 : 0)) / ny]);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const at = (i, j) => V[(y + j) * (nx + 1) + x + i], C = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], Q = []; C.forEach((a, i) => { const b = C[(i + 1) % 4], back = a[0] + a[1] * 1.7 > b[0] + b[1] * 1.7, [p, o] = back ? [b, a] : [a, b], T = [0.3, 0.62].map(u => { const n = rnd_(p[0] * 3.1 + p[1] * 5.7 + o[0] * 1.3 + u * 91) - 0.5; return [p[0] + (o[0] - p[0]) * u - (o[1] - p[1]) * n * 0.22, p[1] + (o[1] - p[1]) * u + (o[0] - p[0]) * n * 0.22]; }); Q.push(a, ...(back ? T.reverse() : T)); });      // (an edge is the same line for both its pieces)
      const x0 = Math.floor(Math.min(...Q.map(q => q[0]))) - 3, y0 = Math.floor(Math.min(...Q.map(q => q[1]))) - 3, w = Math.ceil(Math.max(...Q.map(q => q[0]))) - x0 + 3, h = Math.ceil(Math.max(...Q.map(q => q[1]))) - y0 + 3, k = canvas(w, h), g = k.getContext('2d'), path = () => { g.beginPath(); Q.forEach((q, i) => (i ? g.lineTo(q[0] - x0, q[1] - y0) : g.moveTo(q[0] - x0, q[1] - y0))); g.closePath(); };
      g.save(); path(); g.clip(); g.drawImage(im, -x0, -y0); g.restore(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(10,8,8,0.30)'; g.fillRect(0, 0, w, h); path(); g.strokeStyle = 'rgba(12,8,7,0.95)'; g.lineWidth = 9; g.stroke(); const hot = canvas(w, h), e = hot.getContext('2d'); e.drawImage(k, 0, 0); e.globalCompositeOperation = 'source-in'; e.fillStyle = '#000'; e.fillRect(0, 0, w, h); e.globalCompositeOperation = 'source-atop'; e.beginPath(); Q.forEach((q, i) => (i ? e.lineTo(q[0] - x0, q[1] - y0) : e.moveTo(q[0] - x0, q[1] - y0))); e.closePath(); e.strokeStyle = '#ff7a26'; e.lineWidth = 6; e.stroke(); e.strokeStyle = '#ffe0a0'; e.lineWidth = 2; e.stroke();
      out.push({ i: out.length, k, hot, w: w / FHD, h: h / FHD, x: (x0 + w / 2 - m.w / 2) / FHD, y: (y0 + h / 2 - m.h / 2) / FHD, row: y, rows: ny, col: x, cols: nx });
    }
    return ship._isoShards = out;
  }
  /** Where the middle of her shut picture lies on the screen. */
  const amid = (ship) => { const m = ownAt(ship, 'shut'), b = ship.roomBounds(), s = toS(b.x, b.y), o = at3(LAYER); return { x: o.x - S0.x + s.x + (m.x - m.cx + m.w / 2) / FHD, y: o.y - S0.y + s.y + (m.y - m.cy + m.h / 2) / FHD, w: m.w / FHD, h: m.h / FHD }; };
  function _fallOf(ship, scroll) {
    const t = _T; if (ship._isoDown == null) { ship._isoDown = t; ship._isoScroll = scroll; ship._isoBoom = 0; }
    const u = t - ship._isoDown, s = (scroll - ship._isoScroll) * RUSH; return { u, still: !!H(ship).still, x: -s * MX.a, y: -s * MX.b };
  }
  const chunk = (c, q, x, y, rot, k, a, glow) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.globalAlpha *= a; c.drawImage(q.k, -q.w / 2, -q.h / 2, q.w, q.h); if (glow > 0.02) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= Math.min(1, glow); c.drawImage(q.hot, -q.w / 2, -q.h / 2, q.w, q.h); } c.restore(); };
  function puff(c, x, y, R, col, a) { if (a <= 0.01 || R <= 0) return; const g = c.createRadialGradient(x, y, R * 0.1, x, y, R); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.6, `rgba(${col},${a * 0.55})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); }
  function fireball(c, x, y, u, R) {                                          // `u` 0 … 1.4 s after the blast: white, yellow, red, and out; a ring runs ahead of it
    c.save(); c.globalCompositeOperation = 'lighter'; const e = 1 - Math.pow(1 - Math.min(1, u / 0.9), 3), f = Math.max(0, 1 - u / 1.3);
    if (u < 0.16) { c.fillStyle = `rgba(255,246,226,${0.75 * (1 - u / 0.16)})`; c.fillRect(-160, -120, 1600, 960); } puff(c, x, y, R * (0.5 + 1.1 * e), '255,120,36', 0.75 * f); puff(c, x, y, R * (0.35 + 0.65 * e), '255,205,110', 0.9 * f * f); puff(c, x, y, R * 0.5 * (1 - e * 0.5), '255,255,240', Math.max(0, 1 - u / 0.4));
    if (u < 0.9) { c.strokeStyle = `rgba(255,214,160,${0.55 * (1 - u / 0.9)})`; c.lineWidth = 3 * (1 - u / 0.9) + 0.6; c.beginPath(); c.ellipse(x, y, R * 2.7 * e, R * 1.5 * e, -0.2, 0, 7); c.stroke(); }
    for (let i = 0; i < 46; i++) { const a = rnd_(i) * 6.283, v = 120 + 420 * rnd_(i + 60), k = Math.max(0, 1 - u / (0.7 + 0.8 * rnd_(i + 120))); if (k <= 0) continue; const d = v * (1 - Math.exp(-1.7 * u)) / 1.7, q = d * 0.90; c.strokeStyle = `rgba(255,${190 - 90 * (1 - k)},${100 * k},${k})`; c.lineWidth = 0.7 + 1.2 * k; c.beginPath(); c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8); c.stroke(); } c.restore();
  }
  /* FIRE AS IT IS (update411, jj 1.01: „wybuch zniszczonego statku słaby, stara animacja była dużo lepsza … i lepsze szczątki”): a cloud of burning gas rendered moment by moment (tools/blender/iso_blast.py), swelling, rolling,
     going out into soot; and real pieces of a ship out of it (iso_scrap.py), each turning over in the round. `u` 0 … 1 of its life. */
  const BL = { n: 24, px: 300 }, PIECES = ['wall', 'deck', 'bell', 'girder', 'door', 'pipes', 'gun', 'frame', 'plate_a', 'plate_b'];
  function blast(c, x, y, u, D, turn = 0, a = 1) {
    const i = IMG.blast; if (!i || u <= 0 || u >= 1 || a <= 0.01) return !!i; const f = u * BL.n, n = Math.floor(f), k = f - n, put = (q, al) => { if (q >= BL.n || al <= 0.02) return; c.globalAlpha = g * a * al; c.drawImage(i, q % 6 * BL.px, Math.floor(q / 6) * BL.px, BL.px, BL.px, -D / 2, -D / 2, D, D); };
    c.save(); const g = c.globalAlpha; c.translate(x, y); if (u < 0.55) { c.globalCompositeOperation = 'lighter'; puff(c, 0, 0, D * 0.62, '255,150,60', 0.50 * a * (1 - u / 0.55)); c.globalCompositeOperation = 'source-over'; } c.rotate(turn); put(n, 1 - k * 0.6); put(n + 1, k); c.restore(); return true;
  }
  const houseOf = (ship) => (META.scrap?.[H(ship).house] ? H(ship).house : 'terra');
  /** One piece of her: `n` which, `v` how far it has turned (1: all the way round), `dark` how scorched, `heat` how hot its torn edge still is. */
  function piece3(c, house, n, x, y, v, k = 1, a = 1, dark = 0, heat = 0) {
    const L = META.scrap?.[house]?.[PIECES[n % PIECES.length]], i = IMG['scrap_' + house]; if (!L || !i || a <= 0.01) return false; const q = L[((Math.floor(v * L.length) % L.length) + L.length) % L.length], w = q[2] / FHD * k, h = q[3] / FHD * k;
    c.save(); c.globalAlpha *= a; if (dark > 0.03) c.filter = `brightness(${(1 - dark).toFixed(2)})`; c.drawImage(i, q[0], q[1], q[2], q[3], x + q[4] / FHD * k, y + q[5] / FHD * k, w, h); c.filter = 'none'; if (heat > 0.03) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= Math.min(1, heat); puff(c, x, y, Math.max(w, h) * 0.62, '255,110,30', 0.75); } c.restore(); return true;
  }
  const boom = (ship, X, Y, loud) => { const w = toW(X, Y); if (IMG.blast && META.scrap) { /* the rendered blast speaks for itself (update411): no flat discs over it */ } else if (typeof PixFX !== 'undefined' && PixFX.explosion) PixFX.explosion(w.x, w.y); else if (typeof Particles !== 'undefined') Particles.explosion?.(w.x, w.y); if (loud) Audio.sfx.explosion?.(); };
  function foeShadow(c, ship, scroll) { if (!ship.destroyed) return shadow(c, ship); const f = _fallOf(ship, scroll), a = f.still ? Math.max(0.25, 1 - Math.max(0, f.u - TOWER.fuse) / 2.4) : 1 - Math.max(0, f.u - FALL.fuse) / 0.5; if (a <= 0) return; c.save(); c.translate(f.x, f.y); shadow(c, ship, a); c.restore(); }
  function drawFall(ctx, ship, scroll) {
    if (!has(ship)) return; const f = _fallOf(ship, scroll), O = amid(ship), [bx, bw] = H(ship).body, S = shards(ship); flat(ctx, () => { if (f.still) _tower(ctx, ship, f, O, S); else _burst(ctx, ship, f, O, S, bx, bw); });
  }
  /** A ship: blasts along her, then in pieces. */
  function _burst(ctx, ship, f, O, S, bx, bw) {
    const u = f.u, F = FALL.fuse, X = O.x + f.x, Y = O.y + f.y; const want = Math.min(6, Math.floor(u / (F / 6))); while (ship._isoBoom < want) { const i = ship._isoBoom++, q = P(ship, bx + (i * 257) % bw, 80 + (i * 83) % 170, -40); boom(ship, q.x + f.x, q.y + f.y, i % 2 === 0); }
    if (u < F) { const j = 2.2 * u / F; ctx.save(); ctx.translate(f.x + Math.sin(u * 91) * j, f.y + Math.cos(u * 77) * j); layer(ctx, ship, 'shut'); scars(ctx, ship); ctx.globalCompositeOperation = 'lighter'; S.forEach(q => { ctx.globalAlpha = 0.85 * Math.max(0, (u / F - 0.25) / 0.75) * (0.6 + 0.4 * rnd_(q.i)); ctx.drawImage(q.hot, O.x + q.x - q.w / 2, O.y + q.y - q.h / 2, q.w, q.h); }); ctx.restore(); for (let i = 0; i < 6; i++) { const q = P(ship, bx + (i * 257) % bw, 80 + (i * 83) % 170, -40); blast(ctx, q.x + f.x, q.y + f.y, (u - (i + 1) * F / 6.5) / 1.1, 120 + 50 * rnd_(i), i * 2.1); } return; }
    if (ship._isoBoom < 99) { ship._isoBoom = 99; [[-0.3, 0], [0, 0.1], [0.3, -0.1]].forEach(([a, b]) => boom(ship, X + a * O.w, Y + b * O.h, true)); if (typeof Camera !== 'undefined') Camera.shake?.(9, 0.7); }
    const v = u - F, e = (1 - Math.exp(-1.25 * v)) / 1.25;
    if (IMG.blast && META.scrap) {
      const Hs = houseOf(ship), R = Math.min(250, O.w * 0.42), sl = MX.b / MX.a;
      { const k = Math.max(0, 1 - v / 1.1); if (k > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.save(); ctx.translate(X + HIGH.x, Y + O.h * 0.42); ctx.scale(1, 0.42); puff(ctx, 0, 0, R * 2.6, '255,150,70', 0.55 * k * k); ctx.restore(); ctx.restore(); } }      // the Moon under her lights up
      const fly = (near) => { for (let i = 0; i < 34; i++) { const r = rnd_(i + 5); if ((r > 0.45) !== near) continue; const n = i % 10, x0 = (rnd_(i + 11) - 0.5) * O.w * 0.82, y0 = (rnd_(i + 17) - 0.5) * O.h * 0.34 + x0 * sl, L = Math.hypot(x0, y0) || 1, sp = 70 + 210 * rnd_(i + 23), vx = x0 / L * sp + (rnd_(i + 29) - 0.5) * 90, vy = y0 / L * sp * 0.75 + (rnd_(i + 31) - 0.5) * 90, k = (near ? 1.25 : 0.9) + 0.5 * rnd_(i + 37), a = Math.min(1, v * 9) * Math.max(0, 1 - Math.max(0, v - 2.4 - 3 * rnd_(i + 41)) / 1.5); if (a <= 0) continue;
        const x = X + x0 + vx * e, y = Y + y0 + vy * e + 4 * v * v; if (v < 1.9 && n < 8) for (let j = 1; j < 6; j++) { const w = v - j * 0.07; if (w < 0) break; const q = (1 - Math.exp(-1.25 * w)) / 1.25; puff(ctx, X + x0 + vx * q, Y + y0 + vy * q + 4 * w * w, 4 + j * 2.2, v < 0.8 && j < 3 ? '255,140,50' : '46,40,38', 0.34 * (1 - j / 6) * Math.max(0, 1 - v / 1.9)); }
        piece3(ctx, Hs, n, x, y, rnd_(i + 43) + v * (0.25 + 0.75 * rnd_(i + 47)) * (i % 2 ? 1 : -1), k, a, 0.35 * Math.max(0, 1 - v / 2), 1.1 - v * (0.8 + r)); } };
      fly(false);
      for (const [q, dx, dy, d, D, n] of [[0, 0.02, 0, 2.1, 2.3, 1], [0.05, -0.30, 0.06, 1.8, 1.6, 2], [0.11, 0.31, -0.05, 1.9, 1.7, 3], [0.22, -0.14, -0.18, 1.7, 1.25, 4], [0.30, 0.17, 0.17, 1.7, 1.35, 5], [0.42, 0.44, -0.12, 1.5, 0.95, 6], [0.48, -0.45, 0.10, 1.5, 1.0, 7]]) blast(ctx, X + dx * O.w, Y + dy * O.h + dx * O.w * sl * 0.5 - 8 * v, (v - q) / d, R * D, n * 1.7 + 0.12 * v);
      fly(true);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; if (v < 0.22) { ctx.fillStyle = `rgba(255,236,206,${0.34 * (1 - v / 0.22)})`; ctx.fillRect(-160, -120, 1600, 960); }
      if (v < 1.0) { const k = 1 - Math.pow(1 - v, 3), g = ctx.createRadialGradient(0, 0, 0.72, 0, 0, 1); g.addColorStop(0, 'rgba(255,190,120,0)'); g.addColorStop(0.8, `rgba(255,214,160,${0.34 * (1 - v)})`); g.addColorStop(1, 'rgba(255,236,210,0)'); ctx.save(); ctx.translate(X, Y); ctx.rotate(-0.2); ctx.scale(R * 2.9 * k, R * 1.75 * k); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore(); }
      for (let i = 0; i < 90; i++) { const a = rnd_(i) * 6.283, sp = 130 + 520 * rnd_(i + 60) * rnd_(i + 61), k = Math.max(0, 1 - v / (0.8 + 1.5 * rnd_(i + 120))); if (k <= 0) continue; const d = sp * (1 - Math.exp(-1.5 * v)) / 1.5, q = Math.max(0, d - 5 - 15 * k), g = 9 * v * v; ctx.strokeStyle = `rgba(255,${210 - 110 * (1 - k) | 0},${130 * k | 0},${k})`; ctx.lineWidth = 0.6 + 1.3 * k; ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * q, Y + Math.sin(a) * q * 0.72 + g); ctx.lineTo(X + Math.cos(a) * d, Y + Math.sin(a) * d * 0.72 + g); ctx.stroke(); }
      ctx.restore(); return;
    }
    S.forEach(q => { const r0 = rnd_(q.i + 5), far = 0.6 + 1.5 * r0, a = Math.max(0, 1 - Math.max(0, v - 1.2 - 2.6 * r0) / 1.4); if (a <= 0) return; const L = Math.hypot(q.x, q.y) || 1, vx = q.x * 1.15 + q.x / L * 90 * far + (rnd_(q.i + 21) - 0.5) * 120, vy = q.y * 1.3 + q.y / L * 80 * far + (rnd_(q.i + 33) - 0.5) * 110; chunk(ctx, q, X + q.x + vx * e, Y + q.y + vy * e + 5 * v * v, (rnd_(q.i + 47) - 0.5) * 3.4 * e, 1 - 0.45 * Math.min(1, v / 3) * (1 - r0 * 0.5), a, 1.1 - v * (0.5 + 0.5 * r0)); });
    if (v < 1.5) fireball(ctx, X, Y, v, Math.min(170, O.w * 0.30));
  }
  /** A tower: charges at its foot, then row after row of it comes down into the dust. */
  function _tower(ctx, ship, f, O, S) {
    const u = f.u, F = TOWER.fuse, X = O.x + f.x, Y = O.y + f.y, foot = Y + O.h / 2, slope = MX.b / MX.a; const want = Math.min(12, Math.floor(u / (F / 9))); while (ship._isoBoom < want) { const i = ship._isoBoom++, x = X + (rnd_(i + 3) - 0.5) * O.w * 0.62; boom(ship, x, i < 6 ? foot - 60 - 40 * rnd_(i) + (x - X) * slope : Y + (rnd_(i + 9) - 0.6) * O.h * 0.6, i % 2 === 0); }
    const v = u - F, rows = S[0]?.rows ?? 1, sway = v < 0 ? Math.sin(u * 60) * 1.6 * Math.max(0, u / F) : 0;
    if (v < 0) { ctx.save(); ctx.translate(f.x + sway, f.y); layer(ctx, ship, 'shut'); scars(ctx, ship); ctx.globalCompositeOperation = 'lighter'; S.forEach(q => { ctx.globalAlpha = 0.8 * Math.max(0, (u - 0.6) / F) * (rows - 1 - q.row < 3 ? 1 : 0.35); ctx.drawImage(q.hot, O.x + q.x - q.w / 2, O.y + q.y - q.h / 2, q.w, q.h); }); ctx.restore(); return; }
    [...S].sort((a, b) => a.row - b.row).forEach(q => {
      const low = q.row >= rows - 2, up = rows - 1 - q.row, t0 = up * 0.10, w = Math.max(0, v - t0), drop = Math.min(foot - (Y + q.y) - q.h * 0.18 + (q.x) * slope * 0.8 - 14 * rnd_(q.i + 2), 0.5 * TOWER.g * w * w), land = Math.max(0, foot - (Y + q.y) - q.h * 0.18 + q.x * slope * 0.8 - 14 * rnd_(q.i + 2)), d = low ? Math.min(14 * rnd_(q.i), 20 * w * w) : Math.max(0, Math.min(land, drop)), at = land > 1 ? d / land : 1, a = low ? 1 : at >= 1 ? (rnd_(q.i + 71) < 0.36 ? 1 : Math.max(0, 1 - (v - t0 - Math.sqrt(2 * land / TOWER.g)) / 0.6)) : 1; if (a <= 0) return;
      const dark = Math.min(0.62, Math.max(0, v) * 0.3); ctx.save(); if (dark > 0.02) ctx.filter = `brightness(${(1 - dark).toFixed(2)}) saturate(${(1 - dark * 0.6).toFixed(2)})`; chunk(ctx, q, X + q.x + sway + (rnd_(q.i + 8) - 0.5) * 74 * at * (low ? 0.15 : 1), Y + q.y + d, (rnd_(q.i + 15) - 0.5) * (low ? 0.10 : 1.5) * at, low ? 1 : 1 - 0.18 * at, a, v < 0 ? 0.8 * Math.max(0, (u - 0.6) / F) * (up < 3 ? 1 : 0.35) : 0.9 - v * 0.35); ctx.restore();
    });
    if (v > 0 && ship._isoBoom < 99) { ship._isoBoom = 99; for (const a of [-0.3, 0, 0.3]) boom(ship, X + a * O.w, foot - 50 + a * O.w * slope, true); if (typeof Camera !== 'undefined') Camera.shake?.(9, 0.7); }
    if (v > 0 && v < 2.6 && IMG.blast) { for (const [q, dx, D, n] of [[0, -0.28, 330, 1], [0.08, 0.05, 400, 2], [0.2, 0.30, 320, 3], [0.5, -0.1, 260, 4]]) blast(ctx, X + dx * O.w, foot - 70 + dx * O.w * slope, (v - q) / 2, D, n * 1.9); } else if (v > 0 && v < 1.5) fireball(ctx, X, foot - 60, v, 130);
    if (v > 0.15) for (let i = 0; i < 26; i++) { const k = Math.min(1, (v - 0.15 - rnd_(i) * 0.9) / 3.2); if (k <= 0) continue; const s = i % 2 ? 1 : -1, x = X + s * O.w * (0.10 + 0.62 * rnd_(i + 40) * (0.4 + 0.6 * k)), y = foot - 14 + (x - X) * slope - (30 + 150 * rnd_(i + 80)) * Math.sqrt(k); puff(ctx, x, y, 34 + 92 * Math.sqrt(k), v < 1.2 && i % 3 === 0 ? '150,104,76' : '112,103,96', 0.50 * Math.pow(1 - k, 0.7) * Math.min(1, k * 9)); }
    if (v > 1.6) for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) { const k = (_T * 0.10 + j / 8 + i * 0.23) % 1, x = X + (i - 1) * O.w * 0.24 + 10 * Math.sin(k * 5 + i * 2 + j) + 50 * k, y = foot - 40 + (i - 1) * O.w * 0.24 * slope - 190 * k; puff(ctx, x, y, 9 + 44 * k, k < 0.10 ? '96,48,22' : '24,22,23', 0.5 * Math.min(1, (v - 1.6) / 1.2) * Math.pow(1 - k, 0.8) * Math.min(1, k * 8)); }
  }
  /** Has she been blown apart yet: what flies out of her is not seen before (js/game.js). */
  const burst = (ship) => !(on() && has(ship)) || ship._isoDown != null && _T - ship._isoDown > (H(ship).still ? TOWER.fuse : FALL.fuse) + 0.12;
  /** Is her end over: a tower's takes longer, and somebody waits for it (js/game.js). */
  const ended = (ship) => ship?._isoDown != null && _T - ship._isoDown > (H(ship).still ? TOWER.end : 3.2);
  /** What floats about after her: a torn piece of her own armour in the place of the painted scrap (Eva.drawDebris). */
  function scrap(ctx, ship, d, t) {
    if (on() && has(ship) && META.scrap && IMG['scrap_' + houseOf(ship)]) { const n = Number(String(d.id).replace(/\D/g, '')) || 0, s = toS(d.x, d.y); flat(ctx, () => piece3(ctx, houseOf(ship), n * 7 + 3, s.x + 3 * Math.sin(t * 0.5 + n), s.y + 3 * Math.cos(t * 0.4 + n * 2), (d.rot ?? 0) / 6.283 + (n % 2 ? 1 : -1) * 0.045 * t, Math.max(0.75, Math.min(1.5, d.r / 20)), 1, 0.10, 0.16 + 0.10 * Math.sin(t * 1.3 + n))); return true; }
    if (!on() || !has(ship)) return false; const S = shards(ship).filter(q => q.w > 20 && q.col > 0 && q.col < q.cols - 1 && q.row > 0 && q.row < q.rows - 1), n = Number(String(d.id).replace(/\D/g, '')) || 0, q = S[(n * 7 + 3) % Math.max(1, S.length)]; if (!q) return false;
    const s = toS(d.x, d.y), k = Math.min(1.1, d.r * 1.7 / Math.max(q.w, q.h)); flat(ctx, () => { chunk(ctx, q, s.x + 3 * Math.sin(t * 0.5 + n), s.y + 3 * Math.cos(t * 0.4 + n * 2), (d.rot ?? 0) + (n % 2 ? 1 : -1) * 0.07 * t, k, 1, 0.10 + 0.08 * Math.sin(t * 1.3 + n)); }); return true;
  }

  /* THE SHIELD ROUND HER (update402; in the fight since update406, jj 30.12 „osłonę tak”): a skin of
     hexagons round the whole ship, thin before her and bright at its edge, where one looks along it. The rules' own numbers: a skin a layer,
     a flash where one was knocked down, rings running from where she was struck. */
  const SHELL = { on: true, R: 19, PAD: [62, 47] }, _skin = new Map();
  /** The cells of one skin, once for a hull and a layer: their corners on the screen about her middle, and how near the edge each lies (0 .. 1). */
  function skin(ship, k) {
    const key = ship.layoutKey + k + '/' + _zoom; if (_skin.has(key)) return _skin.get(key); const D = decks(ship), x0 = stern(ship), x1 = H(ship).nose[0], ay = Math.hypot(MX.a, MX.b), g = 1 + k * 0.055;
    const A = ((x1 - x0) / 2 + (H(ship).pad ?? SHELL.PAD[0])) / 1.5 * ay * g, B = ((60 + 105 * D.length + 37 - 20) / 2 + SHELL.PAD[1]) / 1.5 * MX.d * g + 14, e = MX.b / MX.a, L = [];
    /* flat hexagons on a round skin: a corner at the angle q from the middle is seen sin(q) out, so they close up towards the edge; the outline is
       between an ellipse and a box, as she is */
    const put = (u, v) => { const q = Math.hypot(u, v), s = q < 1e-6 ? 0 : Math.sin(Math.min(1, q) * Math.PI / 2) / q, X = u * s, Y = v * s, n = Math.hypot(X, Y), m = n < 1e-6 ? 1 : n / Math.pow(Math.pow(Math.abs(X), 3.3) + Math.pow(Math.abs(Y), 3.3), 1 / 3.3); return { x: X * m * A, y: Y * m * B + X * m * A * e }; };
    const r = SHELL.R / 1.15, du = r * Math.sqrt(3) / A / 1.45, dv = r * 1.5 / B / 1.45; let i = 0;
    for (let a = Math.ceil(1 / dv); a >= -Math.ceil(1 / dv); a--) for (let b = -Math.ceil(1 / du) - 1; b <= Math.ceil(1 / du) + 1; b++) { const u = (b + (a & 1 ? 0.5 : 0)) * du, v = a * dv, q = Math.hypot(u, v); if (q > 1) continue; L.push({ i: i++, q, c: put(u, v), p: Array.from({ length: 6 }, (_, j) => { const w = Math.PI / 6 + j * Math.PI / 3; return put(u + Math.cos(w) * du / Math.sqrt(3) * 0.93, v + Math.sin(w) * dv / 1.5 * 0.93); }) }); }
    const out = { L, A, B, e }; _skin.set(key, out); return out;
  }
  /** Where the middle of the skin is on the screen. */
  const heart = (ship) => P(ship, (stern(ship) + H(ship).nose[0]) / 2, 40 + (105 * decks(ship).length + 57) / 2, -4);
  /** Is a point of the world behind her skin, the outermost one that stands? A shot bursts where the shield is SEEN (update406), not on the ring of the side view. */
  function within(ship, x, y) { const S = skin(ship, Math.max(0, (ship.shieldBars ?? 0) - 1)), o = heart(ship), q = toS(x, y), X = q.x - o.x, Y = q.y - o.y - X * S.e; return Math.pow(Math.abs(X / S.A), 3.3) + Math.pow(Math.abs(Y / S.B), 3.3) <= 1; }
  const skinned = (ship) => SHELL.on && on() && has(ship);
  /** One skin at rest, painted once: some two hundred cells in five shades. */
  function painted(S) {
    if (S.img) return S.img; const w = Math.ceil((S.A + 3) * 2 * FHD), h = Math.ceil((S.B + S.A * Math.abs(S.e) + 3) * 2 * FHD), k = canvas(w, h), g = k.getContext('2d'); g.translate(w / 2, h / 2); g.scale(FHD, FHD); g.lineJoin = 'round'; g.lineWidth = 0.9; g.fillStyle = '#1a8cff'; g.strokeStyle = '#5cbcff';
    [[0, 0.45, 0.035, 0.12], [0.45, 0.66, 0.05, 0.20], [0.66, 0.80, 0.09, 0.32], [0.80, 0.91, 0.15, 0.50], [0.91, 1.01, 0.26, 0.80]].forEach(([lo, hi, f, l]) => { trace(g, S.L.filter(q => q.q >= lo && q.q < hi)); g.globalAlpha = f; g.fill(); g.globalAlpha = l; g.stroke(); });
    return S.img = k;
  }
  const trace = (c, Q) => { c.beginPath(); Q.forEach(q => q.p.forEach((v, j) => (j ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y))) || c.closePath()); };
  function shell(c, ship, t) {
    const bars = ship.shieldBars ?? 0, hit = Math.max(0, ship._shieldAlpha ?? 0); if (ship.isMoored?.() || bars <= 0 && hit <= 0) return; const o = heart(ship), waves = (ship._shieldWaves ?? []).map(w => { const s = ship.shieldShape().o, q = toS(s.x + w.x, s.y + w.y); return { x: q.x - o.x, y: q.y - o.y, a: w.age / Ship.SHIELD_WAVE_T }; });
    c.save(); c.translate(o.x, o.y);
    for (let k = 0; k < Math.max(bars, hit > 0.05 ? 1 : 0); k++) {
      const S = skin(ship, k), up = k < bars ? 1 : hit, a = up * (0.75 + 0.25 * hit), i = painted(S); c.globalAlpha = a; c.drawImage(i, -i.width / 2 / FHD, -i.height / 2 / FHD, i.width / FHD, i.height / FHD);
      const lit_ = S.L.filter(q => q.q > 0.82 && Math.sin(t * 1.7 + q.i * 0.61 + k * 2.1) > 0.965);      // at its edge only: over the modules it flickered (update408, jj 31.12)
       if (lit_.length) { trace(c, lit_); c.globalAlpha = a * 0.30; c.fillStyle = '#8fd4ff'; c.fill(); }
      /* struck: a ring of bright cells runs from the place and goes out as it goes, or it would hide her people */
      for (const w of waves) { const W = S.L.filter(q => Math.abs(Math.hypot(q.c.x - w.x, q.c.y - w.y) - (5 + w.a * 130)) < 17 * (1 - w.a * 0.4) && (q.q > 0.72 || Math.hypot(q.c.x - w.x, q.c.y - w.y) < 30)); if (W.length) { trace(c, W); c.globalAlpha = up * 0.72 * (1 - w.a * 0.75); c.fillStyle = '#bfe8ff'; c.fill(); } }
    }
    c.restore();
  }

  /* ── all of her ── */
  /* SHE FLIES HIGHER (update408, jj 31.12: „dobrze by było, aby podczas walki trochę wyżej nad księżycem leciały”): her shadow lies HIGH px of the screen further down, and
     paler, as a shadow is from up there; what stands on the ground keeps its own under its foot. */
  const HIGH = { y: 46, x: 14, a: 0.72 };
  function shadow(c, ship, a = 1) { const g = H(ship).still || ship._isoDock; c.save(); c.globalAlpha *= a * (g ? 1 : HIGH.a); layer(c, ship, 'shadow', g ? 0 : HIGH.x, g ? 0 : HIGH.y); c.restore(); }
  /** The near face of the upper deck, over whatever reaches up to it from the lower one: heads, lamps, the lift on its way (jj: the marks of a
   *  lower module lay on the grille of the one above). */
  function ceiling(c, ship, k = 0) {
    const E = decks(ship)[k], y = k * 105; for (let i = 0; i < E.length - 1; i++) { if (E[i] >= bowOf(ship, k + 1)) break; c.save(); c.beginPath(); [[E[i] - 4, y + 143.4], [E[i + 1] + 4, y + 143.4], [E[i + 1] + 4, y + 166], [E[i] - 4, y + 166]].forEach(([x, y], j) => { const p = P(ship, x, y, B0 - 1); j ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); c.clip(); layer(c, ship, 'open'); const z_ = ship._isoCells[k][i]; if (z_.dark) { c.globalAlpha *= z_.dim; layer(c, ship, 'dark'); } c.restore(); }
    /* the floor before the lift: this deck's own and no other's (update402: with three decks the middle one's lay over the legs of its own people) */
    for (const L_ of lifts(ship)) {
      const slab = (n, i) => piece(c, ship, n, L_ - 5, L_ + 50, y + 138, y + 172, -50, B1, i), q = ship._isoCells[k].find(z => !z.r && z.x0 === L_); slab('slab'); if (!q || !q.dark && !(q.red > 0)) continue;
      c.save(); c.beginPath(); hole(c, ship, q, q.dark ? 106.5 : 84.5); c.clip(); if (q.dark) { const g = c.globalAlpha; c.globalAlpha = g * q.dim; slab('slabdark'); c.globalAlpha = g; } if (q.red > 0) { c.globalAlpha *= q.red; c.beginPath(); hole(c, ship, q); c.clip(); slab('slab', solid(ship, 'slab', RED)); } c.restore();
    }
  }
  /* WHO IS AT HOME ELSEWHERE BUT WALKS HER DECKS (update407: the Lunar Patrol comes in 3D now): her inspectors are drawn as everybody aboard is, and for that long they are
     counted among the crew; the rules never see it. */
  function draw(ctx, ship) {
    const guests = (ship.inspectors ?? []).filter(Boolean); if (!guests.length) return _draw(ctx, ship);
    const own_ = ship.crew; ship.crew = own_.concat(guests); try { _draw(ctx, ship); } finally { ship.crew = own_; }
  }
  function _draw(ctx, ship) {
    const t = _T, dt = _dt;
    flat(ctx, () => {
      const W = ship._isoFall; ctx.save();
      if (W) { ctx.translate(W.x, W.y); const o = P(ship, 450, 180, 0); ctx.translate(o.x, o.y); ctx.rotate(W.r); ctx.translate(-o.x, -o.y); }
      const shut = Math.max(0, Math.min(1, ship.roofAlpha ?? 0));
      if (shut < 1) {
        dress(ship); cells(ship); const N = decks(ship).length, wall = (k) => { for (const x of lifts(ship)) { const L = ship._isoCells[k], i = L.findIndex(q => q.x0 === x); if (i > 0) wallAt(ctx, ship, L[i - 1], 'wall', x, 60 + k * 105, B1 + 2); } };
        layer(ctx, ship, 'open'); rooms(ctx, ship); machines(ctx, ship, t, dt); if (!ship._noPlates) wallSigns(ctx, ship, t); plane(ctx, B1 - 2, () => ship.breaches.draw(ctx), DROP / 2); stand(ship, t, dt); scurry(ship, t, dt); ship.crew.forEach(m => { if (m) m._isoShip = ship; });
        for (let k = N - 1; k >= 0; k--) {                                    // the lowest deck first: what stands on it reaches up behind the one above
          if (k < N - 1) ceiling(ctx, ship, k);
          ducts(ctx, ship, k, t); tints(ctx, ship, k);
          wall(k); door(ctx, ship, bowOf(ship, k), 60 + k * 105, t); deck(ctx, ship, k, t); lift(ctx, ship, t, k);
        }
        plane(ctx, D0, () => { if (ship.zeroG) ship._drawZeroGMotes?.(ctx, t); if (!IMG.drone) ship.drones.forEach(d => d.draw(ctx, ship)); if (typeof Particles !== 'undefined') Particles.draw(ctx, 0); }, DROP);
        if (IMG.drone) ship.drones.forEach(d => drone(ctx, ship, d, t));
        layer(ctx, ship, 'front'); decks(ship).forEach((E, k) => air(ctx, ship, bowOf(ship, k), 60 + k * 105)); leaps(ctx, ship, t); burial(ctx, ship, t);
        if (!ship._noPlates) plates(ctx, ship, t); ship.crew.forEach(m => { if (m && m._isoP) tags(ctx, ship, m, t); });
      }
      if (shut > 0) { ctx.save(); ctx.globalAlpha *= shut; layer(ctx, ship, 'shut'); ctx.restore(); }
      wheel(ctx, ship, t); scars(ctx, ship); flames(ctx, ship, t, !W && ship.enginesRunning() && !ship.isMoored()); if (!W) guns(ctx, ship, t); if (ship._isoDock) { /* no shield up in a hangar */ } else if (SHELL.on) shell(ctx, ship, t); else plane(ctx, D0, () => ship._drawShield(ctx)); ctx.restore();
    });
  }

  /** She at a point of any screen: `at` [px, py, depth] of her side picture lies at X, Y, she is `k` times her size in a fight. A hull's name instead of a
   *  ship: her shut hull with a gun on her roof, nothing aboard (the hangar of the base, seen from afar). */
  function moored(c, ship, X, Y, k, at, free = false) {      // `free`: in flight, her shield about her (update409, the title)
    const her = typeof ship === 'string' ? { layoutKey: ship, roomBounds: () => ({ x: HOME.x, y: HOME.y, w: 0, h: 0 }) } : ship; if (!_ready || !has(her) || !IMG[H(her).art + 'shut']) return false; const o = P(her, ...at); c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.translate(X, Y); c.scale(k, k); c.translate(-o.x, -o.y);
    try { if (her === ship) { her._isoDock = !free; ashore(() => { if (free) shadow(c, her); draw(c, her); }); } else { layer(c, her, 'shut'); layer(c, her, 'gun'); } } finally { if (her === ship) her._isoDock = false; c.restore(); } return true;
  }
  /** Where a point of hers lies when she is `moored` so. */
  const mooring = (ship, X, Y, k, at) => { const o = P(ship, ...at); return (px, py, d = D0) => { const p = P(ship, px, py, d); return { x: X + (p.x - o.x) * k, y: Y + (p.y - o.y) * k }; }; };
  /** Somebody at a point of the screen, his feet at X, Y, `k` times his size in a fight; `x` of his is how far he has walked. */
  function figure(c, who, X, Y, k, key = 'idle') {
    if (!_ready || !META.crew.greys?.s_suit) return false; const q = ashore(() => posed(who, key, _T)); if (!q) return false; c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.translate(X, Y); c.scale(k, k); c.fillStyle = 'rgba(4,5,9,0.38)'; c.beginPath(); c.ellipse(0, -0.4, who.isPet ? 7 : 8, who.isPet ? 2.4 : 3, 0, 0, 7); c.fill(); put(c, q); c.restore(); return true;
  }

  /* ── across, from hull to hull (jj 29.12 06:32: there are engines at her stern — everybody goes out and in by the bow) ── */
  /** Where a man outside stands at her way in (`out`): on the ledge between Bastet's prongs, at the ring in her nose, before either of Anubis's. World px. */
  function ledge(ship, d, i = 0) { const O = H(ship).out, [x, y, z, a, b, e] = O[deckAt(ship, pyOf(ship, d.y))] ?? O.find(Boolean), n = i % 3, p = P(ship, x + n * a, y + n * b, z + n * e); return toW(p.x, p.y - 19); }
  /** Next to it on the inside, in the side view: where he comes in, where he leaves from. */
  const doorstep = (d, i = 0) => d.x - 14 - (i % 4) * 9;
  /** He leaves by hatch `X` for the other hull's hatch `E`: his road on the screen, a curve that drops to the near side of both. */
  function depart(m, from, X, to, E, i = 0) {
    const a = ledge(from, X, i), b = ledge(to, E, i), A = toS(a.x, a.y), B = toS(b.x, b.y), w = B.x - A.x, h = 120 + Math.abs(w) * 0.05; m.road = [A, { x: A.x + w * 0.22, y: A.y + h }, { x: B.x - w * 0.14, y: B.y + h }, B];
    let L = 0, q = A; for (let k = 1; k <= 24; k++) { const p = along(m.road, k / 24); L += Math.hypot(p.x - q.x, p.y - q.y); q = p; } m.len = L; m.u = 0; m.hideT = 0.55 + i * 0.55; m.x = m.c.x = a.x; m.y = m.c.y = a.y; m.c._isoP = null; m.c._isoTile = null;
  }
  const along = (R, u) => { const v = 1 - u, k = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; return { x: R.reduce((s, p, i) => s + p.x * k[i], 0), y: R.reduce((s, p, i) => s + p.y * k[i], 0) }; };
  /** One step of it; true when he is there. He pushes off gently and brakes. */
  function glide(m, dt) {
    if ((m.hideT ?? 0) > 0) { m.hideT -= dt; return false; } const v = 165 * Math.min(1, 0.35 + m.u * 5, 0.30 + (1 - m.u) * 5); m.u = Math.min(1, m.u + v * dt / Math.max(1, m.len)); const p = along(m.road, m.u), q = along(m.road, Math.min(1, m.u + 0.02)), w = toW(p.x, p.y);
    if (m.u < 0.98 && Math.abs(q.x - p.x) > 0.2) m.c._facing = q.x > p.x ? 1 : -1; m.x = m.c.x = w.x; m.y = m.c.y = w.y; if (m.u >= 1) m.c._facing = -1;      // the hatch is behind him, on her side of the ledge
    if (m.u < 0.9 && Math.random() < 0.35 && typeof Particles !== 'undefined') Particles.emit?.({ x: w.x - m.c._facing * 9, y: w.y + 4 + Math.random() * 5, vx: -m.c._facing * 40, vy: 6, ay: 0, color: '#8fd4ff', size: 2, sizeEnd: 0, life: 0.35, alpha: 0.7, alphaEnd: 0 }); return m.u >= 1;
  }
  /** Through the lock: he stands inside the hatch, and goes on from there on his own feet. */
  function arrive(ship, c, E) { const i = ship.crew.indexOf(c); c.x = doorstep(E, i); c.y = (ship.getRoomById(E.roomA) ?? { cy: E.y, h: 0 }).cy + (ship.getRoomById(E.roomA)?.h ?? 0) * 0.2; c.targetX = c.x; c.targetY = c.y; c._facing = -1; c._isoTile = null; c._isoP = { px: near(pxOf(ship, E.x), decks(ship)[deckAt(ship, pyOf(ship, E.y))]) - 9, d: MID, deck: pyOf(ship, c.y) }; }
  /** The boxes of a man in the open, over his helmet. */
  function vitals(ctx, c, x, y) { const s = toS(x, y); flat(ctx, () => { const f = Math.max(0, Math.min(1, (c.hp ?? 0) / (c.maxHp || 1))); ctx.save(); Renderer.drawPips(ctx, s.x - 11, s.y - 25, 22, 3, c.hp, c.maxHp, Renderer.hpCol ? Renderer.hpCol(f) : '#1aff8c', undefined, c.isPlayer ? null : CrewMember.ENEMY_COLOR); ctx.restore(); }); }
  /** A bar of work done, over the thing worked on: gold on nothing, upright (jj: no black under it). */
  function bar(ctx, x, y, f, w = 40, col = '#ffd24a', up = 34) {
    const s = toS(x, y), X = s.x - w / 2, Y = s.y - up; flat(ctx, () => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 3; ctx.strokeStyle = 'rgba(255,232,170,0.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(X - 0.5, Y - 0.5, w + 1, 5, 2.5); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(X + 0.5, Y + 0.5, Math.max(2, (w - 1) * Math.max(0, Math.min(1, f))), 3, 1.5); ctx.fill(); ctx.restore(); });
  }

  return { ownBlast: (ship) => !!(ship && on() && has(ship) && IMG.blast && META.scrap), VER, ashore, moored, mooring, figure, fits, craftAir, machines, RUN, stay, CLOSE, HULLS, SHELL, skinned, within, skin, flames, aiming: false, gunCard: (house, k) => { const G = META?.guns?.[house]?.[k], g = G?.c ?? G?.f, img = IMG['guns_' + house]; return _ready && g && img ? { img, x: g.sx, y: g.sy, w: g.w, h: g.h } : null; }, blast, piece3, sight, moduleAt, plateRect, SHOW, showPlates, plates: (c, ship) => plates(c, ship, _T), bayRect, dress, cells, scurry, LIFT: LIFT_, get mods() { return META?.house.terra.at; }, trial, get door() { return DOOR; }, get ready() { return _ready; }, aside, block, on, has, load, zoom, get zoomed() { return _zoom; }, station, draw, drawFall, foeShadow, ground, strewn, pools, ended, burst, scrap, LUX, shadow, mounts, gunOf, plane, worldOpen, worldShut, signs, hits, far, outline, frameRoom, face, look, crate, outside, stand, tick, now: () => _T, weightless, under, ledge, doorstep, depart, glide, arrive, vitals, bar, fireAt, SQ, MID, FRONT, WALL, get fly() { return _run.v; }, MATRIX: MX, toS, toW, P, HOME, FOE, frame, get img() { return IMG; }, set on3d(v) { _on = !!v; }, get on3d() { return _on; }, _force: (img, meta) => { Object.assign(IMG, img); META = meta; _ready = true; } };
})();
if (typeof window !== 'undefined') window.Iso = Iso;
