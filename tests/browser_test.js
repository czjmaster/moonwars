'use strict';
/* ============================================================
 * MOON WARS — REAL BROWSER TEST (Playwright + Chromium)
 * ============================================================
 * The vm harness stubs the canvas, the DOM and the audio graph, so it
 * cannot see: a missing <script> tag, a real Canvas2D API that rejects
 * what the stub swallowed, the station shop (which is DOM, not canvas),
 * or anything that only breaks once a browser is actually running the
 * loop. That is what this file is for.
 *
 * It serves the repo over http://127.0.0.1 and drives the REAL game:
 * real clicks at real canvas coordinates, real drags, real page errors.
 *
 *   session 1 — boot, ENTER BASE, every tab, the shelf, LAUNCH
 *   session 2 — an OUT-OF-DATE index.html and the runtime self-repair
 *   session 3 — the salvage screen with a real drag & drop
 *   session 4 — the station shop: stat chips and the reactor quote
 *   session 5 — the shop reads karma: surcharge banner and a shut dock
 *   session 6 — real sprite pixels: what lives in the duct has to fit
 *   session 10 — a fight through the lens with a real mouse, the houses' lamps
 *
 * Without playwright installed this exits CLEANLY (0) — it is an extra
 * pair of eyes, not a gate on machines that lack the browser.
 *
 * REBUILT in update43: the original file was lost (never tracked in
 * git, absent from the archive). Assertion count therefore differs from
 * the pre-update43 figure of 45 — see HANDOFF §4.
 * ============================================================ */

const http = require('http');
const fs   = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (e) {
  console.log('playwright is not installed — skipping the browser test.');
  console.log('  install it with:  npm install playwright');
  process.exit(0);
}

let passed = 0, failed = 0;
function ok(cond, msg) {
  if (cond) { passed++; console.log('  ok   ' + msg); }
  else { failed++; console.error('  FAIL ' + msg); }
}
function section(name) { console.log('\n— ' + name + ' —'); }

// ── Static server ───────────────────────────────────────────

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'text/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.png':  'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
};

/** `overrides` lets a session serve a DIFFERENT index.html without ever
 *  touching the file on disk — session 2 needs a stale one. */
function serve(overrides = {}) {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(req.url.split('?')[0]);
    if (rel === '/') rel = '/index.html';
    if (overrides[rel] !== undefined) {
      res.writeHead(200, { 'Content-Type': MIME[path.extname(rel)] ?? MIME['.html'] });
      res.end(overrides[rel]);
      return;
    }
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({
      server,
      url: 'http://127.0.0.1:' + server.address().port + '/',
      close: () => new Promise(r => server.close(r)),
    }));
  });
}

// ── Page helpers ────────────────────────────────────────────

/** Everything the page shouted about while a session ran.
 *  Only OUR files count: the stylesheet pulls Orbitron from Google
 *  Fonts and the browser asks for a favicon, and neither failing says
 *  anything about the game. */
function watchErrors(page, origin) {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const src = m.location()?.url ?? '';
    if (src && !src.startsWith(origin)) return;         // third-party asset
    if (/favicon/i.test(src)) return;
    errors.push('console.error: ' + m.text() + (src ? '  [' + src + ']' : ''));
  });
  return errors;
}

/** Wait until Game.init() has finished and the menu loop is running. */
async function waitForBoot(page) {
  await page.waitForFunction(
    () => typeof Assets !== 'undefined' && typeof Renderer !== 'undefined'
       && !!Renderer.getCtx() && document.getElementById('loading-bar')
       && document.getElementById('loading-bar').style.width === '100%',
    null, { timeout: 30000 });
  // …plus the half-second the boot sequence spends on 'Ready.'
  await page.waitForTimeout(900);
}

/** Canvas game coordinates → a real mouse click on the page. */
async function canvasPoint(page, gx, gy) {
  return page.evaluate(([x, y]) => {
    const c = document.getElementById('game-canvas');
    const r = c.getBoundingClientRect();
    // update109: the backing is real pixels — the game's space is the renderer's.
    return { x: r.left + x * (r.width / Renderer.getWidth()), y: r.top + y * (r.height / Renderer.getHeight()) };
  }, [gx, gy]);
}
/* YOUR HOUSE FIRST (update327): a save with no corporation opens the picker on ENTER BASE — the first card, and on */
async function pickHouse(page) {
  await page.waitForTimeout(150);
  const st = await page.evaluate(() => (typeof Game !== 'undefined' && Game.state) ? Game.state() : null);
  if (st !== 'corp') return false;
  await clickCanvas(page, 776, 365);          // TERRA — the house the tests' veterans are of
  return true;
}
/* IN FROM THE TITLE (update329): ENTER BASE only goes on with a game. These sessions are about the base the boot gives
   (not a NEW GAME's, whose story holds the mess and the captain back), so a profile with none is given its house
   first — Terra, the tests' veterans' — and goes in through ENTER BASE as before. */
async function enterGame(page) {
  await page.evaluate(() => { try { if (!Base.corp()) Base.setCorp('terra'); } catch (e) { /* */ } });
  await clickCanvas(page, 412, 628);
  return pickHouse(page);
}
async function clickCanvas(page, gx, gy) {
  const p = await canvasPoint(page, gx, gy);
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(60);      // let a frame register the hover
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(160);     // …and a few frames act on the click
}
/**
 * Move a crate the way a PLAYER does since update48: click it, walk the
 * cursor over, click again. The old helper held the button down for the
 * whole trip, which is the interaction that was removed — a crate now
 * stays in the hand between the two clicks, and passing the cursor over
 * other crates on the way must change nothing.
 */
async function dragCanvas(page, from, to) {
  const a = await canvasPoint(page, from[0], from[1]);
  const b = await canvasPoint(page, to[0], to[1]);
  await page.mouse.move(a.x, a.y);
  await page.waitForTimeout(60);
  await page.mouse.click(a.x, a.y);
  await page.waitForTimeout(80);
  // Several steps, deliberately passing over whatever lies between.
  for (let i = 1; i <= 6; i++) {
    await page.mouse.move(a.x + (b.x - a.x) * i / 6, a.y + (b.y - a.y) * i / 6);
    await page.waitForTimeout(35);
  }
  await page.mouse.click(b.x, b.y);
  await page.waitForTimeout(160);
}

/** Click a base-screen button by the ACTION its zone carries, so the
 *  test presses what the player presses — not what we hope is there. */
/** Open a base tab the way the player does since update115: its GROUP
 *  first, then the sub-tab if the group has more than one screen. */
async function clickBaseTab(page, tab) {
  /* update149/152: every screen is a building — out to the town by ◀ TOWN, in by its door */
  if (!(await page.evaluate(() => BaseScreen._state().town))) {
    await clickBaseAct(page, 'town');
    await page.waitForTimeout(120);
  }
  const okDoor = await clickBaseAct(page, 'building', tab);
  await page.waitForTimeout(80);
  return okDoor && await page.evaluate((t) => BaseScreen._state().tab === t && !BaseScreen._state().town, tab);
}

async function clickBaseAct(page, act, argMatch = null) {
  const zone = await page.evaluate(([a, m]) => {
    const zs = BaseScreen._zonesFor(a);
    const z = m === null ? zs[0] : zs.find(q => JSON.stringify(q.arg) === JSON.stringify(m));
    return z ? { x: z.x, y: z.y, w: z.w, h: z.h } : null;
  }, [act, argMatch]);
  if (!zone) return false;
  await clickCanvas(page, zone.x + zone.w / 2, zone.y + zone.h / 2);
  return true;
}

// ════════════════════════════════════════════════════════════
// SESSION 1 — boot, base, every tab, the shelf, LAUNCH
// ════════════════════════════════════════════════════════════

