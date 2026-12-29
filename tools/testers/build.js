#!/usr/bin/env node
/* THE CLOSED TEST'S PACKAGE (update386, jj 23.12: „w przeglądarce, zabezpieczone, osobne hasło dla każdego testera”).
 *
 *   node tools/testers/build.js --new 12 --list ../testers.json              a list with twelve codes, names to be filled in
 *   node tools/testers/build.js --list ../testers.json --out ../testers-out  the package: index.html and a few .bin files
 *
 * The whole game — code with names shortened and comments gone, pictures, fonts, styles — is packed and encrypted (AES-GCM)
 * with a key made for this package. Each tester's code opens a copy of that key and nothing else in the package does: no
 * code, no list, no name is in it in the clear. Take a tester out ("active": false), build again, upload: a new key, and the
 * old code opens nothing. What it cannot do: a tester with a code has the game in his browser, and can copy it from there —
 * his name is on the screen for that.
 *
 * THE LIST NEVER GOES INTO THE REPOSITORY (.gitignore). Needs `npm i terser acorn clean-css` (NODE_PATH). */
'use strict';
const fs = require('fs'), path = require('path'), C = require('crypto');
const ROOT = path.join(__dirname, '..', '..'), arg = (n, d = null) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', ROUNDS = 200000, PACK = 8 * 1024 * 1024;
const newCode = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => ABC[C.randomInt(32)]).join('')).join('-');
const norm = (s) => String(s).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
const seal = (key, buf) => { const iv = C.randomBytes(12), c = C.createCipheriv('aes-256-gcm', key, iv); return { iv: iv.toString('base64'), d: Buffer.concat([c.update(buf), c.final(), c.getAuthTag()]) }; };
const swap = (s, from, to, n = 1) => { const k = s.split(from).length - 1; if (k !== n) throw new Error(`expected ${n}× „${from}”, found ${k}`); return s.split(from).join(to); };
const TYPES = { png: 'image/png', webp: 'image/webp', json: 'application/json', woff2: 'font/woff2', mp3: 'audio/mpeg' };

