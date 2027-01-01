/* ============================================================
   MOON WARS — mapart.js  (update393)
   The sector map as a photograph of the Moon, and what is on it.

   jj, 26.12 („co proponujesz następnego?” … „tak, zrób to, co byś
   zmienił”) picked the map; three versions went to him on pictures
   from the game, and on 27.12: „A jest chyba najlepsze, ale zmień
   trochę kolorystykę, księżyc jest szary”. This is A, in grey:

     · the ground — a photograph from orbit (art/map_ground_1…3,
       made by tools/map/moongen.c and paint.c): one country a
       sector, told apart by what is there — a bay among highlands,
       an ocean of basalt with bright craters, broken land near the
       pole with a low sun — and never by a colour. The map's seed
       picks the window of it the chart shows. On it the little
       crosses of a survey camera; where the sensors do not reach,
       the dark;
     · a place is a small picture of what is really there, in the
       corners of a surveyor's sight in its colour: the station, the
       penal block, THE SHIP THAT WAITS THERE (game.js `_foeOf`: the
       map's seed draws her, and the fight takes the same one), your
       own house's ship with her sign, rocks, a lighthouse at the way
       out, your own hull where you stand. An event is a call on the
       sensors and a „?” — never what it is;
     · a road you have flown is a blue line through the points you
       touched; the jumps you can make now move; what lies behind you
       goes quiet;
     · the card of a place (nodeview.js) has the same real things in
       its picture (`scene`), before the fight's own painted country.

   Nothing here touches a rule: not where a place is, not where a
   road leads. Two places one over the other step a few px apart so
   nothing lies on anything (`plan`); the click follows (`hit`).
   Off (`LOOK.on`), or without the pictures, the chart of update167.
   ============================================================ */

'use strict';