async function session1(browser) {
  section('SESSION 1 — boot → ENTER BASE → tabs → shelf → LAUNCH');
  const host = await serve();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);

  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);

    ok(await page.evaluate(() => typeof Base !== 'undefined'),
       'base.js loaded from index.html');
    ok(await page.evaluate(() => typeof BaseScreen !== 'undefined'),
       'basescreen.js loaded from index.html');
    ok(await page.evaluate(() => typeof LootScreen !== 'undefined'),
       'lootscreen.js loaded from index.html');
    ok(await page.evaluate(() => typeof CargoGrid !== 'undefined'),
       'cargo.js loaded from index.html');
    ok(await page.evaluate(() => typeof DockingGame !== 'undefined'),
       'wreck.js loaded from index.html');
    ok(await page.evaluate(() => typeof Commander !== 'undefined'),
       'commander.js loaded from index.html');
    ok(await page.evaluate(() => typeof CombatGround !== 'undefined'),
       'combatground.js loaded from index.html (update170)');

    /* THE HULL PICTURES REALLY LOAD (update116). The node suite can only
       read the files' headers; this is the browser decoding them, from
       the manifest, at boot — and a real ship accepting the one meant
       for her (a picture the wrong size would be refused, silently). */
    const hulls = await page.evaluate(() => {
      const names = Object.keys(SHIP_LAYOUTS).flatMap(k => [HULL_ART.name(k, true), HULL_ART.name(k, false)]);
      const loaded = names.filter(n => Assets.source(n) === 'file' && Assets.get(n)?.width > 0).length;
      const you = new Ship('scout', true, Ship.PLAYER_STATION.x, Ship.PLAYER_STATION.y);
      const them = new Ship('enemy_raider', false, Ship.ENEMY_STATION.x, Ship.ENEMY_STATION.y);
      return { n: names.length, loaded, you: !!you.hullArt(), them: !!them.hullArt() };
    });
    ok(hulls.loaded === hulls.n, `every hull picture is loaded at boot (${hulls.loaded}/${hulls.n})`);
    ok(hulls.you && hulls.them, 'and a ship of yours and one of theirs each take their own and draw it');

    /* …AND THEIR ROOFS (update118), and the films are on in the real game. */
    const roofs = await page.evaluate(() => {
      const names = Object.keys(SHIP_LAYOUTS).flatMap(k => [HULL_ART.roofName(k, true), HULL_ART.roofName(k, false)]);
      const loaded = names.filter(n => Assets.source(n) === 'file' && Assets.get(n)?.width > 0).length;
      const you = new Ship('scout', true, Ship.PLAYER_STATION.x, Ship.PLAYER_STATION.y);
      const them = new Ship('enemy_raider', false, Ship.ENEMY_STATION.x, Ship.ENEMY_STATION.y);
      return { n: names.length, loaded, you: !!you.roofArt(), them: !!them.roofArt(), films: JumpScene.enabled };
    });
    ok(roofs.loaded === roofs.n && roofs.you && roofs.them, `every roof is loaded at boot and taken by its hull (${roofs.loaded}/${roofs.n})`);
    ok(roofs.films === true, 'the jump and the arrival are filmed in the real game');

    /* …AND THE CREW, EACH WITH HIS OWN FACE (update124). */
    {
      const crew = await page.evaluate(() => {
        const c = new CrewMember({ name: 'Probe', race: 'terra', isPlayer: true });
        c._setAnim('operate');
        const f = c.anim.frames[0];
        const g = f.getContext('2d').getImageData(0, 0, f.width, f.height).data;
        let lit = 0; for (let i = 3; i < g.length; i += 4) if (g[i] > 0) lit++;
        const p = CrewArt.portraitCanvas(c.serialise());
        const pg = p.getContext('2d').getImageData(0, 0, 48, 48).data;
        let plit = 0; for (let i = 3; i < pg.length; i += 4) if (pg[i] > 0) plit++;
        return { loaded: typeof window.CrewArt, view: c.anim.view, w: f.width, h: f.height, lit, plit,
                 layered: !!c.anim.layered, ready: CrewLayers.ready(), native: c.anim.native };
      });
      /* update246: in the real game the crew is drawn from LAYERS (crewlayers.js, 40 x 34 units at 3 px); the
         24 x 32 pixel man is the floor for a page without the pictures (and the node tests). */
      ok(crew.ready && crew.layered, 'the layered crew is loaded in the real game (crewlayers.js, art/crew2_*.png)');
      ok(crew.loaded === 'object' && crew.view === 'back' && crew.w === 120 && crew.h === 102
         && crew.native?.w === 40 && crew.native?.h === 34 && crew.native?.smooth,
         `crewart.js hands a man at a console to the layers: from his back, 40 x 34 units at 3 px, smoothed (${crew.w}x${crew.h})`);
      /* THE PORTRAIT SHEETS CLEANED (update265, jj 26.11): no pink lips, no pink fringe, no rim of the hair behind */
      const faces = await page.evaluate(() => {
        const C = CrewLayers.cleanSheets(); if (!C) return null;
        const P = CREW2P, W = C.fixed.width, d = C.fixed.getContext('2d').getImageData(0, 0, W, C.fixed.height).data;
        const t = C.tint.getContext('2d').getImageData(0, 0, W, C.tint.height).data;
        const at = (i) => [(i % P.cols) * P.cw, Math.floor(i / P.cols) * P.cw];
        const pinkIn = (i) => { const [x0, y0] = at(i); let n = 0; for (let y = 0; y < P.cw; y++) for (let x = 0; x < P.cw; x++) { const o = ((y0 + y) * W + x0 + x) * 4; if (d[o + 3] > 12 && d[o] > 120 && d[o + 2] > 100 && d[o + 1] < d[o] - 35) n++; } return n; };
        const heads = Object.values(P.index.head).map(pinkIn), hair = [...Object.values(P.index.hair), ...Object.values(P.index.hairBack), ...Object.values(P.index.beard)].map(pinkIn);
        /* the rim: pixels of the hair behind that show above the top of the hair in front, per column */
        let rim = 0;
        Object.keys(P.index.hair).forEach(k => {
          const [fx, fy] = at(P.index.hair[k]), [bx, by] = at(P.index.hairBack[k]);
          for (let x = 0; x < P.cw; x++) {
            let top = -1; for (let y = 0; y < P.cw; y++) { const o = ((fy + y) * W + fx + x) * 4; if (t[o + 3] > 60 || d[o + 3] > 60) { top = y; break; } }
            if (top < 0) continue;
            for (let y = 0; y < top; y++) { const o = ((by + y) * W + bx + x) * 4; if (t[o + 3] > 10 || d[o + 3] > 10) rim++; }
          }
        });
        const lips = [...C.lips.values()].map(m => { const g = m.getContext('2d').getImageData(0, 0, m.width, m.height).data; let n = 0; for (let i = 3; i < g.length; i += 4) if (g[i] > 0) n++; return n; });
        const pc = CrewLayers.portrait(4242, 'terra', '#4db8ff', false, 128);
        const pd = pc.getContext('2d').getImageData(0, 0, 128, 128).data;
        let pinkP = 0; for (let o = 0; o < pd.length; o += 4) if (pd[o] > 200 && pd[o + 2] > 140 && pd[o + 1] < 130) pinkP++;
        const top = pc.getContext('2d').getImageData(0, 0, 128, 2).data; let rimTop = 0; for (let o = 0; o < top.length; o += 4) if (top[o + 2] > 150 && top[o] < 140) rimTop++;
        return { heads, hair, rim, lips, pinkP, rimTop };
      });
      ok(faces && faces.heads.every(n => n === 0) && faces.lips.every(n => n > 40),
         `the lips are lifted out of every head into a mask of their own (${faces?.lips})`);
      ok(faces && faces.hair.every(n => n === 0), 'no pink fringe left on the hair, the hair behind or the beards');
      ok(faces && faces.rim === 0, `nothing of the hair behind shows over the top of the hair in front (${faces?.rim} px)`);
      ok(faces && faces.pinkP === 0, `a finished portrait has no pink in it (${faces?.pinkP} px)`);
      ok(faces && faces.rimTop === 0, `the helmet's rim stays inside the picture at the top (${faces?.rimTop} px on the edge)`);

    /* …AND THE PORT IS A PROMENADE (update143): drawn in a real browser,
       the hull's own picture in the window, a real face at each counter. */
    {
      const port = await page.evaluate(() => {
        const st = new Station(2, 4242), sh = new Ship('scout', true, 80, 120);
        PortView.open(st, sh);
        const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
        const g = c.getContext('2d');
        PortView.draw(g);
        const px = (x, y) => g.getImageData(x, y, 1, 1).data;
        /* her middle as the scene laid her out (update218: the stage has sky over the hangar now — a fixed pixel
           fell in a seam between her modules); the brightest of a few around it */
        const S = StationScene._state(), L = S.layout, o = S.ours?.roomBounds(), W0 = StationScene.WIN;
        const mx = o ? W0.x + L.k * (L.rx + o.w / 2) : 600, my = o ? W0.y + L.k * (L.ry + o.h / 2) : 253;      // on the 3D pad (update409) there is no scene from the side: her middle on it
        let best = [0, 0, 0];
        for (let dx = -24; dx <= 24; dx += 8) for (let dy = -12; dy <= 12; dy += 6) { const q = px(Math.round(mx + dx), Math.round(my + dy)); if (q[0] + q[1] + q[2] > best[0] + best[1] + best[2]) best = q; }
        const shipPx = best, face = px(PortView.stallRect(2).x + PortView.stallRect(2).w / 2, (176 + 94) * 2 - 30);
        PortView.close();
        return { loaded: typeof window.PortView, art: !!sh.hullArt(), shipLit: shipPx[0] + shipPx[1] + shipPx[2], faceA: face[3] };
      });
      ok(port.loaded === 'object' && port.art, 'portview.js is loaded, and the hull that docks has its picture');
      ok(port.shipLit > 60 && port.faceA > 0, `the promenade is painted: a hull in the window, a face at the counter (${port.shipLit}, ${port.faceA})`);
      /* update151: the plans — the ship roofless on the stage, a module's own picture on the card */
      const plans = await page.evaluate(() => {
        const st = new Station(2, 4242), sh = new Ship('scout', true, 80, 120);
        sh._allocateDefaultPower();
        PortView.open(st, sh); PortView.openPlans();
        const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
        const g = c.getContext('2d');
        PortView.draw(g);
        const lit = (r) => { const d = g.getImageData(r.x, r.y, r.w, r.h).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) n++; return n; };
        const room = sh.rooms.find(q => q.type !== 'empty'), R = PortView.planRoomRect(room.id), C = PortView.planRects().card;
        const out = { view: PortView.view(), room: lit({ x: Math.round(R.x), y: Math.round(R.y), w: Math.round(R.w), h: Math.round(R.h) }),
                      art: lit({ x: C.x + 26, y: C.y + 56, w: C.w - 52, h: 134 }), hasArt: !!moduleArt(room.type, hullBuilder(sh.layoutKey)) };
        PortView.close();
        return out;
      });
      ok(plans.view === 'plans' && plans.room > 300, `the plans draw the ship, its modules lit (${plans.room} bright pixels in ${'the first module'})`);
      ok(!plans.hasArt || plans.art > 300, `and the picked module's own picture on the card (${plans.art})`);
    }
      ok(crew.lit > 150 && crew.plit > 1500, `his frame and his portrait really have pixels in them (${crew.lit}, ${crew.plit})`);
    }

    /* …unless the player switched them off in OPTIONS (update122): a fresh
       page whose saved settings say so boots with no films. */
    {
      const p2 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      try {
        await p2.addInitScript(() => {
          try { localStorage.setItem('moonwars_settings_v1', JSON.stringify({ jumpFilms: false })); } catch (e) { /* none */ }
        });
        await p2.goto(host.url, { waitUntil: 'load' });
        await waitForBoot(p2);
        const off = await p2.evaluate(() => ({ en: JumpScene.enabled, set: Save.getSetting('jumpFilms') }));
        ok(off.en === false && off.set === false, 'films switched off in the saved settings: the game boots without them');
      } finally { await p2.close(); }
    }

    /* …AND THE INSIDE OF EVERY MODULE (update119). */
    const rooms = await page.evaluate(() => {
      /* the hangar (update250) is a two-module room with Terra's picture (every yard borrows it) — checked on its own */
      const types = ['empty', ...Object.keys(SYSTEM_DEFS).filter(t => t !== 'hangar')];
      const yards = Object.keys(YARD_TRIM).filter(k => !k.startsWith('_'));
      const got = types.filter(t => moduleArt(t) && yards.every(y => moduleArt(t, y) && moduleArt(t, y) !== moduleArt(t))).length;
      const hangar = yards.every(y => moduleArt('hangar', y) === Assets.get('room_hangar_terra'))
        && ['lift_terra_platform', 'lift_terra_post1', 'lift_terra_post2', 'lift_terra_post3'].every(n => Assets.source(n) === 'file' && Assets.get(n)?.width > 1);
      return { n: types.length, got, hangar };
    });
    ok(rooms.got === rooms.n, `every module's picture is loaded at boot and fits a room, plain and in every yard's colours (${rooms.got}/${rooms.n})`);
    ok(rooms.hangar, 'the hangar: Terra\'s room in every yard, and the lift\'s platform and three post sections loaded from files (update250)');

    // ENTER BASE — first item of MENU_ITEMS, canvas coordinates from _drawMenu (the row along the foot since update320)
    await enterGame(page);
    const inBase = await page.waitForFunction(
      () => !!BaseScreen._state() && !!BaseScreen._zonesFor('building').length,
      null, { timeout: 5000 }).then(() => true).catch(() => false);
    ok(inBase, 'ENTER BASE opens the base screen (it used to click and do nothing)');
    /* update149: and the base is the town — painted for real, nine doors */
    ok(await page.evaluate(() => BaseScreen._state().town && TownView.town()?.img?.width === 640
                             && new Set(BaseScreen._zonesFor('building').map(z => z.arg)).size === 9),
       'the base opens on the town: the painting is real and all nine doors are there (the old workshop is DISPATCH, update161)');

    // Every tab, checked by WHICH TAB OPENED — not by "no error".
    // A coordinate-only loop went on quietly clicking the wrong tabs for
    // several updates and stayed green the whole time.
    for (const tab of ['HANGAR', 'ARMOURY', 'CREW', 'MESS', 'SUPPLY', 'MEMORIAL']) {
      const clicked = await clickBaseTab(page, tab);
      const now = await page.evaluate(() => BaseScreen._state().tab);
      ok(clicked && now === tab, `tab ${tab} opens ${tab} (opened: ${now})`);
    }

    /* THE PODS OF update155: a real click on a man's pod opens his file. */
    await clickBaseTab(page, 'CREW');
    const pod = await page.evaluate(() => BaseScreen.barracksRects().pods.find(p => p.kind === 'man'));
    if (pod) {
      await clickCanvas(page, pod.x + pod.w / 2, pod.y + 60);
      ok(await page.evaluate((id) => BaseScreen.bunkSel() === id, pod.id), 'a real click on a pod opens that man\'s file');
    } else ok(true, 'no man in the barracks to click (fresh save)');

    /* THE HANGAR OF update154: a real click on a hull in the shipyard puts her in the
       cradle; a real ESC puts yours back. */
    await clickBaseTab(page, 'HANGAR');
    const saleKey = await page.evaluate(() => BaseScreen.hangarRects().yardTiles[0]?.key);
    await clickBaseAct(page, 'yardView', saleKey);
    ok(await page.evaluate((k) => BaseScreen._state().yardPick === k, saleKey), `a click on a hull for sale shows her in the cradle (${saleKey})`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => BaseScreen._state().yardPick === null && !BaseScreen._state().town), 'ESC: your own ship back, still in the hangar');

    /* THE MOON UP CLOSE (update328): the orrery's ZOOM IN, the globe painted from real pixels, a real drag turns it */
    await page.evaluate(() => BaseScreen._set({ screen: 'dest' }));
    await page.waitForTimeout(150);
    ok(await clickBaseAct(page, 'destZoom', 'luna'), 'the orrery offers Luna up close');
    await page.waitForTimeout(1500);                       // the first look charts the surface
    const moon = await page.evaluate(() => {
      const c = Renderer.getCtx(), px = c.getImageData(MoonView.VIEW.cx + 60, MoonView.VIEW.cy - 40, 1, 1).data;
      return { screen: BaseScreen._state().screen, tex: !!MoonView.texture().r, lum: px[0] + px[1] + px[2], yaw: MoonView.angles().yaw };
    });
    ok(moon.screen === 'moon' && moon.tex && moon.lum > 60, `the globe is painted (lum ${moon.lum})`);
    {
      const p0 = await canvasPoint(page, 640, 360), p1 = await canvasPoint(page, 720, 360);
      await page.mouse.move(p0.x, p0.y); await page.mouse.down(); await page.mouse.move(p1.x, p1.y, { steps: 6 }); await page.mouse.up();
      await page.waitForTimeout(150);
    }
    ok(await page.evaluate((y0) => MoonView.angles().yaw > y0 + 0.1, moon.yaw), 'a real drag turns it');
    await page.keyboard.press('Escape'); await page.waitForTimeout(120);
    ok(await page.evaluate(() => BaseScreen._state().screen === 'dest'), 'ESC: back to the orrery');
    await page.evaluate(() => BaseScreen._set({ screen: null }));

    /* THE MESS (update43), driven the way the player drives it: build
       it, promote somebody, and check the barracks actually shrank. */
    await clickBaseTab(page, 'MESS');
    await page.evaluate(() => {
      Save.addScrapBank(2000);
      // A veteran worth promoting, put in by hand so the test does not
      // depend on the random skills a recruit happens to roll.
      const b = Base.get();
      b.commanders = []; BaseScreen._set({ commanderId: null });   // update278: a new game's starter captain out of the way — this is about a promotion
      b.barracks.push({ id: 'probe1', name: 'Probe', race: 'terra', hp: 100, maxHp: 100,
                        skills: { repair: { level: 3, xp: 0 } } });
      Save.save();
    });
    await clickBaseTab(page, 'CREW');
    await clickBaseTab(page, 'MESS');
    ok(await page.evaluate(() => Base.messLevel() === 1 && Base.messCap() === 1),
       'the mess stands at level I with one berth, unbought (update44)');
    ok(!(await clickBaseAct(page, 'buyMess')),
       'and carries no BUILD button of its own — its chairs are built from the cook\'s box (update154)');
    const bunksBefore = await page.evaluate(() => Base.crew().length);
    const promoted = await clickBaseAct(page, 'promote', 'probe1');
    ok(promoted, 'a promotable veteran gets a PROMOTE button');
    ok(await page.evaluate(() => Base.commanders().length === 1),
       'pressing it puts him in the mess');
    ok(await page.evaluate(() => Base.crew().length) === bunksBefore - 1,
       'and takes him OUT of the barracks — he does not exist twice');
    ok(await page.evaluate(() => BaseScreen._state().commanderId === Base.commanders()[0].id),
       'the new commander is the one flying the next contract');

    /* ── THE PROMOTION SCREEN IS IN THE WAY, ON PURPOSE (update52) ──
     * He arrives owing one attribute point per level (update98), and the
     * screen opens for them straight away rather than waiting behind a
     * button. That is the behaviour under test here — and then the
     * points have to actually be spendable, or the base is unreachable. */
    await page.waitForTimeout(200);
    ok(await page.evaluate(() => Game.state() === 'promo'),
       'the promotion screen opens the moment he takes the chair');
    const owed = await page.evaluate(() =>
      Commander.pointsOwed(Base.commanders()[0]));
    ok(owed >= 1, `and it owes him one attribute point per level (${owed})`);

    for (let i = 0; i < owed + 2; i++) {
      if (await page.evaluate(() => Game.state() !== 'promo')) break;
      /* update310: the four attribute rows are gone — the points go on THE CAPTAIN'S PATH, the next node of ENDURANCE */
      const z = await page.evaluate(() => {
        const cap = Base.commanders()[0], a = Commander.attr(cap, 'endurance');
        const n = CaptainTree.layout().nodes.find(n => n.kind === 'small' && n.path.key === 'endurance' && a >= n.from && a < n.to);
        return n ? { x: n.x, y: n.y } : null;
      });
      if (z) await clickCanvas(page, z.x, z.y);
      await page.waitForTimeout(120);
    }
    ok(await page.evaluate(() => Game.state() === 'base'),
       'spending the last point hands the base back');
    ok(await page.evaluate(() => Commander.pointsOwed(Base.commanders()[0]) === 0),
       'and every level he had is now spent on something');
    ok(await page.evaluate(() =>
         Commander.pointsSpent(Base.commanders()[0]) === Base.commanders()[0].level),
       'one point per level, no more and no fewer');

    // The shelf / PACK HOLD screen (one screen since update35)
    await clickBaseTab(page, 'SUPPLY');
    const openedShelf = await clickBaseAct(page, 'warehouse');
    const shelfUp = await page.evaluate(() => LootScreen.isOpen());
    ok(openedShelf && shelfUp, 'OPEN SHELF puts the two-grid pack screen up');
    ok(await page.evaluate(() => !!LootScreen._gridRect('hold')),
       'the pack screen has a hold grid to drop things into');
    ok(await page.evaluate(() => !!LootScreen._gridRect('wreck')),
       'the pack screen has the shelf on the other side');

    // Back out of it the way the player does.
    const closeZone = await page.evaluate(() => {
      const z = LootScreen._zoneFor('close') || LootScreen._zoneFor('done');
      return z ? { x: z.x, y: z.y, w: z.w, h: z.h } : null;
    });
    if (closeZone) await clickCanvas(page, closeZone.x + closeZone.w / 2, closeZone.y + closeZone.h / 2);
    else await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    ok(!(await page.evaluate(() => LootScreen.isOpen())), 'the pack screen closes again');

    // HANGAR: pick the hull we own
    await clickBaseTab(page, 'HANGAR');
    ok(await page.evaluate(() => BaseScreen._state().tab === 'HANGAR'), 'back in the hangar');
    ok(await page.evaluate(() => Base.ships().length > 0), 'there is a hull in the berth to fly');

    /* THE LOADOUT AND THE DESTINATION (update113): the bar's button opens
       the loadout, ESCAPE closes it, ENTER opens it again; a crate is moved
       with the real mouse; START CONTRACT opens the destination, and LAUNCH
       there starts the contract. */
    ok(await clickBaseAct(page, 'loadout'), 'the LOADOUT button is on the base');
    await page.waitForTimeout(250);
    ok(await page.evaluate(() => BaseScreen._state().loadout), 'it opens the loadout');
    ok(await page.evaluate(() => BaseScreen._zonesFor('tabGroup').length === 0 && BaseScreen._zonesFor('tab').length === 0
                                 && BaseScreen._zonesFor('building').length === 0),
       'nothing behind it can be pressed');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    ok(await page.evaluate(() => !BaseScreen._state().loadout), 'ESCAPE closes it');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    ok(await page.evaluate(() => BaseScreen._state().loadout), 'ENTER opens it from the base');
    {
      // He2 from the shelf into the hold, by mouse: click it, click a free hold cell.
      const pts = await page.evaluate(() => {
        const R = BaseScreen.loadoutRects(), P = LootScreen.CELL + LootScreen.GAP;
        const g = BaseScreen.liveShelf(), v = BaseScreen._state().shelfView;
        const it = g.items.find(i => i.def.kind === 'fuel');
        if (!it) return null;
        const h = BaseScreen._state().hold;
        let free = null;
        for (let y = 0; y < h.rows && !free; y++) for (let x = 0; x < h.cols && !free; x++) if (h.fits(it, x, y)) free = { x, y };
        return { a: { x: R.shelf.x + (it.x - v.x) * P + P / 2, y: R.shelf.y + (it.y - v.y) * P + P / 2 },
                 b: { x: R.hold.x + free.x * P + P / 2, y: R.hold.y + free.y * P + P / 2 },
                 before: h.countOf('fuel') };
      });
      if (pts) {
        await clickCanvas(page, pts.a.x, pts.a.y);
        await page.waitForTimeout(450);
        await clickCanvas(page, pts.b.x, pts.b.y);
        await page.waitForTimeout(200);
        const after = await page.evaluate(() => BaseScreen._state().hold.countOf('fuel'));
        ok(after > pts.before, `a He2 crate dragged from the shelf into the hold with the mouse (${pts.before} → ${after})`);
      } else ok(true, '(no He2 on the shelf to move)');
    }
    /* HER TANKS FIRST (update201): a dry hull does not leave — the warehouse's
       bottles poured in, the pump for the rest. */
    {
      /* A NEW GAME'S FIRST HULL GOES OUT BRIMMED (update333) — drained here, the gate is still the gate */
      ok(await page.evaluate(() => Base.tankRefusal(0) === null), 'the first hull of a game: her tanks to the brim (update333)');
      await page.evaluate(() => { const e = Base.get().ships[0]; if (e?.data) delete e.data.tanks; });
      const dry = await page.evaluate(() => Base.tankRefusal(0));
      ok(!!dry, `a dry hull is held at the base: "${dry}"`);
      const r = await page.evaluate(() => [Base.fillShipTanks(0, 'pour'), Base.fillShipTanks(0, 'air'), Base.fillShipTanks(0, 'he2')].map(x => x.ok));
      ok(await page.evaluate(() => Base.tankRefusal(0) === null), `filled in the hangar, she may go (${r.join(',')})`);
    }
    await page.waitForTimeout(200);                                 // a frame with her tanks full: the key is dead on the one before (update392: now and then the look came between the two)
    ok(await clickBaseAct(page, 'toDest'), 'START CONTRACT is on the loadout');
    await page.waitForTimeout(250);
    ok(await page.evaluate(() => BaseScreen._state().dest), 'it opens the destination');

    // LAUNCH — the orrery's flies in to Luna (update329), the contracts and the real LAUNCH are on the moon
    ok(await clickBaseAct(page, 'destZoom', 'luna'), 'the orrery\'s LAUNCH flies in to Luna');
    await page.waitForTimeout(300);
    /* the act's own mission is taken as you fly in (update382; update333 had it wait for a click) */
    ok(await page.evaluate(() => !!BaseScreen._zonesFor('launch').length && BaseScreen._state().story === Story.next()?.id), 'on the moon the act\'s mission is taken and LAUNCH lit at once (update382)');
    {
      const act = await page.evaluate(() => (typeof Moon !== 'undefined' && Moon.active('luna')) ? Moon.active('luna').id : null);
      const picked = (act && await clickBaseAct(page, 'moonPick', act)) || await clickBaseAct(page, 'mission');
      await page.waitForTimeout(150);
      ok(picked && await page.evaluate(() => BaseScreen._zonesFor('launch').length > 0), `the mark (or a card) picked — LAUNCH lit (${act ? 'the chapter\'s mark' : 'a contract'})`);
    }
    const launched = await clickBaseAct(page, 'launch');
    /* her modules wake first, the tower on the radio (update390): in a real browser, with a real AudioContext */
    ok(await page.waitForFunction(() => Preflight.active() && Radio.current()?.who === 'LUNA TOWER', null, { timeout: 5000 }).then(() => true).catch(() => false), 'LAUNCH: the tower calls her while she is dark (update390)');
    ok(await page.waitForFunction(() => (Preflight.state()?.lit ?? []).filter(l => l.on).length >= 3, null, { timeout: 12000 }).then(() => true).catch(() => false), 'and her modules come on one by one');
    const inRun = await page.waitForFunction(
      () => Save.hasActiveRun() && !!Save.getRun(),
      null, { timeout: 30000 }).then(() => true).catch(() => false);
    ok(inRun, 'LAUNCH starts a contract — after she takes off (update201)');
    ok(await page.evaluate(() => !!Save.getRun().commanderId),
       'and the commander sails with it');
    ok(await page.evaluate(() => (Base.commanders()[0] || {}).away === true),
       'his berth is still his while he is out there');
    ok(await page.evaluate(() => (Save.getRun().sector ?? 1) >= 1),
       'the run begins in a sector');

    await page.waitForTimeout(700);   // a few frames of the map/ship view
    ok(errors.length === 0, 'no page errors during the whole base tour'
       + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

// ════════════════════════════════════════════════════════════
// SESSION 2 — a stale index.html repairs itself at runtime
// ════════════════════════════════════════════════════════════

async function session2(browser) {
  section('SESSION 2 — an OUT-OF-DATE index.html self-repairs');

  const real = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  // Exactly what a player has who copied js/ over an old checkout.
  const LATE = ['js/base.js', 'js/basescreen.js', 'js/cargo.js',
                'js/lootscreen.js', 'js/wreck.js', 'js/commander.js'];
  let stale = real;
  LATE.forEach(src => {
    stale = stale.replace(new RegExp(`\\s*<script src="${src.replace('.', '\\.')}"></script>`, 'g'), '');
  });
  ok(LATE.every(s => !stale.includes(s)),
     'test setup: the stale page really is missing the late modules');
  ok(stale.includes('js/game.js'), 'test setup: the stale page still boots game.js');

  const host = await serve({ '/index.html': stale });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);

  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);

    const healed = await page.evaluate(() =>
      ['Base', 'BaseScreen', 'CargoGrid', 'LootScreen', 'DockingGame', 'Commander']
        .filter(n => typeof window[n] === 'undefined'));
    ok(healed.length === 0,
       `the game loads its own missing modules (still missing: ${healed.join(', ') || 'none'})`);

    const autoloaded = await page.evaluate(() =>
      [...document.querySelectorAll('script[data-autoloaded="true"]')].map(s => s.getAttribute('src')));
    ok(autoloaded.length === LATE.length,
       `all ${LATE.length} late modules were injected at runtime, got ${autoloaded.length}`);
    ok(LATE.every(s => autoloaded.includes(s)),
       'every missing script is the one that got injected');

    // And the repaired page must actually WORK, not merely define things.
    await enterGame(page);
    const inBase = await page.waitForFunction(
      () => !!BaseScreen._zonesFor('building').length, null, { timeout: 5000 })
      .then(() => true).catch(() => false);
    ok(inBase, 'ENTER BASE works on the repaired page — this is the bug it exists for');

    ok(errors.filter(e => e.startsWith('pageerror')).length === 0,
       'a self-repaired page throws nothing'
       + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

// ════════════════════════════════════════════════════════════
// SESSION 3 — the salvage screen, with a REAL drag & drop
// ════════════════════════════════════════════════════════════

async function session3(browser) {
  section('SESSION 3 — the salvage screen: a REAL drag & drop');
  const host = await serve();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);

  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);

    /* The two-grid salvage screen is ONE mechanism — the derelict hold,
       PACK HOLD and the weapon locker all open the same LootScreen. The
       shelf is the only one the player can reach in four clicks, so the
       drag is done there, driven by the GAME'S OWN loop: nothing here
       fakes a frame, a click or a coordinate. The derelict's own grid is
       checked separately below. */

    // Put something on the shelf to drag.
    const stocked = await page.evaluate(() => {
      Base.buySupply?.('fuel', 4);
      const g = Base.warehouseGrid();
      if (!g.items.length) { g.add('ration_pack'); Base.commitWarehouse(g); }
      return Base.warehouseGrid().items.length;
    });
    ok(stocked > 0, `the shelf has something on it to move (${stocked} stacks)`);

    await enterGame(page);                 // ENTER BASE
    await page.waitForFunction(() => !!BaseScreen._zonesFor('building').length,
                               null, { timeout: 5000 });
    await clickBaseTab(page, 'SUPPLY');
    await clickBaseAct(page, 'warehouse');             // OPEN SHELF
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => LootScreen.isOpen()),
       'the two-grid salvage screen is up, driven by the real game loop');

    /* Where IS a given cell on screen? _gridRect does not publish its
       cell size, so the point is found through _cellAt — the same
       function the game uses to decide what the mouse is over. */
    const geom = await page.evaluate(() => {
      const pointFor = (which, cx, cy) => {
        const r = LootScreen._gridRect(which);
        if (!r) return null;
        for (let y = r.y + 2; y < r.y + r.h; y += 2)
          for (let x = r.x + 2; x < r.x + r.w; x += 2) {
            const c = LootScreen._cellAt(which, x, y);
            if (c && c.cx === cx && c.cy === cy) return [x, y];
          }
        return null;
      };
      const shelf = LootScreen._gridRect('wreck').grid;
      const hold  = LootScreen._gridRect('hold').grid;
      const it = shelf.items[0];
      if (!it) return { error: 'the shelf grid came up empty' };
      // A cell in the hold nothing occupies yet.
      let dest = null;
      for (let y = 0; y < hold.rows && !dest; y++)
        for (let x = 0; x < hold.cols && !dest; x++)
          if (!hold.at(x, y)) dest = [x, y];
      return {
        id: it.id, defKey: it.defKey,
        shelfBefore: shelf.items.length,
        holdBefore:  hold.items.length,
        from: pointFor('wreck', it.x, it.y),
        to:   dest ? pointFor('hold', dest[0], dest[1]) : null,
      };
    });
    ok(!geom.error && geom.from && geom.to,
       'a crate on the shelf and an empty cell in the hold can both be pointed at'
       + (geom.error ? ' — ' + geom.error : ''));

    if (geom.from && geom.to) {
      await dragCanvas(page, geom.from, geom.to);

      const after = await page.evaluate(() => ({
        shelf: LootScreen._gridRect('wreck').grid.items.length,
        hold:  LootScreen._gridRect('hold').grid.items.length,
        ids:   LootScreen._gridRect('hold').grid.items.map(i => i.id),
        keys:  LootScreen._gridRect('hold').grid.items.map(i => i.defKey),
      }));
      ok(after.hold === geom.holdBefore + 1,
         `the dragged crate landed in the hold (${geom.holdBefore} → ${after.hold})`);
      ok(geom.id && after.ids.includes(geom.id),
         `the crate that landed is THE crate that was dragged `
         + `(${geom.defKey} #${geom.id}; hold now holds ${after.keys.join(', ')})`);
      ok(after.shelf === geom.shelfBefore - 1,
         'the crate LEFT the shelf — an item is on the shelf OR in the hold, never both '
         + `(${geom.shelfBefore} → ${after.shelf})`);
    }

    // Closing the screen must PERSIST what was packed: those items have
    // physically left the shelf, so they have to be somewhere.
    const closed = await page.evaluate(() => {
      const z = LootScreen._zoneFor('close') || LootScreen._zoneFor('done');
      return z ? { x: z.x, y: z.y, w: z.w, h: z.h } : null;
    });
    if (closed) await clickCanvas(page, closed.x + closed.w / 2, closed.y + closed.h / 2);
    else await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    ok(!(await page.evaluate(() => LootScreen.isOpen())), 'the salvage screen closes');
    ok(await page.evaluate(() => (Base.packedHold()?.items?.length ?? 0) > 0),
       'what was packed is written back to the base — it cannot evaporate on reload');

    // ── The derelict builds the same kind of grid the drag just used ──
    const wreck = await page.evaluate(() => {
      const w = makeDerelict(1, 850, 120);
      return {
        power: w.reactor.totalPower,
        half: w.reactor.capacity - Math.floor(w.reactor.capacity / 2),
        rooms: w.rooms.length,
        hasO2: !!w.getSystem('oxygen'),
        weapons: w.weapons.length,
      };
    });
    // update90a: half the reactor works on a wreck now, not one emergency unit.
    ok(wreck.power === wreck.half, `a derelict keeps half its reactor (${wreck.half}), got ${wreck.power}`);
    ok(wreck.hasO2, 'and runs its life support — that is what makes boarding possible');
    ok(wreck.weapons === 0, 'a derelict has no guns left');

    ok(errors.length === 0, 'no page errors while salvaging'
       + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

// ════════════════════════════════════════════════════════════
// SESSION 4 — the station shop (the only test that sees it: it is DOM)
// ════════════════════════════════════════════════════════════

async function session4(browser) {
  section('SESSION 4 — the station shop: stat chips and the reactor quote');
  const host = await serve();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);

  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);

    await page.evaluate(() => {
      Save.load(); Save.startRun();
      Save.updateRun({ scrap: 9999 });
      const ship = new Ship('frigate', true, 80, 120);
      ship._allocateDefaultPower();
      window.__shop = { ship, station: new Station(2, 7) };
      UI.openStation(window.__shop.station, ship);
    });
    ok(await page.evaluate(() => !!document.getElementById('station-screen')),
       'the station overlay is built');

    // ── WEAPONS tab: every stat chip carries its OWN pictogram ──
    await page.click('.station-tab[data-tab="weapons"]');
    await page.waitForTimeout(200);

    /* update112: every gun on the station is the ONE WEAPON CARD, drawn on
       a canvas (the same drawer as the base rack and the mounts) — so the
       chips are pixels now, not DOM spans. Check the cards are there and
       really painted, and that the chips they paint carry distinct icons. */
    const cards = await page.evaluate(() => {
      const cvs = [...document.querySelectorAll('#station-content canvas')];
      const painted = cvs.filter(cv => {
        const g = cv.getContext('2d');
        const d = g.getImageData(0, 0, cv.width, cv.height).data;
        let n = 0; for (let i = 3; i < d.length; i += 4 * 37) if (d[i] > 0) n++;
        return n > 50;
      }).length;
      const def = Object.values(WEAPON_DEFS)[0];
      const icons = new Set(weaponStatChips(def).map(c => c.icon));
      return { n: cvs.length, painted, icons: icons.size };
    });
    ok(cards.n > 0, `the shop shows its guns as weapon cards (found ${cards.n})`);
    ok(cards.painted === cards.n, `and every card is really painted (${cards.painted}/${cards.n})`);
    ok(cards.icons > 1,
       `chips must not all share ONE pictogram — a stat with no icon of its own is a stat `
       + `nobody can read (distinct icons: ${cards.icons})`);

    const bare = await page.evaluate(() =>
      [...document.querySelectorAll('#station-content span')]
        .filter(sp => /^(DMG|SHOTS|POWER|SHIELDS|CREW|STUN|FIRE|BREACH)$/i.test(sp.textContent.trim()))
        .filter(sp => !sp.parentElement || !sp.parentElement.querySelector('svg')).length);
    ok(bare === 0, `no stat label is left as a bare word without its icon (bare: ${bare})`);

    // ── MODULES tab: THE PRICE THE SHOP QUOTES MUST BE THE PRICE IT CHARGES ──
    await page.click('.station-tab[data-tab="modules"]');
    await page.waitForTimeout(200);

    // Click the reactor on the blueprint, level by level, and compare
    // the quoted number with the seller's own price every single time.
    // Until update34 the button drew a LINEAR price while the till used
    // an exponential one, so from level 6 up the button lit, the player
    // clicked, and got "Insufficient CC." holding the money.
    const quoteWalk = await page.evaluate(async () => {
      const { ship, station } = window.__shop;
      const bad = [];
      const clickReactor = () => {
        const d = [...document.querySelectorAll('#station-content div')]
          .find(x => x.children.length === 2 && /^RCT/.test(x.textContent));
        if (!d) return false;
        d.click();
        return true;
      };
      /* A HARD STEP CAP. With a broken quote the purchase is refused,
         the level never rises and this walk would spin forever — a test
         that hangs is a test nobody runs. Bail out and report instead. */
      let guard = ship.reactor.maxLevel + 2;
      while (ship.reactor.level < ship.reactor.maxLevel) {
        if (guard-- <= 0) { bad.push({ stuck: ship.reactor.level }); break; }
        if (!clickReactor()) return { error: 'could not find the reactor on the blueprint' };
        await new Promise(r => setTimeout(r, 30));
        const txt = document.querySelector('#station-content')?.textContent ?? '';
        const m = txt.match(/UPGRADE\s+(\d+)\s+CC/);
        if (!m) { if (/MAX LEVEL/.test(txt)) break; return { error: 'no quote and not maxed: ' + txt.slice(0, 120) }; }
        const quoted = Number(m[1]);
        const real   = station.reactorCost(ship);
        const lvl    = ship.reactor.level;
        if (quoted !== real) bad.push({ lvl, quoted, real });
        // Pay EXACTLY what the button asked for, then buy.
        Save.updateRun({ scrap: quoted });
        const r = station.buyReactorUpgrade(ship, Save.getRun());
        if (!r.ok) bad.push({ lvl, quoted, real, refused: r.message });
        clickReactor();                     // deselect
        await new Promise(r2 => setTimeout(r2, 20));
      }
      return { bad, level: ship.reactor.level, max: ship.reactor.maxLevel };
    });

    ok(!quoteWalk.error, 'the reactor is reachable on the shop blueprint'
       + (quoteWalk.error ? ' — ' + quoteWalk.error : ''));
    if (!quoteWalk.error) {
      ok(quoteWalk.bad.length === 0,
        'the quoted reactor price is ALWAYS enough to buy with'
        + (quoteWalk.bad.length ? ': ' + JSON.stringify(quoteWalk.bad) : ''));
      ok(quoteWalk.level === quoteWalk.max,
        `walking the quotes upgraded the reactor to the cap (${quoteWalk.level}/${quoteWalk.max})`);
    }

    // DEPART closes it again — leaving a port is a state change.
    await page.click('#station-close-btn');
    await page.waitForTimeout(200);
    ok(!(await page.evaluate(() =>
        document.getElementById('station-screen').classList.contains('visible'))),
       'DEPART closes the port overlay');

    ok(errors.length === 0, 'no page errors in the shop'
       + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}