async function main() {
  const listFile = arg('list'); if (!listFile) throw new Error('--list is missing');
  if (arg('new')) {
    if (fs.existsSync(listFile)) throw new Error('the list is there already — add to it by hand');
    fs.writeFileSync(listFile, JSON.stringify({ expires: arg('expires', '2027-01-31'), testers: Array.from({ length: +arg('new') }, (_, i) => ({ name: `Tester ${i + 1}`, code: newCode(), active: true })) }, null, 2)); return;
  }
  const list = JSON.parse(fs.readFileSync(listFile, 'utf8')), who = list.testers.filter(t => t.active !== false);
  if (!who.length || new Set(who.map(t => norm(t.code))).size !== who.length || who.some(t => norm(t.code).length < 16)) throw new Error('every active tester needs a code of his own, 16 characters');
  const until = list.expires ? Date.parse(list.expires + 'T23:59:59Z') : 0; if (list.expires && !until) throw new Error('expires: YYYY-MM-DD');
  const { minify } = require('terser'), CleanCSS = require('clean-css');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const names = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]).filter(n => n !== 'js/gate.js');
  /* one script out of many: a file may ask `typeof Later` of a module that comes after it, and in one scope a `const` answers
     that with an error — so the files' own names become `var`, undefined until their turn, as between separate scripts;
     and a function is there from the start of ITS file, not of all of them */
  const acorn = require('acorn');
  const loose = (src) => { let out = src, top = ''; acorn.parse(src, { ecmaVersion: 'latest' }).body.slice().reverse().forEach(d => {
    if (d.type === 'VariableDeclaration' && d.kind !== 'var') out = out.slice(0, d.start) + 'var' + out.slice(d.start + d.kind.length);
    if (d.type === 'ClassDeclaration') out = out.slice(0, d.start) + `var ${d.id.name}=` + out.slice(d.start, d.end) + ';' + out.slice(d.end);
    if (d.type === 'FunctionDeclaration') { top = `var ${d.id.name}=${src.slice(d.start, d.end)};\n` + top; out = out.slice(0, d.start) + out.slice(d.end); } }); return top + out; };
  let js = names.map(n => loose(fs.readFileSync(path.join(ROOT, n), 'utf8'))).join('\n;\n');
  const build = (js.match(/GAME_VERSION = '([^']+)'/) ?? [])[1] ?? '?';
  js = swap(js, 'img.src = artFile(name);', 'img.src = __mw(artFile(name));');
  js = swap(js, 'fetch(f.url)', 'fetch(__mw(f.url))');                       // the title's music (update387)
  js = swap(js, 'const DOOR = true;', 'const DOOR = false;');               // the 3D fight is jj's trial, not theirs (update397)
  js = swap(js, "fetch(ART_DIR + 'manifest.json'", "fetch(__mw(ART_DIR + 'manifest.json')");
  js = swap(js, "window.addEventListener('DOMContentLoaded', () => {\n  Game.init()", "queueMicrotask(() => {\n  Game.init()");
  const min = await minify(`(()=>{'use strict';\n${js}\n})();`, { compress: { passes: 1 }, mangle: true, format: { comments: false } });
  const refs = (s, dir) => s.replace(/url\((['"]?)([^'")]+)\1\)/g, (m, q, u) => u.startsWith('data:') ? m : `url("@@${path.posix.normalize(path.posix.join(dir, u))}@@")`);
  const css = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => refs(fs.readFileSync(path.join(ROOT, m[1]), 'utf8'), path.posix.dirname(m[1]))).join('\n');
  const cssMin = new CleanCSS({ rebase: false, level: 1 }).minify(css); if (cssMin.errors.length) throw new Error(cssMin.errors.join());
  const body = html.match(/<body>([\s\S]*?)<\/body>/)[1].replace(/<!--[\s\S]*?-->/g, '').replace(/<script[^>]*><\/script>/g, '').replace(/src="(art\/[^"]+)"/g, 'src="@@$1@@"').trim();
  const files = [['js', 'text/javascript', Buffer.from(min.code)], ['css', 'text/css', Buffer.from(cssMin.styles)], ['body', 'text/html', Buffer.from(body)]];
  const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).forEach(e => { const p = d + '/' + e.name, x = e.name.split('.').pop();
    if (e.isDirectory()) walk(p); else if (TYPES[x] && !p.startsWith('art/iso_')) files.push([p, TYPES[x], fs.readFileSync(path.join(ROOT, p))]); });
  walk('art'); walk('css');
  for (const [, u] of (cssMin.styles + body).matchAll(/@@([^@]+)@@/g)) if (!files.some(f => f[0] === u)) throw new Error('missing: ' + u);

  const out = arg('out'); if (!out) throw new Error('--out is missing');
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const key = C.randomBytes(32), salt = C.randomBytes(16), packs = [];
  let lot = [], size = 0;
  const flush = () => { if (!lot.length) return; let at = 0; const idx = Buffer.from(JSON.stringify(lot.map(([n, t, b]) => { const r = [n, t, at, b.length]; at += b.length; return r; }))), n = Buffer.alloc(4); n.writeUInt32BE(idx.length);
    const s = seal(key, Buffer.concat([n, idx, ...lot.map(f => f[2])])), f = C.randomBytes(6).toString('hex') + '.bin'; fs.writeFileSync(path.join(out, f), s.d); packs.push({ f, iv: s.iv, s: s.d.length }); lot = []; size = 0; };
  for (const f of files) { if (size && size + f[2].length > PACK) flush(); lot.push(f); size += f[2].length; } flush();
  const keys = {};
  who.map(t => [C.randomInt(1 << 30), t]).sort((a, b) => a[0] - b[0]).forEach(([, t]) => {
    const bits = C.pbkdf2Sync(norm(t.code), salt, ROUNDS, 64, 'sha256'), x = list.testers.find(q => q === t).expires, end = x ? Date.parse(x + 'T23:59:59Z') : until;
    const s = seal(bits.subarray(0, 32), Buffer.from(JSON.stringify({ n: t.name, x: end, k: key.toString('base64') }).padEnd(240)));      // padded: a name's length says nothing
    keys[bits.subarray(32, 44).toString('hex')] = { iv: s.iv, d: s.d.toString('base64') };
  });
  const loader = (await minify(fs.readFileSync(path.join(__dirname, 'loader.js'), 'utf8').replace("'__META__'", () => JSON.stringify({ build, salt: salt.toString('base64'), rounds: ROUNDS, packs, keys })), { mangle: true })).code;
  fs.writeFileSync(path.join(out, 'index.html'), fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8').replace('__LOADER__', () => loader));
  console.log(`build ${build}: ${who.length} testers, ${packs.length} packs, ${(packs.reduce((a, p) => a + p.s, 0) / 1048576).toFixed(1)} MB, js ${(js.length / 1048576).toFixed(1)} → ${(min.code.length / 1048576).toFixed(1)} MB, until ${list.expires ?? 'no end'}`);
}
main().catch(e => { console.error(e.message); process.exit(1); });