const MapArt = (() => {
  const LOOK = { on: true };
  const TAU = Math.PI * 2;
  /** The chart's panel around the map's own origin, px (SectorMap.panelOf), and its title row. */
  const EDGE = { l: 40, t: 52, title: 34 };
  /** The countries, one a sector (the last for any deeper), at twice the chart's size and wider than it. */
  const GROUNDS = ['map_ground_1', 'map_ground_2', 'map_ground_3'];
  const FINE = 2;

  // ── small tools ────────────────────────────────────────────
  function cv(w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c.getContext?.('2d') ? c : null;
  }
  const art = (n) => (typeof Assets !== 'undefined' && Assets.source?.(n) === 'file') ? Assets.get(n) : null;
  const groundOf = (sector) => GROUNDS[Math.max(1, Math.min(GROUNDS.length, sector | 0)) - 1];
  /** Drawn at all: the look on, and the pictures there. */
  const ready = () => LOOK.on && !!art(GROUNDS[0]);
  /** How many device px one px of the page is (1…3). */
  function scaleOf(ctx) {
    const m = ctx.getTransform?.(), k = m && Number.isFinite(m.a) ? Math.hypot(m.a, m.b) : 1;
    return Math.max(1, Math.min(3, Math.round(k * 100) / 100));
  }
  function hash(str) {
    let h = 2166136261;
    for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return h >>> 0;
  }
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  const rgba = (hex, a) => {
    const m = /^#([0-9a-f]{6})/i.exec(String(hex)); if (!m) return hex;
    const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const fine = (g) => { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return g; };

  /** A picture brought down to w × h by halves, so nothing of it is skipped. */
  function shrink(im, w, h, box) {
    const [sx, sy, sw, sh] = box ?? [0, 0, im.width, im.height];
    let c = cv(sw, sh); if (!c) return null;
    c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
    for (let last = false; !last;) {
      last = !(c.width >= w * 2 && c.height >= h * 2);
      const d = last ? cv(w, h) : cv(Math.max(w, c.width / 2), Math.max(h, c.height / 2));
      fine(d.getContext('2d')).drawImage(c, 0, 0, d.width, d.height); c = d;
    }
    return c;
  }
  function flat(s, col) {
    const c = cv(s.width, s.height), g = c.getContext('2d');
    g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  /** Its pixels, or null: a page opened from the disk may not read them (the pictures are then drawn without the finer touches). */
  function pixels(s) {
    try { const d = s.getContext('2d').getImageData?.(0, 0, s.width, s.height)?.data; return d && d.length >= s.width * s.height * 4 ? d : null; } catch (e) { return null; }
  }
  /** How bright a picture is, 0…255, over its solid part. */
  function mean(s) {
    const d = pixels(s); if (!d) return 90;
    let t = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { t += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n++; }
    return n ? t / n : 90;
  }
  /** Where her drives are: the places on the stern that stick out furthest, as parts of the picture [x, y] 0…1. `left`: the stern is on the left. */
  function drives(s, left) {
    const d = pixels(s), W = s.width, H = s.height; if (!d) return [[left ? 0 : 1, 0.5]];
    const ext = new Array(H).fill(-1);
    for (let y = 0; y < H; y++) for (let q = W - 1; q >= 0; q--) if (d[(y * W + (left ? W - 1 - q : q)) * 4 + 3] > 128) { ext[y] = q; break; }
    const win = Math.max(2, Math.round(H * 0.13)), out = []; let run = null;
    const top = (y) => { if (y >= H || ext[y] <= W * 0.55) return false; for (let q = Math.max(0, y - win); q <= Math.min(H - 1, y + win); q++) if (ext[q] > ext[y] + 1) return false; return true; };
    for (let y = 0; y <= H; y++) {
      if (top(y)) { if (run) run[1] = y; else run = [y, y]; }
      else if (run) { if (run[1] - run[0] >= H * 0.05) out.push([ext[(run[0] + run[1]) >> 1] / W, (run[0] + run[1]) / 2 / H]); run = null; }
    }
    const l = out.sort((a, b) => b[0] - a[0]).slice(0, 3);
    return (l.length ? l : [[1, 0.5]]).map(([x, y]) => [left ? 1 - x : x, y]);
  }

  /** How far down a picture's top edge is at `u` (0…1 across): where a lamp on its roof stands. */
  function roofAt(p, u) {
    if (!p.s) return p.ph * (0.30 - 0.22 * u);      // the model leans: higher to the right (update411)
    if (!p.roof) {
      const d = pixels(p.s), W = p.s.width, H = p.s.height; p.roof = new Array(W).fill(0);
      if (d) for (let x = 0; x < W; x++) { let y = 0; while (y < H - 1 && d[(y * W + x) * 4 + 3] <= 128) y++; p.roof[x] = y / H; }
    }
    return (p.roof[Math.max(0, Math.min(p.roof.length - 1, Math.round(u * p.roof.length)))] ?? 0) * p.ph;
  }

  // ── the small pictures ─────────────────────────────────────
  const _pics = new Map();
  /**
   * One of the game's own pictures, small enough for the chart: `w` px across, lighter than the big one where it is dark,
   * a dark line round it so it reads on the rock. `k`: device px a px.
   * o: { box [x, y, w, h] of the source, rot, glow (a light behind it), dim 0…1, raw (its light as it is) }
   */
  function pic(name, w, k, o = {}) {
    const key = `${name}|${w}|${k}|${o.glow ?? ''}|${o.dim ?? ''}|${o.box ?? ''}|${o.rot ?? ''}|${o.raw ? 1 : 0}|${o.flip ? 1 : 0}`;
    if (_pics.has(key)) return _pics.get(key);
    if (_pics.size > 500) _pics.clear();                       // a window resized again and again
    const im = art(name); if (!im) return null;
    const box = o.box ?? [0, 0, im.width, im.height], dw = Math.max(2, Math.round(w * k)), dh = Math.max(2, Math.round(dw * box[3] / box[2]));
    let s = shrink(im, dw, dh, box); if (!s) return null;
    if (o.flip) { const f = cv(dw, dh), g = f.getContext('2d'); g.translate(dw, 0); g.scale(-1, 1); g.drawImage(s, 0, 0); s = f; }
    if (o.rot) { const d = Math.ceil(Math.hypot(dw, dh)), f = cv(d, d), g = fine(f.getContext('2d')); g.translate(d / 2, d / 2); g.rotate(o.rot); g.drawImage(s, -dw / 2, -dh / 2); s = f; }
    {
      const c = cv(s.width, s.height), g = c.getContext('2d'), m = mean(s);
      g.drawImage(s, 0, 0);
      if (!o.raw) {                                            // a small picture needs more light and more contrast than a big one
        g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.30; g.drawImage(s, 0, 0);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0.06, Math.min(w > 80 ? 0.35 : 0.85, (100 - m) / Math.max(24, m))); g.drawImage(s, 0, 0);
      }
      if (o.dim) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = o.dim; g.fillStyle = '#101318'; g.fillRect(0, 0, c.width, c.height); }
      g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(s, 0, 0);
      s = c;
    }
    const pad = Math.ceil((o.glow ? 12 : 3) * k), c = cv(s.width + pad * 2, s.height + pad * 2), g = c.getContext('2d');
    if (o.glow) {
      const f = flat(s, o.glow); g.shadowColor = o.glow; g.shadowBlur = 8 * k;
      g.globalAlpha = 0.85; g.drawImage(f, pad, pad); g.globalAlpha = 0.5; g.drawImage(f, pad, pad);
      g.shadowBlur = 0; g.shadowColor = 'rgba(0,0,0,0)'; g.globalAlpha = 1;
    }
    const d = flat(s, '#04060a'), e = Math.max(1, Math.round(k * 0.7));
    for (let a = 0; a < 8; a++) g.drawImage(d, pad + Math.round(Math.cos(a * TAU / 8) * e), pad + Math.round(Math.sin(a * TAU / 8) * e));
    g.drawImage(s, pad, pad);
    const p = { c, s, w: c.width / k, h: c.height / k, pw: s.width / k, ph: s.height / k };
    _pics.set(key, p);
    return p;
  }
  function put(ctx, p, x, y, k, a = 1) {
    if (!p) return;
    if (a !== 1) ctx.globalAlpha = a;
    ctx.drawImage(p.c, Math.round((x - p.w / 2) * k) / k, Math.round((y - p.h / 2) * k) / k, p.w, p.h);
    if (a !== 1) ctx.globalAlpha = 1;
  }
  /** Its shade on the ground, down and to the right: the sun stands in the upper left. */
  function shade(ctx, p, x, y, k, a = 0.6) {
    if (!p) return;
    if (!p.shade) {
      const pad = Math.ceil(5 * k), c = cv(p.s.width + pad * 2, p.s.height + pad * 2), g = c.getContext('2d');
      g.shadowColor = '#02030a'; g.shadowBlur = 3.2 * k; g.globalAlpha = 0.9; g.drawImage(flat(p.s, '#02030a'), pad, pad); p.shade = c;
    }
    ctx.globalAlpha = a; ctx.drawImage(p.shade, x - p.shade.width / k / 2, y - p.shade.height / k / 2, p.shade.width / k, p.shade.height / k); ctx.globalAlpha = 1;
  }
  /** How wide a picture is so that a long one and a tall one look the same size: `area` px², in `w` × `h` at most. */
  function sizeOf(name, area, w, h) {
    const im = art(name); if (!im || !im.height) return w;
    const r = im.width / im.height; return Math.max(8, Math.round(Math.min(w, h * r, Math.sqrt(area * r))));
  }
  function lamp(ctx, x, y, col, r = 1.2) {
    ctx.fillStyle = rgba(col, 0.30); ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(col, 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }

  // ── who is there ───────────────────────────────────────────
  /** The ship that holds a fight's place: the game's word (`MapNode.foeOf`), or a steady guess on a page without it. */
  function foeOf(n) {
    const f = typeof MapNode !== 'undefined' ? MapNode.foeOf?.(n) : null; if (f) return f;
    const pool = ['enemy_frigate', 'enemy_gunship', 'enemy_raider', 'enemy_ra', 'enemy_khnum', 'enemy_hathor', 'enemy_montu'];
    return pool[hash(`${n.id}|${n.sector}|foe`) % pool.length];
  }
  /** A ship of your own house: one of her yard's hulls. */
  const HOUSE = { terra: ['enemy_khnum', 'enemy_montu'], pegasus: ['enemy_frigate', 'enemy_hathor'], aquarius: ['enemy_ra', 'enemy_nephthys'], phoenix: ['enemy_raider', 'enemy_gunship'] };
  function allyHull(n) { const l = HOUSE[n.ally] ?? HOUSE.pegasus; return l[hash(`${n.id}|ally`) % l.length]; }
  const ENGINE = { terra: '#ff9a3c', phoenix: '#ff5a3c', aquarius: '#4fd8ff', pegasus: '#5ab8ff' };
  const yardOf = (key) => (typeof hullBuilder === 'function' && hullBuilder(key)) || 'phoenix';
  const flames = (key) => (typeof SHIP_LAYOUTS !== 'undefined' && SHIP_LAYOUTS[key]?.grounded) ? null : ENGINE[yardOf(key)] ?? ENGINE.pegasus;
  const mine = () => MapArt.ship?.() ?? 'scout';
  const bossKey = () => MapArt.bossShip?.() ?? 'boss_station';
  const hullArt = (key, player) => `hull_${key}${player ? '' : '_enemy'}_roof`;
  /** The painted rocks of the title screen, by their boxes. */
  const ROCKS = [[1688, 58, 67, 59], [173, 70, 57, 47], [1340, 83, 82, 64], [1753, 932, 49, 43], [164, 961, 58, 50], [1549, 982, 55, 47]];
  const FIGHTS = ['combat', 'elite', 'wanted', 'ally'];
  const kindOf = (n, map) => typeof NodeView !== 'undefined' ? NodeView.kindOf(n, map) : n.type;

  // ── the ground ─────────────────────────────────────────────
  let _base = null, _baseKey = '';
  const visKey = (map, vis) => map.nodes.map(n => (vis.get(n.id) ?? 'dark')[0]).join('');
  /** The window of the country this map shows, in the picture's px. */
  function windowOf(map, P, im) {
    const w = Math.min(im.width, P.w * FINE), h = Math.min(im.height, P.h * FINE), q = hash(`${map.seed}|${map.sector}|ground`);
    return { x: Math.round((q % 997) / 996 * (im.width - w)), y: Math.round(((q >>> 10) % 991) / 990 * (im.height - h)), w, h };
  }
  /** The dark over what the sensors do not reach, open round every place you know. */
  function night(map, P, at, vis, k) {
    if (map.revealed) return null;
    const c = cv(P.w * k / 2, P.h * k / 2); if (!c) return null;
    const g = c.getContext('2d'); g.scale(k / 2, k / 2);
    g.fillStyle = 'rgba(5,7,12,0.78)'; g.fillRect(0, 0, P.w, P.h); g.globalCompositeOperation = 'destination-out';
    map.nodes.forEach(n => {
      const v = vis.get(n.id); if (!v || v === 'dark') return;
      const p = at(n), r = v === 'known' ? 140 : 84, rg = g.createRadialGradient(p.x, p.y, r * 0.25, p.x, p.y, r);
      rg.addColorStop(0, `rgba(0,0,0,${v === 'known' ? 1 : 0.55})`); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    });
    return c;
  }
  /** The ground of this map as it is known now, painted once until that changes; `at(n)`: a place's spot on the panel. */
  function ground(ctx, map, P, at, vis) {
    const im = art(groundOf(map.sector)) ?? art(GROUNDS[0]); if (!im) return null;
    const k = scaleOf(ctx), key = `${map.seed}|${map.sector}|${P.w}x${P.h}|${k}|${map.revealed ? 1 : 0}|${visKey(map, vis)}`;
    if (_base && _baseKey === key) return _base;
    const c = cv(P.w * k, P.h * k); if (!c) return null;
    const g = fine(c.getContext('2d')); g.scale(k, k);
    const W = windowOf(map, P, im); g.drawImage(im, W.x, W.y, W.w, W.h, 0, 0, P.w, P.h);
    g.fillStyle = 'rgba(5,6,9,0.12)'; g.fillRect(0, 0, P.w, P.h);                     // a shade down: the places are what is read
    map.nodes.forEach(n => {                                                          // a nebula colours the ground under it
      if (n.type !== 'nebula' || vis.get(n.id) !== 'known') return;
      const p = at(n), h = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 84);
      h.addColorStop(0, 'rgba(158,84,230,0.42)'); h.addColorStop(0.5, 'rgba(120,60,200,0.2)'); h.addColorStop(1, 'rgba(120,60,200,0)');
      g.fillStyle = h; g.fillRect(p.x - 84, p.y - 84, 168, 168);
    });
    const v = g.createRadialGradient(P.w / 2, P.h * 0.52, P.h * 0.45, P.w / 2, P.h * 0.52, P.w * 0.62);
    v.addColorStop(0, 'rgba(3,4,8,0)'); v.addColorStop(1, 'rgba(3,4,8,0.52)'); g.fillStyle = v; g.fillRect(0, 0, P.w, P.h);
    const n = night(map, P, at, vis, k); if (n) g.drawImage(n, 0, 0, P.w, P.h);
    const b = g.createLinearGradient(0, P.h - 40, 0, P.h); b.addColorStop(0, 'rgba(3,4,8,0)'); b.addColorStop(1, 'rgba(3,4,8,0.74)');
    g.fillStyle = b; g.fillRect(0, P.h - 40, P.w, 40);                                // the captions' row
    g.strokeStyle = 'rgba(232,238,248,0.24)'; g.lineWidth = Math.max(1, Math.round(k)) / k; g.beginPath();        // the camera's crosses
    for (let x = 100; x < P.w; x += 100) for (let y = 84; y < P.h - 20; y += 84) { g.moveTo(x - 5, y + 0.5); g.lineTo(x + 6, y + 0.5); g.moveTo(x + 0.5, y - 5); g.lineTo(x + 0.5, y + 6); }
    g.stroke();
    _base = c; _baseKey = key;
    return c;
  }
  /** The chart's ground into its panel; false when it cannot be drawn (the caller draws the old one). */
  function chart(ctx, map, P, at) {
    if (!ready()) return false;
    const c = ground(ctx, map, P, at, map.visibilityMap()); if (!c) return false;
    ctx.drawImage(c, P.x, P.y, P.w, P.h);
    return true;
  }

  // ── what stands where ──────────────────────────────────────
  /** Half the sight's corners round a place, and the row of plates under it. */
  const SIGHT = { w: 31, h: 21, L: 8, sw: 21, sh: 16 }, ROW = { name: 13.5, tag: 12.5 };
  let _plan = null, _planKey = '';
  /**
   * Every place the sensors know, laid out: { id, n, x, y, kind, state, rows, up, down, half }.
   * state: here · next (a jump from here) · been · past (behind you, or no road leads there any more) · far · faint (a mark on the sensors' edge).
   * Two that would touch step apart, up to STEP px; nothing leaves the chart.
   */
  const STEP = 11;
  /** A long name (a chapter's place) stands in two lines: a plate wider than its column would lie on the next one. */
  const LONG = 16;
  const twoLines = (t) => t.length > LONG ? halves(t) : [t];
  function halves(t) {
    let cut = -1; for (let i = t.indexOf(' '); i >= 0; i = t.indexOf(' ', i + 1)) if (cut < 0 || Math.abs(i - t.length / 2) < Math.abs(cut - t.length / 2)) cut = i;
    return cut < 0 ? [t] : [t.slice(0, cut), t.slice(cut + 1)];
  }
  /** The row of plates: half its width, and its height under the sight. */
  const wide = (rows) => rows.reduce((a, r) => Math.max(a, (r.t.length * (r.tag ? 5.4 : 6) + 14) / 2), 0), high = (rows) => rows.length ? 1.5 + rows.reduce((a, r) => a + (r.tag ? ROW.tag : ROW.name), 0) : 0;
  function plan(map) {
    const vis = map.visibilityMap(), cur = map.current();
    const wantedKey = map.nodes.map(n => (n.wanted ? `w${n.wanted.bounty}` : '') + (n.ally ? 'a' : '') + (n.storyGoal ? 's' : '') + (n.beaten ? 'b' : '')).join('');
    const key = `${map.seed}|${map.sector}|${map.currentId}|${visKey(map, vis)}|${map.nodes.map(n => (n.locked ? 1 : 0) + (n.visited ? 2 : 0)).join('')}|${wantedKey}|${map.revealed ? 1 : 0}`;
    if (_plan && _planKey === key && _plan.map === map) return _plan;
    const go = new Set(map.nodes.filter(n => map.canJump(n.id)).map(n => n.id));
    let ahead = null;
    if (cur && map.revealed) { ahead = new Set([cur.id]); const q = [cur]; while (q.length) q.shift().next.forEach(id => { if (!ahead.has(id)) { ahead.add(id); const m = map.getNode(id); if (m) q.push(m); } }); }
    const L = [];
    map.nodes.forEach(n => {
      const v = vis.get(n.id); if (!v || v === 'dark') return;
      const kind = kindOf(n, map), here = n.id === map.currentId;
      const state = v === 'horizon' ? 'faint' : here ? 'here' : n.visited ? 'been' : go.has(n.id) ? 'next'
        : cur && (ahead ? !ahead.has(n.id) : n.col <= cur.col && !n.secret) ? 'past' : 'far';
      const rows = [], lasting = !FIGHTS.includes(kind) && !['event', 'empty'].includes(kind);
      if (state !== 'faint') {
        const col = n.type === 'empty' && !n.storyGoal ? '#b8c4d4' : n.color;
        const name = (t, o) => twoLines(t).forEach(l => rows.push({ ...o, t: l }));
        if (here) { if (lasting) name(n.label, { tick: '#ffffff', c: '#f4f8ff' }); rows.push({ t: 'YOU ARE HERE', tick: lasting ? null : '#ffffff', c: '#ffffff', tag: lasting }); }
        else if (state === 'been' ? lasting && MapNode.NAMED_KINDS.includes(n.type) : MapNode.NAMED_KINDS.includes(n.type) || state === 'next' || n.wanted || n.ally)
          name((state === 'been' ? '✓ ' : '') + n.label, { tick: state === 'been' ? '#1aff8c' : col, c: state === 'next' ? '#f4f8ff' : state === 'far' ? '#cfd8e4' : '#98a4b4' });
        if (n.storyGoal && state !== 'been') rows.push({ t: 'OBJECTIVE', tag: true, c: '#ffd27a' });
        if (n.wanted && state === 'next') { const h = hunted(n); rows.push({ t: `${h ? 'HUNTED' : 'WANTED'} · ${n.wanted.bounty} CC`, tag: true, c: h ? '#ff9a4d' : '#ffd700' }); }
        if (n.ally && !n.visited && state !== 'past') rows.push({ t: 'TRADES', tag: true, c: '#1aff8c' });      // whose she is, her sign and her name say
      }
      const small = state === 'faint' || (state === 'been' && !lasting && !(n.beaten && FIGHTS.includes(kind)));
      const big = kind === 'boss' ? [42, 33] : small ? [11, 11] : n.secret ? [SIGHT.sw, SIGHT.sh] : [SIGHT.w, SIGHT.h];
      const badge = !small && (n.storyGoal || kind === 'wanted' || kind === 'ally') && state !== 'been';
      const down = big[1] + high(rows);
      L.push({ id: n.id, n, x: n.x, y: n.y, kind, state, rows, w: big[0], h: big[1], up: badge ? 27 : big[1], down, half: Math.max(big[0], wide(rows)), small, badge });
    });
    const G = SectorMap.GRID, lo = -EDGE.t + EDGE.title + 4, hi = G.h + (SectorMap.panelOf({ x: 0, y: 0 }).h - EDGE.t - G.h) - 17;
    const keep = (q) => { q.y = Math.max(q.n.y - STEP, Math.min(q.n.y + STEP, q.y)); q.y = Math.max(lo + q.up, Math.min(hi - q.down, q.y)); };
    const told = L.find(q => q.n.secret && q.state !== 'faint'), R = L.filter(q => q !== told);
    R.forEach(keep);
    for (let pass = 0; pass < 12; pass++) {
      let moved = false; R.sort((a, b) => a.y - b.y);
      for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
        const a = R[i], b = R[j]; if (Math.abs(a.x - b.x) >= a.half + b.half + 2 || b.y - a.y < 20) continue;
        const o = a.y + a.down + 2 - (b.y - b.up); if (o <= 0.01) continue;
        const ay = a.y, by = b.y; a.y -= o / 2; b.y += o / 2; keep(a); keep(b);
        const left = a.y + a.down + 2 - (b.y - b.up);          // one of them stood at its edge: the other takes the rest
        if (left > 0.01) { a.y -= left; keep(a); const l2 = a.y + a.down + 2 - (b.y - b.up); if (l2 > 0.01) { b.y += l2; keep(b); } }
        if (Math.abs(a.y - ay) + Math.abs(b.y - by) > 0.05) moved = true;
      }
      if (!moved) break;
    }
    R.forEach(q => { q.y = Math.round(q.y * 2) / 2; });
    const right = SectorMap.panelOf({ x: 0, y: 0 }).w - EDGE.l - 6;
    /** The boxes of a place on the chart: its picture, and its names under it. */
    const pair = (o) => { const l = [[o.x - o.w, o.y - o.up, o.x + o.w, o.y + o.h]]; if (o.rows.length) { const h = wide(o.rows), x = Math.min(right - h * 2, o.x - h); l.push([x, o.y + o.h + (o.drop ?? 0), x + h * 2, o.y + o.down]); } return l; };
    for (let pass = 0; pass < 2; pass++) R.forEach(q => {      // a long name beside a neighbour in its own row hangs a little lower, if there is room
      if (!q.rows.length || q.half <= q.w) return;
      q.down -= q.drop ?? 0; q.drop = 0;
      const [, me] = pair(q), near = R.flatMap(o => o === q ? [] : pair(o)).filter(b => b[0] < me[2] && b[2] > me[0]);
      const over = (d) => (q.y + q.down + d > hi ? 1e3 : 0) + near.reduce((a, b) => a + Math.max(0, Math.min(me[3] + d, b[3]) - Math.max(me[1] + d, b[1])), 0);
      let d = 0; if (over(0) > 0) for (let i = 1; i <= 11; i++) if (over(i) < over(d) - 0.01) d = i;
      q.drop = d; q.down += d;
    });
    if (told) nook(told, R.flatMap(pair), lo, hi);
    L.sort((a, b) => a.y - b.y);
    _plan = { map, list: L, by: new Map(L.map(q => [q.id, q])), vis }; _planKey = key;
    return _plan;
  }
  let _nooks = null;
  /** The warden's secret hangs between two columns, where nothing was meant to stand: the nearest free nook for it — its name
      under it or over it, in one line or two, itself a size smaller when it must. `boxes`: what stands there already. */
  function nook(q, boxes, lo, hi) {
    const W = SectorMap.panelOf({ x: 0, y: 0 }).w, two = q.rows.flatMap(r => r.tag ? [r] : halves(r.t).map(t => ({ ...r, t })));
    const names = [[q.rows, 0], ...(two.length > q.rows.length ? [[two, 18]] : [])];
    if (!_nooks) { _nooks = []; for (let dy = -84; dy <= 84; dy += 3) for (let dx = -48; dx <= 48; dx += 3) _nooks.push([dx, dy, Math.hypot(dx, dy)]); _nooks.sort((a, b) => a[2] - b[2]); }
    let best = null;
    [[SIGHT.sw, SIGHT.sh, 0], [SIGHT.sw - 5, SIGHT.sh - 4, 14], [SIGHT.sw - 8, SIGHT.sh - 6, 40]].forEach(([w, h, small]) => names.forEach(([rows, split]) => [false, true].forEach(above => {
      const half = wide(rows), side = Math.max(half, w), tall = high(rows), less = small + split + (above ? 5 : 0);
      for (const [dx, dy, far] of _nooks) {
        if (best && far + less >= best.cost) break;            // nothing nearer is left
        const x = q.n.x + dx, y = q.n.y + dy, y0 = y - h - (above ? tall : 0), y1 = y + h + (above ? 0 : tall);
        if (y0 < lo || y1 > hi || x - side < -EDGE.l + 6 || x + side > W - EDGE.l - 6) continue;
        let over = 0;
        [[x - w, y - h, x + w, y + h], above ? [x - half, y0, x + half, y - h] : [x - half, y + h, x + half, y1]].forEach(a => boxes.forEach(b => {
          const ox = Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + 2, oy = Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + 2; if (ox > 0 && oy > 0) over += ox * oy; }));
        const cost = over * 10 + far + less; if (!best || cost < best.cost) best = { cost, x, y, w, h, above, rows, side, tall };
      }
    })));
    if (best) Object.assign(q, { x: best.x, y: best.y, w: best.w, h: best.h, above: best.above, rows: best.rows, half: best.side, up: best.h + (best.above ? best.tall : 0), down: best.h + (best.above ? 0 : best.tall) });
  }
  const hunted = (n) => !!n.wanted && typeof Save !== 'undefined' && !!Save.isHunted?.(n.wanted.id);
  /** Where a place is drawn, in the map's own px. */
  function seat(map, n) { const q = plan(map).by.get(n?.id); return q ? { x: q.x, y: q.y } : { x: n.x, y: n.y }; }
  /** The place under the pointer (the map's own px), or null: its picture or its plates; the nearest of two. */
  function hit(map, mx, my) {
    let best = null, d0 = 1e9;
    plan(map).list.forEach(q => {
      if (q.state === 'faint') return;
      const w = Math.max(24, q.w + 3), up = Math.max(20, q.h + 3), inPic = Math.abs(mx - q.x) <= w && my >= q.y - up && my <= q.y + up;
      const inRow = (q.plates ?? []).some(r => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h);
      if (!inPic && !inRow) return;
      const d = Math.hypot(mx - q.x, my - q.y); if (d < d0) { d0 = d; best = q.id; }
    });
    return best;
  }

  // ── the roads ──────────────────────────────────────────────
  /** From sight to sight: a road stops at the corners of a place, and runs into a point you passed. */
  function between(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    const cut = (q) => { const [rx, ry] = q.small ? (q.state === 'been' ? [6, 6] : [12, 12]) : q.state === 'been' ? [q.w - 4, q.h - 4] : [q.w + 2, q.h + 2]; return 1 / Math.hypot(dx / rx, dy / ry); };
    const u = cut(a), v = cut(b);
    return { x0: a.x + dx * u, y0: a.y + dy * u, x1: b.x - dx * v, y1: b.y - dy * v, L: L * (1 - u - v) };
  }
  function roads(ctx, map, P, t, hotId) {
    const list = [];
    P.list.forEach(a => a.n.next.forEach(id => {
      const b = P.by.get(id); if (!b) return;
      const s = between(a, b); if (s.L <= 5) return;
      const walked = a.n.visited && b.n.visited, next = a.state === 'here' && b.state === 'next', gold = a.n.secret || b.n.secret;
      const faint = a.state === 'faint' || b.state === 'faint', past = !walked && !next && (a.state === 'past' || a.state === 'been' || b.state === 'past');
      list.push({ s, walked, next, gold, faint, past, hot: next && b.id === hotId, rank: next ? 3 : walked ? 2 : past || faint ? 0 : 1 });
    }));
    list.sort((p, q) => p.rank - q.rank);
    const stroke = (s) => { ctx.beginPath(); ctx.moveTo(s.x0, s.y0); ctx.lineTo(s.x1, s.y1); ctx.stroke(); };
    ctx.lineCap = 'round';
    list.forEach(({ s, walked, next, gold, faint, past, hot }) => {
      const col = walked ? '#4db8ff' : gold ? '#ffd700' : hot ? '#fff0b0' : '#eef4ff';
      ctx.strokeStyle = `rgba(3,4,8,${faint || past ? 0.32 : 0.62})`; ctx.lineWidth = next || walked ? 5 : 4; stroke(s);
      ctx.strokeStyle = rgba(col, faint ? 0.38 : past ? 0.26 : walked || next ? 1 : 0.66); ctx.lineWidth = hot ? 2.8 : next || walked ? 2.1 : 1.4;
      if (!walked) { ctx.setLineDash([7, 6]); ctx.lineDashOffset = next ? -t * 18 : 0; }
      stroke(s); ctx.setLineDash([]);
    });
    ctx.lineCap = 'butt';
  }

  // ── a place ────────────────────────────────────────────────
  /** A surveyor's corners round it, in its colour. */
  function sight(ctx, q, col, t, hot, aim) {
    const on = q.state === 'here' || q.state === 'next', g = hot ? 2.5 : 0, w = q.w + g, h = q.h + g, L = q.kind === 'boss' ? 12 : SIGHT.L, a = on ? 1 : q.state === 'far' ? 0.72 : 0.34;
    if (on) { ctx.fillStyle = rgba(col, (hot ? 0.20 : 0.10) + 0.06 * Math.sin(t * 3)); ctx.fillRect(q.x - w, q.y - h, w * 2, h * 2); }
    [[`rgba(3,4,8,${0.62 * a + 0.1})`, on ? 4.4 : 3.2], [rgba(col, a), on ? 2 : 1.3]].forEach(([c, lw]) => {
      ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath();
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { ctx.moveTo(q.x + sx * w, q.y + sy * (h - L)); ctx.lineTo(q.x + sx * w, q.y + sy * h); ctx.lineTo(q.x + sx * (w - L), q.y + sy * h); });
      if (aim) [[0, -1, h], [0, 1, h], [-1, 0, w], [1, 0, w]].forEach(([dx, dy, r]) => { ctx.moveTo(q.x + dx * (r + 1), q.y + dy * (r + 1)); ctx.lineTo(q.x + dx * (r - 7), q.y + dy * (r - 7)); });   // the man you hunt is in the crosshair (update160)
      ctx.stroke();
    });
  }
  /** Her drives alight: a short flame at each. */
  function burn(ctx, p, x, cy, col, left, t, z) {
    p.jets ??= drives(p.s, left); const dir = left ? -1 : 1;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    p.jets.forEach(([u, v], i) => {
      const L = 11 * z * (0.8 + 0.2 * Math.sin(t * 19 + i * 2.1 + x)), H = 2.6 * z, ex = x + (u - 0.5) * p.pw - dir * z, ey = cy + (v - 0.5) * p.ph;
      const g = ctx.createLinearGradient(ex, 0, ex + dir * L, 0); g.addColorStop(0, rgba(col, 0.95)); g.addColorStop(0.35, rgba(col, 0.5)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(ex, ey - H); ctx.quadraticCurveTo(ex + dir * L * 0.5, ey - H, ex + dir * L, ey); ctx.quadraticCurveTo(ex + dir * L * 0.5, ey + H, ex, ey + H); ctx.fill();
    });
    ctx.restore();
  }
  /* THE SHIPS OF THE CHART AS THEY FLY (update411, jj 1.01: „na mapie sektora ikonki statków w 3D i tak samo info o wrogu”): the model of the fight, small, from the same corner — once a hull and a size, in two
     moments of her drives, and the chart goes from one to the other. Null: no such model, the old side view stands. */
  const _three = new Map(), _hulls = new Map();
  function model(key, w, k) {
    if (!key || typeof Iso === 'undefined' || !Iso.ready || !Iso.moored || !Iso.HULLS?.[key] || typeof Ship === 'undefined') return null; const id = `${key}|${Math.round(w)}|${k}`; if (_three.has(id)) return _three.get(id);
    let sh = _hulls.get(key); if (sh === undefined) { try { sh = new Ship(key, false, 0, 0); sh.roofAlpha = 1; sh.crew = []; sh._allocateDefaultPower?.(); sh.systems.forEach(q => { q.power = Math.max(q.power ?? 0, 1); }); } catch (e) { sh = null; } _hulls.set(key, sh); } if (!sh) return null;
    const b = Iso.HULLS[key].body ?? [60, 700], N = Math.max(2, Math.round(sh.roomBounds().h / 70)), W = w * 1.5, H = w * (0.62 + 0.16 * (N - 1)), R = Math.max(2, k) * 2, pics = [0, 1].map(i => { const c = cv(W * R, H * R), g = c?.getContext('2d'); if (!g) return null; g.scale(R, R); try { Iso.tick?.(); Iso.moored(g, sh, W / 2, H / 2, w / (b[1] * 0.60), [b[0] + b[1] / 2, 58 + N * 52], false); } catch (e) { return null; } const o = cv(W * k, H * k); const q = fine(o.getContext('2d')); q.drawImage(c, 0, 0, o.width, o.height); return o; });
    const out = pics[0] ? { pics, w: W, h: H, pw: w, ph: H * 0.72 } : null; if (_three.size > 80) _three.clear(); _three.set(id, out); return out;
  }
  function ship3(ctx, key, x, y, w, k, o = {}) {
    const m = model(key, w, k); if (!m) return null; ctx.save(); ctx.globalAlpha *= (o.a ?? 1) * (1 - (o.dim ?? 0) * 0.5);
    ctx.fillStyle = 'rgba(2,3,7,0.42)'; ctx.beginPath(); ctx.ellipse(x + w * 0.10, y + w * 0.30, w * 0.42, w * 0.08, -0.25, 0, TAU); ctx.fill();
    if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = 7 * k; } const p = m.pics[Math.floor((o.t ?? 0) * 9) % 2] ?? m.pics[0]; ctx.drawImage(p, x - m.w / 2, y - m.h / 2, m.w, m.h); ctx.restore(); return { p: m, top: y - m.ph / 2, right: x + w / 2, left: x - w / 2, cy: y };
  }
  /** A picture on the chart, its shade under it; `o.jets`: her drives' colour (the stern to the right, or to the left with `o.right`). */
  function token(ctx, name, x, y, w, k, o = {}) {
    if (o.key) { const f = ship3(ctx, o.key, x, y, o.w3 ?? w, k, o); if (f) return f; }
    const p = pic(name, w, k, { glow: o.glow, dim: o.dim, box: o.box, rot: o.rot, raw: o.raw, flip: o.flip }); if (!p) return null;
    const a = o.a ?? 1; shade(ctx, p, x + 4.5, y + 7, k, 0.62 * a);
    if (o.jets && a === 1) burn(ctx, p, x, y, o.jets, !!o.right, o.t ?? 0, 1);
    put(ctx, p, x, y, k, a);
    return { p, top: y - p.ph / 2, right: x + p.pw / 2, left: x - p.pw / 2 };
  }
  /** A sign worn at the sight's shoulder, on a dark disc of its own. */
  function badge(ctx, x, y, col, draw) {
    ctx.fillStyle = 'rgba(4,6,10,0.92)'; ctx.beginPath(); ctx.arc(x, y, 10.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 10.5, 0, TAU); ctx.stroke();
    draw(x, y);
  }
  function star(ctx, x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath(); ctx.fill();
  }
  function ask(ctx, x, y, size, col) {
    ctx.save(); ctx.font = `bold ${size}px Orbitron, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(3,4,8,0.85)'; ctx.lineWidth = 4; ctx.strokeText?.('?', x, y); ctx.fillStyle = col; ctx.fillText('?', x, y); ctx.restore();
  }
  /** A point of your road: you were here, and nothing of it is left to see. */
  function point(ctx, x, y) {
    ctx.fillStyle = 'rgba(3,4,8,0.7)'; ctx.beginPath(); ctx.arc(x, y, 6.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4db8ff'; ctx.beginPath(); ctx.arc(x, y, 4.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#eaf6ff'; ctx.beginPath(); ctx.arc(x, y, 1.9, 0, TAU); ctx.fill();
  }
  /** Something calls from the ground; nobody can say what. */
  function call(ctx, x, y, t, col, on) {
    for (let i = 0; i < 2; i++) { const f = (t * 0.45 + i / 2) % 1; ctx.strokeStyle = rgba(col, (1 - f) * (on ? 0.95 : 0.6)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 6 + f * 14, 0, TAU); ctx.stroke(); }
    ask(ctx, x, y + 0.5, 20, on ? '#d4edff' : '#a9d3f2');
  }
  /** Nothing here but a survey post with its lamp. */
  function post(ctx, x, y, t, seed, a = 1) {
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(2,3,6,0.55)'; ctx.beginPath(); ctx.ellipse(x + 5, y + 10, 8, 2.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0a0d12'; ctx.fillRect(x - 1.9, y - 9, 3.8, 19); ctx.fillStyle = '#c2ccda'; ctx.fillRect(x - 0.9, y - 8.5, 1.8, 18);
    ctx.fillStyle = '#e6edf6'; ctx.beginPath(); ctx.moveTo(x + 0.9, y - 8); ctx.lineTo(x + 11, y - 4.6); ctx.lineTo(x + 0.9, y - 1); ctx.fill();
    if (a === 1 && Math.floor(t * 1.1 + (seed & 7) / 8) % 2 === 0) lamp(ctx, x, y - 10.5, '#ffffff', 1.2);
    ctx.restore();
  }
  /** The lighthouse's light goes round. */
  function beam(ctx, x, y, t, col, z = 1, a = 1) {
    const c = Math.cos(t * 1.1), L = (46 * Math.abs(c) + 4) * z, dir = Math.sign(c) || 1;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(x, 0, x + dir * L, 0); g.addColorStop(0, rgba(col, 0.75 * a)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y - z); ctx.lineTo(x + dir * L, y - 8 * z); ctx.lineTo(x + dir * L, y + 8 * z); ctx.lineTo(x, y + z); ctx.fill();
    const h = ctx.createRadialGradient(x, y, 0, x, y, 12 * z); h.addColorStop(0, rgba(col, a)); h.addColorStop(1, rgba(col, 0)); ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y, 12 * z, 0, TAU); ctx.fill();
    ctx.restore(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 1.7 * z, 0, TAU); ctx.fill();
  }
  const _clouds = new Map();
  function cloud(ctx, x, y, t, k, seed, z = 1, a = 1, bolt = true) {
    const key = `${seed % 4}|${k}`; let c = _clouds.get(key);
    if (!c) {
      c = cv(96 * k, 60 * k); if (!c) return; const g = c.getContext('2d'), r = rng((seed % 4) * 977 + 5); g.scale(k, k);
      const puffs = Array.from({ length: 26 }, () => { const an = r() * TAU, d = Math.sqrt(r()); return { x: 48 + Math.cos(an) * d * 29, y: 33 + Math.sin(an) * d * 12, R: 7 + r() * 9, q: r() }; }).sort((a, b) => a.y - b.y);
      const ball = (x, y, R, stops) => { const h = g.createRadialGradient(x - R * 0.32, y - R * 0.42, 0, x, y, R); stops.forEach(([o, c2]) => h.addColorStop(o, c2)); g.fillStyle = h; g.fillRect(x - R, y - R, R * 2, R * 2); };
      ball(48, 34, 46, [[0, 'rgba(96,40,170,0.55)'], [0.6, 'rgba(70,24,130,0.28)'], [1, 'rgba(50,14,100,0)']]);
      puffs.forEach(({ x: px, y: py, R, q }) => {                // the sun is in the upper left: a lit crown, a body, a dark foot
        ball(px, py, R * 1.12, [[0, 'rgba(40,10,86,0)'], [0.72, 'rgba(38,10,84,0.36)'], [1, 'rgba(30,6,70,0)']]);
        ball(px, py, R, [[0, `rgba(${206 + q * 40 | 0},${150 + q * 50 | 0},255,0.78)`], [0.38, `rgba(${142 + q * 26 | 0},78,222,0.62)`], [0.8, 'rgba(86,34,158,0.34)'], [1, 'rgba(60,18,120,0)']]);
      });
      _clouds.set(key, c);
    }
    ctx.save(); ctx.translate(x, y); ctx.scale(z, z);
    ctx.globalAlpha = a; ctx.drawImage(c, -48 + Math.sin(t * 0.4 + seed) * 2, -32, 96, 60);
    ctx.globalAlpha = a * 0.7; ctx.drawImage(c, -40 - Math.sin(t * 0.3 + seed) * 3, -24, 80, 48); ctx.globalAlpha = 1;
    if (bolt && ((t + (seed & 31) / 10) % 3.4) < 0.14) { ctx.strokeStyle = '#f0dcff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-2, -5); ctx.lineTo(-7, -1); ctx.lineTo(3, 10); ctx.stroke(); }
    ctx.restore();
  }
  function rocks(ctx, x, y, t, k, seed, a = 1) {
    [[-17, 3, 22, 0], [12, -4, 25, 1], [2, 10, 14, 2], [-6, -12, 12, 3], [25, 9, 11, 4]].forEach(([dx, dy, w, i]) => {
      const p = pic('menu_bg_debris', w, k, { box: ROCKS[(i + seed) % ROCKS.length], raw: true, rot: ((seed >> i) & 7) * 0.8 || 0.1 }); if (!p) return;
      const bx = x + dx, by = y + dy + Math.sin(t * 0.9 + i * 1.7 + seed) * 1.1;
      shade(ctx, p, bx + 4, by + 6, k, 0.55 * a); put(ctx, p, bx, by, k, a);
    });
  }

  const SHIP = { area: 1480, w: 58, h: 31 }, HOUSE_AREA = { area: 1720, w: 58, h: 31 }, BOSS = { area: 3000, w: 78, h: 60 };
  const fitted = (name, B) => sizeOf(name, B.area, B.w, B.h);
  function place(ctx, map, q, t, k, hot) {
    const { n, x, y, kind, state } = q, seed = hash(`${n.id}|${map.seed}`);
    if (state === 'faint') {                                   // a mark on the sensors' edge, nothing more
      ctx.strokeStyle = `rgba(214,224,238,${0.45 + 0.25 * Math.sin(t * 2 + x)})`; ctx.lineWidth = 1.2; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(x, y, 10.5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ask(ctx, x, y + 0.5, 12, '#c8d2e0'); return;
    }
    const col = state === 'here' ? '#ffffff' : n.type === 'empty' && !n.storyGoal ? '#b8c4d4' : n.color, on = state === 'next', a = state === 'past' ? 0.55 : 1;
    if (state === 'here') { sight(ctx, q, col, t, false); here(ctx, x, y, n, t, k, kind); plates(ctx, q); return; }
    if (state === 'been') {
      if (q.small) { point(ctx, x, y); plates(ctx, q); return; }
      if (FIGHTS.includes(kind)) { const yard = yardOf(foeOf(n)), f = token(ctx, `wreck_${yard}_${1 + seed % 9}`, x, y, 36, k, { dim: 0.12 }); if (!f) point(ctx, x, y); return; }
    } else sight(ctx, q, n.storyGoal ? '#ffd27a' : col, t, hot, hunted(n));
    const glow = on ? col : undefined, dim = state === 'been' ? 0.42 : 0;
    if (kind === 'combat' || kind === 'elite' || kind === 'wanted' || kind === 'ally') {
      const key = kind === 'ally' ? allyHull(n) : foeOf(n), name = hullArt(key), f = token(ctx, name, x, y - 0.5, fitted(name, SHIP), k, { glow, t, a, jets: flames(key), key, w3: 42 });
      if (f && kind !== 'ally' && a === 1 && Math.floor(t * 1.6 + (seed & 7) / 8) % 2 === 0) lamp(ctx, f.left + f.p.pw * 0.24, f.top + roofAt(f.p, 0.24) + 1, '#ff3344', 1.1);
    } else if (kind === 'store') {
      const name = hullArt(`station_${n.portType ?? 'general'}`, true), f = token(ctx, name, x, y - 0.5, fitted(name, HOUSE_AREA), k, { glow, dim, a });
      if (f && !dim && a === 1) for (let i = 0; i < 3; i++) if (Math.floor(t * 1.3 + i * 0.7 + (seed & 3)) % 3 === 0) lamp(ctx, x + (i - 1) * f.p.pw * 0.36, f.top + roofAt(f.p, 0.5 + (i - 1) * 0.36) + 1, i % 2 ? '#ffffff' : '#ffd36a', 0.9);
    } else if (kind === 'prison') {
      const name = hullArt('prison_block', true), f = token(ctx, name, x, y - 0.5, fitted(name, HOUSE_AREA), k, { glow, dim, a });
      if (f && !dim && a === 1) searchlight(ctx, f.right - 4, f.top + 1, 36, -0.5 + Math.sin(t * 0.7) * 0.7, 0.2);
    } else if (kind === 'event') { ctx.globalAlpha = a; call(ctx, x, y, t, n.storyGoal ? '#ffd27a' : '#4db8ff', on); ctx.globalAlpha = 1; }
    else if (kind === 'exit' || kind === 'exitLast') {
      const f = token(ctx, 'town55_lighthouse', x, y - 0.5, 17, k, { glow, dim, a });
      if (f) beam(ctx, x, f.top + 5, t + (seed & 15), n.storyGoal ? '#ffd27a' : '#1aff8c', 1, on || hot ? 1 : 0.75 * a);
    } else if (kind === 'boss') {
      const key = bossKey(), name = hullArt(key); token(ctx, name, x, y - 1, fitted(name, BOSS), k, { glow: '#ff2d44', t, jets: flames(key), key, w3: 58 });
    } else if (kind === 'nebula') cloud(ctx, x, y + 1, t, k, seed, 0.86, dim ? 0.5 : a, !dim);
    else if (kind === 'asteroids') rocks(ctx, x, y - 1, t, k, seed, dim ? 0.6 : a);
    else if (kind === 'cache') { token(ctx, 'crate_terra_sealed', x - 7, y - 4, 22, k, { dim, a }); token(ctx, 'crate_pegasus_sealed', x + 6, y + 3, 24, k, { glow, dim, a }); }
    else if (kind === 'wreck') { token(ctx, 'wreck_aquarius_5', x + 7, y - 4, 22, k, { dim, a, flip: true }); token(ctx, 'wreck_aquarius_9', x - 4, y + 2, 28, k, { glow, dim, a }); }
    else if (kind === 'haven') { const name = hullArt('station_outpost', true); token(ctx, name, x, y - 0.5, sizeOf(name, 900, 36, 25), k, { glow, dim: Math.max(0.3, dim), a }); }
    else post(ctx, x, y, t, seed, a);
    if (q.badge) {
      const bx = x + q.w - 1, by = y - q.h + 5;
      if (n.storyGoal) badge(ctx, bx, by, '#ffd27a', (cx, cy) => star(ctx, cx, cy + 0.4, 7, '#ffd27a'));
      else if (kind === 'wanted') badge(ctx, bx, by, '#ff3b3b', (cx, cy) => { if (!(typeof Commander !== 'undefined' && Commander.skull?.(ctx, cx, cy, 18, {}))) star(ctx, cx, cy, 6, '#ff9a4d'); });
      else badge(ctx, bx, by, '#1aff8c', (cx, cy) => { if (!(typeof UIKit !== 'undefined' && UIKit.logo?.(ctx, n.ally, cx, cy, 14))) star(ctx, cx, cy, 6, '#1aff8c'); });
    }
    plates(ctx, q);
  }
  function searchlight(ctx, x, y, R, a, wide) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(255,240,190,0.55)'); g.addColorStop(1, 'rgba(255,240,190,0)'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, a - wide, a + wide); ctx.fill(); ctx.restore();
  }
  /** Where you are: your own ship — at a port, a prison or a berth, beside it. */
  function here(ctx, x, y, n, t, k, kind) {
    const key = mine(), name = hullArt(key, true), jets = flames(key) ?? ENGINE.pegasus;
    const big = kind === 'store' ? hullArt(`station_${n.portType ?? 'general'}`, true) : kind === 'prison' ? hullArt('prison_block', true) : kind === 'haven' ? hullArt('station_outpost', true) : null;
    if (big) { token(ctx, big, x + 9, y - 3, sizeOf(big, 1250, 44, 27), k); token(ctx, name, x - 13, y + 7, sizeOf(name, 640, 36, 19), k, { t, glow: '#ffffff', jets, right: true, key, w3: 30 }); return; }
    token(ctx, name, x, y - 0.5, fitted(name, SHIP), k, { t, glow: '#ffffff', jets, right: true, key, w3: 42 });
  }
  /** Its name, and what else has to be read without the pointer: dark plates in a row under the sight. */
  function plates(ctx, q) {
    let y = q.above ? q.y - q.up : q.y + q.h + 1.5 + (q.drop ?? 0); q.plates = [];
    const lo = -EDGE.l + 6, hi = SectorMap.panelOf({ x: 0, y: 0 }).w - EDGE.l - 6;
    q.rows.forEach(r => {
      const size = r.tag ? 9 : 10, h = r.tag ? ROW.tag : ROW.name; ctx.font = `${size}px Share Tech Mono, monospace`; ctx.textAlign = 'left';
      const tw = ctx.measureText(r.t).width, pad = r.tick ? 6 : 4.5, w = Math.ceil(tw + pad + 4.5), x = Math.round(Math.max(lo, Math.min(hi - w, q.x - w / 2)));
      ctx.fillStyle = 'rgba(6,8,13,0.86)'; ctx.fillRect(x, y, w, h);
      if (r.tick) { ctx.fillStyle = r.tick; ctx.fillRect(x, y, 2, h); }
      ctx.fillStyle = r.c; ctx.fillText(r.t, x + pad, y + size + 0.4);
      q.plates.push({ x, y, w, h, t: r.t }); y += h;
    });
  }

  /** The whole map over its ground (the origin is the map's already). `hotId`: the place under the pointer. */
  function draw(ctx, map, t = 0, hotId = null) {
    if (!ready()) return false;
    const k = scaleOf(ctx), P = plan(map);
    fine(ctx); ctx.save();
    roads(ctx, map, P, t, hotId);
    P.list.forEach(q => place(ctx, map, q, t, k, q.id === hotId && q.state === 'next'));
    ctx.restore(); ctx.setLineDash([]);
    return true;
  }

  // ── the picture on a place's card ──────────────────────────
  const _backs = new Map();
  /** The country there, small: the fight's own sky, far range, hills and ground. */
  function back(ctx, P, seed, k, wash) {
    const key = `${seed % 9}|${P.w}x${P.h}|${k}|${wash ?? ''}`; let c = _backs.get(key);
    if (!c) {
      if (_backs.size > 60) _backs.clear();
      c = cv(P.w * k, P.h * k); if (!c) return false;
      const g = fine(c.getContext('2d')), r = rng(seed % 9 + 31); g.scale(k, k);
      const sky = g.createLinearGradient(0, 0, 0, P.h * 0.75); sky.addColorStop(0, '#02040a'); sky.addColorStop(1, '#10223f'); g.fillStyle = sky; g.fillRect(0, 0, P.w, P.h);
      for (let i = 0; i < 70; i++) { const b = r() < 0.1 ? 1.5 : 0.8; g.fillStyle = `rgba(205,222,250,${(0.25 + 0.65 * r()).toFixed(2)})`; g.fillRect(r() * P.w, r() * P.h * 0.62, b, b); }
      const e = art('bg_combat_sky');
      if (e) { const ex = P.w * (0.10 + 0.10 * r()), ey = P.h * 0.24, R = P.h * 0.13; g.save(); g.beginPath(); g.arc(ex, ey, R, 0, TAU); g.clip(); g.drawImage(e, 160, 170, 320, 320, ex - R * 1.06, ey - R * 1.06, R * 2.12, R * 2.12); g.restore(); }
      const strip = (n, h, bottom) => { const im = art(n); if (!im) return; const sw = Math.min(im.width, P.w * im.height / h); g.drawImage(im, Math.floor(r() * (im.width - sw)), 0, sw, im.height, 0, bottom - h, P.w, h); };
      strip('bg_combat_far', P.h * 0.46, P.h * 0.80); strip('bg_combat_mid', P.h * 0.50, P.h);
      if (wash) { g.globalCompositeOperation = 'soft-light'; g.fillStyle = wash; g.fillRect(0, 0, P.w, P.h); g.fillRect(0, 0, P.w, P.h); g.globalCompositeOperation = 'source-over'; }
      const v = g.createLinearGradient(0, P.h * 0.7, 0, P.h); v.addColorStop(0, 'rgba(2,4,10,0)'); v.addColorStop(1, 'rgba(2,4,10,0.45)'); g.fillStyle = v; g.fillRect(0, P.h * 0.7, P.w, P.h * 0.3);
      _backs.set(key, c);
    }
    ctx.drawImage(c, P.x, P.y, P.w, P.h);
    return true;
  }
  /** The picture on the card of a place: what is there, as it is. False when it cannot be drawn (nodeview.js draws the old one). */
  function scene(ctx, n, t, P, map, kind) {
    if (!ready() || !n || !art('bg_combat_mid')) return false;
    const k = scaleOf(ctx), seed = hash(n.id ?? 'x'), cx = P.x + P.w / 2, gy = P.y + P.h - 10;
    ctx.save(); ctx.beginPath(); ctx.rect(P.x, P.y, P.w, P.h); ctx.clip(); fine(ctx);
    if (!back(ctx, P, seed, k, kind === 'nebula' ? '#5a2a9a' : kind === 'boss' ? '#a02030' : undefined)) { ctx.restore(); return false; }
    const dark = (x, w, a) => { ctx.fillStyle = `rgba(2,4,10,${a})`; ctx.beginPath(); ctx.ellipse(x, gy, w, 5, 0, 0, TAU); ctx.fill(); };
    const stood = (name, x, w, h, o = {}) => { const p = pic(name, sizeOf(name, 1e9, w, h), k, o); if (!p) return null; dark(x + 4, p.pw * 0.5, 0.55); put(ctx, p, x, gy + 1 - p.ph / 2, k); return { p, top: gy + 1 - p.ph }; };
    const flown = (name, x, w, h, col) => { const p = pic(name, sizeOf(name, 1e9, w, h), k); if (!p) return null; const cy = P.y + P.h * 0.43 + Math.sin(t * 1.3) * 2; dark(x, p.pw * 0.42, 0.45); if (col) burn(ctx, p, x, cy, col, false, t, 1.9); put(ctx, p, x, cy, k); return { p, cy }; };
    const was = typeof NodeView !== 'undefined' ? NodeView.spent(n, kind) : null;
    if (was) {                                                 // nobody waits here any more, nothing calls
      const yard = was === 'beaten' ? yardOf(foeOf(n)) : null;
      if (yard) { stood(`wreck_${yard}_${1 + (seed >>> 3) % 9}`, cx + 46, 84, 50); stood(`wreck_${yard}_${1 + seed % 9}`, cx - 28, 104, 60); }
      else { ctx.save(); ctx.translate(cx + 30, gy - 18); ctx.scale(1.8, 1.8); post(ctx, 0, 0, t, seed); ctx.restore(); }
    } else if (FIGHTS.includes(kind)) {
      const key = kind === 'ally' ? allyHull(n) : foeOf(n), name = hullArt(key), x = P.x + P.w * (kind === 'wanted' ? 0.64 : 0.60), jets = flames(key);
      const m3 = ship3(ctx, key, x - 2, P.y + P.h * 0.47 + Math.sin(t * 1.3) * 2, Math.min(118, P.w * 0.5), k, { t });      // the enemy on her card, as she will be met (update411)
      if (m3) { if (kind !== 'ally' && Math.floor(t * 2) % 2 === 0) lamp(ctx, x - 20, m3.top + 8, '#ff3344', 1.6); }
      else if (!jets) stood(name, x, 128, 62);
      else {
        const f = flown(name, x, 132, 60, jets);
        if (f && kind !== 'ally') {
          if (Math.floor(t * 2) % 2 === 0) lamp(ctx, x - f.p.pw * 0.26, f.cy - f.p.ph / 2 + roofAt(f.p, 0.24) + 1.5, '#ff3344', 1.6);
          const q = (t % 2.6) / 2.6; if (q < 0.35) { const bx = x - f.p.pw / 2 - q / 0.35 * (P.w * 0.6); ctx.fillStyle = 'rgba(255,85,102,0.35)'; ctx.fillRect(bx, f.cy - 3, 26, 4); ctx.fillStyle = '#ffb0b8'; ctx.fillRect(bx, f.cy - 2, 14, 2); }
        }
      }
      if (kind === 'ally' && typeof UIKit !== 'undefined') UIKit.logo?.(ctx, n.ally, P.x + 32, P.y + P.h * 0.45, 40);
    } else if (kind === 'store') {
      const f = stood(hullArt(`station_${n.portType ?? 'general'}`, true), cx + 8, 168, 66);
      if (f) for (let i = 0; i < 4; i++) if (Math.floor(t * 1.4 + i * 0.6) % 3 !== 0) lamp(ctx, cx + 8 + (i - 1.5) * f.p.pw * 0.26, f.top + roofAt(f.p, 0.5 + (i - 1.5) * 0.26) + 2, i % 2 ? '#ffffff' : '#ffd36a', 1.2);
      const q = (t % 7) / 7, key = mine(), p = pic(hullArt(key, true), 30, k);      // …and you, coming in
      if (q < 0.92 && ship3(ctx, key, P.x - 14 + q * 62, P.y + 44 - q * 16, 34, k, { t })) { /* in 3D */ } else if (p && q < 0.92) { const x = P.x - 14 + q * 62, y = P.y + 26 + q * 22; burn(ctx, p, x, y, flames(key) ?? ENGINE.pegasus, true, t, 0.8); put(ctx, p, x, y, k); }
    } else if (kind === 'prison') {
      const f = stood(hullArt('prison_block', true), cx, 160, 64);
      if (f) { const lx = cx + f.p.pw * 0.36, ly = f.top + 2; searchlight(ctx, lx, ly, 150, Math.PI * 1.12 + Math.sin(t * 0.7) * 0.45, 0.1); lamp(ctx, lx, ly, '#fff2c8', 1.8); if (Math.floor(t * 2) % 2) lamp(ctx, cx - f.p.pw * 0.40, ly + 1, '#ff2d44', 1.5); }
    } else if (kind === 'event') {
      const col = '#4db8ff', h = 62; ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, gy, 0, gy - h); g.addColorStop(0, rgba(col, 0.75)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(cx - 9, gy); ctx.lineTo(cx - 24, gy - h); ctx.lineTo(cx + 24, gy - h); ctx.lineTo(cx + 9, gy); ctx.fill(); ctx.restore();
      for (let i = 0; i < 3; i++) { const f = (t * 0.45 + i / 3) % 1; ctx.strokeStyle = rgba(col, (1 - f) * 0.85); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(cx, gy, 8 + f * 60, (8 + f * 60) * 0.22, 0, 0, TAU); ctx.stroke(); }
      lamp(ctx, cx, gy, '#dff2ff', 3); ask(ctx, cx, gy - 34 + Math.sin(t * 1.6) * 2, 38, '#cdeaff');
    } else if (kind === 'nebula') {
      [[-84, -2, 1.5], [74, -10, 1.6], [4, 8, 1.8], [-24, -20, 1.2], [104, 16, 1.2]].forEach(([dx, dy, z], i) => cloud(ctx, cx + dx + Math.sin(t * 0.3 + i) * 5, P.y + P.h * 0.5 + dy, t + i * 0.8, k, seed + i, z, 0.8, i < 3));
    } else if (kind === 'asteroids') {
      for (let i = 0; i < 9; i++) { const w = 14 + ((seed >> i) & 7) * 3.4, x = P.x + ((i * 47 + (seed & 63) - t * (7 + i * 1.6)) % (P.w + 60) + P.w + 60) % (P.w + 60) - 30, y = P.y + 12 + ((i * 29 + ((seed >> 5) & 31)) % 58); put(ctx, pic('menu_bg_debris', Math.round(w), k, { box: ROCKS[(i + seed) % ROCKS.length], raw: true, rot: ((seed >> i) & 7) * 0.8 || 0.1 }), x, y, k); }
    } else if (kind === 'exit' || kind === 'exitLast') {
      const f = stood('town55_lighthouse', cx, 60, 70); if (f) beam(ctx, cx, f.top + 11, t, n.storyGoal || kind === 'exitLast' ? '#ffd700' : '#1aff8c', 2.6);
    } else if (kind === 'boss') {
      const key = bossKey(), pulse = 0.5 + 0.5 * Math.sin(t * 2.2), g = ctx.createRadialGradient(cx, P.y + P.h * 0.55, 6, cx, P.y + P.h * 0.55, 90);
      g.addColorStop(0, `rgba(255,50,70,${0.35 + 0.2 * pulse})`); g.addColorStop(1, 'rgba(255,40,60,0)'); ctx.fillStyle = g; ctx.fillRect(P.x, P.y, P.w, P.h);
      if (ship3(ctx, key, cx, P.y + P.h * 0.48, Math.min(150, P.w * 0.64), k, { t })) { /* in 3D */ } else if (flames(key)) flown(hullArt(key), cx, 170, 66, flames(key)); else stood(hullArt(key), cx, 130, 76);
    } else if (kind === 'cache') { stood('crate_terra_sealed', cx - 34, 70, 44); stood('crate_aquarius_sealed', cx + 40, 70, 44); stood('crate_pegasus_sealed', cx + 4, 78, 48); }
    else if (kind === 'wreck') { stood('wreck_aquarius_4', cx + 62, 78, 58); stood('wreck_aquarius_5', cx - 80, 70, 48, { flip: true }); stood('wreck_aquarius_9', cx - 10, 96, 62); }
    else if (kind === 'haven') stood(hullArt('station_outpost', true), cx, 110, 66, { dim: 0.3 });
    else { ctx.save(); ctx.translate(cx + 30, gy - 18); ctx.scale(1.8, 1.8); post(ctx, 0, 0, t, seed); ctx.restore(); }
    ctx.restore();
    return true;
  }

  return { LOOK, _pics, GROUNDS, FINE, EDGE, SIGHT, STEP, ready, chart, draw, plan, seat, hit, scene, foeOf, allyHull, groundOf, windowOf, drives, pic, sizeOf, scaleOf, hash,
           ship: null, bossShip: null };
})();

if (typeof window !== 'undefined') window.MapArt = MapArt;