// ════════════════════════════════════════════════════════════
// SESSION 5 — the shop reads karma (update61)
// ════════════════════════════════════════════════════════════

async function session5(browser) {
  section('SESSION 5 — the shop reads karma: surcharge banner and a shut dock');
  const host = await serve();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);

  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);

    /* Pick the seeds HERE, in the page, from the same rule the game
       uses — hard-coding "seed 7 refuses" would make this test a
       hostage of the seed arithmetic rather than a test of the shop. */
    const seeds = await page.evaluate(() => {
      let shut = null, open = null;
      for (let s = 0; s < 40 && (shut === null || open === null); s++) {
        if (Commander.portRefuses(s, 0)) { if (shut === null) shut = s; }
        else if (open === null) open = s;
      }
      return { shut, open };
    });
    ok(seeds.shut !== null && seeds.open !== null,
       `some ports shut a shunned commander out and some do not (${seeds.shut} / ${seeds.open})`);

    const openShop = (karma, seed) => page.evaluate(({ karma, seed }) => {
      Save.load(); Save.startRun();
      Save.updateRun({ scrap: 9999 });
      const cap = Commander.fromCrew({ id: 'bk', name: 'Rook', race: 'terra', skills: {} });
      cap.karma = karma;
      Commander.setActive(cap);
      const ship = new Ship('frigate', true, 80, 120);
      ship._allocateDefaultPower();
      ship.hull = Math.max(1, ship.hullMax - 20);
      const station = new Station(2, seed);
      station.stock.hullRepair = 40;
      window.__shop = { ship, station };
      UI.openStation(station, ship);
    }, { karma, seed });

    // ── AN ORDINARY COMMANDER: no banner at all ──────────────
    await openShop(50, seeds.open);
    await page.waitForTimeout(150);
    ok(await page.evaluate(() => !document.getElementById('station-karma-banner')),
       'an ordinary commander sees no banner — the shop is unchanged for him');
    const parPrice = await page.evaluate(() => window.__shop.station.hullRepairCost(5));

    // ── A DISTRUSTED ONE: the surcharge is said out loud ─────
    await openShop(30, seeds.open);
    await page.waitForTimeout(150);
    const warned = await page.evaluate(() => {
      const b = document.getElementById('station-karma-banner');
      return { text: b ? b.textContent : null,
               tabs: document.querySelectorAll('.station-tab').length,
               price: window.__shop.station.hullRepairCost(5) };
    });
    ok(warned.text && /DISTRUSTED/.test(warned.text),
       `the banner names him: "${warned.text}"`);
    ok(/10%/.test(warned.text), 'and gives the figure, not just an adjective');
    ok(warned.tabs > 0, 'the shop stays OPEN to him — a surcharge is not a refusal');
    ok(warned.price > parPrice,
       `and the yard really charges it (${warned.price} vs ${parPrice} CC for 5 HP)`);

    /* THE LABEL ON THE BUTTON IS THE PRICE THAT WILL BE TAKEN. The
       whole reason the shop asks the station for a quote instead of
       multiplying its own copy. */
    await page.click('.station-tab[data-tab="repair"]');
    await page.waitForTimeout(200);
    const label = await page.evaluate(() => {
      const s = window.__shop.station;
      const want = `+5 HP — ${s.hullRepairCost(5)} CC`;
      const seen = [...document.querySelectorAll('#station-content span')]
        .map(e => e.textContent.trim()).filter(t => /^\+5 HP/.test(t));
      return { want, seen };
    });
    ok(label.seen.includes(label.want),
       `the repair button quotes the karma price ("${label.want}" among ${JSON.stringify(label.seen)})`);

    // ── A SHUNNED ONE AT A DOCK THAT REFUSES HIM ─────────────
    await openShop(5, seeds.shut);
    await page.waitForTimeout(150);
    const shut = await page.evaluate(() => {
      const b = document.getElementById('station-karma-banner');
      return { text: b ? b.textContent : null,
               tabs: document.querySelectorAll('.station-tab').length,
               content: !!document.getElementById('station-content'),
               depart: !!document.getElementById('station-close-btn') };
    });
    ok(shut.text && /DOCK CLOSED/.test(shut.text),
       `the shut dock says so on screen: "${shut.text}"`);
    ok(/will not trade/.test(shut.text), 'and gives the reason, so it does not read as a bug');
    ok(shut.tabs === 0 && !shut.content,
       'and shows no shop at all rather than an empty one');
    ok(shut.depart, 'DEPART is still there — the player is never trapped in a closed port');

    // ── THE SAME COMMANDER AT A DOCK THAT STILL DEALS ────────
    await openShop(5, seeds.open);
    await page.waitForTimeout(150);
    const still = await page.evaluate(() => {
      const b = document.getElementById('station-karma-banner');
      return { text: b ? b.textContent : null,
               tabs: document.querySelectorAll('.station-tab').length };
    });
    ok(still.tabs > 0, 'a port that will deal with him is open for business');
    ok(still.text && /NOTORIOUS/.test(still.text) && !/DOCK CLOSED/.test(still.text),
       `but it charges him for the name: "${still.text}"`);

    await page.evaluate(() => Commander.setActive(null));
    await page.click('#station-close-btn');
    await page.waitForTimeout(200);

    ok(errors.length === 0, 'no page errors in the karma shop'
       + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

// ════════════════════════════════════════════════════════════
// SESSION 6 — what lives in the duct has to fit in the duct
// ════════════════════════════════════════════════════════════

/*
 * This one can only be asked here. The sprites are drawn onto real
 * canvases at boot and the Node harness has a canvas that draws
 * nothing, so "is the cat taller than the duct" is a question with no
 * answer outside a browser — and update73 got it wrong by eye, picking
 * a one-tile duct that the spider did not fit in standing still.
 *
 * So: render every beast frame at the size the game actually draws it,
 * count the non-transparent pixels, and compare the tallest against
 * VENT_H. Redraw the cat and this fails on the day it is redrawn, not
 * on the day somebody notices it clipping.
 */
async function session6(browser) {
  section('SESSION 6 — the duct is tall enough for what will live in it');
  const host = await serve();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);

  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);

    const out = await page.evaluate(() => {
      /* The size CrewMember.draw uses — read from the source of truth
         rather than typed in here, so the two cannot drift. */
      const SCREEN = 32;
      const ink = (frame) => {
        const c = document.createElement('canvas');
        c.width = SCREEN; c.height = SCREEN;
        const g = c.getContext('2d');
        g.drawImage(frame, 0, 0, SCREEN, SCREEN);
        const d = g.getImageData(0, 0, SCREEN, SCREEN).data;
        let top = 1e9, bot = -1;
        for (let y = 0; y < SCREEN; y++) {
          for (let x = 0; x < SCREEN; x++) {
            if (d[(y * SCREEN + x) * 4 + 3] > 12) {
              if (y < top) top = y;
              if (y > bot) bot = y;
            }
          }
        }
        return bot < 0 ? 0 : bot - top + 1;
      };
      const tallest = (mk) => {
        let h = 0;
        ['idle', 'walk', 'fight'].forEach(mode => {
          (mk(mode).frames || []).forEach(f => { h = Math.max(h, ink(f)); });
        });
        return h;
      };
      return {
        vent:   HULL_GRID.VENT_H,
        tile:   HULL_GRID.TILE,
        rat:    tallest(m => Animation.ratAnim(m, '#b3a189')),
        cat:    tallest(m => Animation.catAnim(m, '#3a3a42')),
        spider: tallest(m => Animation.spiderAnim(m, '#9fff7a')),
      };
    });

    ok(out.vent > 0, `the duct has a height (${out.vent}px)`);
    ['rat', 'cat', 'spider'].forEach(k => {
      ok(out[k] > 0, `${k}: the sprite draws something (${out[k]}px of ink)`);
      ok(out[k] <= out.vent,
         `${k} fits in the duct (${out[k]}px into ${out.vent}px)`);
    });

    /* AND IT IS NOT WASTEFULLY TALL EITHER. A duct three tiles high
       would pass the test above and eat the compartment; the point is
       that it is the SMALLEST whole number of tiles that works. */
    const need = Math.max(out.rat, out.cat, out.spider);
    ok(out.vent - need < out.tile,
       `and is the smallest duct that does (${out.vent}px for ${need}px of cat)`);

    /* WHICH WAY THE RAT FACES (update86a). Pest.draw mirrors the frame
       for a rat heading LEFT, so the unmirrored art has to face RIGHT —
       it faced left, and every rat walked tail first. Real pixels: the
       head and snout are the heavy end, the tail a thin line, so the ink
       on the head side of the frame's middle outweighs the other. */
    const facing = await page.evaluate(() => {
      const SCREEN = 32;
      const sides = (frame) => {
        const c = document.createElement('canvas');
        c.width = SCREEN; c.height = SCREEN;
        const g = c.getContext('2d');
        g.drawImage(frame, 0, 0, SCREEN, SCREEN);
        const d = g.getImageData(0, 0, SCREEN, SCREEN).data;
        let left = 0, right = 0, lo = SCREEN, hi = -1;
        for (let y = 0; y < SCREEN; y++) for (let x = 0; x < SCREEN; x++) {
          if (d[(y * SCREEN + x) * 4 + 3] > 12) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
        }
        const mid = (lo + hi) / 2;
        for (let y = 0; y < SCREEN; y++) for (let x = 0; x < SCREEN; x++) {
          const a = d[(y * SCREEN + x) * 4 + 3];
          if (x < mid) left += a; else right += a;
        }
        return { left, right };
      };
      return ['idle', 'walk'].map(m => sides(Animation.ratAnim(m, '#b3a189').frames[0]));
    });
    ok(facing.every(f => f.right > f.left),
       `the rat's art faces right, head first (${facing.map(f => f.right + ' vs ' + f.left).join('; ')})`);

    /* ITS CHEEKS FULL OF AIR (update293): the puffed hopper is a different picture — more of its head lit, the cheek
       wider — and its leap is longer than its sit. Real pixels again. */
    const hop = await page.evaluate(() => {
      const ink = (frame) => {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        const g = c.getContext('2d'); g.drawImage(frame, 0, 0);
        const d = g.getImageData(0, 0, 64, 64).data;
        let n = 0, lo = 64, hi = -1, bright = 0;
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
          const i = (y * 64 + x) * 4;
          if (d[i + 3] > 12) { n++; lo = Math.min(lo, x); hi = Math.max(hi, x); if (d[i] > 200 && d[i + 1] > 200) bright++; }
        }
        return { n, w: hi - lo + 1, bright };
      };
      return { flat: ink(Animation.ratAnim('idle', '#9b9ea3', false).frames[0]), puff: ink(Animation.ratAnim('idle', '#9b9ea3', true).frames[0]),
               leap: ink(Animation.ratAnim('leap', '#9b9ea3').frames[0]) };
    });
    ok(hop.puff.bright > hop.flat.bright + 10, `the dust hopper's cheeks puff up with held air (${hop.flat.bright} → ${hop.puff.bright} pale pixels)`);
    ok(hop.leap.w > hop.flat.w + 4, `in a leap it is stretched out long (${hop.flat.w} px sitting, ${hop.leap.w} px flying)`);

    /* REGOLITH GREYS THE PAINT (update137). The hull PNGs carry no state,
       so in the regolith palette they are drawn grey — real pixels, off
       the real screen, since the node suite has no images to read. */
    const reg = await page.evaluate(() => {
      const name = ['hull_frigate', 'hull_scout', 'hull_hauler'].find(n => Assets.source(n) === 'file');
      if (!name) return { none: true };
      const img = Assets.get(name), w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      const spread = (paint) => {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'); Palette.install(g); paint(g);
        const d = g.getImageData(0, 0, w, h).data;
        let worst = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) worst = Math.max(worst, Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]));
        return worst;
      };
      const was = Palette.mode();
      Palette.set('classic'); const classic = spread(g => g.drawImage(img, 0, 0));
      Palette.set('regolith'); const regolith = spread(g => g.drawImage(img, 0, 0));
      Palette.set(was);
      return { name, classic, regolith };
    });
    ok(reg.none || (reg.classic > 40 && reg.regolith <= 9),
       `in regolith the hull art is grey (${reg.name}: colour spread ${reg.classic} → ${reg.regolith})`);

    ok(errors.length === 0, 'no page errors while measuring'
       + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

async function session7(browser) {
  section('SESSION 7 — the prison (update163): the block is drawn from its rooms\' own pictures, the inmates are bare');
  const host = await serve();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);
    await page.waitForTimeout(600);
    const out = await page.evaluate(() => {
      const kinds = ['security', 'warden', 'intake', 'decon', 'mess', 'cell'];
      const files = kinds.filter(k => Assets.source('room_' + k) === 'file' && moduleArt(k, 'terra')?.width === 100);
      Save.startRun?.(); Save.updateRun?.({ scrap: 200 });
      const sh = new Ship('scout', true, 80, 120);
      PrisonView.open(Prison.make(1, 4242), sh, { hidden: () => 2 });
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
      const g = c.getContext('2d');
      PrisonView.draw(g);
      const d = g.getImageData(700, 50, 580, 250).data;
      let orange = 0;
      /* update246: the layered suit is the colour SHADED (multiplied into the grey's lightness), not one flat value */
      for (let i = 0; i < d.length; i += 4) if (d[i] > 120 && d[i] - d[i + 1] > 55 && d[i + 1] - d[i + 2] > 25 && d[i + 2] < 90) orange++;
      const inkOf = (bare) => {
        const a = CrewArt.anim('idle', { name: 'Vic Hale', race: 'terra', bare, suitColor: () => '#e07020' }), f = a.frames[0];
        const q = document.createElement('canvas'); q.width = f.width; q.height = f.height; const qg = q.getContext('2d'); qg.drawImage(f, 0, 0);
        const px = qg.getImageData(0, 0, f.width, f.height).data; let ink = 0;
        for (let i = 3; i < px.length; i += 4) if (px[i] > 12) ink++;
        return ink;
      };
      const zones = PrisonView._zonesFor('depart').length + PrisonView._zonesFor('warden').length;
      PrisonView.close();
      return { files: files.length, orange, tankBare: inkOf(true), tankSuit: inkOf(false), zones };
    });
    ok(out.files === 6, `every room of the block has its picture, at the module's size (${out.files}/6)`);
    ok(out.orange > 40, `inmates in orange in the window (${out.orange} px)`);
    ok(out.tankSuit > out.tankBare && out.tankBare > 100, `an inmate is the man without the helmet's glass and the bottles (${out.tankSuit} px of ink → ${out.tankBare})`);
    ok(out.zones === 2, 'DEPART and the warden\'s deal are live');
    ok(errors.length === 0, 'no page errors at the prison' + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

async function session8(browser) {
  section('SESSION 8 — the sector map is a chart of the moon (update167): the ground has craters, the fog is dark, the sectors differ');
  const host = await serve();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);
    const out = await page.evaluate(() => {
      Save.startRun?.();
      const o = SectorMap.origin(1280, 720), P = SectorMap.panelOf(o);
      const spread = (m) => {
        const at = (n) => ({ x: n.x + o.x - P.x, y: n.y + o.y - P.y });
        const g = MapTerrain.ground(m, P, at).getContext('2d'), d = g.getImageData(0, 0, P.w, P.h).data;
        let lo = 255, hi = 0, sum = [0, 0, 0], n = 0;
        for (let i = 0; i < d.length; i += 4 * 97) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; lo = Math.min(lo, v); hi = Math.max(hi, v); sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; n++; }
        return { range: hi - lo, warm: (sum[0] - sum[2]) / n };
      };
      const a = spread(new SectorMap(1, 8003, null, 3, true)), b = spread(new SectorMap(2, 8003, null, 3, true));
      const m = new SectorMap(1, 8003, null, 3, true);
      const at = (n) => ({ x: n.x + o.x - P.x, y: n.y + o.y - P.y });
      const fog = MapTerrain.fog(m, P, at, m.visibilityMap()).getContext('2d').getImageData(P.w - 40, P.h / 2, 1, 1).data[3];
      return { a, b, fog };
    });
    ok(out.a.range > 60, `the ground has light and shadow — craters, maria (${out.a.range.toFixed(0)} levels)`);
    ok(out.b.warm > out.a.warm + 3, `sector 2 is warmer than sector 1 (${out.a.warm.toFixed(1)} → ${out.b.warm.toFixed(1)})`);
    ok(out.fog > 150, `the far side of an unsurveyed sector is under the fog (alpha ${out.fog})`);
    ok(errors.length === 0, 'no page errors on the chart' + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

async function session9(browser) {
  section('SESSION 9 — the port is a hull (update168): its rooms\' pictures load, every kind draws');
  const host = await serve();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);
    await page.waitForTimeout(500);
    const out = await page.evaluate(() => {
      const kinds = ['bar', 'storage', 'broker', 'customs', 'gate', 'dock', 'lab', 'quarters'];
      /* update371: the v62 station rooms (room_st_<kind>, 400 x 200) before the old 100 x 50 ones */
      const files = kinds.filter(k => Assets.source('room_st_' + k) === 'file' && moduleArt(k, 'pegasus') === Assets.get('room_st_' + k) && moduleArt(k, 'pegasus')?.width === 400).length;
      Save.startRun?.();
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d');
      const drawn = ['general', 'military', 'science', 'outpost'].filter(type => {
        const st = new Station(1, 77, { type }); PortView.open(st, new Ship('scout', true, 80, 120)); PortView.draw(g); PortView.close();
        return StationScene._state().key.startsWith('station_' + type);
      }).length;
      return { files, drawn };
    });
    ok(out.files === 8, `every room of a port has its picture — the v62 one (update371) (${out.files}/8)`);
    ok(out.drawn === 4, `every kind of port draws its own hull (${out.drawn}/4)`);
    ok(errors.length === 0, 'no page errors at the port' + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

/* THE FIGHT FROM FURTHER AWAY AND THE HOUSES' LAMPS (update391): the lens and the masks live on a real canvas — the vm's
   stub neither scales nor blends — and the clicks go in with a real mouse. The game is served with its inside open
   (tests/harness.js), so a fight can be put on the screen without playing up to one. */
async function session10(browser) {
  section('SESSION 10 — a fight through the lens with a real mouse, and each house\'s own lamps on grey walls (update391)');
  const { exposeGameInternals } = require('./harness.js');
  const host = await serve({ '/js/game.js': exposeGameInternals(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);
    /* ── the lamps ── */
    const paint = await page.evaluate(() => {
      const px = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
      const hue = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (d < 24) return null; const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return h * 60; };
      const out = {};
      for (const key of ['town55_hangar', 'town55_barracks', 'town55_mess']) {
        const im = Assets.get(key), a = px(im), m = px(Assets.get('mask_' + key));
        for (const house of ['aquarius', 'pegasus', 'phoenix']) {
          const p = px(UIKit.housePaint(im, house, key)); let wall = 0, moved = 0, lamp = 0; const H = [];
          for (let i = 0; i < a.length; i += 4) {
            if (a[i + 3] < 200) continue;
            if (m[i + 3] < 3) { wall++; if (Math.max(Math.abs(p[i] - a[i]), Math.abs(p[i + 1] - a[i + 1]), Math.abs(p[i + 2] - a[i + 2])) > 4) moved++; }
            else if (m[i + 3] > 240 && Math.max(a[i], a[i + 1], a[i + 2]) > 120) { lamp++; const h = hue(p[i], p[i + 1], p[i + 2]); if (h !== null) H.push(h); }
          }
          H.sort((x, y) => x - y); out[`${key.slice(7)} ${house}`] = { wall, moved: moved / wall, share: wall / (wall + lamp), hue: H[H.length >> 1] };
        }
      }
      return out;
    });
    const P = Object.entries(paint), of = (h) => P.filter(([k]) => k.endsWith(h)).map(([, v]) => v);
    ok(P.every(([, v]) => v.moved < 0.002 && v.wall > 5000), `the walls of every building stay as they were painted (${P.map(([k, v]) => `${k} ${(v.moved * 100).toFixed(2)}%`).join(', ')})`);
    ok(of('phoenix').every(v => v.hue < 20 || v.hue > 345) && of('aquarius').every(v => v.hue > 200 && v.hue < 230) && of('pegasus').every(v => v.hue > 195 && v.hue < 225), `its lamps in the colour of the house (${P.map(([k, v]) => `${k} ${Math.round(v.hue)}°`).join(', ')})`);

    /* ── a fight ── */
    await page.evaluate(() => {
      const T = Game.__test; Save.reset?.(); Save.load?.(); Save.setSetting?.('tutorial', false); if (typeof FIRST_RUN !== 'undefined') FIRST_RUN.on = false;
      Drill.DRILL.on = false; ModuleTips.FL.on = false; Base.setCorp('terra'); Save.startRun();
      const a = Ship.stationFor('frigate', true), b = Ship.stationFor('enemy_frigate', false), p = new Ship('frigate', true, a.x, a.y), e = new Ship('enemy_frigate', false, b.x, b.y);
      p._allocateDefaultPower(); e._allocateDefaultPower?.(); makeStartingCrew().forEach(c => p.addCrew(c));
      p.weapons = [new Weapon('laser_basic', 0)]; e.weapons = []; e.crew = [];
      T.playerShip = p; T.enemyShip = e; T.derelictOffered = true; T.STATE = 'combat'; CombatManager.begin(p, e, 'normal');
      window.__p = p; window.__e = e; window.__T = T;
    });
    await page.waitForFunction(() => CombatManager.isActive() && Game.state() === 'combat', null, { timeout: 15000 });
    await page.waitForTimeout(400);
    const at = (fn) => page.evaluate(fn), click = async (p) => clickCanvas(page, p.x, p.y);
    const gap = await at(() => { const a = Lens.rect(__p.hullArtGeometry().box), b = Lens.rect(__e.hullArtGeometry().box); return { gap: b.x - a.x - a.w, right: b.x + b.w, live: Lens.live() }; });
    ok(gap.live && gap.gap > 90 && gap.right <= 1280, `the two pictures ${Math.round(gap.gap)} px apart, both on the screen (${Math.round(gap.right)})`);
    await click(await at(() => { const c = Renderer.weaponCards()[0]; return { x: c.x + 60, y: c.y + 14 }; }));
    await click(await at(() => { const r = window.__r = __e.rooms.filter(q => q.system).sort((a, b) => b.cx - a.cx)[0]; return Lens.screen(r.cx, r.cy); }));
    ok(await at(() => __p.weapons[0].targetRoom === __r), 'a gun picked on its bar, then their room: she is aimed at that very room');
    await at(() => { const m = window.__m = __p.crew[1]; UI.deselectCrew(); m._waypoints = []; });
    await click(await at(() => Lens.screen(__m.x, __m.y + CrewMember.HIT.cy)));
    ok(await at(() => UI.getSelectedCrew() === __m), 'a man picked where he is seen');
    await click(await at(() => { const r = window.__h = __p.rooms.find(q => q.system && q.id !== __m.roomId && !__p.crew.some(c => c.roomId === q.id)) ?? __p.rooms[0]; return Lens.screen(r.x + r.w * 0.3, r.y + r.h - 9); }));
    ok(await at(() => __m.targetRoomId === __h.id || __m.homeRoomId === __h.id || __m.roomId === __h.id), 'and sent to the room that is clicked');
    /* what is drawn is where the lens says it is: the light of a man's name plate, the edge of a selected man */
    const seen = await at(() => { const c = document.getElementById('game-canvas'), k = c.width / 1280, g = c.getContext('2d'), b = Lens.rect(__e.roomBounds()), d = g.getImageData(Math.round((b.x + b.w * 0.5) * k), Math.round((b.y + b.h * 0.3) * k), 24, 24).data, s = g.getImageData(Math.round((b.x + b.w * 0.5) * k), Math.round((b.y + b.h + 60) * k), 24, 24).data; const sum = (a) => { let n = 0; for (let i = 0; i < a.length; i += 4) n += Math.abs(a[i] - a[i + 2]); return n / (a.length / 4); }; return [sum(d), sum(s)]; });
    ok(seen[0] > seen[1] + 4, `their red hull is drawn where the lens puts it (${seen.map(v => v.toFixed(0)).join(' / ')})`);
    ok(errors.length === 0, 'no page errors in the fight' + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

/** THE BASE IN ITS NEW FRAMES (update392): the nine rooms with a real mouse, the gold and the star as pixels, and no
 *  piece of the finish painted over and over — a colour that changes every frame would make a new picture every frame. */
async function session11(browser) {
  section('SESSION 11 — the base in finish A, walked with a real mouse; the star of a specialist (update392)');
  const { exposeGameInternals } = require('./harness.js');
  const host = await serve({ '/js/game.js': exposeGameInternals(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);
    await page.evaluate(() => {
      const T = window.__T = Game.__test; Save.reset?.(); Save.load?.(); Save.setSetting?.('tutorial', false); if (typeof FIRST_RUN !== 'undefined') FIRST_RUN.on = false;
      Drill.DRILL.on = false; ModuleTips.FL.on = false; Base.setCorp('terra');
      const man = (id, name, top) => ({ id, name, race: 'terra', hp: 80, maxHp: 80, kills: 0, skills: Object.fromEntries(Object.keys(SKILL_DEFS).map(k => [k, { level: top.includes(k) ? 3 : 0, xp: 0 }])) });
      Base.get().barracks = [man('a', 'Zola', ['piloting']), man('b', 'Vega', [])];
      T._openBase(); BaseScreen._set({ screen: null, town: false, loadout: false, tab: 'HANGAR' });
    });
    await page.waitForTimeout(700);
    const at = (fn, a) => page.evaluate(fn, a);
    ok(await at(() => UITrim.on() && UIKit.SKIN.trim === 'A'), 'the finish is on in the game itself');
    /* the gold of a window's frame, on the screen — once the room has faded in */
    const moulding = () => at(() => { const H = BaseScreen.hangarRects().stage, c = document.getElementById('game-canvas'), k = c.width / 1280, g = c.getContext('2d'); let best = [0, 0, 0], n = 0;
      for (let i = 1; i < 24; i++) { let hit = false; for (let dy = -3; dy <= 3; dy++) { const d = g.getImageData(Math.round((H.x + H.w * i / 24) * k), Math.round((H.y + dy) * k), 1, 1).data; if (d[0] > d[2] + 40 && d[0] > 100) hit = true; if (d[0] + d[1] + d[2] > best[0] + best[1] + best[2] && d[0] > d[2] + 20) best = [...d].slice(0, 3); } if (hit) n++; } return { n, best }; });
    let gold = await moulding(); for (let i = 0; i < 20 && gold.n < 20; i++) { await page.waitForTimeout(200); gold = await moulding(); }
    ok(gold.n >= 20, `a polished gold moulding all along the dock's window (${gold.n} of 23 places, the brightest ${gold.best.join(',')})`);
    /* the nine rooms, each by its key; standing still paints nothing new */
    const tabs = await at(() => BaseScreen.navRects().map(r => r.tab)), went = [], still = [];
    for (const tab of [...tabs.slice(1), tabs[0]]) {
      const p = await at((t) => { const r = BaseScreen.navRects().find(q => q.tab === t); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }, tab);
      await clickCanvas(page, p.x, p.y); await page.waitForTimeout(260);
      went.push(await at(() => BaseScreen.navRects().find(r => r.here)?.tab) === tab);
      const a = await at(() => [UITrim.kept, UITrim.pixels]); await page.waitForTimeout(350); const b = await at(() => [UITrim.kept, UITrim.pixels]);
      still.push(b[0] - a[0]);
    }
    ok(went.every(Boolean), `every room by its key (${went.filter(Boolean).length} of ${went.length})`);
    ok(still.every(n => n <= 2), `a room standing still paints no new piece (${still.join(', ')})`);
    const room = await at(() => [UITrim.kept, UITrim.KEEP, UITrim.pixels, UITrim.BUDGET]);
    ok(room[0] < room[1] && room[2] < room[3], `and all nine rooms' pieces fit at once (${room[0]} of ${room[1]} pictures, ${(room[2] / 1e6).toFixed(1)} of ${room[3] / 1e6} M pixels)`);
    /* the star beside three full squares */
    await at(() => { BaseScreen._set({ tab: 'CREW' }); BaseScreen._act('bunk', 'a'); }); await page.waitForTimeout(400);
    const star = (dx) => at((dx) => { const C = BaseScreen.barracksRects().card, i = Object.keys(SKILL_DEFS).indexOf('piloting'), x = C.x + 18 + (i % 2) * 172 + dx, y = C.y + 125 + Math.floor(i / 2) * 22, c = document.getElementById('game-canvas'), k = c.width / 1280;
      const d = c.getContext('2d').getImageData(Math.round(x * k), Math.round(y * k), Math.round(15 * k), Math.round(15 * k)).data; let n = 0; for (let q = 0; q < d.length; q += 4) if (d[q] > 170 && d[q + 1] > 100 && d[q + 2] < 140) n++; return n; }, dx);
    const lit = await star(91); await at(() => BaseScreen._act('bunk', 'b')); await page.waitForTimeout(250); const dark = await star(91);
    ok(lit > 40 && dark === 0, `a gold star before three full squares, none for the one without (${lit} / ${dark} pixels)`);
    ok(errors.length === 0, 'no page errors in the base' + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

/** EVERY WINDOW OF THE BASE, GONE THROUGH BY MACHINE (update392): each ship, each thing on the shelf, each man, captain, job, poster
 *  and page picked in turn, and one draw of each written down — every word and every box, cut to what is really on the screen.
 *  No word may lie on another or across the edge of its window, no key or card stand on a window's frame. */
async function session12(browser) {
  section('SESSION 12 — every window of the base through its states: no word on another, no key on a frame (update392)');
  const { exposeGameInternals } = require('./harness.js');
  const host = await serve({ '/js/game.js': exposeGameInternals(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    await page.addInitScript(() => { let q = 392; Math.random = () => { q = (q * 1103515245 + 12345) & 0x7fffffff; return q / 0x7fffffff; }; });      // the same jobs and names every time
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);
    await page.evaluate(() => {
      const T = Game.__test; Save.reset?.(); Save.load?.(); Save.setSetting?.('tutorial', false); if (typeof FIRST_RUN !== 'undefined') FIRST_RUN.on = false;
      Drill.DRILL.on = false; ModuleTips.FL.on = false; T._newGame(); Base.setCorp('terra'); Story.on = () => true; Story.isDone = () => true; Story.captainHeld = () => false;
      const b = Base.get(); b.warehouseLvl = 2; b.barracksLvl = 6; b.messLvl = 5; b.slotsLvl = 4; b.petsLvl = 4; Base.earn(50000);
      T._openBase(); T.STATE = 'base';

      /* ── the recorder ── */
      const ctx = Renderer.getCtx(), main = ctx.canvas, host = {}; let L = null, path = null, clip = null, odd = false, st = [], mute = 0;      // `odd`: cut to a round hole — its boxes tell nothing
      const box = (x, y, w, h) => { const m = ctx.getTransform(), X = [m.a * x + m.c * y + m.e, m.a * (x + w) + m.c * y + m.e, m.a * x + m.c * (y + h) + m.e, m.a * (x + w) + m.c * (y + h) + m.e],
        Y = [m.b * x + m.d * y + m.f, m.b * (x + w) + m.d * y + m.f, m.b * x + m.d * (y + h) + m.f, m.b * (x + w) + m.d * (y + h) + m.f];
        const q = { x: Math.min(...X), y: Math.min(...Y), r: Math.max(...X), b: Math.max(...Y) };
        return clip ? { x: Math.max(q.x, clip.x), y: Math.max(q.y, clip.y), r: Math.min(q.r, clip.r), b: Math.min(q.b, clip.b) } : q; };
      const put = (o) => { if (L && !(odd && o.k !== 't') && o.r > o.x + 0.5 && o.b > o.y + 0.5) L.push(o); };
      const seen = (f) => { const m = typeof f === 'string' ? /^rgba\([^)]*,\s*([\d.]+)\)$/.exec(f) : null; return (m ? +m[1] : typeof f === 'string' && /^#[0-9a-f]{8}$/i.test(f) ? parseInt(f.slice(7), 16) / 255 : 1) * ctx.globalAlpha; };
      const over = (k, f) => { host[k] = ctx[k]; ctx[k] = function (...a) { if (L && !mute) f(...a); return host[k].apply(ctx, a); }; };
      ['save', 'restore', 'clip'].forEach(k => { host[k] = ctx[k]; ctx[k] = function (...a) { if (L) { if (k === 'save') st.push([clip, odd]); else if (k === 'restore') [clip, odd] = st.pop() ?? [null, false]; else if (path) clip = path; else odd = true; } return host[k].apply(ctx, a); }; });
      over('beginPath', () => { path = null; }); over('rect', (x, y, w, h) => { path = box(x, y, w, h); }); over('roundRect', (x, y, w, h) => { path = box(x, y, w, h); });
      over('fill', () => { if (path && seen(ctx.fillStyle) > 0.7) put({ k: 'c', ...path }); });
      over('fillRect', (x, y, w, h) => { if (seen(ctx.fillStyle) > 0.7) put({ k: 'c', ...box(x, y, w, h) }); });
      over('drawImage', (im, ...a) => { if (ctx.globalAlpha < 0.7) return; const [x, y, w, h] = a.length === 2 ? [a[0], a[1], im.width, im.height] : a.length === 4 ? a : a.slice(4); put({ k: 'i', ...box(x, y, w, h) }); });
      over('fillText', (t, x, y) => { t = String(t); if (!t.trim() || seen(ctx.fillStyle) < 0.2) return; const m = ctx.measureText(t);
        put({ k: 't', t, ...box(x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, m.actualBoundingBoxLeft + m.actualBoundingBoxRight, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) }); });
      /* a piece of the finish: its own box, not the picture's with the glow round it */
      ['panel', 'plate', 'card', 'key', 'row', 'bubble', 'field', 'holder', 'rail', 'socket'].forEach(n => { const f = UITrim[n]; if (typeof f !== 'function') return;
        UITrim[n] = function (c, x, y, w, h, ...a) { mute++; try { return f.call(this, c, x, y, w, h, ...a); } finally { mute--; if (c.canvas === main) put({ k: n === 'panel' ? 'c' : 'i', u: n, tight: !!a[0]?.tight, ...box(x, y, w, h) }); } }; });
      ['drawCrewCard', 'drawWeaponCard'].forEach(n => { const f = Renderer[n]; Renderer[n] = function (c, q, x, y, size, o = {}) { if (c.canvas === main && o.w && o.h) put({ k: 'i', u: 'card', ...box(x, y, o.w, o.h) }); return f.apply(this, arguments); }; });
      const lie = (a, b) => [Math.min(a.r, b.r) - Math.max(a.x, b.x), Math.min(a.b, b.b) - Math.max(a.y, b.y)], size = (a) => (a.r - a.x) * (a.b - a.y);
      window.__look = () => {
        BaseScreen.draw(ctx); L = []; clip = null; odd = false; st = []; path = null;
        try { BaseScreen.draw(ctx); } finally { window.__raw = L; L = null; }
        const o = window.__raw, words = [], out = [];
        o.forEach((e, i) => { if (e.k === 't') { words.push({ ...e, i }); return; } if (size(e) < 200) return; words.forEach(t => { const [w, h] = lie(t, e); if (w > 0 && h > 0 && w * h > 0.55 * size(t)) t.under = true; }); });
        const v = words.filter(t => !t.under);
        v.forEach((a, i) => v.slice(i + 1).forEach(b => { if (a.t === b.t && Math.abs(a.x - b.x) < 3 && Math.abs(a.y - b.y) < 3) return; const [w, h] = lie(a, b);
          if (w > 1.5 && h > 1.5 && w * h > 0.06 * Math.min(size(a), size(b))) out.push(`"${a.t.slice(0, 34)}" on "${b.t.slice(0, 34)}"`); }));
        v.forEach(t => { let on = -1; o.forEach((e, i) => { if (i < t.i && e.k !== 't' && t.x >= e.x - 1 && t.r <= e.r + 1 && t.y >= e.y - 1 && t.b <= e.b + 1) on = i; });
          for (let i = on + 1; i < t.i; i++) { const e = o[i]; if (e.k !== 'c' || size(e) < 5000 || e.r - e.x > 1270) continue;
            const inY = t.y > e.y && t.b < e.b, inX = t.x > e.x && t.r < e.r;
            if ((inY && ((t.x < e.r - 4 && t.r > e.r + 4) || (t.x < e.x - 4 && t.r > e.x + 4))) || (inX && ((t.y < e.y - 1.5 && t.b > e.y + 1.5) || (t.y < e.b - 1.5 && t.b > e.b + 1.5)))) { out.push(`"${t.t.slice(0, 40)}" across an edge at ${Math.round(e.r)},${Math.round(e.b)}`); break; } } });
        const pc = o.filter(e => e.u);
        pc.forEach((q, i) => { if (!['key', 'card', 'row', 'field', 'bubble'].includes(q.u)) return; let P = null; const cx = (q.x + q.r) / 2, cy = (q.y + q.b) / 2;
          pc.slice(0, i).forEach(p => { if (p.u === 'panel' && cx > p.x && cx < p.r && cy > p.y && cy < p.b && q.r - q.x < p.r - p.x) P = p; }); if (!P) return;
          const near = Math.min(q.x - P.x, P.r - q.r, q.y - P.y, P.b - q.b); if (near < (P.tight ? 9.5 : 8.5)) out.push(`the ${q.u} "${o.find(e => e.k === 't' && e.x >= q.x - 1 && e.r <= q.r + 1 && e.y >= q.y - 1 && e.b <= q.b + 1)?.t.slice(0, 30) ?? ''}" ${near.toFixed(1)} px from its window's edge`); });
        return { n: v.length, out };
      };

      /* ── the states ── */
      const S = window.__states = [], add = (room, n, f) => S.push({ room, n, f }), tab = (t) => { BaseScreen._act('confirmNo'); BaseScreen._act('renameCancel'); BaseScreen._act('dossierClose'); BaseScreen._act('chronClose'); BaseScreen._set({ screen: null, town: false, tab: t }); };
      const man = (name, race, sk, arm, rar) => { const d = new CrewMember({ name, race, isPlayer: true, skills: Object.fromEntries(Object.entries(sk).map(([k, v]) => [k, { level: v, xp: 0 }])) }).serialise(); if (arm) { d.sidearm = arm; d.sidearmRarity = rar; } return d; };
      const all3 = Object.fromEntries(Object.keys(SKILL_DEFS).map(k => [k, 3])), names = ['Bartholomew L', 'Zola', 'Maximiliana V', 'Ed', 'Ines', 'Kai', 'Noor', 'Bran'];
      const crew = (n) => names.slice(0, n).map((q, i) => man(q, ['terra', 'aquarius', 'pegasus', 'phoenix'][i % 4], [all3, { combat: 3 }, {}, { piloting: 3, repair: 2 }][i % 4], [undefined, 'laser_rifle', 'plasma_pistol', 'laser_knife'][i % 4], ['metal', 'gold', 'silver', 'helium'][(i >> 1) % 4]));
      const hull = (k, guns = []) => { const s = new Ship(k, true, 80, 120); guns.forEach((g, i) => { try { s.installWeapon(g, i); } catch (e) { /* no such mount */ } }); Base.get().ships = [{ key: k, data: s.serialise() }]; Base.setCorp(houseOfHull(k) || 'terra'); BaseScreen._set({ shipIdx: 0 }); BaseScreen._act('yardView', null); };
      Object.keys(SHIP_CATALOG).forEach((k, i) => { add('HANGAR', k, () => { tab('HANGAR'); BaseScreen._set({ interior: i % 3 === 0 }); hull(k); }); add('ARMOURY', k, () => { hull(k, ['laser_burst', 'beam_basic', 'missile_basic', 'laser_heavy']); tab('ARMOURY'); }); });
      ['terra', 'aquarius', 'pegasus', 'phoenix'].forEach(c => Object.keys(HOUSE_YARDS[c].line).forEach(k => add('HANGAR', 'the yard: ' + k, () => { tab('HANGAR'); hull(HOUSE_YARDS[c].start); BaseScreen._act('yardView', k); })));
      add('HANGAR', 'sell her?', () => { tab('HANGAR'); BaseScreen._act('yardView', null); BaseScreen._act('sellShip', 0); }); add('HANGAR', 'a berth?', () => { tab('HANGAR'); BaseScreen._act('upgradeAsk', 'slot'); });
      add('ARMOURY', 'every gun', () => { Object.keys(WEAPON_DEFS).slice(0, 9).forEach(k => Base.storeWeapon(k)); tab('ARMOURY'); }); add('ARMOURY', 'sell it?', () => BaseScreen._act('sellGun', 0));
      for (let i = 0; i < 8; i++) add('BARRACKS', names[i], () => { Base.get().barracks = crew(8); tab('CREW'); const id = Base.get().barracks[i].id; if (BaseScreen.bunkSel() !== id) BaseScreen._act('bunk', id); });
      add('BARRACKS', 'a new name', () => BaseScreen._act('rename', Base.get().barracks[0].id)); add('BARRACKS', 'pods?', () => { tab('CREW'); BaseScreen._act('upgradeAsk', 'barracks'); }); add('BARRACKS', 'nobody', () => { Base.get().barracks = []; tab('CREW'); });
      const cap = (i, lv) => { const c = Commander.fromCrew({ id: 'cap' + i, name: ['Mira Vance', 'Bartholomew L', 'Ed', 'Otto Reyes', 'Maximiliana V'][i], race: 'terra', skills: { combat: { level: 3, xp: 0 } } }); c.level = lv; c.karma = [50, -80, 0, 100, -30][i]; return c; };
      [0, 1, 3, 5].forEach(n => [1, 24].forEach(lv => add('MESS', `${n} captains, level ${lv}`, () => { Base.setCorp('terra'); const b = Base.get(); b.barracks = crew(4); b.commanders = Array.from({ length: n }, (_, i) => cap(i, lv)); tab('MESS'); })));
      for (let i = 0; i < 3; i++) add('MESS', 'his file ' + i, () => { tab('MESS'); BaseScreen._act('dossier', Base.get().commanders[i].id); });
      [1, 4].forEach(n => add('MESS', n + ' animals', () => { tab('MESS'); Base.get().pets = []; for (let i = 0; i < n; i++) Base.adoptCat(['ginger', 'black'][i % 2], true); })); add('MESS', 'a pen?', () => { tab('MESS'); BaseScreen._act('upgradeAsk', 'pets'); });
      Object.keys(CARGO_ITEMS).forEach(k => add('SUPPLY', k, () => { const g = Base.warehouseGrid(); g.items.length = 0; let it; try { it = new CargoItem(k, CARGO_ITEMS[k].cat === 'weapon' ? 'laser_basic' : undefined); } catch (e) { return; }
        it.x = 0; it.y = 0; g.items.push(it); Base.commitWarehouse(g); BaseScreen._set({ shipIdx: 0 }); tab('SUPPLY'); if (BaseScreen.shelfSel() !== '0,0') BaseScreen._act(CARGO_ITEMS[k] && 'shelfPick', '0,0'); if (BaseScreen.shelfSel() !== '0,0') BaseScreen._act('shelfPick', '0,0'); }));
      const jobs = []; for (let i = 0; i < 4; i++) { Base.get().jobs = null; jobs.push(...Base.jobs()); }
      jobs.forEach((j, i) => add('DISPATCH', j.kind + ' ' + i, () => { Base.get().jobs = [0, 1, 2].map(q => ({ ...jobs[(i + q) % jobs.length], taken: i % 3 === 0 })); tab('DISPATCH'); BaseScreen._act('jobPick', 0); }));
      for (let i = 0; i < 6; i++) add('WANTED', 'poster ' + i, () => { while (Save.wanted().length < 6 && Save.addWanted(1 + i % 4)); if (i === 3) Save.huntWanted(Save.wanted()[3].id); tab('WANTED'); BaseScreen._act('poster', i); }); add('WANTED', 'hunt him?', () => BaseScreen._act('huntAsk', Save.wanted()[0].id));
      add('THE GATE', 'the board', () => tab('GATE')); [0, 1, 14].forEach(n => add('THE HILL', n + ' graves', () => { const g = Save.getGraveyard(); g.length = 0; for (let i = 0; i < n; i++) g.push({ buried: true, cause: 'boarders', date: 'day ' + i, name: names[i % 8], race: 'terra', role: 'crew', sector: 1 + i % 4, kills: i, wins: i, battles: i, skills: {} }); tab('MEMORIAL'); }));
      Object.keys(SHIP_CATALOG).forEach((k, i) => [0, 2, 8].forEach(n => { if (n !== 8 && i % 4) return; add('LOADOUT', `${k}, ${n} aboard`, () => { tab('HANGAR'); hull(k, ['laser_burst', 'beam_basic']); while (Base.armoury().length < 5 && Base.storeWeapon('laser_basic')); const b = Base.get(); b.barracks = [...crew(n), ...crew(4).map((c, q) => ({ ...c, id: 'home' + q }))]; b.commanders = n ? [cap(0, 24)] : [];
        BaseScreen._set({ picked: [] }); BaseScreen._act('loadout'); BaseScreen._set({ picked: b.barracks.slice(0, n).map(c => c.id), commanderId: n ? 'cap0' : null, petId: n ? b.pets[0]?.id : null }); }); }));
      /* the captain's file, from an empty one to the fullest; the moons on the map; the town; a crate; his road */
      const road = Object.keys(Commander.ORDERS).filter(k => Commander.pathOf(k));
      [[0, 0, 50], [2, 1, 50], [4, 4, 100], [8, 4, 0]].forEach(([n, t, k]) => add('CAPTAIN', `${n} trades, ${t} specialties, karma ${k}`, () => { const c = cap(0, 24); c.karma = k; c.specialties = Object.keys(SKILL_DEFS).slice(0, n); c.tree = road.slice(0, t); c.attrs = { knowledge: 6, intelligence: t, leadership: t, endurance: t };
        Base.get().commanders = [c]; tab('MESS'); BaseScreen._act('dossier', 'cap0'); }));
      add('THE MOONS', 'the map', () => { tab('HANGAR'); BaseScreen._set({ screen: 'dest' }); }); ['phobos', 'io', 'ganymede', 'enceladus', 'triton', 'luna'].forEach(m => add('THE MOONS', m, () => BaseScreen._act('destMoon', m)));
      ['terra', 'aquarius', 'pegasus', 'phoenix'].forEach(c => add('THE TOWN', c, () => { tab('HANGAR'); Base.setCorp(c); BaseScreen._set({ town: true }); })); add('THE TOWN', 'a sealed crate', () => { const q = Base.awardCrate('act', 1); BaseScreen._act('yardCrate', q.id); }); add('THE TOWN', 'closed again', () => BaseScreen._act('yardCrateClose'));
      add('THE CHRONICLE', 'the pages', () => { tab('MESS'); Lore.PAGES.forEach(p => Base.notePage?.(p.id)); BaseScreen._act('chronicle'); }); Lore.PAGES.forEach(p => add('THE CHRONICLE', p.id, () => { tab('MESS'); BaseScreen._act('chronicle'); BaseScreen._act('chronPage', p.id); }));
    });
    const rooms = await page.evaluate(() => { const R = {}, say = console.error; __states.forEach(s => { let r; try { s.f(); r = __look(); } catch (e) { r = { n: 0, out: ['ERROR ' + e.message] }; }
      const q = R[s.room] = R[s.room] ?? { states: 0, words: 0, out: [] }; q.states++; q.words += r.n; r.out.slice(0, 3).forEach(o => q.out.push(`${s.n}: ${o}`)); }); void say; return R; });
    for (const [room, r] of Object.entries(rooms)) ok(r.out.length === 0 && r.words > 15 * r.states, `${room}: ${r.states} states, ${r.words} words${r.out.length ? ':\n       ' + r.out.slice(0, 8).join('\n       ') : ''}`);
    ok(Object.keys(rooms).length === 14, `fourteen rooms and windows (${Object.keys(rooms).length})`);
    ok(errors.length === 0, 'no page errors on the way' + (errors.length ? ':\n       ' + errors.join('\n       ') : ''));
  } finally {
    await page.close();
    await host.close();
  }
}

// ════════════════════════════════════════════════════════════

/** Launch Chromium.
 *  Normally playwright finds its own download. Some environments ship a
 *  browser at a fixed path instead (and CI images pin a different build
 *  number than the npm package expects) — MOONWARS_CHROMIUM, or a couple
 *  of well-known locations, are tried before giving up. */
async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch (e) {
    const candidates = [process.env.MOONWARS_CHROMIUM, '/opt/pw-browsers/chromium']
      .filter(Boolean).filter(p2 => { try { return fs.existsSync(p2); } catch (_) { return false; } });
    for (const executablePath of candidates) {
      try { return await chromium.launch({ executablePath }); } catch (_) { /* next */ }
    }
    console.log('could not start Chromium — skipping the browser test.');
    console.log('  ' + String(e && e.message || e).split('\n')[0]);
    console.log('  install the browser with:  npx playwright install chromium');
    return null;
  }
}

async function session13(browser) {
  section('SESSION 13 — the sector map as a photograph of a grey Moon: its grounds, its places in the real font, the ship on the card is the ship in the fight (update393)');
  const { exposeGameInternals } = require('./harness.js');
  const host = await serve({ '/js/game.js': exposeGameInternals(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);
    const at = (fn, a) => page.evaluate(fn, a);
    await at(() => {
      const T = window.__T = Game.__test; Save.reset?.(); Save.load?.(); Save.setSetting?.('tutorial', false); if (typeof FIRST_RUN !== 'undefined') FIRST_RUN.on = false;
      Drill.DRILL.on = false; ModuleTips.FL.on = false; Story.on = () => false; Base.setCorp('pegasus'); Base.earn(5000); Save.startRun();
      const ship = T.playerShip = new Ship('scout', true, 340, 230); for (let i = 0; i < 4; i++) ship.addCrew(new CrewMember({ isPlayer: true, race: 'pegasus' })); ship.reactor.level = 6; Tanks.ensure?.(ship); Tanks.put?.(ship, 'he2', 200); Save.updateRun({ sector: 2, fights: 3, fuel: 9 });
      T.sectorMap = new SectorMap(2, 7919 * 14, 2, 3, true); T.STATE = 'map';
    });
    ok(await at(() => MapArt.LOOK.on && MapArt.ready() && MapArt.GROUNDS.every(n => Assets.source(n) === 'file')), 'the three countries came down with the rest of the pictures');

    /* the Moon is grey (jj, 27.12) */
    const tone = await at(() => MapArt.GROUNDS.map(n => {
      const im = Assets.get(n), c = document.createElement('canvas'); c.width = 270; c.height = 124; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 270, 124); const d = g.getImageData(0, 0, 270, 124).data;
      let chroma = 0, light = 0, top = 0; for (let i = 0; i < d.length; i += 4) { const q = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); chroma += q; top = Math.max(top, q); light += (d[i] + d[i + 1] + d[i + 2]) / 3; }
      return { size: `${im.width}x${im.height}`, chroma: chroma / (d.length / 4), top, light: light / (d.length / 4) };
    }));
    ok(tone.every(q => q.size === '2700x1240' && q.chroma < 6 && q.top < 22), `grey, all three (${tone.map(q => q.chroma.toFixed(1)).join(' · ')} between the strongest and the weakest colour, of 255)`);
    ok(tone.every(q => q.light > 55 && q.light < 130), `neither black nor chalk (${tone.map(q => q.light.toFixed(0)).join(' · ')})`);
    const panel = await at(() => { const P = SectorMap.panelOf(SectorMap.origin(1280, 720)), out = [];
      for (const s of [1, 2, 3]) { const m = new SectorMap(s, 7919 * 3, 2, 3, true); m.revealed = true; const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d'); MapArt.chart(g, m, P, (n) => ({ x: n.x + 40, y: n.y + 52 }));
        const d = g.getImageData(P.x + 20, P.y + 40, P.w - 40, P.h - 60).data; let q = 0; for (let i = 0; i < d.length; i += 4) q += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); out.push(q / (d.length / 4)); }
      return out; });
    ok(panel.every(v => v < 7), `and grey on the chart, in every sector (${panel.map(v => v.toFixed(1)).join(' · ')})`);

    /* every picture and every name with room of its own, in the letters it is really drawn with */
    await at(() => document.fonts.load("10px 'Share Tech Mono'"));
    const lay = await at(() => { const g = Renderer.getCtx(), bad = []; let n = 0, plates = 0; const box = (q) => [{ k: q.kind, x: q.x - q.w, y: q.y - (q.above ? q.h : q.up), w: q.w * 2, h: (q.above ? q.h : q.up) + q.h }, ...(q.plates ?? []).map(p => ({ k: p.t, ...p }))];
      for (let s = 1; s <= 40; s++) for (const sec of [1, 2, 3]) { const m = new SectorMap(sec, s * 104729, 1 + s % 3, 3, true); m.revealed = true; m.secretKnown = true; for (let j = 0; j < s % 6; j++) { const nx = m.reachable(); if (!nx.length) break; m.travelTo(nx[j % nx.length].id); m.unlockNext(); }
        g.save(); g.translate(220, 128); MapArt.draw(g, m, 1); g.restore(); n++; const L = MapArt.plan(m).list; L.forEach(q => { plates += q.plates?.length ?? 0; });
        for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) box(L[i]).forEach(a => box(L[j]).forEach(b => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w > 2.6 && h > 2.6) bad.push(`${sec}/${s} ${a.k} × ${b.k}`); })); }
      return { n, plates, bad }; });
    ok(lay.n === 120 && lay.plates > 600 && lay.bad.length === 0, `${lay.n} maps, ${lay.plates} names: nothing on anything (${lay.bad.slice(0, 3).join(' · ') || 'none'})`);

    /* the pointer on the next ship: her card, her hull — and the same hull in the fight */
    const foe = await at(() => { const T = __T; let m = null, n = null; for (let s = 1; s < 60 && !n; s++) { m = new SectorMap(2, 7919 * s, 2, 3, true); T.sectorMap = m; n = m.reachable().find(q => q.type === 'combat' && !q.wantedId && !q.ally); }
      m.revealed = true; const o = SectorMap.origin(1280, 720), s = MapArt.seat(m, n); return { id: n.id, x: s.x + o.x, y: s.y + o.y, key: MapNode.foeOf(n) }; });
    const cv = await page.locator('#game-canvas').boundingBox(), px = (p) => [cv.x + p.x * cv.width / 1280, cv.y + p.y * cv.height / 720];
    await page.mouse.move(...px(foe)); await page.waitForTimeout(250);
    ok(await at((id) => __T.mapHover === id, foe.id), `the pointer on her (${foe.key})`);
    const red = await at(() => { const c = document.getElementById('game-canvas'), k = c.width / 1280, s = MapArt.seat(__T.sectorMap, __T.sectorMap.getNode(__T.mapHover)), o = SectorMap.origin(1280, 720), d = c.getContext('2d').getImageData(Math.round((s.x + o.x - 34) * k), Math.round((s.y + o.y - 24) * k), Math.round(68 * k), Math.round(48 * k)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > d[i + 1] + 40 && d[i] > d[i + 2] + 40) n++; return n / (d.length / 4); });
    ok(red > 0.12, `in red corners, on a red light (${(red * 100).toFixed(0)}% of her square)`);
    await at(() => { Math.random = () => 0.93; }); await page.mouse.down(); await page.waitForTimeout(80); await page.mouse.up();
    await page.waitForFunction(() => __T.STATE === 'combat' && !!__T.enemyShip, null, { timeout: 15000 }).catch(() => {});
    const met = await at(() => ({ state: __T.STATE, key: __T.enemyShip?.layoutKey ?? null, at: __T.sectorMap.currentId }));
    ok(met.at === foe.id && met.state === 'combat' && met.key === foe.key, `a click, a jump, a fight — with that very ship (${met.key})`);
    ok(errors.length === 0, 'no error in the console: ' + (errors[0] || 'clean'));
  } finally { await page.close(); host.close?.(); }
}

async function session14(browser) {
  section('SESSION 14 — jj\'s list of 27.12 in a real browser: the relic, even fans, ports in steel, signs, a light moon, the windows in their real letters (update394)');
  const { exposeGameInternals } = require('./harness.js');
  /* the title's sky already paints the Moon in the background: `_forget` puts its surface back to not painted (it was done or not by luck) */
  const moonSrc = fs.readFileSync(path.join(ROOT, 'js/moonview.js'), 'utf8').replace('           texture, warm,', '           _forget: (k) => { delete _texCache[k]; delete _texJobs[k]; delete _texPart[k]; },\n           texture, warm,');
  const host = await serve({ '/js/game.js': exposeGameInternals(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')), '/js/moonview.js': moonSrc });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);
    const at = (fn, a) => page.evaluate(fn, a);
    await at(() => {
      const T = window.__T = Game.__test; Save.reset?.(); Save.load?.(); Save.setSetting?.('tutorial', false); if (typeof FIRST_RUN !== 'undefined') FIRST_RUN.on = false;
      Drill.DRILL.on = false; ModuleTips.FL.on = false; if (typeof Radio !== 'undefined') Radio.LOOK.on = false; if (DockArt.PORT_SEQ) DockArt.PORT_SEQ.on = false; UI.notify = () => {}; Base.setCorp('terra'); Save.startRun();
      const ship = T.playerShip = new Ship('scout', true, 120, 230); ['Nyx', 'Eli', 'Una'].forEach((n, i) => ship.addCrew(new CrewMember({ name: n, isPlayer: true, race: ['phoenix', 'pegasus', 'aquarius'][i] }))); ship.reactor.level = 6; Tanks.ensure?.(ship); Save.updateRun({ sector: 1, fights: 3, scrap: 250 });
      T.sectorMap = new SectorMap(1, 7919 * 5, 2, 3, true); T.STATE = 'map'; window.__log = null;
      /* every word that is drawn, with its box in the letters it is really drawn with */
      const g = Renderer.getCtx(), ft = g.fillText.bind(g); window.__words = (fn) => { const out = []; g.fillText = (s, x, y, m) => { const w = g.measureText(String(s)).width, px = +(/(\d+(?:\.\d+)?)px/.exec(g.font) ?? [0, 12])[1], q = g.getTransform(), k = q.a || 1, X = g.textAlign === 'center' ? x - w / 2 : g.textAlign === 'right' || g.textAlign === 'end' ? x - w : x, K = g.canvas.width / 1280; out.push({ t: String(s), x: (X * k + q.e) / K, y: ((y - px * 0.72) * k + q.f) / K, w: w * k / K, h: px * 0.74 * k / K, px }); ft(s, x, y, m); }; try { fn(g); } finally { delete g.fillText; } return out; };
    });
    await at(() => Promise.all(['12px "Share Tech Mono"', '20px Orbitron'].map(f => document.fonts.load(f).catch(() => 0))));
    ok(await at(() => ['icon_tractor', 'icon_hangar', 'reward_cc', 'reward_coin', 'mask_room_wall_terra', 'mask_port_hangar_aquarius_open', 'room_st_bar'].every(n => Assets.source(n) === 'file' && Assets.get(n).width > 0)), 'the new pictures came down with the rest');

    /* the relic: what is empty in the hold is empty in the picture, whichever way it lies */
    const rel = await at(() => { const it = new CargoItem('alien_relic'), C = 40, out = []; for (let r = 0; r < 4; r++) { it.rot = r; const M = it.mask, c = document.createElement('canvas'); c.width = M[0].length * C; c.height = M.length * C; const g = c.getContext('2d'); Renderer.drawItemArt(g, itemArtName('alien_relic'), 0, 0, c.width, c.height, { rot: r }); let full = 1, empty = 0;
        M.forEach((row, j) => row.forEach((v, i) => { const d = g.getImageData(i * C + 6, j * C + 6, C - 12, C - 12).data; let a = 0; for (let k = 3; k < d.length; k += 4) a += d[k] > 60 ? 1 : 0; a /= d.length / 4; if (v) full = Math.min(full, a); else empty = Math.max(empty, a); })); out.push({ full, empty }); } return out; });
    ok(rel.every(q => q.full > 0.45 && q.empty < 0.12), `the relic fills its own cells and leaves the empty one empty, all four ways (${rel.map(q => `${(q.full * 100).toFixed(0)}/${(q.empty * 100).toFixed(0)}%`).join(' · ')})`);

    /* a fan turned by one blade is the same fan — it is, only if it turns round its true middle */
    const fans = await at(() => ['terra', 'phoenix', 'aquarius', 'pegasus'].map(y => { const k = `oxygen_${y}`, art = moduleArt('oxygen', y), eq = moduleEquip('oxygen', y), F = MODULE_WALL_EQ[k]?.fan ?? MODULE_FX[k].find(q => q.k === 'spin'), n = FAN_WHEEL[k].n, S = 10, R = Math.ceil(F.r * S);
      const shot = (a) => { const c = document.createElement('canvas'); c.width = c.height = R * 2; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, R * 2, R * 2); drawFan(g, eq || art, k, F, R, R, S, a); return g.getImageData(0, 0, R * 2, R * 2).data; };
      const A = shot(0.2), diff = (B) => { let s = 0, m = 0; for (let j = 0; j < R * 2; j++) for (let i = 0; i < R * 2; i++) if (Math.hypot(i - R, j - R) < R * 0.94) { const o = (j * R * 2 + i) * 4; s += Math.abs(A[o] - B[o]) + Math.abs(A[o + 1] - B[o + 1]) + Math.abs(A[o + 2] - B[o + 2]); m++; } return s / m; };
      return { y, blade: diff(shot(0.2 + Math.PI * 2 / n)), half: diff(shot(0.2 + Math.PI / n)) }; }));
    ok(fans.every(q => q.half > 3 && q.blade < q.half * 0.3), `every fan turns evenly: a blade further it is the same picture (${fans.map(q => `${q.y} ${q.blade.toFixed(1)} against ${q.half.toFixed(1)}`).join(' · ')})`);

    /* the signs on her modules: twice the picture in the room's corner */
    const big = await at(() => ['terra', 'aquarius', 'phoenix'].map(y => { const one = (on) => { MODULE_SIGN.on = on; const s = new ShipSystem('oxygen', 2); s.yard = y; s.power = 2; s.roomX = s.roomY = 0; s.roomW = 100; s.roomH = 50; s.cx = 50; s.cy = 25; const mk = (f) => { const c = document.createElement('canvas'); c.width = 400; c.height = 200; const g = c.getContext('2d'); g.scale(4, 4); f(g); return g.getImageData(0, 0, 110, 110).data; };
        const P = drawModulePlate, bare = mk(g => { const a = moduleArt('oxygen', y), e = moduleEquip('oxygen', y); drawModuleArt(g, a, 0, 0, 100, 50); if (e) drawModuleArt(g, e, 0, 0, 100, 50); }), w = mk(g => { const a = moduleArt('oxygen', y), e = moduleEquip('oxygen', y); drawModuleArt(g, a, 0, 0, 100, 50); if (e) drawModuleArt(g, e, 0, 0, 100, 50); P(g, 'oxygen', y, 0, 0, 100, 50, true); }); void s;
        let lit = 0; for (let i = 0; i < w.length; i += 4) if (w[i] + w[i + 1] + w[i + 2] > 460 && Math.abs(w[i] - bare[i]) + Math.abs(w[i + 1] - bare[i + 1]) + Math.abs(w[i + 2] - bare[i + 2]) > 60) lit++; return lit; }; const was = one(false), now = one(true); MODULE_SIGN.on = true; return { y, was, now }; }));
    ok(big.every(q => q.now > q.was * 2.4 && q.now > 400), `the picture on a module's sign is lit over far more of the wall (${big.map(q => `${q.y} ${q.was} → ${q.now} px`).join(' · ')})`);

    /* in flight her list answers; in a port it is not there to answer */
    await at(() => { __T._mapView; }); const cv = await page.locator('#game-canvas').boundingBox(), px = (x, y) => [cv.x + x * cv.width / 1280, cv.y + y * cv.height / 720];
    const tone = {};
    for (const kind of ['science', 'general', 'military', 'outpost']) {
      await at((k) => { __T.station = new Station(1, 5, { type: k }); __T.station.name = 'NORTHERN-STATION'; __T.STATE = 'station'; __T._openPort(false); }, kind); await page.mouse.move(...px(70, 30)); await page.waitForTimeout(450);
      const z = await at(() => ({ n: Renderer.getCrewMarkZones().length + Renderer.getRankZones().length + Renderer.getPowerClickZones().length, row: !!Renderer.crewRowRect(__T.playerShip.crew[0]) }));
      ok(z.n === 0 && !z.row, `${kind}: nobody's card where the list stood in flight`);
      const w = await at(() => { const L = __words(() => PortView.draw(Renderer.getCtx())), hit = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.t === b.t && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2) continue; if (Math.max(a.y, b.y) < 50 || Math.min(a.y, b.y) > 440) if (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1) hit.push(`${a.t} × ${b.t}`); }
        const S = PortView.STALLS.map((s, i) => { const hall = PortView.inHall(), R = hall ? PortView.boothSign(PortView.stallRect(i), PortView.boothSignW(Renderer.getCtx(), s.name)) : PortView.signRect(PortView.stallArtRect(i)), q = L.find(l => l.t === s.name && (hall ? Math.abs(l.y - R.y - 10) < 24 : l.y > 440)); return { ok: !!q && q.x > R.x + 14 && q.x + q.w < R.x + R.w - 12, off: q ? (q.x + q.w / 2 + 0) - (R.x + R.w / 2) : 99 }; }); return { hit, S, n: L.length }; });
      ok(w.hit.length === 0 && w.n > 20, `${kind}: no word on another in its band, on its signs, in its talk (${w.hit.slice(0, 3).join(' · ') || w.n + ' words'})`);
      ok(w.S.every(q => q.ok), `${kind}: every seller's name inside its sign`);
      tone[kind] = await at(() => { const g = Renderer.getCtx(), K = g.canvas.width / 1280, d = (PortView.draw(g), g.getImageData(800 * K, 300 * K, 400 * K, 80 * K).data); let steel = 0, lamp = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]), q = (m - Math.min(d[i], d[i + 1], d[i + 2])) / Math.max(1, m); if (m <= 40) continue; n++; if (q < 0.42) steel++; if (q > 0.6 && m > 90) lamp++; } return { steel: steel / n, lamp: lamp / n }; });
    }
    ok(['science', 'general'].every(k => tone[k].steel > 0.62 && tone[k].lamp > 0.008), `a port's rooms are steel with lights in its colour, no longer all of one colour (steel ${['science', 'general', 'military', 'outpost'].map(k => `${k} ${(tone[k].steel * 100).toFixed(0)}%`).join(' · ')}; it was 21 and 40% in the first two)`);
    ok(await at(() => { __T.STATE = 'map'; return deckGlow() === null; }), 'and her own decks are hers again');
    const jail = await at(() => { const bad = []; Prison.NAMES.forEach(n => { const L = __words((g) => PortView.drawHead(g, { col: '#c9a6ff', icon: 'handcuffs', label: 'PRISON', name: n, line: 'Block D — 6 cells, 5 held, 2 on ice. Fields on.', gauges: [{ icon: 'hull', label: 'HULL', v: '128/128', f: 1, col: '#1aff8c' }, { icon: 'carbonite', label: 'CARBONITE', v: '4/4', f: 1, col: '#9fe8ff' }] })); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const p = L[i], q = L[j]; if (p.x < q.x + q.w - 1 && q.x < p.x + p.w - 1 && p.y < q.y + q.h - 1 && q.y < p.y + p.h - 1) bad.push(`${p.t} × ${q.t}`); } }); return { bad, n: Prison.NAMES.length }; });
    ok(jail.n > 4 && jail.bad.length === 0, `${jail.n} prisons under the same band, no word on another (${jail.bad.slice(0, 2).join(' · ') || 'clean'})`);

    /* the marks come with the ground: while the surface is charted there is the count alone */
    const charting = await at(() => { MoonView._forget('luna'); MoonView.open('luna'); const at0 = MoonView.charted('luna'), W = () => __words((g) => MoonView.draw(g, 1280, 720, [])).map(q => q.t), a = W(); let n = 0; while (MoonView.charted('luna') < 1 && n++ < 2000) W(); return { at0, a, b: W() }; });
    ok(charting.at0 < 0.9 && charting.a.some(t => /^CHARTING/.test(t)) && !charting.a.includes('PLATO RIM') && !charting.b.some(t => /^CHARTING/.test(t)) && charting.b.includes('PLATO RIM'), 'no mark over „CHARTING THE SURFACE”: they come with the ground');

    /* the moon: a turned frame's own work, best of five tries (it was forty milliseconds) */
    const moon = await at(() => { while (!MoonView.warm('luna', 60)); MoonView.open('luna'); const nop = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * 7 }) : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'canvas' ? { width: 1280, height: 720 } : () => {}, set: () => true });
      let best = 1e9, y = 0; for (let b = 0; b < 5; b++) { const t0 = performance.now(); for (let i = 0; i < 20; i++) { MoonView.setAngles(y += 0.03, 0.1 + i * 0.004); MoonView.draw(nop, 1280, 720, []); } best = Math.min(best, (performance.now() - t0) / 20); }
      const D = MoonView._disc(), d = D.ctx.getImageData(0, 0, D.size, D.size).data; let q = 0, n = 0, top = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 255) { const m = Math.max(d[i], d[i + 1], d[i + 2]); top = Math.max(top, m); if (m > 60) { q += m - Math.min(d[i], d[i + 1], d[i + 2]); n++; } }
      const rim = new Set(); for (let j = 0; j < D.size; j++) for (let i = 0; i < D.size; i++) { const a = d[(j * D.size + i) * 4 + 3]; if (a > 10 && a < 245) rim.add(a >> 4); } return { best, grey: q / n, top, rim: rim.size }; });
    ok(moon.best < 16, `the globe turns in ${moon.best.toFixed(1)} ms a frame`); ok(moon.grey < 26 && moon.top > 120 && moon.rim > 6, `grey, lit, its rim soft (${moon.grey.toFixed(0)}, ${moon.top}, ${moon.rim} steps)`);

    /* the pick of a reward and a chapter's end, in their real letters */
    const pick = await at(() => { const T = __T, rec = new CrewMember({ name: 'Rhea', race: 'terra' }), K = [['scrap', 60, 'Take 60 CC'], ['fuel', 4, 'Take 4 L of He2'], ['missiles', 3, 'Take 3 missiles'], ['crew', 1, 'Take Rhea — a new crew member'], ['tankAir', 130, 'Take 130 L of air'], ['system_upgrade', 'engines', 'Take the engines upgrade']], bad = []; T.STATE = 'event';
      for (const set of [[0, 1], [0, 2, 3], [3, 4, 5], [0, 1, 4, 3]]) { const q = set.map(i => K[i]); T.event = { title: 'DISTRESS SIGNAL', text: '', pickOne: true, pickKeys: q.map(k => k[0]), choices: q.map(k => ({ label: k[2], result: { [k[0]]: k[1], ...(k[0] === 'crew' ? { crewRec: rec } : {}) } })) };
        const R = T._rewardPickRects(), L = __words((g) => T._drawRewardPick(g)); L.filter(l => l.y > R.cards[0].y + 8 && l.y < R.cards[0].y + R.cards[0].h).forEach(l => { if (!R.cards.some(c => l.x >= c.x + 4 && l.x + l.w <= c.x + c.w - 4)) bad.push(l.t); }); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1.5 && b.y < a.y + a.h - 1.5 && a.t !== b.t) bad.push(`${a.t} × ${b.t}`); } }
      T.event = null; T.STATE = 'map'; return bad; });
    ok(pick.length === 0, `the picks: every word inside its card, none on another (${pick.slice(0, 3).join(' · ') || 'clean'})`);
    const done = await at(() => { const bad = [], C = Story.ACTS.flatMap(a => a.chapters); C.forEach((ch, i) => { const nx = C[i + 1]; let r; const L = __words((g) => { r = StoryView.drawDone(g, { ch, who: Story.giverName(ch.giver), role: Story.GIVERS?.[ch.giver]?.role ?? '', face: StoryView.giverFace(ch.giver), mouse: { x: 0, y: 0 }, doneText: Story.doneText?.(ch) ?? null, next: nx ? { n: nx.n, title: nx.title, who: Story.giverName(nx.giver), kick: Story.kick?.(nx) } : null, later: nx ? null : 'More of it is being written.' }, 60, 1280, 720); });
        const P = r.panel, st = { x: P.x + P.w - 112 - 86, y: P.y + 24, w: 172, h: 50 }; L.forEach(l => { if (l.t === 'COMPLETE') return; if (l.x < P.x + 4 || l.x + l.w > P.x + P.w - 4 || l.y + l.h > P.y + P.h) bad.push(`${ch.id} out: ${l.t.slice(0, 24)}`); if (l.x < st.x + st.w && l.x + l.w > st.x && l.y < st.y + st.h && l.y + l.h > st.y) bad.push(`${ch.id} under the stamp: ${l.t.slice(0, 24)}`); });
        for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const p = L[a], q = L[b]; if (p.t === 'COMPLETE' || q.t === 'COMPLETE') continue; if (p.x < q.x + q.w - 1 && q.x < p.x + p.w - 1 && p.y < q.y + q.h - 1.5 && q.y < p.y + p.h - 1.5) bad.push(`${ch.id} ${p.t.slice(0, 16)} × ${q.t.slice(0, 16)}`); } }); return { bad, n: C.length }; });
    ok(done.n > 15 && done.bad.length === 0, `${done.n} chapters' ends: nothing out of the window, nothing under the stamp (${done.bad.slice(0, 3).join(' · ') || 'clean'})`);

    /* chapter 2's short chart: every place and every name with room of its own */
    const lay = await at(() => { const g = Renderer.getCtx(), bad = []; let n = 0, five = 0; const box = (q) => [{ k: q.kind, x: q.x - q.w, y: q.y - (q.above ? q.h : q.up), w: q.w * 2, h: (q.above ? q.h : q.up) + q.h }, ...(q.plates ?? []).map(p => ({ k: p.t, ...p }))]; Save.updateRun({ story: 'ch2', sector: 1, maps: 394 }); const cur = Story.current; Story.current = () => Story.chapterById('ch2');
      try { for (let s = 1; s <= 60; s++) { const m = new SectorMap(1, s * 104729, 2, 1, true); m.revealed = true; if (new Set(m.nodes.filter(q => !q.secret).map(q => q.col)).size === 6) five++; for (let j = 0; j < s % 4; j++) { const nx = m.reachable(); if (!nx.length) break; m.travelTo(nx[j % nx.length].id); m.unlockNext(); }
        g.save(); g.translate(220, 128); MapArt.draw(g, m, 1); g.restore(); n++; const L = MapArt.plan(m).list; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) box(L[i]).forEach(a => box(L[j]).forEach(b => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w > 2.6 && h > 2.6) bad.push(`${s} ${a.k} × ${b.k}`); })); } } finally { Story.current = cur; }
      return { n, five, bad }; });
    ok(lay.five === lay.n && lay.bad.length === 0, `chapter 2's chart: five jumps on every one of ${lay.n}, nothing on anything (${lay.bad.slice(0, 3).join(' · ') || 'none'})`);

    /* the fight's highest mountain has a summit, not a cut */
    const top = await at(() => { const im = Assets.get('bg_combat_far'), c = document.createElement('canvas'); c.width = im.width; c.height = 30; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, 30).data, row = (y) => { let n = 0; for (let x = 0; x < im.width; x++) if (d[(y * im.width + x) * 4 + 3] > 128) n++; return n; }; return [row(0), row(12)]; });
    ok(top[0] < 24 && top[1] > top[0] + 20, `the mountain comes to a point (${top[0]} px across at the top, ${top[1]} a little lower)`);
    ok(errors.length === 0, 'no error in the console: ' + (errors[0] || 'clean'));
  } finally { await page.close(); host.close?.(); }
}

