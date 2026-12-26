/* MOON WARS — the testers' door (update386). Everything else in the package is ciphertext; a code opens it or nothing does. */
(() => {
  const M = '__META__', enc = new TextEncoder(), dec = new TextDecoder(), KEY = 'moonwars_tester';
  const $ = (id) => document.getElementById(id), b64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const norm = (s) => String(s ?? '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
  let memo = null; try { memo = localStorage; memo.getItem(KEY); } catch (e) { memo = null; }
  const say = (t, bad) => { $('msg').textContent = t; $('msg').className = bad ? 'bad' : ''; };
  const bar = (p) => { $('bar').style.width = Math.round(p * 100) + '%'; };

  async function open(code) {
    const base = await crypto.subtle.importKey('raw', enc.encode(norm(code)), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(M.salt), iterations: M.rounds }, base, 512));
    const id = [...bits.slice(32, 44)].map(b => b.toString(16).padStart(2, '0')).join(''), w = M.keys[id];
    if (!w) return null;
    const k = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['decrypt']);
    const p = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(w.iv) }, k, b64(w.d))).trim());
    return { name: p.n, until: p.x, key: await crypto.subtle.importKey('raw', b64(p.k), 'AES-GCM', false, ['decrypt']) };
  }

  async function run(code) {
    $('go').disabled = true; say('Checking the code…');
    let t = null; try { t = await open(code); } catch (e) { t = null; }
    if (!t) { say(self.crypto?.subtle ? 'This code does not open the game.' : 'This browser is too old, or the page is not https.', true); $('go').disabled = false; try { memo?.removeItem(KEY); } catch (e) { /* */ } return; }
    const files = {}; let got = 0, clock = Date.now();
    const total = M.packs.reduce((a, p) => a + p.s, 0);
    try {
      for (const p of M.packs) {
        const r = await fetch(p.f); if (!r.ok) throw new Error(p.f + ' ' + r.status);
        const d = Date.parse(r.headers.get('date') ?? ''); if (d) clock = Math.max(clock, d);
        if (t.until && clock > t.until) { say('This test is over. Thank you for playing!', true); return; }
        say('Welcome, ' + t.name + '. Loading…'); $('form').className = 'load';
        const chunks = []; const rd = r.body.getReader();
        for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; bar(got / total); }
        const raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(p.iv) }, t.key, await new Blob(chunks).arrayBuffer()));
        const n = new DataView(raw.buffer).getUint32(0), idx = JSON.parse(dec.decode(raw.subarray(4, 4 + n)));
        for (const [name, type, at, len] of idx) files[name] = new Blob([raw.subarray(4 + n + at, 4 + n + at + len)], { type });
      }
    } catch (e) { console.error(e); say('The game did not load. Check your connection and try again.', true); $('form').className = ''; $('go').disabled = false; return; }
    try { memo?.setItem(KEY, norm(code)); } catch (e) { /* asked again next time */ }
    const urls = {}, url = (n) => urls[n] ??= files[n] ? URL.createObjectURL(files[n]) : n;
    self.__mw = (p) => url(String(p).split('?')[0]);
    const text = (n) => files[n].text(), fill = (s) => s.replace(/@@([^@]+)@@/g, (_, n) => url(n));
    const st = document.createElement('style'); st.textContent = fill(await text('css')); 
    const body = fill(await text('body'));
    document.head.querySelectorAll('style').forEach(s => s.remove()); document.head.append(st);
    document.body.innerHTML = body;
    const tag = document.createElement('div'); tag.textContent = `TEST BUILD ${M.build} · ${t.name}`;
    tag.style.cssText = 'position:fixed;left:50%;bottom:2px;transform:translateX(-50%);font:10px monospace;color:#cfe0ff;opacity:.4;pointer-events:none;z-index:9999;white-space:nowrap';
    document.body.append(tag);
    const js = document.createElement('script'), src = URL.createObjectURL(new Blob([await text('js')], { type: 'text/javascript' }));
    js.onload = () => URL.revokeObjectURL(src); js.src = src; delete files.js; document.body.append(js);
  }
  $('form').addEventListener('submit', (e) => { e.preventDefault(); run($('code').value); });
  let kept = null; try { kept = memo?.getItem(KEY); } catch (e) { /* */ }
  if (kept) run(kept); else $('code').focus();
})();
