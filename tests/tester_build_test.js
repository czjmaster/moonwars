/* The testers' package (update386): builds one from a throwaway list, serves it, and knocks on its door in a real browser.
 * NODE_PATH must reach playwright, terser, acorn and clean-css. `--shots DIR` keeps pictures. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { chromium } = require('playwright'), ROOT = path.join(__dirname, '..'), B = path.join(ROOT, 'tools', 'testers', 'build.js');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) bad++; console.log((c ? '  ok   ' : '  FAIL ') + m); };
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mwt-')), L = path.join(dir, 'l.json'), O = path.join(dir, 'out');
  fs.writeFileSync(L, JSON.stringify({ expires: '2099-01-01', testers: [{ name: 'Anna Próba', code: 'ABCD-EFGH-JKMN-PQRS' }, { name: 'Gone', code: 'AAAA-BBBB-CCCC-DDDD', active: false }, { name: 'Late', code: '1111-2222-3333-4444', expires: '2020-01-01' }] }));
  execFileSync('node', [B, '--list', L, '--out', O]);
  const all = fs.readdirSync(O), raw = Buffer.concat(all.map(f => fs.readFileSync(path.join(O, f))));
  ok(all.length < 20 && all.includes('index.html') && all.every(f => f === 'index.html' || /^[0-9a-f]{12}\.bin$/.test(f)), `a handful of files, none with a telling name (${all.length})`);
  ok(!['Anna Pr', 'ABCD-EFGH', 'ABCDEFGHJKMN', 'Marcus', 'GAME_VERSION', 'drawImage', 'menu_logo', '\x89PNG\r\n', 'WEBPVP8'].some(s => raw.includes(Buffer.from(s, s[0] === '\x89' ? 'latin1' : 'utf8'))), 'no name, no code, no line of the game, no picture in the clear');
  const T = { html: 'text/html', bin: 'application/octet-stream' };
  const srv = http.createServer((q, r) => { const f = path.join(O, q.url === '/' ? 'index.html' : path.basename(q.url)); if (q.url === '/page') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(`<body style="margin:0"><iframe src="http://localhost:${srv.address().port}/" style="border:0;width:1280px;height:720px" allow="autoplay; fullscreen"></iframe>`); }
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[f.split('.').pop()] }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}/`;
  let b; try { b = await chromium.launch(); } catch (e) { b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); }
  const knock = async (code, wait) => { const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); await p.goto(U); await p.fill('#code', code); await p.click('#go'); await p.waitForFunction(wait, null, { timeout: 60000 }); return p; };
  const said = (re) => `${re}.test(document.getElementById('msg')?.textContent ?? '')`;
  let p = await knock('ABCD-EFGH-JKMN-PQRT', said('/does not open/')); ok(!(await p.$('#game-canvas')), 'a wrong code: the door stays shut'); await p.context().close();
  p = await knock('AAAA-BBBB-CCCC-DDDD', said('/does not open/')); ok(true, 'a tester taken off the list: his code opens nothing'); await p.context().close();
  p = await knock('1111-2222-3333-4444', said('/test is over/')); ok(!(await p.$('#game-canvas')), 'after his last day: the test is over'); await p.context().close();
  /* his own code, typed carelessly */
  const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), errs = [], miss = []; p = await c.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('requestfailed', r => miss.push(r.url())); p.on('response', r => r.status() >= 400 && miss.push(r.url()));
  await p.goto(U); await p.fill('#code', ' abcd efgh jkmn pqrs '); await p.keyboard.press('Enter');
  await p.waitForFunction(() => { const l = document.getElementById('loading-screen'); return document.getElementById('game-canvas') && (!l || l.classList.contains('fade-out') || getComputedStyle(l).display === 'none'); }, null, { timeout: 90000 });
  await p.waitForTimeout(2500);
  ok(await p.evaluate(() => /Anna Próba/.test(document.body.innerText)), 'let in, his name on the screen');
  ok(await p.evaluate(() => typeof Game === 'undefined'), 'the game\'s insides are not lying about in the console');
  const lit = () => p.evaluate(() => { const c = document.getElementById('game-canvas'), g = document.createElement('canvas'); g.width = 64; g.height = 36; const x = g.getContext('2d'); x.drawImage(c, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add((d[i] >> 4) + '|' + (d[i + 1] >> 4) + '|' + (d[i + 2] >> 4)); return s.size; });
  ok(await lit() > 60, 'the title is painted'); let k = 0; const shot = async () => shots && p.screenshot({ path: path.join(shots, `tb_${k++}.png`) }); await shot();
  const click = async (x, y, w = 900) => { await p.mouse.click(x, y); await p.waitForTimeout(w); await shot(); };
  await click(868, 628); await click(720, 400, 1500);
  for (const [x, y, w] of JSON.parse(process.env.TB_CLICKS ?? '[]')) await click(x, y, w);
  ok(!errs.length && !miss.length, `not an error, not a file missing (${[...errs, ...miss].slice(0, 3).join(' | ') || 'clean'})`);
  await p.reload(); await p.waitForSelector('#game-canvas', { timeout: 60000 }); ok(true, 'the second time the code is remembered');
  /* the way itch.io shows it: inside a frame of another site */
  const q = await c.newPage(); await q.goto(U.replace('localhost', '127.0.0.1') + 'page'); const f = q.frameLocator('iframe');
  await f.locator('#code').fill('ABCD-EFGH-JKMN-PQRS').catch(() => {}); await f.locator('#go').click({ timeout: 3000 }).catch(() => {}); await f.locator('#game-canvas').waitFor({ timeout: 60000 }); ok(true, 'and it opens inside another site\'s frame');
  await b.close(); srv.close(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