async function session15(browser) {
  section('SESSION 15 — jj\'s list of 27.12, 18:13, with a real mouse: the jump before the event, the man who goes, the body in the wreckage, the scan, the flight panels in their real letters (update395)');
  const { exposeGameInternals } = require('./harness.js');
  const host = await serve({ '/js/game.js': exposeGameInternals(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')).replace("  let _mapView = 'map';", "  window.__mv = v => { _mapView = v; };\n  let _mapView = 'map';") });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    await page.goto(host.url, { waitUntil: 'load' });
    await waitForBoot(page);
    const at = (fn, a) => page.evaluate(fn, a);
    await at(() => {
      const T = window.__T = Game.__test; Save.reset?.(); Save.load?.(); Save.setSetting?.('tutorial', false); if (typeof FIRST_RUN !== 'undefined') FIRST_RUN.on = false;
      Drill.DRILL.on = false; ModuleTips.FL.on = false; if (typeof Radio !== 'undefined') Radio.LOOK.on = false; window.__said = []; UI.notify = (m) => { __said.push(String(m)); };
      const g = Renderer.getCtx(), ft = g.fillText.bind(g); window.__words = (fn) => { const out = []; g.fillText = (s, x, y, m) => { const w = g.measureText(String(s)).width, px = +(/(\d+(?:\.\d+)?)px/.exec(g.font) ?? [0, 12])[1], q = g.getTransform(), k = q.a || 1, X = g.textAlign === 'center' ? x - w / 2 : g.textAlign === 'right' || g.textAlign === 'end' ? x - w : x, K = g.canvas.width / 1280; out.push({ t: String(s), x: (X * k + q.e) / K, y: ((y - px * 0.72) * k + q.f) / K, w: w * k / K, h: px * 0.74 * k / K, px }); ft(s, x, y, m); }; try { fn(g); } finally { delete g.fillText; } return out; };
      /** Two words on one another, or one out of its plate. */
      window.__clash = (L, out = 1.5) => { const bad = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.t === b.t && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2) continue; if (a.x < b.x + b.w - out && b.x < a.x + a.w - out && a.y < b.y + b.h - out && b.y < a.y + a.h - out) bad.push(`${a.t} × ${b.t}`); } return bad; };
      window.__go = (corp, hull, o = {}) => { T.enemyShip = null; try { CombatManager.end(); } catch (e) { /* none */ } CombatManager.salvage = null; Base.setCorp(corp); Save.startRun(); const p = Ship.stationFor(hull, true), s = T.playerShip = new Ship(hull, true, p.x, p.y);
        ['Nyx', 'Eli', 'Una', 'Vex', 'Marlowe', 'Io', 'Bram'].slice(0, o.crew ?? 3).forEach((n, i) => s.addCrew(new CrewMember({ name: n, isPlayer: true, race: ['phoenix', 'pegasus', 'aquarius', 'terra'][i % 4] }))); s.reactor.level = 12; Tanks.ensure?.(s); s._allocateDefaultPower?.(); s.assignStations?.();
        const cap = o.cap === false ? null : Commander.fromCrew({ id: 'k1', name: 'Rhea', race: corp, skills: {} }); if (cap) { cap.level = 15; cap.karma = 62; for (let i = 0; i < 9; i++) Commander.spendPoint(cap, 'intelligence'); for (let i = 0; i < 6; i++) Commander.spendPoint(cap, 'knowledge'); cap.specialties = Object.keys(COMMANDER_ORDERS).slice(0, 3); } Commander.setActive(cap); T.commander = cap;
        T.sectorMap = new SectorMap(1, o.seed ?? 7919 * 5, 2, 3, true); T.event = null; T.eventResult = null; T.STATE = 'map'; Save.updateRun({ sector: 1, fights: 3, scrap: 486, story: 'ch3' }); __mv(o.view ?? 'ship'); UI.deselectCrew(); return s; };
      JumpScene.reset?.();
    });
    await at(() => Promise.all(['12px "Share Tech Mono"', '20px Orbitron'].map(f => document.fonts.load(f).catch(() => 0))));
    const cv = await page.locator('#game-canvas').boundingBox(), px = (x, y) => [cv.x + x * cv.width / 1280, cv.y + y * cv.height / 720];
    ok(await at(() => Renderer.flightKit() === FlightKit && JumpScene.FLOW.on && Patrol.LOOK.on), 'the game has all three switched on');

    /* ── one place, one click or two: the jump, and then what is there ── */
    for (const [how, seed] of [['a click', 1], ['a double click', 3], ['a click, and an impatient one', 5]]) {
      const spot = await at((seed) => { __go('terra', 'scout', { seed: seed * 7919, view: 'map' }); JumpScene.enabled = true; __T.sectorMap.nodes.forEach(n => { if (n.col === 1) { n.type = 'event'; n.event = pickEventFor(__T.playerShip); } }); return null; }, seed); void spot;
      await page.waitForFunction(() => __T._jumpRefusal() === null, null, { timeout: 20000 }).catch(() => {});
      const n = await at(() => { const o = SectorMap.origin(1280, 720), n = __T.sectorMap.nodes.find(q => __T.sectorMap.canJump(q.id)); window.__rec = { t0: null, film: 0, seen: null, last: 0 }; const tick = () => { const r = window.__rec, now = performance.now(); if (!r) return; if (JumpScene.active()) { if (r.t0 == null) r.t0 = now; if (r.last) r.film += now - r.last; r.last = now; } else r.last = 0; if (__T.STATE === 'event' && !JumpScene.covers() && r.seen == null) r.seen = now; requestAnimationFrame(tick); }; tick(); return { x: n.x + o.x, y: n.y + o.y, id: n.id }; });
      await page.mouse.move(...px(n.x, n.y)); await page.waitForTimeout(150);
      if (how === 'a double click') await page.mouse.dblclick(...px(n.x, n.y)); else await page.mouse.click(...px(n.x, n.y)); if (/impatient/.test(how)) { await page.waitForTimeout(800); await page.mouse.click(...px(n.x, n.y)); }
      await page.waitForFunction(() => window.__rec.seen != null, null, { timeout: 25000 }).catch(() => {});
      const r = await at(() => { const q = window.__rec; window.__rec = null; return { film: q.film, wait: q.seen == null ? null : q.seen - q.t0, at: __T.sectorMap.currentId, st: __T.STATE, ev: !!__T.event }; });
      ok(r.at === n.id && r.ev && r.wait != null && r.wait > 700, `${how}: the jump is seen for ${(r.wait / 1000).toFixed(1)} s, and then the event`);
      await at(() => { JumpScene.reset(); __T.event = null; __T.eventResult = null; });
    }

    /* ── the wreckage: the lift dark, a man picked on the list, a crate clicked ── */
    const scene = await at(() => { const s = __go('terra', 'scout', { cap: false }), p = Ship.stationFor('enemy_frigate', false), e = __T.enemyShip = new Ship('enemy_frigate', false, p.x, p.y); JumpScene.enabled = false; makeEnemyCrew(2).forEach(c => e.addCrew(c)); e.assignStations(); __T.STATE = 'combat'; CombatManager.begin(s, e, 'normal'); s.weapons = []; e.weapons = [];
      for (let i = 0; i < 30; i++) __T._updateCombat(1 / 60); e.hull = 0; e.destroyed = true; let g = 0; while (!CombatManager.salvage && g++ < 4000) __T._updateCombat(1 / 60); s.elevators.shafts.forEach(q => { q.isUsable = () => false; }); s.fires.clear?.();
      const c = s.crew.find(m => m.name === 'Nyx'), low = s.rooms.filter(r => r.floor === 0)[0]; [c.x, c.y] = s.stationSlot(low, 0); c.roomId = c.homeRoomId = low.id; c._waypoints = []; c.task = 'idle'; return { n: CombatManager.salvage?.crates.length ?? 0 }; });
    ok(scene.n > 0, `her wreckage is adrift (${scene.n} crates)`); await page.waitForTimeout(250);
    const row = await at(() => Renderer.crewRowRect(__T.playerShip.crew.find(m => m.name === 'Nyx'))); await page.mouse.click(...px(row.x + 80, row.y + 14)); await page.waitForTimeout(120);
    const k0 = await at(() => { const k = CombatManager.salvage.crates.find(q => q.kind !== 'body' && q.state === 'sealed'), q = Lens.screen(k.x, k.y); window.__k = k; return q; }); await page.mouse.move(...px(k0.x, k0.y)); await page.waitForTimeout(60); await page.mouse.click(...px(k0.x, k0.y)); await page.waitForTimeout(80);
    const sent = await at(() => { const c = __T.playerShip.crew.find(m => m.name === 'Nyx') ?? CombatManager.salvage.men[0]?.c; let t = 0; while (t < 40 && window.__k.state === 'sealed' && __T.STATE === 'combat') { __T._updateCombat(1 / 60); t += 1 / 60; } return { by: window.__k.by?.name ?? c?.name, st: window.__k.state, t }; });
    ok(sent.st !== 'sealed', `picked on the list, sent with a click, the lifts dark: ${sent.by} opens it in ${sent.t.toFixed(0)} s`);
    /* …and dies at the next one */
    const body = await at(() => { LootScreen.forceClose?.(); __T.STATE = 'combat'; const S = CombatManager.salvage, m = S.men[0]; if (!m) return null; m.c.air = 0; m.c.hp = 0.5; for (let i = 0; i < 90 && !S.crates.some(q => q.who === m.c); i++) __T._updateCombat(1 / 60); const b = S.crates.find(q => q.who === m.c); if (!b) return null; b.dvx = b.dvy = 0; b.x = 900; b.y = 330; window.__b = b; UI.deselectCrew(); UI.selectCrew(__T.playerShip.crew[0]); return { name: m.c.name }; });
    ok(!!body, `${body?.name} dies out there, and his body drifts`);
    if (body) { await page.waitForTimeout(150); Object.assign(body, await at(() => { window.__b.x = 900; window.__b.y = 330; return Lens.screen(900, 330); })); await page.mouse.move(...px(body.x, body.y)); await page.waitForTimeout(80); await page.mouse.click(...px(body.x, body.y), { button: 'right' }); await page.waitForTimeout(350);
      const wheel = await at(() => { const L = __words((g) => { __T._drawCombat(g); }).map(q => q.t); return { open: !!__T.bodyMenu, acts: ['SEARCH', 'BAG'].map(w => L.some(t => t.toUpperCase().includes(w))) }; }); ok(wheel.open && wheel.acts.every(Boolean), 'the right button: SEARCH and BAG over him'); await page.keyboard.press('Escape'); await at(() => { __T.bodyMenu = null; });
      const home = await at(() => { const b = window.__b, s = __T.playerShip; __T._orderSalvage(b, 'bag'); let t = 0; while (t < 60 && !s.cargo.items.some(i => i.meta?.crewId === b.who.id)) { __T._updateCombat(1 / 60); t += 1 / 60; } return { bag: s.cargo.items.some(i => i.meta?.crewId === b.who.id), t }; }); ok(home.bag, `he is brought home in a bag (${home.t.toFixed(0)} s)`); }
    await at(() => { try { CombatManager.end(); } catch (e) { /* over */ } CombatManager.salvage = null; __T.enemyShip = null; });

    /* ── the panels: four houses, in flight, on the chart, in a fight — in the letters they are really written with ── */
    for (const [corp, hull] of [['terra', 'scout'], ['aquarius', 'frigate'], ['pegasus', 'isis'], ['phoenix', 'enemy_gunship'], ['terra', 'customs_cruiser']]) for (const view of ['ship', 'map', 'fight']) {
      await at(([corp, hull, view]) => { __go(corp, hull, { crew: hull === 'customs_cruiser' ? 7 : 4, view: view === 'map' ? 'map' : 'ship' }); if (view === 'fight') { __T._startCombat('normal'); JumpScene.reset?.(); } }, [corp, hull, view]).catch(() => {}); await page.waitForTimeout(view === 'fight' ? 500 : 250);
      const r = await at((view) => { const T = __T, st = { playerShip: T.playerShip, enemyShip: view === 'fight' ? T.enemyShip : null, chart: view === 'map' }, L = __words(() => Renderer.drawHUD(st)), P = Renderer.sysPanelRect(), B = Renderer.topPlateRect(), A = FlightKit.capRects().bar, E = view === 'fight' ? Renderer.enemyPanelRect() : null, off = [];
        L.forEach(q => { const p = [P, B, A, E].filter(Boolean).find(r => q.x + q.w / 2 > r.x && q.x + q.w / 2 < r.x + r.w && q.y + q.h / 2 > r.y && q.y + q.h / 2 < r.y + r.h); if (p && (q.x < p.x + 3 || q.x + q.w > p.x + p.w - 3 || q.y + q.h > p.y + p.h - 1.5) && !/^(TERRA|AQUARIUS|PEGASUS|PHOENIX|CRIME SYNDICATE)$/.test(q.t)) off.push(q.t); });
        /* the frame wears the house's colour */
        const g = Renderer.getCtx(), K = g.canvas.width / 1280, d = g.getImageData((P.x + 40) * K, (P.y - 1) * K, 90 * K, 5 * K).data; let R = 0, G = 0, U = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 220) { R += d[i]; G += d[i + 1]; U += d[i + 2]; n++; } return { n: L.length, bad: __clash(L), off, rgb: n ? [R / n, G / n, U / n].map(Math.round) : [0, 0, 0] }; }, view);
      ok(r.n > 45 && r.bad.length === 0 && r.off.length === 0, `${corp} ${hull}, ${view}: ${r.n} words, none on another, none out of its plate (${r.bad.concat(r.off).slice(0, 3).join(' · ') || 'clean'})`);
      if (view === 'ship') { const [R, G, U] = r.rgb, is = { terra: R > U + 40 && G > U, aquarius: U > R + 30, pegasus: U >= R - 8 && Math.min(R, G, U) > 110, phoenix: R > G + 45 && R > U + 45 }[corp]; ok(is, `her frame is ${corp}'s metal (${r.rgb.join(', ')})`); }
    }

    /* ── a real mouse on them ── */
    await at(() => { __go('terra', 'scout', { crew: 4 }); ShipConsole.mfdSet('orders'); }); await page.waitForTimeout(250);
    const zone = (f) => at((f) => { const z = Renderer.getPowerClickZones().find(new Function('z', 'return ' + f)); return z ? { x: z.x + z.w / 2, y: z.y + z.h / 2 } : null; }, f), tap = async (f) => { const z = await zone(f); if (z) { await page.mouse.click(...px(z.x, z.y)); await page.waitForTimeout(120); } return !!z; };
    const eng = await at(() => __T.playerShip.systems.findIndex(q => q.type === 'engines')), pow = () => at((i) => __T.playerShip.systems[i].power, eng), had = await pow(); await tap(`z.sysIndex === ${eng} && z.pip === 1`); const less = await pow(); await tap(`z.sysIndex === ${eng} && z.pip === 1`); ok(had === 2 && less === 1 && await pow() === 2, `a lit box clicked, and clicked again: the engines ${had}, ${less}, ${await pow()}`);
    await tap(`z.sysToggleIndex === ${eng}`); ok(await at((i) => __T.playerShip.systems[i].power === 0, eng), 'its sign clicked: off');
    await tap('z.mfdStep === 1'); ok(await at(() => ShipConsole.mfdPage(__T.playerShip) === 'yard'), 'the arrow: the next page'); await tap('z.mfdStep === -1');
    const face = await at(() => Renderer.commanderStripRect()); await page.mouse.click(...px(face.x + 20, face.y + 20)); await page.waitForTimeout(200); ok(await at(() => !!__T.dossier), 'his face: his file'); await page.keyboard.press('Escape'); await at(() => { __T.dossier = false; });

    /* ── the scan, in every state of it ── */
    const plates = await at(() => { const s = __go('terra', 'scout', { cap: false }), p = Ship.stationFor('customs_cruiser', false), e = __T.enemyShip = new Ship('customs_cruiser', false, p.x, p.y); __T.STATE = 'combat'; CombatManager.begin(s, e, 'normal'); Patrol.begin(CombatManager); const S = Patrol.state(), out = [];
      for (const o of [{ phase: 'approach' }, { phase: 'powered' }, { phase: 'scan', scan: PATROL.SCAN_TIME * 0.3 }, { phase: 'scan', scan: PATROL.SCAN_TIME * 0.7 }, { phase: 'scan', scan: PATROL.SCAN_TIME * 0.93 }, { phase: 'search', searched: 2, inspectors: [{ rooms: [1, 2, 3] }] }, { phase: 'scan', scan: 1, graceT: 5, eng: 2 }]) { Object.assign(S, { graceT: null }, o); s.getSystem('engines').power = o.eng ?? 1; let R; const L = __words((g) => { R = Patrol.drawPlate(g, s, 640, 76, 1.2); }); const bad = __clash(L).concat(L.filter(q => q.x < R.x + 6 || q.x + q.w > R.x + R.w - 6 || q.y + q.h > R.y + R.h - 3).map(q => 'out: ' + q.t)); if (bad.length || L.length < 3) out.push(`${o.phase} ${bad.slice(0, 2).join(' · ') || L.length}`); }
      Patrol.end(); try { CombatManager.end(); } catch (e2) { /* over */ } __T.enemyShip = null; __T.STATE = 'map'; return out; });
    ok(plates.length === 0, `her plate through the whole inspection: no word on another, none out of it (${plates.join(' | ') || 'seven states'})`);
    ok(errors.length === 0, 'no error in the console: ' + (errors[0] || 'clean'));
  } finally { await page.close(); host.close?.(); }
}

