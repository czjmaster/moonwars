/* ══════════════════════════════════════════════════════════════════════════════════════════════════
 * MOON WARS — captaintree.js (update306)  THE CAPTAIN'S PATH — the window
 *
 * jj 6.12: „drzewko w osobnym oknie… coś na wzór ARC Raiders — 4 kolory, 4 ścieżki"; „po 2 [specjalności] na każdą
 * gałąź, ale tak, że nie zrobisz wszystkich drzewek — max 2: na 25 lev tylko połowę odkryjesz".
 *
 * jj 6.12 23:39: „nie zmieniaj designu, ten był dobry, zrób taki" — the look of the v2 mockup (kit/mock/drzewko.html):
 * the anchor at the foot, LEADERSHIP up-left and INTELLIGENCE up-right, MA'AT out to the left and ENDURANCE to the
 * right; round small nodes with their n/m under them, big seals (the specialties) with a halo and their name.
 * Each path is twelve points (his attribute, one point a level as since update98) over five small nodes —
 * 3 + 3 to the first seal (6 points), then 2 + 2 + 2 to the second (12) — and its two seals are its two special orders. The rules are all in commander.js (TREE_*, specRefusal,
 * spendPoint); this file draws them and turns a click into one of their doors.
 *
 * Pure drawing plus `click`: game.js owns when it is open (T on the map, on the promotion screen, from his file).
 * update317 (jj 13:22 „drzewko zrób"): level 25, and a big seal has a PRICE besides its points — the first of a path a
 * destiny tablet, the second a papyrus or a seal (Commander.TREE_SPEC_COST). `purse` is what is at hand to pay with
 * (game.js `_treePurse`: the shelf in the base, the hold out there); a seal he could take but cannot pay for is
 * 'unpaid' — lit in its colour, no pulse, the box says what it wants and where it looked.
 * update376: the frame, the plates, the close box and the hover box in the UI kit (`UIKit.V57.tree`; off: the flat ones).
 * The tree itself — places, nodes, links — stays the mockup's.
 * ══════════════════════════════════════════════════════════════════════════════════════════════════ */