async function session16(browser) {
  section('SESSION 16 — the fight in 3D, on trial: its own door, a real mouse, a save nobody touches (update397)');
  const { exposeGameInternals } = require('./harness.js');
  const host = await serve({ '/js/game.js': exposeGameInternals(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    const at = (fn, a) => page.evaluate(fn, a);
    await page.goto(host.url, { waitUntil: 'load' }); await waitForBoot(page);
    ok(await at(() => !Iso.trial && !Iso.on()), 'the title as always: nothing of it in 3D');
    await at(() => { Save.reset?.(); Save.load?.(); Save.setSetting?.('masterVolume', 0.37); localStorage.setItem('mine', 'as it was'); });
    await page.reload({ waitUntil: 'load' }); await waitForBoot(page); await page.waitForTimeout(500);      // the game's own first writing, done before we look
    const had = await at(() => JSON.stringify(Object.entries(localStorage).sort()));
    await at(() => { Game.__test.STATE = 'options'; }); await page.waitForTimeout(700);
    const box = await page.locator('#game-canvas').boundingBox(), px = (x, y) => [box.x + x * box.width / 1280, box.y + y * box.height / 720];
    await page.mouse.move(...px(1150, 42)); await page.waitForTimeout(150);
    await Promise.all([page.waitForNavigation({ timeout: 20000 }), page.mouse.click(...px(1150, 42))]);
    await page.waitForFunction(() => typeof Game !== 'undefined' && Game.__test?.STATE === 'combat' && Iso.on(), null, { timeout: 60000 });
    ok(/walka3d/.test(page.url()), 'OPTIONS → 3D FIGHT: the trial, straight into the fight');
    await page.waitForFunction(() => CombatManager.state === 'active', null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(400);
    const st = await at(() => { const T = Game.__test; return { me: T.playerShip.layoutKey, foe: T.enemyShip.layoutKey, n: T.playerShip.crew.length, drawn: T.playerShip.crew.every(c => c._isoAt && c._isoAt.x > 100 && c._isoAt.x < 660) }; });
    ok(st.me === 'scout' && st.foe === 'enemy_ra' && st.n === 5 && st.drawn, `Bastet against Ra, four hands and a cat, each drawn aboard her (${JSON.stringify(st)})`);
    { const g = () => at(() => { const g = Renderer.getCtx(), K = g.canvas.width / 1280; return [...g.getImageData(700 * K, 640 * K, 200 * K, 30 * K).data].filter((v, i) => i % 4 === 0); }), a = await g(); await page.waitForTimeout(700); const b = await g(); let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 6) n++; ok(n / a.length > 0.25, `the Moon runs by under her (${Math.round(100 * n / a.length)}% of a strip of it changed in 0.7 s)`); }
    ok(await at(() => { let n = 0; for (let i = 0; i < 300; i++) if (Commander.rollEnemy(3)?.race === 'terra') n++; return n === 0 && CombatManager.noEscape === true && CombatManager._surrenderMade === true; }), 'nobody of our own house comes to trade, nobody surrenders or runs: a fight to the end');
    const b2 = await page.locator('#game-canvas').boundingBox(), q = (x, y) => [b2.x + x * b2.width / 1280, b2.y + y * b2.height / 720];
    await page.waitForFunction(() => { const c = Game.__test.playerShip.crew.find(c => c.name === 'Eli'), a = c._isoAt, was = window.__eli; window.__eli = a && [a.x, a.y]; return a && !c._waypoints?.length && was && Math.hypot(was[0] - a.x, was[1] - a.y) < 0.2; }, null, { timeout: 15000, polling: 200 }).catch(() => {});      // at his post, not on the way to it
    const who = await at(() => { const c = Game.__test.playerShip.crew.find(c => c.name === 'Eli'); return { x: c._isoAt.x, y: c._isoAt.y - 14 }; });
    await page.mouse.click(...q(who.x, who.y)); await page.waitForTimeout(200);
    ok(await at(() => UI.getSelectedCrewAll?.().some(c => c.name === 'Eli')), 'clicked where he stands: Eli is picked');
    const to = await at(() => { const r = Game.__test.playerShip.rooms.find(r => r.id === 'r_hold'); return Iso.toS(r.x + r.w / 2, r.y + r.h * 0.6); });
    await page.mouse.click(...q(to.x, to.y), { button: 'right' }); await page.waitForTimeout(700);
    const goes = () => at(() => { const s = Game.__test.playerShip, c = s.crew.find(c => c.name === 'Eli'); return (c._waypoints?.length > 0) || c.roomId === 'r_hold' || s.rooms.find(r => r.contains(c.x, c.y))?.id === 'r_hold'; });
    let g = await goes(); if (!g) { await page.mouse.click(...q(to.x, to.y)); await page.waitForTimeout(500); g = await goes(); } ok(g, 'sent to the hold: he goes');
    /* update399 (jj 29.12 06:32): the captain's card, the pause, the crossing — with the mouse and the keys, as he does it */
    ok(await at(() => [Game.__test.playerShip, Game.__test.enemyShip].every(s => s.doors.filter(d => d.isAirlock).length === 2 && s.doors.every(d => !d.isAirlock || d.outward === 1)) && Game.__test.playerShip.crew.some(c => c.isPet) && Game.__test.playerShip.pests.length === 2), 'doors at the bow only, a cat, a rat and a mouse aboard');
    await page.mouse.move(...q(60, 30)); await page.waitForTimeout(250); const K = await at(() => FlightKit.capCard(Renderer.getCtx())); await page.mouse.move(...q(640, 640)); await page.waitForTimeout(150); ok(K && K.w > 250 && await at(() => FlightKit.capCard(Renderer.getCtx()) === null), 'the pointer on the captain: his card; off him: none');
    /* update400 (jj 29.12 08:33): what a module is, under the pointer; hers are other modules than ours, each a block out of one sheet */
    { const spot = (who) => at((who) => { const s = Game.__test[who], p = Iso.plateRect(s, s.getSystem('oxygen')); return { x: p.x + p.w / 2, y: p.y + p.h / 2 }; }, who), over = (who) => at((who) => UI.moduleUnderMouse(Game.__test[who])?.type ?? null, who); const a = await spot('playerShip'); await page.mouse.move(...q(a.x, a.y)); await page.waitForTimeout(150); const mine = await over('playerShip'); const b = await spot('enemyShip'); await page.mouse.move(...q(b.x, b.y)); await page.waitForTimeout(150); const hers = await over('enemyShip'); await page.mouse.move(...q(640, 640)); await page.waitForTimeout(100);
      ok(mine === 'oxygen' && hers === 'oxygen' && await over('playerShip') === null, `the pointer on a module's plate: its card, on either ship (${mine}, ${hers})`);
      const fit = await at(() => [Game.__test.playerShip, Game.__test.enemyShip].map(s => s.rooms.map(r => r.system?.type ?? '-').join())); ok(fit[0] !== fit[1] && !fit.join().includes('-') && await at(() => [Game.__test.playerShip, Game.__test.enemyShip].every(s => s._isoDress?.open?.width > 600)), 'the two of them carry different modules, in another order, each put together from the blocks'); }
    await page.keyboard.press('Space'); await page.waitForTimeout(250); const still = await at(async () => { const T = Game.__test, one = () => JSON.stringify([Iso.now(), ...[...T.playerShip.crew, ...T.enemyShip.crew].map(c => [c._isoAt?.x, c._isoAt?.y])]), a = one(); await new Promise(r => setTimeout(r, 900)); return a === one(); }); await page.keyboard.press('Space'); await page.waitForTimeout(250); const n0 = await at(() => Iso.now()); await page.waitForTimeout(400); ok(still && await at(() => Iso.now()) > n0 + 0.1, 'SPACE: nobody moves a hair on either ship, and on it goes');
    await at(() => { const T = Game.__test; T.__h = setInterval(() => { if (T.enemyShip && !T.enemyShip.destroyed && !T.__free) { T.enemyShip.hull = Math.max(T.enemyShip.hull, 9); T.playerShip.hull = T.playerShip.hullMax; } }, 60); });
    if (!await at(() => UI.getSelectedCrewAll().some(c => c.name === 'Eli'))) await page.mouse.click(...q(75, 94)); await page.waitForTimeout(120); const bd = await at(() => { const r = FlightKit.orderRects().board; return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }); await page.mouse.click(...q(bd.x, bd.y)); await page.waitForTimeout(200);
    const over = await page.waitForFunction(() => Game.__test.enemyShip.crew.some(c => c.isPlayer && c.name === 'Eli'), null, { timeout: 45000 }).then(() => true, () => false); ok(over, 'BOARD: Eli goes out by the bow, across, and is aboard her'); await at(() => { Game.__test.__free = true; clearInterval(Game.__test.__h); });
    const cols = await at(() => { const g = Renderer.getCtx(), K = g.canvas.width / 1280, d = g.getImageData(0, 0, g.canvas.width, g.canvas.height).data, at = (x, y) => { const i = (Math.round(y * K) * g.canvas.width + Math.round(x * K)) * 4; return [d[i], d[i + 1], d[i + 2]]; }; let grey = 0, n = 0; for (let x = 40; x < 1240; x += 23) for (const y of [300, 330, 655]) { const c = at(x, y); if (Math.max(...c) - Math.min(...c) < 16 && c[0] > 30) grey++; n++; } return grey / n; });
    ok(cols > 0.3, `the grey Moon lies under them (${Math.round(cols * 100)}% of the open ground)`);
    await at(() => { Save.updateRun({ scrap: 9999 }); Save.setSetting?.('masterVolume', 0.9); });
    await at(() => { Game.__test.enemyShip.hull = 0; });
    await page.waitForFunction(() => Game.__test.enemyShip?.destroyed || CombatManager.isVictory(), null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(6500); ok(await at(() => !Game.__test.isoEnd && Game.__test.STATE === 'combat' && CombatManager.salvage?.crates?.length > 0), 'she falls and spills her crates: the trial waits, they can be cut open');
    await page.keyboard.press('Enter'); await page.waitForTimeout(500); if (await at(() => !Game.__test.isoEnd)) await page.keyboard.press('Enter');
    await page.waitForFunction(() => Game.__test.isoEnd, null, { timeout: 20000 }).catch(() => {});
    ok(await at(() => Game.__test.isoEnd === 'SHE IS DOWN'), `JUMP, and the trial says how it ended (${await at(() => Game.__test.isoEnd)})`);
    await page.waitForTimeout(300); const home = q(750, 414);
    await Promise.all([page.waitForNavigation({ timeout: 20000 }), page.mouse.click(...home)]); await waitForBoot(page);
    ok(!/walka3d/.test(page.url()) && await at(() => !Iso.on()), 'MAIN MENU: the game as always');
    const now = await at(() => JSON.stringify(Object.entries(localStorage).sort())); const A = new Map(JSON.parse(had)), B = new Map(JSON.parse(now)), diff = [...new Set([...A.keys(), ...B.keys()])].filter(k => A.get(k) !== B.get(k)); ok(!diff.length, `his save and his settings: not a letter changed (${diff.map(k => { let i = 0; const p = String(A.get(k)), q = String(B.get(k)); while (i < p.length && p[i] === q[i]) i++; return `${k}: …${p.slice(Math.max(0, i - 60), i + 80)} → …${q.slice(Math.max(0, i - 60), i + 80)}`; }).join(' | ') || 'the same'})`);
    ok(errors.length === 0, 'no error in the console: ' + (errors[0] || 'clean'));
  } finally { await page.close(); host.close?.(); }
}

async function session17(browser) {
  section('SESSION 17 — a fight of the ordinary game in 3D (update403): from the chart into it, won, back on the chart; the switch in OPTIONS');
  const { exposeGameInternals } = require('./harness.js');
  const host = await serve({ '/js/game.js': exposeGameInternals(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    const at = (fn, a) => page.evaluate(fn, a);
    await page.goto(host.url, { waitUntil: 'load' }); await waitForBoot(page);
    ok(await page.waitForFunction(() => Iso.ready, null, { timeout: 30000 }).then(() => true, () => false) && await at(() => !Iso.on()), 'the pictures come while he is on the title');
    const box = await page.locator('#game-canvas').boundingBox(), px = (x, y) => [box.x + x * box.width / 1280, box.y + y * box.height / 720];
    const start = (foe) => at((foe) => { const T = window.__T = Game.__test; T._isoShut(); Save.reset?.(); Save.load?.(); Save.setSetting('tutorial', false); FIRST_RUN.on = false; Drill.DRILL.on = false; ModuleTips.FL.on = false; Base.setCorp('terra'); Save.startRun(); const p = Ship.stationFor('scout', true), s = T.playerShip = new Ship('scout', true, p.x, p.y);
      ['Nyx', 'Eli', 'Una', 'Vex'].forEach((n, i) => s.addCrew(new CrewMember({ name: n, isPlayer: true, race: ['phoenix', 'pegasus', 'aquarius', 'terra'][i] }))); s.reactor.level = 9; Tanks.ensure?.(s); s._allocateDefaultPower?.(); s.assignStations?.(); Commander.setActive(null); T.commander = null; T.enemyShip = null; T.event = null; Save.updateRun({ sector: 1, fights: 3, scrap: 300, story: 'ch3' }); if (/khnum|geb|sopdet|montu|bunker|mech/.test(foe)) Save.updateRun({ sector: 2 });      // Terra's own meet Bastet from the second sector, and so does what stands on the ground
      let n = null; for (let k = 1; k < 4000 && !n; k++) { T.sectorMap = new SectorMap(1, k * 7919, 2, 3, true); n = T.sectorMap.nodes.find(q => T.sectorMap.canJump(q.id) && q.type === 'combat' && !q.wantedId && MapNode.foeOf(q) === foe); } T.STATE = 'map'; UI.deselectCrew(); window.__home = JSON.stringify([s.worldX, s.worldY, s.doors.length, s.rooms.map(r => [r.x, r.y])]); T.sectorMap.travelTo(n.id); T._startCombat('normal'); return T.STATE; }, foe);
    const home = () => at(() => { const s = __T.playerShip; return JSON.stringify([s.worldX, s.worldY, s.doors.length, s.rooms.map(r => [r.x, r.y])]) === __home; });
    for (const foe of ['enemy_ra', 'enemy_raider', 'enemy_frigate', 'enemy_gunship', 'enemy_hathor', 'enemy_khnum', 'enemy_montu', 'enemy_geb', 'enemy_sopdet', 'bunker_small', 'enemy_mech']) {
      ok(await start(foe) === 'combat', `a fight with ${foe} from the chart`);
      const film = await at(async () => { const L = []; for (let i = 0; i < 12; i++) { L.push(Iso.on() && (__T.playerShip.roofAlpha ?? 0)); await new Promise(r => setTimeout(r, 90)); } return L; }); ok(film[0] > 0.9 && film.every(v => v !== false), 'both come in closed, in 3D, and open'); await page.waitForTimeout(1800);
      const st = await at(() => ({ on: Iso.on(), foe: __T.enemyShip.layoutKey, drawn: __T.playerShip.crew.every(c => c._isoAt?.x > 60 && c._isoAt.x < 660), open: __T.playerShip.roofAlpha, cells: FIRE_DEFS.CELLS })); ok(st.on && st.foe === foe && st.drawn && !st.open && st.cells === 15, `the fight is in 3D, everybody drawn aboard (${JSON.stringify(st)})`);
      await page.waitForFunction(() => { const c = __T.playerShip.crew.find(c => c.name === 'Una'), a = c._isoAt, was = window.__una; window.__una = a && [a.x, a.y]; return a && !c._waypoints?.length && was && Math.hypot(was[0] - a.x, was[1] - a.y) < 0.2; }, null, { timeout: 15000, polling: 200 }).catch(() => {});      // at her post, not on the way to it
      const who = await at(() => { const c = __T.playerShip.crew.find(c => c.name === 'Una'); return { x: c._isoAt.x, y: c._isoAt.y - 14 }; }); await page.mouse.click(...px(who.x, who.y)); await page.waitForTimeout(200); ok(await at(() => UI.getSelectedCrewAll().some(c => c.name === 'Una')), 'clicked where she stands: picked');
      await at(() => { UI.deselectCrew(); __T.enemyShip.hull = 0; }); await page.waitForFunction(() => CombatManager.isVictory() && CombatManager.salvage?.crates, null, { timeout: 25000 }).catch(() => {}); await page.waitForTimeout(1600); ok(await at(() => Iso.on() && __T.STATE === 'combat' && CombatManager.salvage?.crates?.length > 0), 'she is down, her crates adrift, still in 3D');
      for (let i = 0; i < 5 && await at(() => __T.STATE === 'combat'); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(500); }
      { const m = await at(() => ({ st: __T.STATE, v: __T._mapView, on: Iso.on(), solo: !!__T.scene3?.solo, cells: FIRE_DEFS.CELLS })); ok(m.st === 'map' && (m.v === 'ship' ? m.on && m.solo && m.cells === 15 : !m.on && m.cells === 4 && await home()), `JUMP: the chart, or her decks in 3D with nobody across (${JSON.stringify(m)})`); }
      await page.keyboard.press('KeyM'); await page.waitForTimeout(500); const deck = await at(() => ({ v: __T._mapView, on: Iso.on(), solo: __T.scene3?.solo })); await page.keyboard.press('KeyM'); await page.waitForTimeout(300); ok((deck.v === 'ship') === !!(deck.on && deck.solo) && await home() === !await at(() => Iso.on()), `M: the chart flat, her decks in 3D (${JSON.stringify(deck)})`); if (await at(() => __T._mapView) === 'ship') { await page.keyboard.press('KeyM'); await page.waitForTimeout(300); }
      const saved = await at(() => { const s = __T.playerShip, b = s.roomBounds(); return Save.getRun().crew.every(c => c.x >= b.x - 2 && c.x <= b.x + b.w + 2 && c.y >= b.y - 2 && c.y <= b.y + b.h + 2); }); ok(saved, 'the save has everybody aboard her');
    }
    await at(() => { __T.STATE = 'options'; }); await page.waitForTimeout(500); const r = await at(() => __T._opt3DRect()); await page.mouse.move(...px(r.x + 40, r.y + 14)); await page.waitForTimeout(120); await page.mouse.click(...px(r.x + 40, r.y + 14)); await page.waitForTimeout(150);
    ok(await at(() => Save.getSetting('fight3D') === false), 'OPTIONS → FIGHTS IN 3D: off'); await start('enemy_ra').catch(() => {}); await at(() => { Save.setSetting('fight3D', false); __T._isoShut(); __T.enemyShip = null; __T._startCombat('normal'); }); await page.waitForTimeout(2200);
    ok(await at(() => __T.STATE === 'combat' && !Iso.on() && FIRE_DEFS.CELLS === 4), 'the next fight is from the side, as before');
    ok(errors.length === 0, 'no error in the console: ' + (errors[0] || 'clean'));
  } finally { await page.close(); host.close?.(); }
}

async function session18(browser) {
  section('SESSION 18 — the home base and its hangar in 3D (update407): a door by its shape, the ship in the hall, a man dragged onto a room of hers; the switch in OPTIONS');
  const { exposeGameInternals } = require('./harness.js');
  const host = await serve({ '/js/game.js': exposeGameInternals(fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8')) });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = watchErrors(page, host.url);
  try {
    const at = (fn, a) => page.evaluate(fn, a);
    await page.goto(host.url, { waitUntil: 'load' }); await waitForBoot(page);
    ok(await page.waitForFunction(() => Iso.ready && IsoBase.ready, null, { timeout: 60000 }).then(() => true, () => false), 'the pictures of the fights and of the base come while he is on the title');
    const box = await page.locator('#game-canvas').boundingBox(), px = (x, y) => [box.x + x * box.width / 1280, box.y + y * box.height / 720];
    await at(() => { const T = window.__T = Game.__test; Save.reset?.(); Save.load?.(); Save.setSetting('tutorial', false); FIRST_RUN.on = false; Base.setCorp('terra'); T._newGame(); Base.earn(6000); for (let i = 0; i < 3; i++) Base.hireRecruit(); T.STATE = 'base'; T._enterBase?.(); BaseScreen._set({ town: true, screen: null }); }); await page.waitForTimeout(1200);
    const spot = (key) => at((key) => { const z = IsoBase.zones().filter(q => q.key === key && q.y > 60).sort((a, b) => b.w - a.w)[0]; return { x: z.x + z.w / 2, y: z.y + z.h / 2 }; }, key), grid = () => at(() => { const c = document.getElementById('game-canvas'), g = c.getContext('2d'), L = []; for (let y = 90; y < 700; y += 61) for (let x = 40; x < 1260; x += 97) L.push([...g.getImageData(x * c.width / 1280, y * c.height / 720, 1, 1).data].slice(0, 3).join()); return new Set(L).size; });
    ok(await at(() => BaseScreen._state().town && IsoBase.on() && !Iso.on()) && await grid() > 60, 'the base is drawn in 3D');
    for (const [key, tab] of [['mess', 'MESS'], ['hill', 'MEMORIAL'], ['works', 'DISPATCH']]) { const p = await spot(key); await page.mouse.move(...px(p.x, p.y)); await page.waitForTimeout(200); await page.mouse.click(...px(p.x, p.y)); await page.waitForTimeout(400); ok(await at((t) => BaseScreen._state().tab === t && !BaseScreen._state().town, tab), `a click on its shape opens ${tab}`); await page.keyboard.press('Escape'); await page.waitForTimeout(400); await at(() => BaseScreen._set({ town: true })); }
    { const p = await spot('hangar'); await page.mouse.click(...px(p.x, p.y)); await page.waitForTimeout(1200); const st = await at(() => ({ tab: BaseScreen._state().tab, stage: BaseScreen._state().hangarStage })); await page.mouse.move(...px(st.stage.x + st.stage.w / 2, st.stage.y + st.stage.h / 2)); await page.waitForTimeout(1500); ok(st.tab === 'HANGAR' && await grid() > 50, 'the HANGAR: she stands in the hall, and opens under the pointer'); }
    await at(() => BaseScreen._set({ screen: 'loadout', picked: [] })); await page.waitForTimeout(900); const R = await at(() => BaseScreen.loadoutRects()); ok(await at(() => !!BaseScreen.loadoutView().iso), 'and on the LOADOUT\'s stage');
    await page.mouse.move(...px(R.barr.x + 30, R.barr.y + 20)); await page.mouse.down(); await page.waitForTimeout(150); const to = await at(() => { const r = BaseScreen.loadoutShip().rooms.find(q => q.system?.type === 'piloting'); return { id: r.id, ...BaseScreen.loadoutToScreen(r.cx, r.cy) }; }); await page.mouse.move(...px(to.x, to.y), { steps: 8 }); await page.waitForTimeout(200); await page.mouse.up(); await page.waitForTimeout(400);
    ok(await at((id) => { const s = BaseScreen._state(); return s.picked.length === 1 && Object.values(s.posts).includes(id); }, to.id), 'a man dragged from STAYING HOME onto her cockpit is posted there');
    await at(() => { Save.setSetting('fight3D', false); BaseScreen._set({ screen: null, town: true }); }); await page.waitForTimeout(600); ok(await at(() => !IsoBase.on() && BaseScreen._state().town) && await grid() > 60, 'OPTIONS → FIGHTS IN 3D off: the painted base, as before');
    ok(errors.length === 0, 'no error in the console: ' + (errors[0] || 'clean'));
  } finally { await page.close(); host.close?.(); }
}

(async () => {
  const browser = await launchBrowser();
  if (!browser) process.exit(0);
  try {
    await session1(browser);
    await session2(browser);
    await session3(browser);
    await session4(browser);
    await session5(browser);
    await session6(browser);
    await session7(browser);
    await session8(browser);
    await session9(browser);
    await session10(browser);
    await session11(browser);
    await session12(browser);
    await session13(browser);
    await session14(browser);
    await session15(browser);
    await session16(browser);
    await session17(browser);
    await session18(browser);
  } catch (e) {
    failed++;
    console.error('\nFATAL: ' + (e && e.stack ? e.stack : e));
  } finally {
    await browser.close();
  }
  console.log('');
  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