const CaptainTree = (() => {
  const GOLD = '#ffd27a', PALE = '#fff2d0', DIM = '#9fb4d0', TEXT = '#d8e2f0', GREY = '#3a4356', RING = '#4a5468', INK = '#0b0f18';
  const MONO = 'Share Tech Mono, monospace', ORB = 'Orbitron, monospace';
  /* the mockup's places, on the 1280 × 720 screen. Per path: s1 s2 BIG1 s3 s4 BIG2 s5 — `p` is the parent's index */
  const ROOT = { x: 640, y: 640, r: 28 };
  const SHAPE = {
    leadership:   { name: [470, 140], nodes: [[560, 560], [520, 480], [470, 395], [420, 310], [520, 320], [470, 225], [570, 230]], icons: ['♟', '⚑', '✋', '⚖', '♜'] },
    intelligence: { name: [800, 140], nodes: [[720, 560], [760, 480], [800, 395], [740, 310], [850, 310], [800, 225], [900, 225]], icons: ['✶', '◎', '✎', '⌖', '☰'] },
    endurance:    { name: [1160, 220], nodes: [[780, 640], [880, 610], [980, 560], [1060, 480], [1000, 450], [1160, 300], [1100, 390]], icons: ['✚', '♥', '⚔', '⛨', '☾'] },
    maat:         { name: [120, 220], nodes: [[500, 640], [400, 610], [300, 560], [220, 480], [320, 450], [120, 300], [180, 390]], icons: ['☼', '✧', '◈', '◬', '✦'] },
  };
  /* small nodes: their share of the path's twelve points; the seals sit after the 2nd and (with all twelve) the 5th */
  const SMALL = [{ from: 0, to: 3 }, { from: 3, to: 6 }, null, { from: 6, to: 8 }, { from: 8, to: 10 }, null, { from: 10, to: 12 }];
  const PARENT = [-1, 0, 1, 2, 2, 3, 4];          // s1←root, s2←s1, BIG1←s2, s3←BIG1, s4←BIG1, BIG2←s3, s5←s4
  const R_SMALL = 16, R_BIG = 30;
  const G = { ROOT, SHAPE, CLOSE: { x: 1222, y: 76, w: 40, h: 24 }, TIP: { x: 1032, w: 228, bottom: 694 },
              /* update392: a key like in the other windows of the base; and where the promotion stands (game.js `_drawPromo`) — between the head and the notes, off the paths' names */
              CLOSE_KIT: { x: 1134, y: 62, w: 118, h: 28 }, PROMO: { x: 470, y: 20, w: 340, h: 82 } };      // TIP (update377): the empty corner under ENDURANCE — narrow and tall, no node under it

  /** Every node and its place. */
  function layout() {
    const paths = (typeof Commander !== 'undefined' ? Commander.TREE_PATHS : []);
    const nodes = [];
    paths.forEach(p => {
      const sh = SHAPE[p.key]; if (!sh) return;
      let ic = 0;
      sh.nodes.forEach(([x, y], j) => {
        const par = PARENT[j] < 0 ? ROOT : { x: sh.nodes[PARENT[j]][0], y: sh.nodes[PARENT[j]][1] };
        if (SMALL[j]) nodes.push({ kind: 'small', path: p, j, from: SMALL[j].from, to: SMALL[j].to, x, y, r: R_SMALL, px: par.x, py: par.y, icon: sh.icons[ic++] });
        else { const si = j === 2 ? 0 : 1; nodes.push({ kind: 'spec', path: p, j, key: p.specs[si], si, x, y, r: R_BIG, px: par.x, py: par.y }); }
      });
    });
    return { nodes, close: _tidy() ? G.CLOSE_KIT : G.CLOSE, root: ROOT };
  }

  function _hit(n, x, y) { return Math.hypot(x - n.x, y - n.y) <= n.r + 5; }

  /** What a node is, for its colour and its words. `purse`: what pays for a seal (update317). */
  function stateOf(cap, n, purse = null) {
    const C = Commander;
    if (n.kind === 'small') {
      const have = C.attr(cap, n.path.attr);
      if (have >= n.to) return 'full';
      if (have >= n.from) return (C.pointsOwed(cap) > 0) ? 'next' : (have > n.from ? 'part' : 'off');
      return 'off';
    }
    if (C.knownSpecs(cap).includes(n.key)) return C.fromCrewSpec(cap, n.key) ? 'crew' : 'on';
    if (!C.specRefusal(cap, n.key)) return (purse && C.costRefusal?.(cap, n.key, purse)) ? 'unpaid' : 'open';
    const taken = C.pathsTaken(cap);
    if (!taken.includes(n.path.key) && taken.length >= C.TREE_MAX_PATHS) return 'shut';
    return 'off';
  }
  /** Points in this small node. */
  function filled(cap, n) { return Math.max(0, Math.min(n.to - n.from, Commander.attr(cap, n.path.attr) - n.from)); }
  const lit = (st) => st === 'full' || st === 'part' || st === 'on' || st === 'crew' || (st === 'next');

  const _kit = () => typeof UIKit !== 'undefined' && !!UIKit.V57?.tree;
  const _tidy = () => _kit() && !!UIKit.SKIN?.on && !!UIKit.V57?.tidy && !!UIKit.button;
  function _circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }

  /** How many of what a seal costs are at hand (update317). */
  function costCount(cost, purse) {
    const re = cost?.kind === 'stone' ? /^tablet_/ : cost?.kind === 'record' ? /^record_/ : null;
    return re ? (purse?.items ?? []).filter(i => re.test(i?.defKey ?? '')).length : 0;
  }

  /** The whole window. `t`: seconds open (the pulse). Returns the node under the mouse, or null. `purse` (update317). */
  function draw(ctx, cap, t = 0, mouse = null, W = 1280, H = 720, purse = null) {
    if (!cap || typeof Commander === 'undefined') return null;
    const C = Commander, L = layout();
    const mx = mouse?.x ?? -1, my = mouse?.y ?? -1;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    const kit = _kit(), dim = kit ? '#b4c2d6' : DIM, off = kit ? '#a3afc2' : '#7d879a', ring = kit ? '#66738c' : RING;
    ctx.save();
    /* the mockup's dark, lighter round the anchor */
    ctx.fillStyle = '#07090f'; ctx.fillRect(0, 0, W, H);
    const bg = ctx.createRadialGradient?.(640, 576, 0, 640, 576, 760);
    if (bg) { bg.addColorStop(0, '#1a2030'); bg.addColorStop(0.7, '#07090f'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }

    /* the head */
    const owed = C.pointsOwed(cap), specs = C.knownSpecs(cap), taken = C.pathsTaken(cap);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALE; ctx.font = `22px ${ORB}`;
    if (kit) UIKit.titlePlate(ctx, 26, 20, 'THE CAPTAIN — HIS ROAD', { accent: PALE, size: 16 });
    else { let hx = 28; for (const ch of 'THE CAPTAIN — HIS ROAD') { ctx.fillText(ch, hx, 42); hx += ctx.measureText(ch).width + 4; } }
    ctx.font = `12px ${MONO}`;
    const tidy = _tidy(), a = `${String(cap.name).toUpperCase()} · level ${cap.level} of ${C.MAX_LEVEL}${tidy ? '' : ' · '}`, b = owed ? `${owed} point${owed > 1 ? 's' : ''} to spend` : 'no points to spend';
    ctx.fillStyle = dim; ctx.fillText(a, 30, 64);
    const bx0 = tidy ? 30 : 30 + ctx.measureText(a).width, by0 = tidy ? 81 : 64;      // two short lines: a long name ran under the promotion (update392)
    ctx.fillStyle = owed ? GOLD : dim; ctx.fillText(b, bx0, by0);
    ctx.fillStyle = dim; ctx.fillText(` · specialties ${specs.length} of ${C.TREE_MAX_SPECS} · paths ${taken.length} of ${C.TREE_MAX_PATHS}`, bx0 + ctx.measureText(b).width, by0);
    ctx.textAlign = 'right';
    ctx.fillText('1 point a level, 25 at the top · two SPECIALTIES (big seals) on each path', 1252, 34);
    ctx.fillText('a first seal costs a tablet, a second a papyrus or a seal · two paths at most', 1252, 50);
    /* the close box */
    const cl = L.close, hotC = mx >= cl.x && mx <= cl.x + cl.w && my >= cl.y && my <= cl.y + cl.h;
    ctx.textAlign = 'center';
    if (tidy) UIKit.button(ctx, cl.x, cl.y, cl.w, cl.h, 'CLOSE', { accent: '#ffd27a', icon: 'cross', state: hotC ? 'hover' : 'normal', main: false, sub: '' });
    else if (kit) {
      UIKit.card(ctx, cl.x, cl.y, cl.w, cl.h, { accent: '#ff5566', sel: hotC });
      UIKit.icon(ctx, 'cross', cl.x + cl.w / 2, cl.y + cl.h / 2, 14, hotC ? '#ff8a95' : '#ff5566');
    } else {
      ctx.strokeStyle = hotC ? GOLD : RING; ctx.lineWidth = 1; ctx.strokeRect(cl.x + 0.5, cl.y + 0.5, cl.w - 1, cl.h - 1);
      ctx.fillStyle = hotC ? GOLD : DIM; ctx.fillText('✕', cl.x + cl.w / 2, cl.y + 17);
    }

    /* the links first, under the nodes */
    ctx.lineCap = 'round';
    L.nodes.forEach(n => {
      const on = lit(stateOf(cap, n, purse)) && stateOf(cap, n, purse) !== 'next' || (n.kind === 'small' && filled(cap, n) > 0);
      ctx.strokeStyle = on ? n.path.col : GREY; ctx.lineWidth = on ? 6 : 3;
      ctx.beginPath(); ctx.moveTo(n.px, n.py); ctx.lineTo(n.x, n.y); ctx.stroke();
    });
    ctx.strokeStyle = '#c8d4e8'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(ROOT.x, ROOT.y + ROOT.r); ctx.lineTo(ROOT.x, kit ? H - 12 : H); ctx.stroke();

    if (kit) UIKit.panel(ctx, 8, 8, W - 16, H - 16, { accent: '#4db8ff', glass: 0 });      // the steel round the window; the trunk goes under it

    /* the anchor */
    ctx.fillStyle = INK; _circle(ctx, ROOT.x, ROOT.y, ROOT.r + 4); ctx.fill();
    ctx.strokeStyle = '#c8d4e8'; ctx.lineWidth = 4; _circle(ctx, ROOT.x, ROOT.y, ROOT.r + 4); ctx.stroke();
    ctx.fillStyle = '#c8d4e8'; ctx.font = `24px ${MONO}`; ctx.fillText('⚓', ROOT.x, ROOT.y + 9);

    /* the nodes */
    let hover = null;
    L.nodes.forEach(n => {
      const st = stateOf(cap, n, purse), c = n.path.col, big = n.kind === 'spec', hot = _hit(n, mx, my);
      if (hot) hover = n;
      const on = big ? (st === 'on' || st === 'crew') : filled(cap, n) > 0;
      const r = n.r + 4 + (hot ? 2 : 0);
      ctx.fillStyle = INK; _circle(ctx, n.x, n.y, r); ctx.fill();
      const ready = st === 'next' || st === 'open';
      ctx.strokeStyle = on || ready || st === 'unpaid' ? c : st === 'shut' ? (kit ? '#5a3e44' : '#3a2a2e') : ring;
      ctx.lineWidth = (big ? 4 : 3) + (ready ? 2 * pulse : 0);
      _circle(ctx, n.x, n.y, r); ctx.stroke();
      if (big && on) { ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = c; ctx.lineWidth = 2; _circle(ctx, n.x, n.y, n.r + 10); ctx.stroke(); ctx.restore(); }
      ctx.fillStyle = on || ready ? c : st === 'shut' ? (kit ? '#8a6a70' : '#4a3a3e') : off;
      ctx.font = `${big ? 24 : 15}px ${MONO}`;
      ctx.fillText(big ? (C.ORDERS[n.key]?.glyph ?? '?') : tidy && n.icon === '✋' ? '☝' : n.icon, n.x, n.y + (big ? 9 : 6));      // the raised hand came out as a yellow picture (update392)
      /* the n/m tag under it */
      const have = big ? (on ? 1 : 0) : filled(cap, n), max = big ? 1 : n.to - n.from;
      const bx = n.x - 14, by = n.y + n.r + 6;
      ctx.fillStyle = INK; ctx.fillRect(bx, by, 28, 14);
      ctx.strokeStyle = on ? c : ring; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, 27, 13);
      ctx.fillStyle = have >= max ? c : '#c8d4e8'; ctx.font = `10px ${MONO}`;
      ctx.fillText(`${have}/${max}`, n.x, by + 11);
      if (st === 'crew') { ctx.fillStyle = c; ctx.font = `9px ${MONO}`; ctx.fillText('CREW', n.x, by + 25); }
      /* its price, at its shoulder, until it is his (update317): a tablet for a first seal, a scroll for a second */
      if (big && st !== 'on' && st !== 'crew' && typeof StoryView !== 'undefined' && StoryView.drawHintIcon) {
        const cost = C.specCost?.(n.key);
        if (cost) {
          ctx.save(); ctx.globalAlpha = (st === 'open' || st === 'unpaid') ? 1 : 0.55;
          StoryView.drawHintIcon(ctx, cost.kind === 'stone' ? 'tablet' : 'scroll', n.x + n.r + 5, n.y + n.r - 3, 11, st === 'unpaid' ? '#ff9a4d' : GOLD);
          ctx.restore();
        }
      }
      /* a seal's name beside it */
      if (big) {
        const left = n.x < 640, edge = n.x < 200 || n.x > 1080;     /* at the screen's edge: under its tag, not beside it */
        ctx.textAlign = edge ? 'center' : left ? 'right' : 'left';
        ctx.fillStyle = on || ready || st === 'unpaid' ? c : kit ? '#b4c2d6' : '#8a95a8'; ctx.font = `12px ${MONO}`;
        if (edge && tidy) {                                          // off the link that runs under it (update392)
          const lw = ctx.measureText(C.ORDERS[n.key]?.label ?? n.key).width + 10, ly = by + (st === 'crew' ? 40 : 30), was = ctx.fillStyle;
          ctx.fillStyle = 'rgba(11,14,22,0.9)'; ctx.fillRect(n.x - lw / 2, ly - 11, lw, 15); ctx.fillStyle = was;
        }
        if (edge) ctx.fillText(C.ORDERS[n.key]?.label ?? n.key, n.x, by + (st === 'crew' ? 40 : 30));
        else ctx.fillText(C.ORDERS[n.key]?.label ?? n.key, n.x + (left ? -n.r - 12 : n.r + 12), n.y - n.r + 4);
        ctx.textAlign = 'center';
      }
    });

    /* the path names and their points */
    C.TREE_PATHS.forEach(p => {
      const sh = SHAPE[p.key]; if (!sh) return;
      const have = C.attr(cap, p.attr), shut = !taken.includes(p.key) && taken.length >= C.TREE_MAX_PATHS;
      if (kit) {
        ctx.font = `13px ${ORB}`;
        const pw = ctx.measureText(p.label).width + 40;                       // titlePlate's own width for a bare title
        UIKit.titlePlate(ctx, Math.round(sh.name[0] - pw / 2), sh.name[1] - 26, p.label, { accent: p.col, size: 13 });
      }
      ctx.fillStyle = p.col; ctx.font = `15px ${ORB}`;
      if (!kit) { let w = 0; for (const ch of p.label) w += ctx.measureText(ch).width + 2;
      let x = sh.name[0] - (w - 2) / 2; ctx.textAlign = 'left';
      for (const ch of p.label) { ctx.fillText(ch, x, sh.name[1]); x += ctx.measureText(ch).width + 2; } }
      ctx.textAlign = 'center'; ctx.font = `12px ${MONO}`;
      ctx.fillText(`${have} point${have === 1 ? '' : 's'}`, sh.name[0], sh.name[1] + 18);
      /* THE SHIP'S SHARE, under the points (update320): what she has from this path, or what the next step brings */
      const sl = C.shipLine?.(cap, p.attr);
      if (sl) { ctx.fillStyle = '#9fd8c0'; ctx.font = `10px ${MONO}`; const st = sl.length > 46 ? sl.split(' · ')[0] : sl, hw = ctx.measureText(st).width / 2;
        ctx.fillText(st, kit ? Math.max(24 + hw, Math.min(W - 24 - hw, sh.name[0])) : sh.name[0], sh.name[1] + (shut ? 46 : 33)); }
      if (shut) { ctx.fillStyle = kit ? '#e08a8a' : '#a06a6a'; ctx.font = `10px ${MONO}`; ctx.fillText('not his path', sh.name[0], sh.name[1] + 33); }
    });

    /* what the mouse is on — the mockup's box, bottom right (bottom left when the node is under it) */
    if (hover) {
      const st = stateOf(cap, hover, purse);
      let head, body, foot;
      if (hover.kind === 'small') {
        const probe = { ...cap, attrs: { ...cap.attrs, [hover.path.attr]: hover.to } };
        head = `${hover.path.label} — small node (${filled(cap, hover)}/${hover.to - hover.from})`;
        const ship = C.shipLine?.(probe, hover.path.attr);       // what the ship gets from it (update320)
        body = `${C.attrLine(probe, hover.path.attr)}${ship ? ' · ' + ship : ''}. ${hover.path.blurb}`;
        foot = st === 'full' ? 'his' : st === 'next' ? 'click: spend a point here' : C.attr(cap, hover.path.attr) < hover.from ? 'needs the node below it first' : 'no points to spend — the next comes with a level';
      } else {
        const o = C.ORDERS[hover.key];
        head = `${o.label} — big seal, a SPECIALTY (${st === 'on' || st === 'crew' ? 1 : 0}/1)`;
        body = `${o.desc} An order: ${o.cost} knowledge, once a fight.`;
        const cost = C.specCost?.(hover.key), price = cost ? `costs ${cost.label}${purse ? ` (${costCount(cost, purse)} ${purse.where ?? 'at hand'})` : ''}` : '';
        foot = st === 'crew' ? 'his from the crew — he mastered the trade before the chair'
             : st === 'on' ? 'his' : st === 'open' ? `click: take it — ${price}`
             : st === 'unpaid' ? (C.costRefusal(cap, hover.key, purse) ?? price)
             : `Needs: ${C.TREE_SPEC_AT[hover.si]} points in ${hover.path.label}${hover.si ? ' · ' + C.ORDERS[hover.path.specs[0]].label : ''}${cost ? ' · ' + cost.label : ''} — ${kit ? (C.specRefusal(cap, hover.key) ?? '').replace(`${o.label} — `, '') : C.specRefusal(cap, hover.key) ?? ''}`;
      }
      const fs = kit ? 11 : 12, lead = kit ? 14 : 16, room = kit ? G.TIP.w - 24 : 366;
      ctx.font = `${fs}px ${MONO}`;
      const lines = [];
      const wrapTo = (txt, col) => { let cur = ''; String(txt).split(' ').forEach(wd => { const tr = cur ? cur + ' ' + wd : wd; if (ctx.measureText(tr).width > room && cur) { lines.push([cur, col]); cur = wd; } else cur = tr; }); if (cur) lines.push([cur, col]); };
      if (kit) { const [h1, h2] = head.split(' — '); head = h1; if (h2) lines.push([h2, hover.path.col]); }      // its name, and under it what it is
      wrapTo(body, TEXT); wrapTo(foot, st === 'next' || st === 'open' ? GOLD : st === 'unpaid' ? '#ff9a4d' : dim);
      const bh = (kit ? 34 : 30) + lines.length * lead, bw = kit ? G.TIP.w : 390;
      let bx = kit ? G.TIP.x : 850, byy = (kit ? G.TIP.bottom : H - 16) - bh;
      if (!kit && hover.x > bx - 40 && hover.y > byy - 40) bx = 40;
      if (kit) UIKit.panel(ctx, bx, byy, bw, bh, { accent: hover.path.col, glass: 0.96 });
      else {
        ctx.fillStyle = 'rgba(11,15,24,0.93)'; ctx.fillRect(bx, byy, 390, bh);
        ctx.strokeStyle = hover.path.col; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, byy + 0.5, 389, bh - 1);
      }
      ctx.font = `${fs}px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = hover.path.col; ctx.fillText(head, bx + 12, byy + 20);
      lines.forEach(([l, col], i) => { ctx.fillStyle = col; ctx.fillText(l, bx + 12, byy + (kit ? 35 : 38) + i * lead); });
    }
    ctx.textAlign = 'center'; ctx.fillStyle = kit ? '#b4c2d6' : '#5f6b80'; ctx.font = `10px ${MONO}`;
    if (kit) { ctx.textAlign = 'right'; ctx.fillText(tidy ? 'T / ESC' : 'T / ESC — close', cl.x - 10, cl.y + (tidy ? 18 : 16)); }
    else ctx.fillText('T / ESC — close', 1242 - 60, 116);
    ctx.textAlign = 'left';
    ctx.restore();
    return hover;
  }

  /** A click in the window: through the record's own doors. → { spent: attr } | { spec: key, paid } | { close: true } | { refused: text } | null
   *  `purse` (update317): what pays for a seal — `paid` is the label of what went. */
  function click(cap, x, y, purse = null) {
    if (!cap || typeof Commander === 'undefined') return null;
    const C = Commander, L = layout(), cl = L.close;
    if (x >= cl.x && x <= cl.x + cl.w && y >= cl.y && y <= cl.y + cl.h) return { close: true };
    const n = L.nodes.find(z => _hit(z, x, y));
    if (!n) return null;
    if (n.kind === 'small') {
      const st = stateOf(cap, n);
      if (st !== 'next') return st === 'full' ? null : { refused: C.attr(cap, n.path.attr) < n.from ? 'Fill the node below it first.' : 'No points to spend — the next comes with the next level.' };
      return C.spendPoint(cap, n.path.attr) ? { spent: n.path.attr } : { refused: 'The path is full.' };
    }
    const why = C.specRefusal(cap, n.key, purse);
    if (why) return C.knownSpecs(cap).includes(n.key) ? null : { refused: why };
    const it = purse ? C.payItem(cap, C.specCost(n.key), purse.items) : null;
    const paid = it ? ((typeof CARGO_ITEMS !== 'undefined' && CARGO_ITEMS[it.defKey]?.label) || it.defKey) : null;
    return C.takeSpec(cap, n.key, purse) ? { spec: n.key, paid } : null;
  }

  return { G, layout, stateOf, filled, draw, click, costCount };
})();

if (typeof window !== 'undefined') window.CaptainTree = CaptainTree;
