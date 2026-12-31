/* ============================================================
   MOON WARS — audio.js
   Web Audio API sound manager.
   Procedural synthesis for all SFX (no external files needed).

   MUSIC (update172): a small band in code — pad, bass, drums, a lead
   and an arpeggio — playing a song per mode (explore / station /
   combat / boss). The layers come and go with the TENSION of the
   moment (0 calm, 1 engaged, 2 "źle": hull low, fire, a breach,
   boarders), a mode change crossfades instead of cutting, and short
   STINGERS mark the moments that matter (victory, defeat, the jump,
   a port, a job paid, boarders, a tractor lock, a contract won).
   A real track (OGG) can be dropped in per mode — see MUSIC_FILES.
   ============================================================ */

'use strict';

const Audio = (() => {

  let ctx = null;
  let masterGain  = null;
  let sfxGain     = null;
  let musicGain   = null;
  let duckGain    = null;   // songs → duck → music (a stinger ducks the song)
  let stingerGain = null;   // stingers → master, at the music level
  let compressor  = null;   // master → compressor → speakers
  let _enabled    = true;

  // ── Init ─────────────────────────────────────────────────

  function init() {
    try {
      ctx         = new (window.AudioContext || window.webkitAudioContext)();
      masterGain  = ctx.createGain();
      sfxGain     = ctx.createGain();
      musicGain   = ctx.createGain();
      duckGain    = ctx.createGain();
      stingerGain = ctx.createGain();
      masterGain.gain.value  = 0.8;
      sfxGain.gain.value     = 1.0;
      musicGain.gain.value   = 0.35;
      duckGain.gain.value    = 1.0;
      stingerGain.gain.value = _stingerLevel();
      sfxGain.connect(masterGain);
      duckGain.connect(musicGain);
      musicGain.connect(masterGain);
      stingerGain.connect(masterGain);
      /* A whole band plus a broadside of guns can sum past 1.0 — the
         compressor keeps the loud moments loud instead of clipped. */
      if (ctx.createDynamicsCompressor) {
        compressor = ctx.createDynamicsCompressor();
        try {
          compressor.threshold.value = -10; compressor.knee.value = 8;
          compressor.ratio.value = 4; compressor.attack.value = 0.004;
          compressor.release.value = 0.2;
        } catch (e) { /* a stub without params is fine */ }
        masterGain.connect(compressor);
        compressor.connect(ctx.destination);
      } else {
        masterGain.connect(ctx.destination);
      }
      Object.entries(MUSIC_FILES).forEach(([m, url]) => setTrack(m, url));
      if (typeof setTimeout === 'function' && typeof window !== 'undefined' && window.VoiceData) setTimeout(voicesLoad, 1200);      // the tower's voice is ready before the first launch, not from the second line on (update408)
    } catch(e) {
      console.warn('[Audio] Web Audio not available:', e);
      _enabled = false;
    }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  // ── Low-level synthesis helpers ───────────────────────────

  /* ── HUSH (update138) ─────────────────────────────────────
     * Code that SIMULATES a ship rather than playing one — the hangar's
     * preview runs up to 40 s of her life in one frame so the crew are at
     * their posts in the picture — must not be heard. Every gun arming,
     * every shield bar and door in that run used to play at once: jj,
     * "strasznie wyje ta osłona", "dźwięki się powtarzają jakby się
     * zacinały". Inside `hush(fn)` nothing sounds. */
  let _hush = 0;
  function hush(fn) {
    _hush++;
    try { return fn(); } finally { _hush--; }
  }
  function hushed() { return _hush > 0; }

  function _tone({ freq = 440, type = 'sine', duration = 0.1,
                   gain = 0.3, attack = 0.005, decay = 0,
                   sustain = 1, release = 0.05, detune = 0,
                   freqEnd = null, destination = null, when = 0 }) {
    if (!_enabled || !ctx || _hush > 0) return;
    const dest = destination || sfxGain;
    const now  = Math.max(ctx.currentTime, when || ctx.currentTime);
    // the release never starts before the attack is over (update172)
    const rel  = Math.min(release, Math.max(0.005, duration - attack - decay));

    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (detune && osc.detune) osc.detune.value = detune;
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(freqEnd, 1), now + duration
      );
    }

    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(gain, now + attack);
    if (decay > 0) {
      env.gain.linearRampToValueAtTime(gain * sustain, now + attack + decay);
    }
    env.gain.setValueAtTime(gain * sustain, now + duration - rel);
    env.gain.linearRampToValueAtTime(0, now + duration);

    osc.connect(env);
    env.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  /* ONE NOISE BUFFER (update172). Every burst of noise used to fill a
     fresh buffer with Math.random — fine for a door, not for a hi-hat
     sixteen times a bar. One two-second buffer, read from a random
     place each time, sounds the same and costs nothing. */
  let _noiseBuf = null;
  function _noiseBuffer() {
    if (_noiseBuf) return _noiseBuf;
    const len = Math.ceil(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return (_noiseBuf = buf);
  }

  function _noise({ duration = 0.1, gain = 0.2, hpFreq = 200,
                    filter = 'highpass', freq = null, freqEnd = null, Q = 0.7,
                    attack = 0.002, release = 0.05, destination = null, when = 0 }) {
    if (!_enabled || !ctx || _hush > 0) return;
    const dest = destination || sfxGain;
    const now  = Math.max(ctx.currentTime, when || ctx.currentTime);
    const rel  = Math.min(release, Math.max(0.005, duration - attack));

    const src  = ctx.createBufferSource();
    const flt  = ctx.createBiquadFilter();
    const env  = ctx.createGain();
    src.buffer = _noiseBuffer();
    flt.type   = filter;
    const f0   = freq ?? hpFreq;
    flt.frequency.setValueAtTime(f0, now);
    if (freqEnd !== null) flt.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 20), now + duration);
    if (flt.Q) flt.Q.value = Q;

    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(gain, now + attack);
    env.gain.setValueAtTime(gain, now + duration - rel);
    env.gain.linearRampToValueAtTime(0, now + duration);

    src.connect(flt);
    flt.connect(env);
    env.connect(dest);
    src.start(now, Math.random() * 1.5);
    src.stop(now + duration + 0.05);
  }

  /* ── MACHINES (update285) ── brown noise (the deep rumble a drive and a track make), a voice whose every part moves
     along its own curve, and a clank — a metal stop: a thump, a short burst, a few inharmonic partials ringing out. */
  let _brownBuf = null;
  function _brownBuffer() {
    if (_brownBuf) return _brownBuf;
    const len = Math.ceil(ctx.sampleRate * 2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    return (_brownBuf = buf);
  }
  function _curve(param, pts, now) {
    param.setValueAtTime(pts[0][1], now + pts[0][0]);
    for (let i = 1; i < pts.length; i++) param.linearRampToValueAtTime(pts[i][1], now + pts[i][0]);
  }
  /** One layer: src 'osc' | 'noise' | 'brown'; freq / filter.freq / gain as [[seconds, value], …]; lfo { rate, depth,
   *  freq } — on the gain (1 ± depth) or, with `freq`, on the pitch (± depth Hz). */
  function _voice({ src = 'noise', type = 'sine', freq = [[0, 100]], filter = null, gain = [[0, 0.05]], dur = 0.5, when = 0, lfo = null }) {
    if (!_enabled || !ctx || _hush > 0) return;
    const now = Math.max(ctx.currentTime, when || ctx.currentTime);
    let s;
    if (src === 'osc') { s = ctx.createOscillator(); s.type = type; _curve(s.frequency, freq, now); }
    else { s = ctx.createBufferSource(); s.buffer = src === 'brown' ? _brownBuffer() : _noiseBuffer(); s.loop = true; }
    let node = s;
    if (filter) {
      const f = ctx.createBiquadFilter(); f.type = filter.type; _curve(f.frequency, filter.freq, now);
      if (f.Q) f.Q.value = filter.Q ?? 0.7;
      node.connect(f); node = f;
    }
    const g = ctx.createGain(); _curve(g.gain, gain, now); node.connect(g); node = g;
    let l = null;
    if (lfo) {
      l = ctx.createOscillator(); l.frequency.value = lfo.rate;
      const lg = ctx.createGain(); lg.gain.value = lfo.depth; l.connect(lg);
      if (lfo.freq && s.frequency) lg.connect(s.frequency);
      else { const am = ctx.createGain(); am.gain.value = 1; lg.connect(am.gain); node.connect(am); node = am; }
      l.start(now); l.stop(now + dur + 0.05);
    }
    node.connect(sfxGain);
    if (src === 'osc') s.start(now); else s.start(now, Math.random() * 1.5);
    s.stop(now + dur + 0.05);
  }
  /** A metal stop at `when`: `base` Hz sets how big the thing is that hit. */
  /* A SOFT THUD (update291, jj 3.12: „przy wlocie i wylocie z hangaru jest takie jakbyś stukanie, dźwięk młotka — wyrzuć
     to"): the bay's latches and stops and the gear's seat were `_clank`s — a ringing strike, four of them in a row, which
     is a hammer. A heavy thing settling is a low, short body with no ring. */
  function _thud(when, gain = 0.08) {
    if (!_enabled || !ctx || _hush > 0) return;
    _voice({ src: 'osc', type: 'sine', freq: [[0, 70], [0.16, 42]], dur: 0.18, when, gain: [[0, 0], [0.012, gain * 1.4], [0.18, 0]] });
    _voice({ src: 'brown', filter: { type: 'lowpass', freq: [[0, 180]] }, dur: 0.16, when, gain: [[0, 0], [0.015, gain * 1.2], [0.16, 0]] });
  }
  function _clank(when, base = 150, gain = 0.08) {
    if (!_enabled || !ctx || _hush > 0) return;
    _voice({ src: 'osc', type: 'sine', freq: [[0, base * 0.55], [0.18, base * 0.3]], dur: 0.2, when, gain: [[0, gain * 1.6], [0.2, 0]] });
    _voice({ src: 'noise', filter: { type: 'lowpass', freq: [[0, base * 9], [0.08, base * 3]] }, dur: 0.09, when, gain: [[0, gain], [0.09, 0]] });
    [1, 2.76, 5.4, 8.93].forEach((r, i) => _voice({ src: 'osc', type: 'sine', freq: [[0, base * 2 * r]], dur: 0.35 / (1 + i * 0.4), when,
                                                    gain: [[0, gain * 0.25 / (1 + i)], [0.35 / (1 + i * 0.4), 0]] }));
  }

  /* A VOICE OVER A BAD CHANNEL (update390, jj 26.12: „podoba mi się głos… dodaj to też do gry"; from the trailer). Not words:
     a buzz at a man's pitch through two throats' worth of formants, syllable by syllable, squeezed and cut to a radio's
     band, a squelch on either side of it. One buzz, one breath and two filters are moved along the line — a dozen nodes,
     however long it is. `hi`: the tower's pitch, else the ship's. Returns { stop }, for a line cut short. */
  const FORMANTS = [[730, 1090], [530, 1840], [390, 1990], [570, 840], [440, 1020], [640, 1190]];
  const LAMP_NOTES = [50, 53, 57, 60, 62, 65, 69, 74];
  let _squash = null;
  /* THE TOWER'S RECORDED VOICE (update408): pieces of one recording ([from, seconds] of js/voicedata.js) one after another over the open channel, a squelch before and after. Null
     while it is not decoded yet (the first call sends for it), or where there is no sound. */
  let _voices = null, _voicesAsked = false;
  function voicesLoad() {
    const D = typeof window !== 'undefined' ? window.VoiceData : null; if (_voicesAsked || !D || !ctx?.decodeAudioData) return; _voicesAsked = true;
    try { const b = atob(D.src.split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); ctx.decodeAudioData(a.buffer, (q) => { _voices = q; }, () => {}); } catch (e) { /* no voice is not an error */ }
  }
  function radioClip(pieces) {
    voicesLoad(); if (!_enabled || !ctx || _hush > 0 || !_voices || !pieces?.length) return null;
    const t0 = ctx.currentTime + 0.12, out = ctx.createGain(), L = []; out.gain.value = 1.25; out.connect(sfxGain); let t = t0;
    pieces.forEach(([at, d]) => { const s = ctx.createBufferSource(); s.buffer = _voices; s.connect(out); s.start(t, at, d); L.push(s); t += d + 0.03; });
    _noise({ duration: t - t0, gain: 0.005, filter: 'bandpass', freq: 1500, Q: 0.6, attack: 0.03, release: 0.05, when: t0, destination: out });
    [t0 - 0.08, t + 0.02].forEach(at => _noise({ duration: 0.075, gain: 0.045, filter: 'bandpass', freq: 2100, Q: 0.7, attack: 0.004, release: 0.05, when: at, destination: out }));
    return { seconds: t - t0 + 0.12, clip: true, stop() { try { const c = ctx.currentTime; out.gain.setValueAtTime(1.25, c); out.gain.linearRampToValueAtTime(0, c + 0.05); L.forEach(s => s.stop(c + 0.06)); } catch (e) { /* already over */ } } };
  }
  function radioVoice(seconds = 1.5, hi = false) {
    if (!_enabled || !ctx || _hush > 0 || !ctx.createWaveShaper) return null;
    const t0 = ctx.currentTime + 0.05, d = Math.max(0.3, Math.min(6, seconds)), R = (a, b) => a + Math.random() * (b - a);
    const out = ctx.createGain(); out.gain.value = 1; out.connect(sfxGain);
    const pre = ctx.createGain(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), sh = ctx.createWaveShaper(), post = ctx.createGain();
    if (!_squash) { _squash = new Float32Array(257); for (let i = 0; i < 257; i++) _squash[i] = Math.tanh((i - 128) / 128 * 5); }
    hp.type = 'highpass'; hp.frequency.value = 480; lp.type = 'lowpass'; lp.frequency.value = 2500; sh.curve = _squash; post.gain.value = 0.1;
    pre.connect(hp); hp.connect(lp); lp.connect(sh); sh.connect(post); post.connect(out);
    const buzz = ctx.createOscillator(), breath = ctx.createBufferSource(), bg = ctx.createGain(), say = ctx.createGain();
    buzz.type = 'sawtooth'; breath.buffer = _noiseBuffer(); breath.loop = true; bg.gain.value = 0.12;
    const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g2 = ctx.createGain();
    [f1, f2].forEach(f => { f.type = 'bandpass'; if (f.Q) f.Q.value = 3.2; f.connect(f === f1 ? say : g2); });
    g2.gain.value = 0.7; g2.connect(say); say.connect(pre);
    breath.connect(bg); [f1, f2].forEach(f => { buzz.connect(f); bg.connect(f); });
    say.gain.setValueAtTime(0, t0);
    let t = 0, n = 0;
    while (t < d - 0.05) {
      const m = Math.min(R(0.085, 0.17), d - t), F = FORMANTS[Math.floor(Math.random() * FORMANTS.length)], at = t0 + t;
      if (Math.random() < 0.86) {
        buzz.frequency.setValueAtTime((hi ? 118 : 98) * R(0.9, 1.18), at);
        f1.frequency.setValueAtTime(F[0], at); f2.frequency.setValueAtTime(F[1], at);
        say.gain.setValueAtTime(0, at); say.gain.linearRampToValueAtTime(1.6, at + m * 0.4); say.gain.linearRampToValueAtTime(0, at + m * 0.96);
        n++;
      }
      t += m;
    }
    buzz.start(t0); buzz.stop(t0 + d + 0.02); breath.start(t0); breath.stop(t0 + d + 0.02);
    // the open channel's hiss, and the squelch that opens and shuts it
    _noise({ duration: d, gain: 0.006, filter: 'bandpass', freq: 1500, Q: 0.6, attack: 0.03, release: 0.05, when: t0, destination: out });
    [t0 - 0.05, t0 + d].forEach(at => _noise({ duration: 0.075, gain: 0.05, filter: 'bandpass', freq: 2100, Q: 0.7, attack: 0.004, release: 0.05, when: at, destination: out }));
    return { syllables: n, seconds: d, stop() { try { const c = ctx.currentTime; out.gain.setValueAtTime(1, c); out.gain.linearRampToValueAtTime(0, c + 0.05); buzz.stop(c + 0.06); breath.stop(c + 0.06); } catch (e) { /* already over */ } } };
  }

  // ── Sound library ─────────────────────────────────────────

  /* EVERY GUN ITS OWN VOICE (update172). One sawtooth thunk was every
     weapon in the game; a flak burst and a torpedo sounded alike. The
     voice is chosen from the gun's TYPE (the heavy laser by its key),
     and the name is returned so the tests can ask which one played. */
  const FIRE_VOICES = ['laser', 'heavy', 'ion', 'missile', 'torpedo', 'cannon', 'flak', 'beam'];
  function fireVoice(type, key) {
    if (key === 'laser_heavy' || type === 'laser_heavy') return 'heavy';
    return FIRE_VOICES.includes(type) ? type : 'laser';
  }

  /* …and every kind of hit its own (update172). The kinds are
     WeaponArt.hitKind's, so the blast you see and the blast you hear
     are the same blast. 'armour' is a bolt ringing off the plate. */
  const IMPACT_VOICES = ['laser', 'heavy', 'ion', 'missile', 'torpedo', 'cannon', 'flak', 'armour'];
  function impactVoice(kind) {
    return IMPACT_VOICES.includes(kind) ? kind : 'laser';
  }

  const SFX = {

    weaponFire(type = 'laser', key = null) {
      const v = fireVoice(type, key);
      switch (v) {
        case 'heavy':
          _tone({ freq: 560, freqEnd: 110, type: 'sawtooth', duration: 0.28, gain: 0.30, attack: 0.003, release: 0.2 });
          _tone({ freq: 280, freqEnd: 70, type: 'square', duration: 0.22, gain: 0.12, attack: 0.003, release: 0.16 });
          _noise({ duration: 0.14, gain: 0.12, hpFreq: 1500 });
          break;
        case 'ion':
          _tone({ freq: 300, freqEnd: 1400, type: 'sine', duration: 0.24, gain: 0.18, attack: 0.004, release: 0.12 });
          _tone({ freq: 1500, freqEnd: 600, type: 'sine', duration: 0.2, gain: 0.08, attack: 0.03, release: 0.12 });
          _noise({ duration: 0.22, gain: 0.09, filter: 'bandpass', freq: 3500, Q: 2.5, release: 0.15 });
          break;
        case 'missile':
          _tone({ freq: 120, freqEnd: 50, type: 'sine', duration: 0.2, gain: 0.32, attack: 0.002, release: 0.15 });
          _noise({ duration: 0.6, gain: 0.2, filter: 'bandpass', freq: 400, freqEnd: 2400, Q: 1.2, attack: 0.02, release: 0.35 });
          break;
        case 'torpedo':
          _tone({ freq: 75, freqEnd: 32, type: 'sine', duration: 0.45, gain: 0.42, attack: 0.004, release: 0.35 });
          _noise({ duration: 0.9, gain: 0.22, filter: 'lowpass', freq: 300, freqEnd: 1500, attack: 0.05, release: 0.55 });
          break;
        case 'cannon':
          _tone({ freq: 100, freqEnd: 38, type: 'sine', duration: 0.38, gain: 0.48, attack: 0.002, release: 0.3 });
          _noise({ duration: 0.32, gain: 0.32, filter: 'lowpass', freq: 1400, freqEnd: 200, attack: 0.002, release: 0.26 });
          break;
        case 'flak':
          for (let i = 0; i < 3; i++) {
            const at = ctx ? ctx.currentTime + i * 0.06 : 0;
            _noise({ duration: 0.08, gain: 0.2, filter: 'bandpass', freq: 1300 + i * 250, Q: 1, release: 0.06, when: at });
            _tone({ freq: 320, freqEnd: 120, type: 'square', duration: 0.06, gain: 0.07, release: 0.05, when: at });
          }
          break;
        case 'beam':
          _tone({ freq: 140, type: 'sawtooth', duration: 0.7, gain: 0.13, attack: 0.05, release: 0.25 });
          _tone({ freq: 1800, freqEnd: 1500, type: 'sine', duration: 0.7, gain: 0.05, attack: 0.05, release: 0.25 });
          break;
        default:   // laser
          _tone({ freq: 1400, freqEnd: 320, type: 'square', duration: 0.14, gain: 0.14, attack: 0.002, release: 0.1 });
          _tone({ freq: 700, freqEnd: 160, type: 'sawtooth', duration: 0.16, gain: 0.13, attack: 0.002, release: 0.12 });
          _noise({ duration: 0.06, gain: 0.07, hpFreq: 2500 });
      }
      return v;
    },

    /* A CREWMAN'S OWN GUN (update174): small, close, under the ship's
       guns — a plasma spit and a thin laser crack. Returns its voice. */
    sidearm(key = 'plasma_pistol') {
      if (key === 'laser_rifle') {
        _tone({ freq: 2200, freqEnd: 600, type: 'square', duration: 0.1, gain: 0.07, attack: 0.002, release: 0.08 });
        _noise({ duration: 0.05, gain: 0.05, hpFreq: 3000 });
        return 'rifle';
      }
      _tone({ freq: 900, freqEnd: 260, type: 'sine', duration: 0.12, gain: 0.08, attack: 0.002, release: 0.09 });
      _noise({ duration: 0.08, gain: 0.04, filter: 'bandpass', freq: 2200, Q: 2, release: 0.06 });
      return 'pistol';
    },

    weaponCharge() {
      _tone({ freq: 400, freqEnd: 1200, type: 'sine', duration: 0.6, gain: 0.15, attack: 0.01, release: 0.1 });
    },

    explosion() {
      _noise({ duration: 0.6, gain: 0.5, hpFreq: 40, attack: 0.003, release: 0.5 });
      _tone({ freq: 60, freqEnd: 20, type: 'sawtooth', duration: 0.4, gain: 0.4, attack: 0.002, release: 0.35 });
    },

    /* THE FINISHING SCENES (update388, js/finishfx.js): low, long and under the picture; one real blast at most. */
    finPop(k = 0.4) { _thud(0, 0.05 + 0.08 * k); _voice({ src: 'noise', filter: { type: 'lowpass', freq: [[0, 900], [0.25, 160]] }, dur: 0.3, gain: [[0, 0.10 + 0.12 * k], [0.3, 0]] }); },
    finHeat() { _voice({ src: 'osc', type: 'sine', freq: [[0, 48], [3.2, 118]], dur: 3.3, gain: [[0, 0], [2.6, 0.16], [3.3, 0]], lfo: { rate: 7, depth: 0.25 } });
      _voice({ src: 'noise', filter: { type: 'bandpass', freq: [[0, 300], [3.2, 2600]], Q: 1.4 }, dur: 3.3, gain: [[0, 0], [2.9, 0.07], [3.3, 0]] }); },
    finBreak() { _voice({ src: 'brown', filter: { type: 'lowpass', freq: [[0, 700], [1.4, 90]] }, dur: 1.6, gain: [[0, 0.4], [0.3, 0.22], [1.6, 0]] });
      [0, 0.12, 0.31, 0.62].forEach((d, i) => _voice({ src: 'osc', type: 'sawtooth', freq: [[d, 190 - i * 26], [d + 0.5, 62]], filter: { type: 'bandpass', freq: [[0, 520]], Q: 5 }, dur: d + 0.55, gain: [[0, 0], [d, 0], [d + 0.03, 0.12], [d + 0.5, 0]] })); },
    finVapor() { _voice({ src: 'noise', filter: { type: 'lowpass', freq: [[0, 7000], [3.6, 260]] }, dur: 3.8, gain: [[0, 0], [0.5, 0.15], [1.2, 0.1], [3.8, 0]] });
      [523, 784, 1047].forEach((f, i) => _voice({ src: 'osc', type: 'sine', freq: [[0, f]], dur: 3.4, gain: [[0, 0], [0.6, 0.022 / (1 + i * 0.5)], [3.4, 0]] })); },
    finPowerDown() { _voice({ src: 'osc', type: 'triangle', freq: [[0, 210], [2.2, 28]], dur: 2.3, gain: [[0, 0.10], [1.6, 0.07], [2.3, 0]] });
      _voice({ src: 'brown', filter: { type: 'lowpass', freq: [[0, 500], [2, 60]] }, dur: 2.2, gain: [[0, 0.10], [2.2, 0]] }); },
    finFall() { _voice({ src: 'noise', filter: { type: 'bandpass', freq: [[0, 240], [3.4, 820]], Q: 1.1 }, dur: 3.6, gain: [[0, 0], [3.2, 0.13], [3.6, 0]] });
      _voice({ src: 'osc', type: 'sine', freq: [[0, 150], [3.5, 62]], dur: 3.6, gain: [[0, 0], [1.2, 0.05], [3.4, 0.08], [3.6, 0]], lfo: { rate: 1.7, depth: 0.4 } }); },
    finCrash() { _voice({ src: 'osc', type: 'sine', freq: [[0, 82], [0.6, 26]], dur: 0.8, gain: [[0, 0.4], [0.8, 0]] });
      _voice({ src: 'brown', filter: { type: 'lowpass', freq: [[0, 900], [2.2, 110]] }, dur: 2.4, gain: [[0, 0.36], [0.4, 0.2], [2.4, 0]] });
      _voice({ src: 'osc', type: 'sawtooth', freq: [[0, 140], [1.3, 48]], filter: { type: 'bandpass', freq: [[0, 420]], Q: 4 }, dur: 1.5, gain: [[0, 0.09], [1.5, 0]] }); },
    finFire() { _voice({ src: 'brown', filter: { type: 'lowpass', freq: [[0, 300], [1.6, 900], [3.4, 500]] }, dur: 3.6, gain: [[0, 0], [1.2, 0.2], [2.8, 0.18], [3.6, 0]], lfo: { rate: 9, depth: 0.25 } }); },
    finAsh() { _voice({ src: 'noise', filter: { type: 'highpass', freq: [[0, 2600], [4, 1500]] }, dur: 4.4, gain: [[0, 0], [1.5, 0.045], [4.4, 0]] }); },
    finSettle() { _thud(0, 0.14); _voice({ src: 'noise', filter: { type: 'lowpass', freq: [[0, 1400], [1.4, 300]] }, dur: 1.6, gain: [[0, 0], [0.1, 0.08], [1.6, 0]] }); },
    finFlag() { [262, 330, 392, 523].forEach((f, i) => _voice({ src: 'osc', type: 'triangle', freq: [[0, f]], dur: 3.2, gain: [[0, 0], [i * 0.35 + 0.01, 0], [i * 0.35 + 0.4, 0.05], [3.2, 0]] })); },
    finGrace() { [196, 294, 392, 494, 587].forEach((f, i) => _voice({ src: 'osc', type: 'sine', freq: [[0, f]], dur: 5.4, gain: [[0, 0], [i * 0.4 + 0.01, 0], [i * 0.4 + 1.1, 0.045], [4, 0.04], [5.4, 0]], lfo: { rate: 4.5 + i * 0.3, depth: 0.15 } })); },

    /** A shot landing on a hull (update172) — see IMPACT_VOICES. */
    hullImpact(kind = 'laser', dmg = 1) {
      const v = impactVoice(kind);
      const k = 1 + Math.min(4, Math.max(0, dmg)) * 0.1;
      switch (v) {
        case 'armour':     // a ring off the plate, nothing through
          _tone({ freq: 1250, freqEnd: 1180, type: 'square', duration: 0.28, gain: 0.06, attack: 0.002, release: 0.24 });
          _tone({ freq: 2650, type: 'sine', duration: 0.35, gain: 0.05, attack: 0.002, release: 0.3 });
          _noise({ duration: 0.05, gain: 0.1, hpFreq: 3000 });
          break;
        case 'ion':
          _noise({ duration: 0.3, gain: 0.14 * k, filter: 'bandpass', freq: 4200, Q: 3, release: 0.2 });
          _tone({ freq: 900, freqEnd: 2200, type: 'square', duration: 0.12, gain: 0.05, release: 0.08 });
          break;
        case 'flak':
          for (let i = 0; i < 4; i++) {
            const at = ctx ? ctx.currentTime + i * 0.035 : 0;
            _noise({ duration: 0.05, gain: 0.14 * k, hpFreq: 1800 + i * 300, release: 0.04, when: at });
          }
          break;
        case 'missile': case 'torpedo': case 'cannon': {
          const big = v === 'torpedo' ? 1.25 : v === 'cannon' ? 1.1 : 1;
          _noise({ duration: 0.55 * big, gain: 0.42 * k, filter: 'lowpass', freq: 2200, freqEnd: 120, attack: 0.002, release: 0.45 });
          _tone({ freq: 90, freqEnd: 28, type: 'sine', duration: 0.45 * big, gain: 0.5 * k, attack: 0.002, release: 0.38 });
          _tone({ freq: 160, freqEnd: 60, type: 'sawtooth', duration: 0.2, gain: 0.12 * k, attack: 0.002, release: 0.16 });
          break;
        }
        case 'heavy':
          _noise({ duration: 0.3, gain: 0.3 * k, hpFreq: 600, release: 0.25 });
          _tone({ freq: 220, freqEnd: 60, type: 'sawtooth', duration: 0.28, gain: 0.26 * k, attack: 0.002, release: 0.22 });
          break;
        default:   // laser: a sizzle on the plate
          _noise({ duration: 0.2, gain: 0.22 * k, hpFreq: 1200, release: 0.16 });
          _tone({ freq: 260, freqEnd: 90, type: 'sawtooth', duration: 0.18, gain: 0.18 * k, attack: 0.002, release: 0.14 });
      }
      return v;
    },

    /** A shot that went wide — the hiss of it going past. */
    shotMiss() {
      _noise({ duration: 0.28, gain: 0.09, filter: 'bandpass', freq: 2400, freqEnd: 600, Q: 1.5, attack: 0.03, release: 0.2 });
    },

    shieldHit() {
      _tone({ freq: 800, freqEnd: 300, type: 'sine', duration: 0.25, gain: 0.3, attack: 0.003, release: 0.2 });
      _tone({ freq: 1600, freqEnd: 700, type: 'sine', duration: 0.2, gain: 0.08, attack: 0.003, release: 0.16 });
      _noise({ duration: 0.18, gain: 0.07, filter: 'bandpass', freq: 3000, Q: 3, release: 0.14 });
    },

    shieldRecharge() {
      _tone({ freq: 300, freqEnd: 600, type: 'sine', duration: 0.3, gain: 0.2, attack: 0.005, release: 0.1 });
      _tone({ freq: 450, freqEnd: 900, type: 'sine', duration: 0.3, gain: 0.15, attack: 0.02, release: 0.1 });
    },

    hullBreach() {
      _noise({ duration: 0.4, gain: 0.4, hpFreq: 600, attack: 0.001, release: 0.3 });
      _tone({ freq: 200, freqEnd: 50, type: 'sawtooth', duration: 0.3, gain: 0.3, attack: 0.002, release: 0.25 });
      // …and the air going out after it (update172)
      _noise({ duration: 1.1, gain: 0.12, hpFreq: 3200, attack: 0.08, release: 0.8 });
    },

    /* GRAVITY (update91): a winding-down whine when it goes, a low
       mechanical thump when it comes back. Once per change, never looped. */
    /* REACTOR HEAT (update92): said once per crossing, never looped. */
    reactorWarn() {
      _tone({ freq: 520, type: 'square', duration: 0.12, gain: 0.15, attack: 0.005, release: 0.08 });
      _tone({ freq: 440, type: 'square', duration: 0.12, gain: 0.12, attack: 0.005, release: 0.08 });
    },

    reactorCritical() {
      for (let i = 0; i < 3; i++) {
        _tone({ freq: 880 - i * 120, type: 'sawtooth', duration: 0.16, gain: 0.2, attack: 0.005, release: 0.1 });
      }
    },

    reactorOverheat() {
      _noise({ duration: 0.5, gain: 0.45, hpFreq: 300, attack: 0.002, release: 0.4 });
      _tone({ freq: 140, freqEnd: 40, type: 'sawtooth', duration: 0.5, gain: 0.35, attack: 0.002, release: 0.4 });
    },

    gravityOff() {
      _tone({ freq: 420, freqEnd: 90, type: 'sawtooth', duration: 0.7, gain: 0.25, attack: 0.01, release: 0.4 });
    },

    gravityOn() {
      _tone({ freq: 70, freqEnd: 40, type: 'sine', duration: 0.25, gain: 0.5, attack: 0.002, release: 0.2 });
      _noise({ duration: 0.12, gain: 0.25, hpFreq: 200, attack: 0.002, release: 0.1 });
    },

    fireStart() {
      _noise({ duration: 0.3, gain: 0.25, hpFreq: 800, attack: 0.01, release: 0.2 });
      _noise({ duration: 0.5, gain: 0.12, filter: 'lowpass', freq: 600, attack: 0.05, release: 0.35 });
    },

    repair() {
      _tone({ freq: 600, type: 'square', duration: 0.08, gain: 0.15, attack: 0.005, release: 0.05 });
      _tone({ freq: 900, type: 'square', duration: 0.08, gain: 0.12, attack: 0.005, release: 0.05 });
    },

    /* THE HOLOGRAM SHIELD (update246, jj 20.11): "ziuu" as it folds into the collar, a soft click as it is gone;
       on closing the sweep rises, the click seals it and a tiny chime says the air is in. Quiet — a man does this
       every meal. */
    helmetOpen() {
      if (!ctx) return;
      const t0 = ctx.currentTime;
      _tone({ freq: 1500, freqEnd: 480, type: 'sine', duration: 0.30, gain: 0.06, attack: 0.01, release: 0.12 });
      _noise({ duration: 0.30, gain: 0.035, filter: 'bandpass', freq: 4200, freqEnd: 1100, Q: 2.5, attack: 0.02, release: 0.15 });
      _tone({ freq: 2100, type: 'square', duration: 0.025, gain: 0.03, attack: 0.002, release: 0.02, when: t0 + 0.30 });
      _tone({ freq: 1250, type: 'sine', duration: 0.05, gain: 0.04, attack: 0.002, release: 0.04, when: t0 + 0.305 });
    },
    helmetClose() {
      if (!ctx) return;
      const t0 = ctx.currentTime;
      _tone({ freq: 480, freqEnd: 1500, type: 'sine', duration: 0.30, gain: 0.06, attack: 0.01, release: 0.12 });
      _noise({ duration: 0.30, gain: 0.035, filter: 'bandpass', freq: 1100, freqEnd: 4200, Q: 2.5, attack: 0.02, release: 0.15 });
      _tone({ freq: 2300, type: 'square', duration: 0.025, gain: 0.035, attack: 0.002, release: 0.02, when: t0 + 0.30 });
      _tone({ freq: 1760, type: 'sine', duration: 0.22, gain: 0.025, attack: 0.004, release: 0.18, when: t0 + 0.33 });
      _tone({ freq: 2637, type: 'sine', duration: 0.26, gain: 0.018, attack: 0.004, release: 0.22, when: t0 + 0.35 });
    },

    uiClick() {
      _tone({ freq: 900, type: 'square', duration: 0.06, gain: 0.2, attack: 0.002, release: 0.04 });
    },

    /** One syllable of somebody talking on the event screen (update136):
     *  a short, quiet square blip at the speaker's own pitch. */
    voiceBlip(pitch = 1) {
      const f = 210 * pitch * (0.92 + Math.random() * 0.16);
      _tone({ freq: f, freqEnd: f * 0.86, type: 'square', duration: 0.045,
              gain: 0.05, attack: 0.003, release: 0.03 });
    },

    uiHover() {
      _tone({ freq: 1200, type: 'sine', duration: 0.04, gain: 0.08, attack: 0.002, release: 0.03 });
    },

    crewDie() {
      _tone({ freq: 400, freqEnd: 100, type: 'sine', duration: 0.5, gain: 0.3, attack: 0.005, release: 0.4 });
    },

    scrapCollect() {
      _tone({ freq: 1000, freqEnd: 1400, type: 'sine', duration: 0.12, gain: 0.25, attack: 0.003, release: 0.08 });
    },

    oxygenLow() {
      _tone({ freq: 220, type: 'sine', duration: 0.4, gain: 0.2, attack: 0.01, release: 0.15 });
    },

    /* A RODENT IN THE DUCT (update383, jj 23.12: „odgłos, jak się pojawia szczur, jest nieadekwatny … powinno być słychać
       szczura czy gryzonia”; it had the boss's alarm): claws on thin steel, then a run of squeaks — each a quick rise and a
       longer fall between 2.4 and 5 kHz, uneven, the last one drawn out. `k`: how loud. */
    squeak(k = 1) {
      if (!ctx) return;
      const t0 = ctx.currentTime, R = (a, b) => a + Math.random() * (b - a);
      for (let i = 0, t = 0; i < 9; i++, t += R(0.035, 0.075)) {
        _noise({ duration: 0.022, gain: R(0.05, 0.1) * k, filter: 'bandpass', freq: R(3200, 6200), Q: 3, attack: 0.001, release: 0.018, when: t0 + t });
      }
      let t = 0.3;
      for (let i = 0; i < 5; i++) {
        const last = i === 4, base = R(2500, 3000), top = base * R(1.45, 1.7), up = 0.022, down = last ? 0.17 : R(0.05, 0.085), g = (last ? 0.17 : R(0.11, 0.16)) * k;
        _tone({ freq: base, freqEnd: top, type: 'triangle', duration: up, gain: g, attack: 0.004, release: 0.006, when: t0 + t });
        _tone({ freq: top, freqEnd: base * (last ? 0.82 : 0.95), type: 'triangle', duration: down, gain: g, attack: 0.004, release: down * 0.6, when: t0 + t + up - 0.006 });
        _tone({ freq: top * 1.51, freqEnd: base * 1.45, type: 'sine', duration: down, gain: g * 0.3, attack: 0.004, release: down * 0.6, when: t0 + t + up - 0.006 });
        t += up + down + (i === 1 ? R(0.13, 0.2) : R(0.03, 0.07));
      }
    },
    /** The ship's cat: `pounce` — a spit and a short yowl as she goes up; else a pleased miaow. */
    cat(pounce = false) {
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const say = (f0, f1, f2, a, b, g, at) => [[1, 1], [2, 0.5], [3, 0.28]].forEach(([h, q]) => {
        _tone({ freq: f0 * h, freqEnd: f1 * h, type: 'triangle', duration: a, gain: g * q, attack: 0.03, release: 0.02, when: t0 + at });
        _tone({ freq: f1 * h, freqEnd: f2 * h, type: 'triangle', duration: b, gain: g * q, attack: 0.015, release: b * 0.7, when: t0 + at + a - 0.018 });
      });
      if (pounce) {
        _noise({ duration: 0.28, gain: 0.1, filter: 'bandpass', freq: 5200, freqEnd: 3600, Q: 1.2, attack: 0.015, release: 0.16 });
        say(620, 980, 700, 0.1, 0.2, 0.1, 0.2);
      } else say(480, 760, 430, 0.14, 0.34, 0.11, 0);
    },

    /* DOCKING BY HAND (update309): a thruster's short hiss; the sleeve running out (a motor's whir, rising); the collar
       biting her plate (a deep clunk and the hiss of the seal). */
    thrusterPuff() {
      _noise({ duration: 0.18, gain: 0.05, filter: 'bandpass', freq: 2600, freqEnd: 1400, Q: 1.2, attack: 0.01, release: 0.12 });
    },
    dockSleeve() {
      if (!ctx) return;
      _tone({ freq: 90, freqEnd: 210, type: 'sawtooth', duration: 1.2, gain: 0.07, attack: 0.08, release: 0.2 });
      _noise({ duration: 1.2, gain: 0.03, filter: 'bandpass', freq: 700, freqEnd: 1500, Q: 1.5, attack: 0.1, release: 0.25 });
    },
    dockClunk() {
      if (!ctx) return;
      const t0 = ctx.currentTime;
      _tone({ freq: 95, freqEnd: 40, type: 'sine', duration: 0.35, gain: 0.35, attack: 0.002, release: 0.3 });
      _noise({ duration: 0.12, gain: 0.18, filter: 'lowpass', freq: 600, attack: 0.002, release: 0.1 });
      _noise({ duration: 0.6, gain: 0.05, filter: 'highpass', hpFreq: 3000, attack: 0.02, release: 0.4, when: t0 + 0.2 });
    },
    /* MODULES ON AND OFF (update308, jj 7.12): off — a falling whine and a dull clunk; on — a relay's click and a rising hum. */
    moduleOff() {
      if (!ctx) return;
      const t0 = ctx.currentTime;
      _tone({ freq: 620, freqEnd: 90, type: 'sine', duration: 0.45, gain: 0.14, attack: 0.005, release: 0.3 });
      _tone({ freq: 310, freqEnd: 45, type: 'triangle', duration: 0.45, gain: 0.08, attack: 0.005, release: 0.3 });
      _noise({ duration: 0.08, gain: 0.12, filter: 'lowpass', freq: 500, attack: 0.002, release: 0.06, when: t0 + 0.38 });
    },
    moduleOn() {
      if (!ctx) return;
      const t0 = ctx.currentTime;
      _tone({ freq: 2400, type: 'square', duration: 0.02, gain: 0.05, attack: 0.001, release: 0.015 });
      _tone({ freq: 120, freqEnd: 480, type: 'sine', duration: 0.35, gain: 0.08, attack: 0.03, release: 0.12, when: t0 + 0.03 });
      _tone({ freq: 240, freqEnd: 960, type: 'triangle', duration: 0.3, gain: 0.03, attack: 0.03, release: 0.1, when: t0 + 0.05 });
    },
    /** A LAMP CATCHING (update390): the tube's soft knock and the note it hums, one of eight, so a row of them climbs. From the
     *  trailer jj liked; played by the launch (preflight.js) and by every module whose light comes on (Ship._lampSounds). */
    lampOn(i = 0, delay = 0) {
      if (!ctx) return;
      const t = ctx.currentTime + delay, f = 440 * Math.pow(2, (LAMP_NOTES[((i % 8) + 8) % 8] - 69) / 12);
      _tone({ freq: 122, freqEnd: 96, type: 'sine', duration: 0.16, gain: 0.15, attack: 0.003, release: 0.14, when: t });
      _noise({ duration: 0.09, gain: 0.07, filter: 'bandpass', freq: 900, Q: 0.8, attack: 0.002, release: 0.08, when: t });
      _voice({ src: 'osc', type: 'sine', freq: [[0, f * 1.01], [0.4, f]], dur: 1.4, when: t, gain: [[0, 0], [0.02, 0.055], [0.35, 0.024], [0.8, 0.008], [1.4, 0]] });
    },
    /** THE DRIVE SPINNING UP (update308, jj: „taki zi, zi zi ziuu dźwięk"): three tries that catch, quicker each time, then the
     *  long rising whine as the drive takes — about ShipSystem.ENGINE_SPIN seconds in all. */
    engineSpinUp() {
      if (!ctx) return;
      const t0 = ctx.currentTime;
      [[0, 0.32], [0.55, 0.22], [0.9, 0.22]].forEach(([at, d]) => {
        _tone({ freq: 180, freqEnd: 520, type: 'sawtooth', duration: d, gain: 0.07, attack: 0.01, release: 0.06, when: t0 + at });
        _noise({ duration: d, gain: 0.03, filter: 'bandpass', freq: 900, freqEnd: 2200, Q: 2, attack: 0.01, release: 0.05, when: t0 + at });
      });
      _tone({ freq: 160, freqEnd: 1250, type: 'sawtooth', duration: 1.3, gain: 0.08, attack: 0.08, release: 0.35, when: t0 + 1.2 });
      _tone({ freq: 80, freqEnd: 300, type: 'sine', duration: 1.4, gain: 0.12, attack: 0.1, release: 0.4, when: t0 + 1.2 });
    },

    powerUp() {
      [300, 450, 600].forEach((f, i) => {
        setTimeout(() => _tone({ freq: f, type: 'sine', duration: 0.15, gain: 0.2, attack: 0.005, release: 0.1 }), i * 80);
      });
    },

    levelUp() {
      [400, 600, 800, 1200].forEach((f, i) => {
        setTimeout(() => _tone({ freq: f, type: 'sine', duration: 0.18, gain: 0.25, attack: 0.005, release: 0.1 }), i * 100);
      });
    },

    bossWarning() {
      _tone({ freq: 80, type: 'sawtooth', duration: 1.0, gain: 0.35, attack: 0.05, release: 0.5 });
      _noise({ duration: 0.5, gain: 0.2, hpFreq: 300, attack: 0.01, release: 0.4 });
    },

    /* THE JUMP (update118): the drive spooling up, then the tear. */
    ftlJump() {
      _tone({ freq: 90, freqEnd: 520, type: 'sine', duration: 1.1, gain: 0.22, attack: 0.2, release: 0.2 });
      setTimeout(() => {
        _tone({ freq: 900, freqEnd: 60, type: 'sawtooth', duration: 0.35, gain: 0.2, attack: 0.003, release: 0.3 });
        _noise({ duration: 0.3, gain: 0.18, hpFreq: 500, attack: 0.003, release: 0.25 });
      }, 1050);
    },
    /** THE AIR ALARM'S TICK (update278): two soft, short pips — heard, not grating. Critical: a little higher. */
    airLow(crit = false) {
      if (!ctx) return;
      const t = ctx.currentTime, f = crit ? 1320 : 990;
      _tone({ freq: f, type: 'sine', duration: 0.06, gain: crit ? 0.05 : 0.035, attack: 0.004, release: 0.05 });
      _tone({ freq: f, type: 'sine', duration: 0.06, gain: crit ? 0.05 : 0.035, attack: 0.004, release: 0.05, when: t + 0.13 });
    },
    /** THEIR JUMP-OUT (update278): an enemy hull tearing away — the rising whine and the tear, quick. */
    foeJumpOut() {
      _tone({ freq: 220, freqEnd: 1400, type: 'sine', duration: 0.6, gain: 0.16, attack: 0.05, release: 0.15 });
      setTimeout(() => {
        _tone({ freq: 1200, freqEnd: 80, type: 'sawtooth', duration: 0.3, gain: 0.16, attack: 0.003, release: 0.25 });
        _noise({ duration: 0.25, gain: 0.14, hpFreq: 600, attack: 0.003, release: 0.2 });
      }, 600);
    },
    /** A hull dropping out of a jump in front of you. */
    ftlArrive() {
      _tone({ freq: 1100, freqEnd: 180, type: 'sine', duration: 0.28, gain: 0.2, attack: 0.002, release: 0.2 });
    },

    /* ── SILENT CALLERS (update40) ─────────────────────────
       These three were called with `?.()` from ship.js, station.js and
       wreck.js and NONE of them existed, so optional chaining swallowed
       them and the game was quietly mute in three places: every door in
       the game, every purchase at a station, and a botched dock. That
       is what `?.` buys you — no crash, no sound, no clue. */

    /** A bulkhead door running on its track. */
    /* A PLEASANT CHIME AND A SOFT SLIDE (update264, jj 26.11: „lepszy dźwięk jak otwierasz i zamykasz drzwi — przyjemniejszy
       pik i delikatny dźwięk do zasuwanych i odsuwanych drzwi"). The old one was a square-wave buzz and a hiss. Now two soft
       sine notes — rising as she opens, falling as she shuts — and a low, padded whoosh of the panel on its track. */
    doorMove(opening = true) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const [a, b] = opening ? [784, 1047] : [1047, 784];          // G5 → C6, or back
      _tone({ freq: a, type: 'sine', duration: 0.09, gain: 0.045, attack: 0.006, release: 0.06 });
      _tone({ freq: b, type: 'sine', duration: 0.14, gain: 0.04, attack: 0.008, release: 0.1, when: t + 0.07 });
      _tone({ freq: b * 2, type: 'sine', duration: 0.1, gain: 0.008, attack: 0.008, release: 0.08, when: t + 0.07 });   // a little air on top
      _noise({ duration: 0.38, gain: 0.03, filter: 'lowpass', freq: opening ? 500 : 900, freqEnd: opening ? 1100 : 380, Q: 0.9,
               attack: 0.08, release: 0.2, when: t + 0.03 });
    },

    /** THE PANEL ALONE (update279, jj 30.11: „jak załogant idzie przez zamknięte drzwi, to sound tylko open and close
     *  door, bez pykania — pykanie tylko jak klikasz lub rozkaz dajesz"): the soft slide of doorMove without its chime,
     *  a little thud at the end of its travel. */
    doorSlide(opening = true) {
      if (!ctx) return;
      const t = ctx.currentTime;
      _noise({ duration: 0.42, gain: 0.04, filter: 'lowpass', freq: opening ? 450 : 900, freqEnd: opening ? 1100 : 350, Q: 0.9,
               attack: 0.06, release: 0.22 });
      _tone({ freq: opening ? 95 : 80, type: 'sine', duration: 0.12, gain: 0.05, attack: 0.005, release: 0.1, when: t + 0.36 });
    },

    /* ── THE BERTH (update279; update285, jj 1.12: „dźwięk otwierania i zamykania hangaru lipny, straszne — zmień na coś
       lepszego … dźwięk silników lądowania i wznoszenia też słaby"). Rebuilt as machines, not beeps: every sound is a
       few layers on `_voice` (a source → a filter → a gain, each moved along its own curve, an LFO where a machine
       shakes) — a geared motor and its track for the roof, a latch that clanks, the hiss of its seals; for the drive
       a deep rumble (brown noise), its roar, the turbulence, the turbine's whine. Cued by DockArt as each stage starts. */
    /** The roof leaves: the latch lets go, the motor spins up and drags them along the track, they hit the stop. */
    bayDoors(opening = true) {
      if (!ctx) return;
      const t = ctx.currentTime, len = 1.15;
      _thud(t, 0.035);                                                                       // the latch (no ring — update291)
      _voice({ src: 'noise', filter: { type: 'highpass', freq: [[0, 2600]] }, dur: 0.35,     // the seal lets go
               gain: [[0, 0], [0.01, opening ? 0.05 : 0.02], [0.35, 0]] });
      _voice({ src: 'osc', type: 'sawtooth', freq: [[0, 34], [0.22, 50], [len - 0.2, 50], [len, 38]], dur: len,   // the motor
               filter: { type: 'lowpass', freq: [[0, 320]], Q: 1.2 }, gain: [[0, 0], [0.18, 0.09], [len - 0.15, 0.09], [len, 0]] });   // a steady motor, no knock (update291)
      _voice({ src: 'osc', type: 'sawtooth', freq: [[0, 69], [0.22, 101], [len - 0.2, 101], [len, 77]], dur: len,
               filter: { type: 'lowpass', freq: [[0, 500]] }, gain: [[0, 0], [0.18, 0.03], [len - 0.15, 0.03], [len, 0]] });
      _voice({ src: 'brown', filter: { type: 'lowpass', freq: [[0, 160], [len, 220]], Q: 0.9 }, dur: len,   // the track
               gain: [[0, 0], [0.2, 0.16], [len - 0.15, 0.16], [len, 0]] });   // a smooth run, no 13 Hz knock (update291)
      _voice({ src: 'osc', type: 'sine', freq: [[0, opening ? 380 : 460], [len, opening ? 520 : 360]], dur: len,   // the servo
               gain: [[0, 0], [0.25, 0.012], [len - 0.2, 0.012], [len, 0]], lfo: { rate: 5, depth: 6, freq: true } });
      _thud(t + len - 0.03, 0.06);                                                           // the stop (no ring — update291)
      if (!opening) _voice({ src: 'noise', filter: { type: 'bandpass', freq: [[0, 4200], [0.45, 2500]], Q: 1.5 }, dur: 0.45,   // sealed
                             when: t + len + 0.05, gain: [[0, 0], [0.02, 0.025], [0.45, 0]] });
    },
    /** Her drive bringing her down through the roof (the roar falls as she settles) or lifting her out (it swells,
     *  then fades as she clears the roof). */
    shipThrust(climb = false) {
      if (!ctx) return;
      const len = 2.25, up = (a, b) => (climb ? [[0, a], [len, b]] : [[0, b], [len, a]]);
      const body = climb ? [[0, 0], [0.5, 0.6], [1.4, 1], [len - 0.5, 0.8], [len, 0]]
                         : [[0, 0], [0.12, 1], [1.3, 0.75], [len - 0.35, 0.45], [len, 0]];
      const g = (k) => body.map(([t, v]) => [t, v * k]);
      _voice({ src: 'brown', filter: { type: 'lowpass', freq: up(110, 280), Q: 0.8 }, dur: len, gain: g(0.42) });   // the rumble
      _voice({ src: 'noise', filter: { type: 'bandpass', freq: up(420, 1300), Q: 0.55 }, dur: len, gain: g(0.07) });  // the roar
      _voice({ src: 'noise', filter: { type: 'highpass', freq: [[0, 2200]] }, dur: len, gain: g(0.018),              // turbulence
               lfo: { rate: 17, depth: 0.7 } });
      _voice({ src: 'osc', type: 'sine', freq: [[0, 44]], dur: len, gain: g(0.09), lfo: { rate: 6, depth: 0.3 } });   // the throb
      _voice({ src: 'osc', type: 'triangle', freq: up(560, 1050), dur: len, gain: g(0.01), lfo: { rate: 7, depth: 9, freq: true } });   // the turbine
    },
    /** The gear: the motor's buzz and the hydraulics' hiss, then the feet taking her weight (down) or the lock (up). */
    gearMove(down = true) {
      if (!ctx) return;
      const t = ctx.currentTime, len = 1.15;
      _voice({ src: 'noise', filter: { type: 'highpass', freq: [[0, 1800], [len, 2600]] }, dur: len,
               gain: [[0, 0], [0.05, 0.04], [len - 0.3, 0.025], [len, 0]] });
      _voice({ src: 'osc', type: 'square', freq: [[0, down ? 118 : 92], [len, down ? 92 : 118]], dur: len,
               filter: { type: 'lowpass', freq: [[0, 650]] }, gain: [[0, 0], [0.08, 0.016], [len - 0.1, 0.016], [len, 0]] });   // no 24 Hz rattle (update291)
      if (down) { _thud(t + len, 0.09); _voice({ src: 'brown', filter: { type: 'lowpass', freq: [[0, 140]] }, dur: 0.35, when: t + len, gain: [[0, 0.22], [0.35, 0]] }); }
      else _thud(t + len, 0.05);
    },
    /** A KEYPAD CHIRP while a lock is worked (update291): a short square blip that climbs with the progress `p`, a tick
     *  of static under it — at most one every 0.12 s however many hands are at it. */
    hackTick(p = 0) {
      if (!ctx) return;
      const now = ctx.currentTime;
      if (now - (this._hackTickAt ?? -1) < 0.12) return;
      this._hackTickAt = now;
      const f = 620 + 520 * Math.max(0, Math.min(1, p));
      _voice({ src: 'osc', type: 'square', freq: [[0, f], [0.045, f * 1.04]], dur: 0.05, filter: { type: 'lowpass', freq: [[0, 2400]] },
               gain: [[0, 0], [0.004, 0.018], [0.05, 0]] });
      _voice({ src: 'noise', filter: { type: 'bandpass', freq: [[0, 3200]], Q: 2 }, dur: 0.03, gain: [[0, 0.008], [0.03, 0]] });
    },
    /** THE LOCK GIVES (update291): two rising confirm tones and the bolts drawn back. */
    hackDone() {
      if (!ctx) return;
      const t = ctx.currentTime;
      _voice({ src: 'osc', type: 'square', freq: [[0, 880]], dur: 0.07, filter: { type: 'lowpass', freq: [[0, 2600]] }, gain: [[0, 0], [0.005, 0.02], [0.07, 0]] });
      _voice({ src: 'osc', type: 'square', freq: [[0, 1320]], dur: 0.1, when: t + 0.08, filter: { type: 'lowpass', freq: [[0, 2600]] }, gain: [[0, 0], [0.005, 0.022], [0.1, 0]] });
      _thud(t + 0.16, 0.05);
      _voice({ src: 'noise', filter: { type: 'bandpass', freq: [[0, 1800], [0.12, 900]], Q: 1.2 }, dur: 0.14, when: t + 0.16, gain: [[0, 0.03], [0.14, 0]] });
    },
    /** The engines winding down after she settles (a falling whine, the rush dying), or spooling up before she lifts. */
    engineSpool(up = false) {
      if (!ctx) return;
      const len = 0.9;
      _voice({ src: 'osc', type: 'sine', freq: up ? [[0, 180], [len, 1150]] : [[0, 1150], [len, 160]], dur: len,
               gain: up ? [[0, 0], [len * 0.7, 0.02], [len, 0.012]] : [[0, 0.02], [len * 0.6, 0.012], [len, 0]] });
      _voice({ src: 'noise', filter: { type: 'bandpass', freq: up ? [[0, 300], [len, 1400]] : [[0, 1400], [len, 250]], Q: 0.7 }, dur: len,
               gain: up ? [[0, 0], [len, 0.06]] : [[0, 0.06], [len, 0]] });
      _voice({ src: 'brown', filter: { type: 'lowpass', freq: [[0, 150]] }, dur: len,
               gain: up ? [[0, 0], [len, 0.2]] : [[0, 0.2], [len, 0]] });
    },

    /** A lift cabin settling at its floor (update172) — a soft clunk,
     *  quiet, and not more than a few a second however many lifts run. */
    liftStop() {
      if (!ctx) return;
      if (ctx.currentTime - _liftAt < 0.25) return;
      _liftAt = ctx.currentTime;
      _tone({ freq: 95, freqEnd: 60, type: 'sine', duration: 0.13, gain: 0.08, attack: 0.003, release: 0.1 });
      _noise({ duration: 0.06, gain: 0.04, filter: 'lowpass', freq: 700, release: 0.05 });
    },

    /** Coins into the slot at a station counter. */
    scrapPickup() {
      _tone({ freq: 1200, freqEnd: 1650, type: 'sine', duration: 0.09,
              gain: 0.2, attack: 0.002, release: 0.06 });
      _tone({ freq: 800, type: 'sine', duration: 0.06, gain: 0.12,
              attack: 0.002, release: 0.05 });
    },

    /** Metal on metal — a hard dock, a hull knock. */
    hullHit() {
      _tone({ freq: 140, freqEnd: 60, type: 'sawtooth', duration: 0.22,
              gain: 0.32, attack: 0.002, release: 0.18 });
      _noise({ duration: 0.16, gain: 0.22, hpFreq: 200, attack: 0.001, release: 0.14 });
    },

    /** Something chewing through a loom, then the loom letting go. */
    ratChew() {
      _noise({ duration: 0.18, gain: 0.12, hpFreq: 2600, attack: 0.005, release: 0.12 });
      _tone({ freq: 1500, freqEnd: 300, type: 'square', duration: 0.16,
              gain: 0.16, attack: 0.002, release: 0.12 });
    },
  };
  let _liftAt = -1;

  /**
   * Hover cue, edge-triggered.
   *
   * `uiHover` was defined on day one and never called once — every
   * button in the game highlights silently. It cannot simply be played
   * from a `hot` test, because that is true on EVERY frame the pointer
   * rests on the button: 60 chirps a second. Pass a stable id and this
   * fires once, when the pointer moves onto something new.
   */
  let _lastHover = null;
  /* NO PING-PONG (update351, jj: „w base home jak daję na przycisk LOADOUT, to loopuje dźwięk, jakby cały czas
     klikał"): two places hot under one pointer — a button over a roof — asked for their cue in turn every frame,
     A, B, A, B, and each change chirped. A cue that only goes back to the one before it within a moment is the
     same pointer on the same spot: it changes the id and stays quiet. */
  const HOVER_PINGPONG_MS = 400;
  let _prevHover = null, _hoverAt = 0;
  function hoverCue(id) {
    if (id === _lastHover) return false;
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const back = id === _prevHover && now - _hoverAt < HOVER_PINGPONG_MS;
    _prevHover = _lastHover; _lastHover = id; _hoverAt = now;
    if (id !== null && id !== undefined && !back) SFX.uiHover();
    return true;
  }

  // ── Procedural music (update172) ─────────────────────────

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const mod12 = (n) => ((n % 12) + 12) % 12;

  /* THE SONGS. Chords are semitones from `root`, the chord's own root
     FIRST (the bass plays it). `bpc` bars per chord, so four chords
     make an eight-bar loop and the melody a sixteen-bar phrase (A, A').
     Drum patterns and every mix row are indexed by TENSION 0/1/2. */
  const SONGS = {
    /* The map: A dorian, slow and wide — Am, G, D, Em. */
    explore: {
      bpm: 76, root: 57, scale: [0, 2, 3, 5, 7, 9, 10], bpc: 2, tension: 0,
      chords: [[0, 3, 7], [-2, 2, 5], [-7, -3, 0], [-5, -2, 2]],
      pad:   { voice: 'padSoft', oct: 0, cutoff: [900, 1300, 2000] },
      bass:  { voice: 'sub', pattern: [[0, 8, 0], [8, 6, 0], [14, 2, 7]], cutoff: [1500, 1500, 1800] },
      drums: { kick:  ['x.......x.......', 'x.......x.......', 'x.....x.x.......'],
               snare: ['................', '....x.......x...', '....x.......x...'],
               hat:   ['................', '..x...x...x...x.', 'x.x.x.x.x.x.x.x.'] },
      lead:  { voice: 'bell', oct: 12, span: 14, density: 0.6, rhythms: ['long', 'whole', 'walk'], cutoff: [6000, 6000, 7000] },
      arp:   { voice: 'arp', oct: 12, rate: 2, cutoff: [2500, 3000, 4000] },
      mix: [ { pad: 1,   bass: 0.55, drums: 0,    lead: 0.8, arp: 0 },
             { pad: 1,   bass: 0.8,  drums: 0.55, lead: 0.8, arp: 0.5 },
             { pad: 1,   bass: 1,    drums: 0.9,  lead: 0.9, arp: 0.9 } ],
    },
    /* A port: F lydian, warm and busy — F, G, C, Am, chords in stabs. */
    station: {
      bpm: 96, root: 53, scale: [0, 2, 4, 6, 7, 9, 11], bpc: 2, tension: 0,
      chords: [[0, 4, 7], [2, 6, 9], [-5, -1, 2], [4, 7, 11]],
      pad:   { voice: 'stab', oct: 0, stabs: [[0, 3], [6, 2], [10, 3]], cutoff: [2200, 2600, 3200] },
      bass:  { voice: 'sub', pattern: [[0, 3, 0], [4, 2, 7], [6, 2, 12], [8, 3, 0], [12, 2, 7], [14, 2, 12]], cutoff: [1600, 1600, 1900] },
      drums: { kick:  ['x.......x.......', 'x.......x.x.....', 'x...x...x...x...'],
               snare: ['....x.......x...', '....x.......x...', '....x.......x..x'],
               hat:   ['..x...x...x...x.', '..x...x...x...x.', 'x.xxx.xxx.xxx.xx'] },
      lead:  { voice: 'pluck', oct: 12, span: 14, density: 0.8, rhythms: ['walk', 'call', 'sync'], cutoff: [5000, 5000, 6000] },
      arp:   { voice: 'arp', oct: 24, rate: 2, cutoff: [3000, 3500, 4500] },
      mix: [ { pad: 0.8,  bass: 0.8, drums: 0.4, lead: 0.75, arp: 0.3 },
             { pad: 0.85, bass: 0.9, drums: 0.6, lead: 0.8,  arp: 0.5 },
             { pad: 0.9,  bass: 1,   drums: 0.8, lead: 0.85, arp: 0.7 } ],
    },
    /* A fight: E minor, driving — Em, C, D, B. */
    combat: {
      bpm: 126, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], bpc: 2, tension: 1,
      chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]],
      pad:   { voice: 'pad', oct: 0, cutoff: [700, 1100, 1900] },
      bass:  { voice: 'pulse', pattern: [[0, 2, 0], [2, 2, 0], [4, 2, 12], [6, 2, 0], [8, 2, 0], [10, 2, 0], [12, 2, 12], [14, 2, 7]], cutoff: [700, 900, 1300] },
      drums: { kick:  ['x.......x.......', 'x..x....x..x....', 'x..x..x.x..x..x.'],
               snare: ['................', '....x.......x...', '....x.......x.xx'],
               hat:   ['..x...x...x...x.', '..x...x...x...x.', 'x.xxx.x.x.xxx.x.'] },
      lead:  { voice: 'saw', oct: 12, span: 15, density: 0.75, rhythms: ['drive', 'call', 'sync'], cutoff: [1800, 2400, 3200] },
      arp:   { voice: 'arp', oct: 12, rate: 1, cutoff: [1500, 2200, 3500] },
      mix: [ { pad: 0.9, bass: 0.5, drums: 0.25, lead: 0,   arp: 0 },
             { pad: 0.8, bass: 1,   drums: 0.85, lead: 0.6, arp: 0.2 },
             { pad: 0.9, bass: 1,   drums: 1,    lead: 0.8, arp: 0.85 } ],
    },
    /* The boss: C phrygian, heavy and galloping — Cm, Db, Bbm, G. */
    boss: {
      bpm: 108, root: 48, scale: [0, 1, 3, 5, 7, 8, 10], bpc: 2, tension: 1,
      chords: [[0, 3, 7], [1, 5, 8], [-2, 1, 5], [-5, -1, 2]],
      pad:   { voice: 'pad', oct: 0, cutoff: [600, 900, 1500] },
      bass:  { voice: 'pulse', pattern: [[0, 1, 0], [1, 1, 0], [2, 2, 0], [4, 1, 0], [5, 1, 0], [6, 2, 12], [8, 1, 0], [9, 1, 0], [10, 2, 0], [12, 1, 0], [13, 1, 0], [14, 2, 7]], cutoff: [600, 800, 1100] },
      drums: { kick:  ['x.....x.x.......', 'x..x..x.x..x..x.', 'x.xx..x.x.xx..x.'],
               snare: ['........x.......', '....x.......x...', '....x.......x.xx'],
               hat:   ['x...x...x...x...', 'x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
               tom:   ['................', '..............x.', '..........x.x.xx'] },
      lead:  { voice: 'brass', oct: 12, span: 12, density: 0.7, rhythms: ['long', 'drive', 'whole'], cutoff: [1400, 1900, 2600] },
      arp:   { voice: 'arpSaw', oct: 12, rate: 1, cutoff: [1200, 1800, 2800] },
      mix: [ { pad: 1,   bass: 0.7, drums: 0.4, lead: 0.5,  arp: 0 },
             { pad: 0.9, bass: 1,   drums: 0.9, lead: 0.7,  arp: 0.3 },
             { pad: 1,   bass: 1,   drums: 1,   lead: 0.85, arp: 0.9 } ],
    },

    /* ══ MORE SONGS (update261, jj 25.11: „więcej rodzajów muzyki, szczególnie w bazie jest fajna, ale ile można słuchać
     * tego samego") ══ Each mode has a PLAYLIST now (below): a song plays its few minutes, then the next one of the same
     * mode comes in on a crossfade — and the next visit to a mode starts on its next song. Same band, same rules
     * (the tests check every song's key, its bass and its melody's way home). */

    /* The base, a morning in the hangar: D mixolydian, unhurried — D, C, G, Am; a plucked tune, brushed drums. */
    base_a: {
      bpm: 84, root: 50, scale: [0, 2, 4, 5, 7, 9, 10], bpc: 2, tension: 0,
      chords: [[0, 4, 7], [-2, 2, 5], [5, 9, 12], [7, 10, 14]],
      pad:   { voice: 'padSoft', oct: 0, cutoff: [1000, 1400, 2100] },
      bass:  { voice: 'sub', pattern: [[0, 6, 0], [6, 2, 7], [8, 8, 0]], cutoff: [1500, 1500, 1800] },
      drums: { kick:  ['x.......x.......', 'x.......x.......', 'x.....x.x.......'],
               snare: ['................', '....x.......x...', '....x.......x...'],
               hat:   ['..x.......x.....', '..x...x...x...x.', 'x.x.x.x.x.x.x.x.'] },
      lead:  { voice: 'pluck', oct: 12, span: 14, density: 0.65, rhythms: ['walk', 'long', 'call'], cutoff: [5000, 5500, 6500] },
      arp:   { voice: 'glass', oct: 24, rate: 2, cutoff: [3000, 3500, 4500] },
      mix: [ { pad: 1,   bass: 0.6,  drums: 0.25, lead: 0.8, arp: 0.25 },
             { pad: 1,   bass: 0.8,  drums: 0.55, lead: 0.85, arp: 0.5 },
             { pad: 1,   bass: 1,    drums: 0.85, lead: 0.9, arp: 0.8 } ],
    },
    /* The base at night: F major, slow sevenths — Fmaj7, Dm7, Bbmaj7, C; a glass bell, almost nothing else. */
    base_b: {
      bpm: 70, root: 53, scale: [0, 2, 4, 5, 7, 9, 11], bpc: 2, tension: 0,
      chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [7, 11, 14]],
      pad:   { voice: 'padSoft', oct: 0, cutoff: [800, 1200, 1800] },
      bass:  { voice: 'sub', pattern: [[0, 8, 0], [8, 8, 7]], cutoff: [1300, 1300, 1600] },
      drums: { kick:  ['x.........x.....', 'x.........x.....', 'x.....x...x.....'],
               snare: ['................', '........x.......', '....x.......x...'],
               hat:   ['................', '....x.......x...', '..x...x...x...x.'] },
      lead:  { voice: 'glass', oct: 12, span: 12, density: 0.5, rhythms: ['long', 'whole', 'walk'], cutoff: [5000, 5000, 6000] },
      arp:   { voice: 'arp', oct: 24, rate: 4, cutoff: [2400, 2800, 3600] },
      mix: [ { pad: 1,   bass: 0.5,  drums: 0.15, lead: 0.85, arp: 0.2 },
             { pad: 1,   bass: 0.7,  drums: 0.45, lead: 0.85, arp: 0.4 },
             { pad: 1,   bass: 0.9,  drums: 0.75, lead: 0.9, arp: 0.7 } ],
    },
    /* The map, Mare Imbrium: E aeolian, wide and lonely — Em, C, G, D; a reed over the pad. */
    explore_b: {
      bpm: 72, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], bpc: 2, tension: 0,
      chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]],
      pad:   { voice: 'padSoft', oct: 0, cutoff: [900, 1300, 2000] },
      bass:  { voice: 'sub', pattern: [[0, 10, 0], [10, 6, 7]], cutoff: [1400, 1400, 1700] },
      drums: { kick:  ['x...............', 'x.......x.......', 'x.....x.x.......'],
               snare: ['................', '....x.......x...', '....x.......x...'],
               hat:   ['................', '..x...x...x...x.', 'x.x.x.x.x.x.x.x.'] },
      lead:  { voice: 'reed', oct: 12, span: 14, density: 0.55, rhythms: ['long', 'whole', 'walk'], cutoff: [3500, 4000, 5000] },
      arp:   { voice: 'arp', oct: 12, rate: 2, cutoff: [2500, 3000, 4000] },
      mix: [ { pad: 1,   bass: 0.55, drums: 0,    lead: 0.8, arp: 0 },
             { pad: 1,   bass: 0.8,  drums: 0.5,  lead: 0.8, arp: 0.45 },
             { pad: 1,   bass: 1,    drums: 0.85, lead: 0.9, arp: 0.85 } ],
    },
    /* The map, low orbit: G lydian, light and moving — G, A, Em, D; a pluck that walks. */
    explore_c: {
      bpm: 80, root: 55, scale: [0, 2, 4, 6, 7, 9, 11], bpc: 2, tension: 0,
      chords: [[0, 4, 7], [2, 6, 9], [-3, 0, 4], [-5, -1, 2]],
      pad:   { voice: 'padSoft', oct: -12, cutoff: [1000, 1400, 2100] },
      bass:  { voice: 'sub', pattern: [[0, 4, 0], [6, 2, 7], [8, 6, 0], [14, 2, 12]], cutoff: [1500, 1500, 1800] },
      drums: { kick:  ['x.......x.......', 'x.......x.......', 'x.....x.x.....x.'],
               snare: ['................', '....x.......x...', '....x.......x...'],
               hat:   ['................', 'x...x...x...x...', 'x.x.x.x.x.x.x.x.'] },
      lead:  { voice: 'pluck', oct: 12, span: 14, density: 0.6, rhythms: ['walk', 'sync', 'long'], cutoff: [5000, 5500, 6500] },
      arp:   { voice: 'glass', oct: 12, rate: 2, cutoff: [3000, 3500, 4500] },
      mix: [ { pad: 0.9, bass: 0.55, drums: 0,    lead: 0.8, arp: 0.35 },
             { pad: 0.9, bass: 0.8,  drums: 0.5,  lead: 0.85, arp: 0.55 },
             { pad: 1,   bass: 1,    drums: 0.85, lead: 0.9, arp: 0.85 } ],
    },
    /* A port, the promenade: Bb mixolydian, a market's bounce — Bb, Ab, Eb, Fm; stabs and a pluck. */
    station_b: {
      bpm: 102, root: 46, scale: [0, 2, 4, 5, 7, 9, 10], bpc: 2, tension: 0,
      chords: [[0, 4, 7], [-2, 2, 5], [5, 9, 12], [7, 10, 14]],
      pad:   { voice: 'stab', oct: 12, stabs: [[0, 2], [3, 2], [8, 2], [11, 3]], cutoff: [2200, 2600, 3200] },
      bass:  { voice: 'sub', pattern: [[0, 3, 0], [3, 1, 12], [4, 2, 7], [8, 3, 0], [11, 1, 12], [12, 2, 7], [14, 2, 12]], cutoff: [1600, 1600, 1900] },
      drums: { kick:  ['x.......x.......', 'x.......x.x.....', 'x...x...x...x...'],
               snare: ['....x.......x...', '....x.......x...', '....x.......x..x'],
               hat:   ['..x...x...x...x.', 'x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'] },
      lead:  { voice: 'pluck', oct: 24, span: 14, density: 0.75, rhythms: ['call', 'sync', 'walk'], cutoff: [5000, 5000, 6000] },
      arp:   { voice: 'arp', oct: 24, rate: 2, cutoff: [3000, 3500, 4500] },
      mix: [ { pad: 0.8,  bass: 0.8, drums: 0.45, lead: 0.75, arp: 0.25 },
             { pad: 0.85, bass: 0.9, drums: 0.65, lead: 0.8,  arp: 0.45 },
             { pad: 0.9,  bass: 1,   drums: 0.85, lead: 0.85, arp: 0.7 } ],
    },
    /* A fight, broadside: D minor, faster — Dm, Bb, C, A; the saw lead over a pulsing bass. */
    combat_b: {
      bpm: 132, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], bpc: 2, tension: 1,
      chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [7, 11, 14]],
      pad:   { voice: 'pad', oct: 0, cutoff: [700, 1100, 1900] },
      bass:  { voice: 'pulse', pattern: [[0, 2, 0], [2, 1, 0], [3, 1, 0], [4, 2, 12], [6, 2, 0], [8, 2, 0], [10, 1, 0], [11, 1, 0], [12, 2, 12], [14, 2, 7]], cutoff: [700, 900, 1300] },
      drums: { kick:  ['x.......x.......', 'x..x....x..x....', 'x..x..x.x..x..x.'],
               snare: ['................', '....x.......x...', '....x.......x.xx'],
               hat:   ['..x...x...x...x.', 'x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
               tom:   ['................', '................', '............x.x.'] },
      lead:  { voice: 'saw', oct: 12, span: 15, density: 0.75, rhythms: ['drive', 'sync', 'call'], cutoff: [1800, 2400, 3200] },
      arp:   { voice: 'arp', oct: 12, rate: 1, cutoff: [1500, 2200, 3500] },
      mix: [ { pad: 0.9, bass: 0.5, drums: 0.3, lead: 0,   arp: 0 },
             { pad: 0.8, bass: 1,   drums: 0.85, lead: 0.6, arp: 0.25 },
             { pad: 0.9, bass: 1,   drums: 1,    lead: 0.8, arp: 0.85 } ],
    },
    /* A fight, hull breach: F# phrygian, close and dark — F#m, G, E, D; a brass call. */
    combat_c: {
      bpm: 120, root: 54, scale: [0, 1, 3, 5, 7, 8, 10], bpc: 2, tension: 1,
      chords: [[0, 3, 7], [1, 5, 8], [-2, 2, 5], [-4, 0, 3]],
      pad:   { voice: 'pad', oct: -12, cutoff: [600, 1000, 1700] },
      bass:  { voice: 'pulse', pattern: [[0, 2, 0], [3, 2, 0], [6, 2, 0], [8, 2, 12], [10, 2, 0], [12, 2, 7], [14, 2, 0]], cutoff: [600, 850, 1200] },
      drums: { kick:  ['x.........x.....', 'x..x......x..x..', 'x..x..x...x..x.x'],
               snare: ['................', '....x.......x...', '....x..x....x.xx'],
               hat:   ['x...x...x...x...', 'x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
               tom:   ['................', '..............x.', '..........x.x.xx'] },
      lead:  { voice: 'brass', oct: 12, span: 12, density: 0.7, rhythms: ['long', 'drive', 'call'], cutoff: [1400, 2000, 2800] },
      arp:   { voice: 'arpSaw', oct: 12, rate: 1, cutoff: [1200, 1800, 2800] },
      mix: [ { pad: 1,   bass: 0.55, drums: 0.3, lead: 0,   arp: 0 },
             { pad: 0.9, bass: 1,    drums: 0.85, lead: 0.65, arp: 0.25 },
             { pad: 1,   bass: 1,    drums: 1,    lead: 0.85, arp: 0.85 } ],
    },
    /* A boss, the carrier: A harmonic minor — Am, F, Dm, E; brass over a gallop. */
    boss_b: {
      bpm: 112, root: 45, scale: [0, 2, 3, 5, 7, 8, 11], bpc: 2, tension: 1,
      chords: [[0, 3, 7], [-4, 0, 3], [5, 8, 12], [7, 11, 14]],
      pad:   { voice: 'pad', oct: 12, cutoff: [600, 900, 1500] },
      bass:  { voice: 'pulse', pattern: [[0, 1, 0], [1, 1, 0], [2, 2, 0], [4, 1, 0], [5, 1, 0], [6, 2, 12], [8, 1, 0], [9, 1, 0], [10, 2, 0], [12, 1, 0], [13, 1, 0], [14, 2, 7]], cutoff: [600, 800, 1100] },
      drums: { kick:  ['x.....x.x.......', 'x..x..x.x..x..x.', 'x.xx..x.x.xx..x.'],
               snare: ['........x.......', '....x.......x...', '....x.......x.xx'],
               hat:   ['x...x...x...x...', 'x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.'],
               tom:   ['................', '..............x.', '..........x.x.xx'] },
      lead:  { voice: 'brass', oct: 24, span: 12, density: 0.7, rhythms: ['long', 'drive', 'whole'], cutoff: [1400, 1900, 2600] },
      arp:   { voice: 'arpSaw', oct: 24, rate: 1, cutoff: [1200, 1800, 2800] },
      mix: [ { pad: 1,   bass: 0.7, drums: 0.4, lead: 0.5,  arp: 0 },
             { pad: 0.9, bass: 1,   drums: 0.9, lead: 0.7,  arp: 0.3 },
             { pad: 1,   bass: 1,   drums: 1,   lead: 0.85, arp: 0.9 } ],
    },
  };
  /* THE PLAYLISTS (update261): what each mode the game asks for plays, in turn. The base opens on the map's own
     song — the one jj likes — and goes on to its two of its own. */
  const PLAYLISTS = {
    explore: ['explore', 'explore_b', 'explore_c'],
    base:    ['explore', 'base_a', 'base_b'],
    station: ['station', 'station_b'],
    combat:  ['combat', 'combat_b', 'combat_c'],
    boss:    ['boss', 'boss_b'],
  };
  /** About this long a song, then the next of its mode (update261). */
  const SONG_SECONDS = 150;
  const _turn = {};                                  // mode → how many times it has started
  function _trackFor(mode, advance) {
    const list = PLAYLISTS[mode];
    if (!list) return mode;
    const n = _turn[mode] ?? 0;
    if (advance) _turn[mode] = n + 1;
    return list[n % list.length];
  }
  function _barsFor(def) { return Math.max(16, Math.round(SONG_SECONDS / (240 / def.bpm) / 8) * 8); }
  const LAYERS = ['pad', 'bass', 'drums', 'lead', 'arp'];
  const DRUM_HITS = ['kick', 'snare', 'hat', 'tom'];

  /* Rhythms of one bar of melody: [step, length] in sixteenths. */
  const RHYTHMS = {
    long:  [[0, 6], [6, 2], [8, 8]],
    whole: [[0, 16]],
    walk:  [[0, 4], [4, 2], [6, 2], [8, 6], [14, 2]],
    call:  [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]],
    sync:  [[2, 2], [4, 2], [6, 2], [8, 4], [12, 2], [14, 2]],
    drive: [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]],
  };

  /* REAL TRACKS, ONE DAY. Name an OGG per mode here (or call
     Audio.setTrack) and that mode plays the file, looped, through the
     same crossfades — the synth stays as the fallback. */
  const MUSIC_FILES = {
    /* THE TITLE'S OWN MUSIC (update387, jj 26.12: „ta muzyczka na początku [zwiastuna] fajna, trzeba ją do gry włożyć"):
       the trailer's opening, written out as a loop of 62.4 s (24 bars) that joins its own start */
    title: 'art/music_title.mp3',
  };
  /** Where a file's loop runs, in seconds: the decoder's own padding stays outside it. */
  const FILE_LOOP = { title: [0.15, 62.55] };

  function _songDef(mode) { return SONGS[mode] || SONGS.explore; }

  /* A small deterministic generator: the same song is the same song
     every time it is played, and the tests can read it. */
  function _rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function _hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function chordOf(mode, bar) {
    const d = _songDef(mode);
    const loop = d.chords.length * d.bpc;
    return d.chords[Math.floor(mod12Bar(bar, loop) / d.bpc)];
  }
  function mod12Bar(bar, loop) { return ((bar % loop) + loop) % loop; }

  /** Pitch classes a melody note may sit on over this chord: every
   *  chord tone, and the scale tones NOT a semitone from one of them —
   *  a passing D over a B-major chord's D♯ is the clash this keeps out. */
  function _pools(d, chord, lo, hi) {
    const cpc = chord.map(mod12);
    const clash = (pc) => cpc.some(c => { const x = Math.abs(c - pc); return Math.min(x, 12 - x) === 1; });
    const chordT = [], weakT = [];
    for (let m = lo; m <= hi; m++) {
      const pc = mod12(m - d.root);
      if (cpc.includes(pc)) { chordT.push(m); weakT.push(m); }
      else if (d.scale.includes(pc) && !clash(pc)) weakT.push(m);
    }
    return { chordT, weakT };
  }

  function _nearest(pool, target, prev, rng) {
    const sorted = pool.slice().sort((a, b) => (Math.abs(a - target) - Math.abs(b - target)) || (a - b));
    if (sorted.length > 1 && sorted[0] === prev && rng() < 0.6) return sorted[1];
    return sorted[0];
  }

  /* THE MELODY (update172): sixteen bars, A then A'. Strong beats sit
     on chord tones, the rest step through the scale, every phrase ends
     home on a chord tone. Some bars of a sparse song are left to breathe. */
  const _phraseCache = {};
  function _genBars(mode, rng, bars, from, to, prev) {
    const d = _songDef(mode), L = d.lead;
    const lo = d.root + L.oct, hi = lo + L.span;
    for (let b = from; b < to; b++) {
      const chord = chordOf(mode, b);
      if (b > 0 && rng() > L.density) { bars[b] = []; continue; }
      const rh = RHYTHMS[L.rhythms[Math.floor(rng() * L.rhythms.length)]] || RHYTHMS.long;
      const { chordT, weakT } = _pools(d, chord, lo, hi);
      const notes = [];
      rh.forEach(([step, len], i) => {
        const strong = step === 0 || step === 8 || len >= 6 || i === rh.length - 1;
        const pool = strong ? chordT : weakT;
        const move = [-4, -2, -1, 1, 2, 3][Math.floor(rng() * 6)];
        const target = Math.max(lo, Math.min(hi, prev + move));
        const midi = _nearest(pool, target, prev, rng);
        notes.push({ step, len, midi });
        prev = midi;
      });
      bars[b] = notes;
    }
    return prev;
  }
  function _phrase(mode) {
    if (_phraseCache[mode]) return _phraseCache[mode];
    const d = _songDef(mode), L = d.lead;
    const lo = d.root + L.oct, hi = lo + L.span;
    const bars = new Array(16);
    const rngA = _rng(_hashStr(mode) ^ 0x9e3779b9);
    const start = _pools(d, chordOf(mode, 0), lo, hi).chordT;
    let prev = start[Math.floor(start.length / 2)] ?? lo;
    prev = _genBars(mode, rngA, bars, 0, 8, prev);
    // A': the first six bars again, a new ending
    for (let b = 8; b < 14; b++) bars[b] = bars[b - 8].map(n => ({ ...n }));
    const rngB = _rng(_hashStr(mode) ^ 0x7f4a7c15);
    const last6 = bars[13].length ? bars[13][bars[13].length - 1].midi : prev;
    _genBars(mode, rngB, bars, 14, 16, last6);
    // both halves land home: the last note of bars 7 and 15 on a chord tone near the root
    [7, 15].forEach(b => {
      if (!bars[b].length) bars[b] = [{ step: 0, len: 16, midi: lo }];
      const home = _pools(d, chordOf(mode, b), lo, hi).chordT;
      const n = bars[b][bars[b].length - 1];
      n.midi = home.slice().sort((a, c) => Math.abs(a - lo) - Math.abs(c - lo))[0] ?? n.midi;
    });
    return (_phraseCache[mode] = bars);
  }

  /**
   * ONE BAR OF A SONG, as data (update172): what each layer plays at
   * which sixteenth. Pure — same mode, bar and tension, same bar — so
   * the scheduler and the tests read the same music.
   */
  const _barCache = {};
  function composeBar(mode, bar, tension = 1) {
    const d = _songDef(mode);
    const t = Math.max(0, Math.min(2, tension | 0));
    const loop = d.chords.length * d.bpc;
    const b16 = ((bar % 16) + 16) % 16;
    const key = `${SONGS[mode] ? mode : 'explore'}|${((bar % 48) + 48) % 48}|${t}`;
    if (_barCache[key]) return _barCache[key];
    const chord = chordOf(mode, bar);
    const ev = [];

    // pad: a held chord where the chord starts, or the song's stabs
    if (d.pad.stabs) {
      d.pad.stabs.forEach(([step, len]) => chord.forEach(c =>
        ev.push({ layer: 'pad', step, len, midi: d.root + d.pad.oct + c, vel: 1 })));
    } else if (mod12Bar(bar, loop) % d.bpc === 0) {
      chord.forEach(c => ev.push({ layer: 'pad', step: 0, len: 16 * d.bpc, midi: d.root + d.pad.oct + c, vel: 1 }));
    }
    // bass: the chord's root, its octave and fifth, two octaves down
    d.bass.pattern.forEach(([step, len, iv]) => {
      let m = d.root - 12 + chord[0] + iv;
      while (m > d.root - 5) m -= 12;
      while (m < d.root - 26) m += 12;
      ev.push({ layer: 'bass', step, len, midi: m, vel: step % 4 === 0 ? 1 : 0.8 });
    });
    // drums: the row for this tension
    DRUM_HITS.forEach(hit => {
      const row = d.drums[hit]?.[t];
      if (!row) return;
      for (let s = 0; s < 16; s++) if (row[s] === 'x') {
        ev.push({ layer: 'drums', step: s, len: 1, hit, vel: s % 4 === 0 ? 1 : hit === 'hat' && s % 2 ? 0.5 : 0.75 });   // the off-sixteenth hats soft (update287)
      }
    });
    // lead: this bar of the sixteen-bar phrase
    (_phrase(mode)[b16] || []).forEach(n => ev.push({ layer: 'lead', step: n.step, len: n.len, midi: n.midi, vel: 1 }));
    // arp: the chord walked up and back, every `rate` sixteenths
    const tones = chord.concat(chord.map(c => c + 12));
    const walk = tones.concat(tones.slice(1, -1).reverse());
    for (let s = 0, i = 0; s < 16; s += d.arp.rate, i++) {
      ev.push({ layer: 'arp', step: s, len: d.arp.rate, midi: d.root + d.arp.oct + walk[i % walk.length], vel: s % 4 === 0 ? 1 : 0.7 });
    }
    return (_barCache[key] = ev);
  }

  /** Every playable voice, one place. `dest` is a layer's (or a stinger's) input. */
  function _note(dest, voice, midi, t, dur, vel = 1) {
    const f = mtof(midi);
    switch (voice) {
      case 'padSoft': {
        const d = dur + 0.8;
        _tone({ freq: f, type: 'triangle', duration: d, gain: 0.06 * vel, attack: 0.45, release: 0.8, detune: 6, destination: dest, when: t });
        _tone({ freq: f, type: 'sine', duration: d, gain: 0.05 * vel, attack: 0.6, release: 0.8, detune: -6, destination: dest, when: t });
        break;
      }
      case 'pad': {
        const d = dur + 0.5;
        _tone({ freq: f, type: 'sawtooth', duration: d, gain: 0.04 * vel, attack: 0.3, release: 0.6, detune: 8, destination: dest, when: t });
        _tone({ freq: f, type: 'sawtooth', duration: d, gain: 0.04 * vel, attack: 0.3, release: 0.6, detune: -8, destination: dest, when: t });
        break;
      }
      case 'stab':
        _tone({ freq: f, type: 'triangle', duration: Math.max(0.12, dur), gain: 0.07 * vel, attack: 0.004, decay: 0.12, sustain: 0.35, release: 0.08, destination: dest, when: t });
        _tone({ freq: f, type: 'sawtooth', duration: 0.1, gain: 0.025 * vel, attack: 0.003, release: 0.06, destination: dest, when: t });
        break;
      case 'sub':
        _tone({ freq: f, type: 'sine', duration: dur, gain: 0.28 * vel, attack: 0.01, release: 0.08, destination: dest, when: t });
        _tone({ freq: f * 2, type: 'triangle', duration: dur, gain: 0.04 * vel, attack: 0.01, release: 0.06, destination: dest, when: t });
        break;
      case 'pulse':
        _tone({ freq: f, type: 'sawtooth', duration: dur * 0.9, gain: 0.13 * vel, attack: 0.004, release: 0.05, destination: dest, when: t });
        _tone({ freq: f, type: 'sine', duration: dur * 0.9, gain: 0.2 * vel, attack: 0.004, release: 0.05, destination: dest, when: t });
        break;
      case 'bell':
        _tone({ freq: f, type: 'sine', duration: Math.max(0.5, dur), gain: 0.09 * vel, attack: 0.004, decay: 0.3, sustain: 0.35, release: 0.45, destination: dest, when: t });
        _tone({ freq: f * 2.005, type: 'sine', duration: 0.6, gain: 0.025 * vel, attack: 0.003, decay: 0.15, sustain: 0.2, release: 0.3, destination: dest, when: t });
        break;
      case 'pluck':
        _tone({ freq: f, type: 'triangle', duration: Math.max(0.15, dur), gain: 0.09 * vel, attack: 0.003, decay: 0.15, sustain: 0.3, release: 0.1, destination: dest, when: t });
        _tone({ freq: f * 2, type: 'square', duration: 0.08, gain: 0.012 * vel, attack: 0.002, release: 0.05, destination: dest, when: t });
        break;
      case 'saw':
        _tone({ freq: f, type: 'sawtooth', duration: dur, gain: 0.06 * vel, attack: 0.012, release: 0.08, detune: 5, destination: dest, when: t });
        _tone({ freq: f, type: 'sawtooth', duration: dur, gain: 0.04 * vel, attack: 0.012, release: 0.08, detune: -5, destination: dest, when: t });
        break;
      case 'brass':
        _tone({ freq: f, type: 'sawtooth', duration: dur, gain: 0.07 * vel, attack: 0.06, release: 0.12, destination: dest, when: t });
        _tone({ freq: f / 2, type: 'square', duration: dur, gain: 0.025 * vel, attack: 0.08, release: 0.12, destination: dest, when: t });
        break;
      case 'glass':                                   // update261: a soft bell, a fifth and an octave in it
        _tone({ freq: f, type: 'sine', duration: Math.max(0.4, dur), gain: 0.07 * vel, attack: 0.006, decay: 0.4, sustain: 0.3, release: 0.6, destination: dest, when: t });
        _tone({ freq: f * 3, type: 'sine', duration: 0.35, gain: 0.012 * vel, attack: 0.003, decay: 0.12, sustain: 0.1, release: 0.25, destination: dest, when: t });
        break;
      case 'reed':                                    // update261: a breathy reed for the long lines
        _tone({ freq: f, type: 'triangle', duration: dur, gain: 0.07 * vel, attack: 0.08, release: 0.2, detune: 3, destination: dest, when: t });
        _tone({ freq: f, type: 'square', duration: dur, gain: 0.012 * vel, attack: 0.1, release: 0.2, detune: -3, destination: dest, when: t });
        break;
      case 'arpSaw':
        _tone({ freq: f, type: 'sawtooth', duration: Math.min(dur, 0.16), gain: 0.045 * vel, attack: 0.003, release: 0.07, destination: dest, when: t });
        break;
      default:   // 'arp'
        _tone({ freq: f, type: 'triangle', duration: Math.min(dur, 0.2), gain: 0.065 * vel, attack: 0.004, release: 0.08, destination: dest, when: t });
    }
  }

  function _drum(dest, hit, t, vel = 1) {
    switch (hit) {
      case 'kick':
        _tone({ freq: 150, freqEnd: 45, type: 'sine', duration: 0.3, gain: 0.5 * vel, attack: 0.002, release: 0.24, destination: dest, when: t });
        break;
      case 'snare':
        _noise({ duration: 0.18, gain: 0.26 * vel, filter: 'bandpass', freq: 1800, Q: 0.9, release: 0.15, destination: dest, when: t });
        _tone({ freq: 210, freqEnd: 160, type: 'triangle', duration: 0.1, gain: 0.12 * vel, release: 0.08, destination: dest, when: t });
        break;
      case 'tom':
        _tone({ freq: 180, freqEnd: 85, type: 'sine', duration: 0.35, gain: 0.38 * vel, attack: 0.003, release: 0.3, destination: dest, when: t });
        break;
      case 'crash':
        _noise({ duration: 1.3, gain: 0.11 * vel, hpFreq: 5000, attack: 0.003, release: 1.1, destination: dest, when: t });
        break;
      default:   // 'hat'
        /* A TICK, NOT A HISS (update287, jj 2.12: „muzyka w walce… takie syczenie dziwne"): the hat was 40 ms of white
           noise above 8 kHz, and in danger the fights played one on every sixteenth — a steady „ssss" under the band.
           Now a short band of noise (25 ms round 9.5 kHz), quieter, and danger plays them with gaps (the rows above). */
        _noise({ duration: 0.025, gain: 0.055 * vel, filter: 'bandpass', freq: 9500, Q: 1.3, release: 0.02, destination: dest, when: t });
    }
  }

  // ── The band: songs, layers, crossfades ──────────────────

  const XFADE     = 1.6;    // seconds a mode change takes
  const LOOKAHEAD = 0.8;    // seconds queued ahead on the audio clock (0.35 until update394: a few slow frames and the song had a hole)
  const MAX_LIVE  = 2;      // the song playing and the one fading out

  let _songs        = [];     // live songs, the last one is the current
  let _musicTimer   = null;
  let _musicMode    = null;
  let _musicRunning = false;
  let _tension      = 0;
  const _files      = {};     // mode → { url, buffer, loading, failed }

  function _current() {
    for (let i = _songs.length - 1; i >= 0; i--) if (!_songs[i].fading && !_songs[i].dead) return _songs[i];
    return null;
  }

  function _killSong(s) {
    if (!s || s.cut) return;
    s.cut = true;
    s.dead = true;
    try { s.file?.stop?.(); } catch (e) { /* already stopped */ }
    try { s.bus.disconnect(); } catch (e) { /* gone */ }
    _songs = _songs.filter(x => x !== s);
  }

  function _mixFor(d, t) { return d.mix[Math.max(0, Math.min(2, t))]; }
  function _cutFor(spec, t) {
    const c = spec?.cutoff;
    return Array.isArray(c) ? c[Math.max(0, Math.min(2, t))] : (c ?? 12000);
  }

  function _startSong(mode, fadeIn) {
    const now = ctx.currentTime;
    // whatever was playing fades out under the new one
    _songs.forEach(s => {
      if (s.fading || s.dead) return;
      s.fading = true;
      s.bus.gain.cancelScheduledValues?.(now);
      s.bus.gain.setValueAtTime?.(s.bus.gain.value, now);
      s.bus.gain.linearRampToValueAtTime(0, now + XFADE);
      s.endAt = now + XFADE + 0.05;
    });
    while (_songs.length >= MAX_LIVE) _killSong(_songs[0]);

    const d = _songDef(mode);
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, now);
    bus.gain.linearRampToValueAtTime(1, now + Math.max(0.05, fadeIn));
    bus.connect(duckGain);
    const s = { mode, def: d, bus, layers: {}, target: {}, step: 0,
                nextTime: now + 0.06, fading: false, dead: false, endAt: Infinity, file: null };

    const file = _files[mode];
    if (file?.buffer) {
      const src = ctx.createBufferSource();
      src.buffer = file.buffer; src.loop = true;
      const L = FILE_LOOP[mode];
      if (L && file.buffer.duration >= L[1]) { src.loopStart = L[0]; src.loopEnd = L[1]; }
      src.connect(bus); src.start(now + 0.02);
      s.file = src;
    } else {
      const mix = _mixFor(d, _tension);
      LAYERS.forEach(name => {
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = _cutFor(d[name], _tension);
        const g = ctx.createGain();
        g.gain.value = mix[name] ?? 0;
        flt.connect(g); g.connect(bus);
        s.layers[name] = { in: flt, gain: g, filter: flt };
        s.target[name] = mix[name] ?? 0;
      });
    }
    _songs.push(s);
    return s;
  }

  function playMusic(mode = 'explore') {
    if (!_enabled || !ctx) return;
    if (_musicMode === mode && _musicRunning) return;
    const wasRunning = _musicRunning && !!_current();
    _musicMode    = mode;
    _musicRunning = true;
    const track   = _trackFor(mode, true);   // the mode's next song (update261)
    _tension      = _songDef(track).tension;   // a new song starts at its own level
    /* THE MUSIC SLIDER WAS DEAD (update42). This line used to read
       `musicGain.gain.value = 0.35` — a literal. Every mode change
       (menu → map → combat → boss, a dozen call sites) threw the
       player's level away and snapped music back to 35%, while the
       options screen kept drawing the value they had chosen. The
       slider looked like it worked and never did. */
    _restoreMusicGain();
    _startSong(track, wasRunning ? XFADE : 0.6);
    if (!_musicTimer) _scheduleBeat();
  }
  /** The song has had its few minutes: the next one of the same mode comes in (update261). */
  function _nextSong() {
    if (!_musicRunning || !_musicMode || !PLAYLISTS[_musicMode] || PLAYLISTS[_musicMode].length < 2) return false;
    const track = _trackFor(_musicMode, true);
    _startSong(track, XFADE);
    return track;
  }

  /** Put musicGain back where the player set it, killing any pending fade. */
  function _restoreMusicGain() {
    if (!musicGain || !ctx) return;
    // A pending linearRampToValueAtTime(0) beats a plain `.value =` write,
    // so the ramp has to be cancelled or the slider is inert during a fade.
    musicGain.gain.cancelScheduledValues?.(ctx.currentTime);
    musicGain.gain.value = _vol.music;
  }

  function stopMusic(fade = 1.0) {
    _musicRunning = false;
    _musicMode = null;
    if (_musicTimer) { clearTimeout(_musicTimer); _musicTimer = null; }
    // the songs stop being written now and are cut once the fade is over
    const doomed = _songs.slice();
    doomed.forEach(s => { s.fading = true; s.dead = true; });
    _songs = [];
    if (musicGain) {
      const now = ctx.currentTime;
      musicGain.gain.cancelScheduledValues?.(now);
      musicGain.gain.setValueAtTime?.(musicGain.gain.value, now);
      musicGain.gain.linearRampToValueAtTime(0, now + fade);
      setTimeout(() => { doomed.forEach(_killSong); _restoreMusicGain(); },
                 (fade + 0.1) * 1000);
    }
  }

  function _scheduleBeat() {
    _musicTimer = null;
    if (!_musicRunning || !ctx) return;
    const now = ctx.currentTime;
    /* a song past its bars hands over to the next of its mode (update261) */
    const cur = _current();
    if (cur && !cur.file && !cur.fading && cur.step >= _barsFor(cur.def) * 16) _nextSong();
    _songs.slice().forEach(s => {
      if (s.dead) return;
      if (s.endAt <= now) { _killSong(s); return; }
      if (s.file) return;
      const stepDur = 60 / s.def.bpm / 4;
      if (s.nextTime < now) s.nextTime = now + 0.05;
      // Queue every sixteenth inside the lookahead at its EXACT audio-clock
      // time — a busy render frame can no longer delay or double a beat.
      let _guard = 0;   // FREEZE GUARD: hard bound on queued steps
      while (s.nextTime < now + LOOKAHEAD && s.nextTime < s.endAt && _guard++ < 32) {
        _playStep(s, s.step, s.nextTime, stepDur);
        s.step++;
        s.nextTime += stepDur;
      }
    });
    _musicTimer = setTimeout(_scheduleBeat, 100);
  }

  function _playStep(s, step, t, stepDur) {
    const bar = Math.floor(step / 16), pos = step % 16;
    const tension = s.fading ? s.def.tension : _tension;
    const mix = _mixFor(s.def, tension);
    composeBar(s.mode, bar, tension).forEach(e => {
      if (e.step !== pos) return;
      if (!(mix[e.layer] > 0)) return;   // a silent layer costs nothing
      const dest = s.layers[e.layer]?.in;
      if (!dest) return;
      if (e.layer === 'drums') _drum(dest, e.hit, t, e.vel);
      else _note(dest, s.def[e.layer].voice, e.midi, t, e.len * stepDur, e.vel);
    });
  }

  /**
   * TENSION (update172): 0 calm, 1 engaged, 2 "źle" — the hull low, a
   * fire, a breach, boarders. Each song says what each layer does at
   * each level; the change rides in over about a second.
   * Returns true when the level actually changed.
   */
  function setTension(level) {
    const t = Math.max(0, Math.min(2, Math.round(Number(level) || 0)));
    if (t === _tension) return false;
    _tension = t;
    const s = _current();
    if (s && !s.file && ctx) {
      const now = ctx.currentTime, mix = _mixFor(s.def, t);
      LAYERS.forEach(name => {
        const L = s.layers[name];
        if (!L) return;
        s.target[name] = mix[name] ?? 0;
        L.gain.gain.setTargetAtTime(s.target[name], now, 0.35);
        L.filter.frequency.setTargetAtTime(_cutFor(s.def[name], t), now, 0.35);
      });
    }
    return true;
  }
  function getTension() { return _tension; }

  /** What the band is doing, for the tests and for anyone debugging. */
  function musicState() {
    const s = _current();
    return {
      mode: _musicMode, running: _musicRunning, tension: _tension, track: s?.mode ?? null,
      live: _songs.filter(x => !x.dead).length,
      layers: s ? { ...s.target } : {},
      bpm: s ? s.def.bpm : null,
      file: !!s?.file,
    };
  }

  // ── Real tracks (the OGG door) ───────────────────────────

  function setTrack(mode, url) {
    if (!url) { delete _files[mode]; return true; }
    _files[mode] = { url, buffer: null, loading: false, failed: false };
    _loadTrack(mode);
    return true;
  }
  /** The title screen's music (update387): the file alone — no synth stands in for it while it loads or if it is not there. */
  function playTitle() {
    if (!_files.title?.buffer || (_musicMode === 'title' && _musicRunning)) return false;
    playMusic('title');
    return true;
  }
  function trackFor(mode) { return _files[mode]?.url ?? null; }
  function _loadTrack(mode) {
    const f = _files[mode];
    if (!f || f.buffer || f.loading || !ctx || typeof fetch !== 'function' || !ctx.decodeAudioData) return;
    f.loading = true;
    fetch(f.url).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(buf => {
      f.buffer = buf; f.loading = false;
      // the file arrived while its mode is playing: swap it in
      if (_musicRunning && _musicMode === mode) _startSong(mode, XFADE);
    }).catch(() => { f.loading = false; f.failed = true; });
  }

  // ── Stingers (update172) ─────────────────────────────────

  /* Short phrases for the moments that matter. Each has its own bus
     ('music' follows the music slider, 'sfx' the effects one), a length
     the song is ducked for, and a cooldown so one moment is said once. */
  const STINGERS = {
    victory: { len: 2.4, cooldown: 5, play(d, t) {
      [60, 64, 67].forEach((m, i) => _note(d, 'pluck', m + 12, t + i * 0.11, 0.2, 1));
      [72, 76, 79, 84].forEach(m => _note(d, 'brass', m - 12, t + 0.36, 1.6, 0.9));
      [60, 67].forEach(m => _note(d, 'padSoft', m, t + 0.36, 1.4, 1));
      _note(d, 'bell', 84, t + 0.36, 1.2, 0.8);
      _drum(d, 'kick', t + 0.36, 1); _drum(d, 'crash', t + 0.36, 1);
    } },
    defeat: { len: 3.4, cooldown: 20, play(d, t) {
      [48, 51, 55].forEach(m => _note(d, 'padSoft', m, t, 2.8, 1.1));
      [67, 63, 60, 59].forEach((m, i) => _note(d, 'bell', m, t + i * 0.55, 0.7, 0.9));
      _drum(d, 'tom', t, 0.8); _drum(d, 'tom', t + 1.65, 0.6);
    } },
    jump: { len: 1.8, cooldown: 3, play(d, t) {
      [62, 66, 69, 73, 74, 78, 81, 85].forEach((m, i) => _note(d, 'bell', m, t + i * 0.05, 0.3, 0.55));
      [74, 81].forEach(m => _note(d, 'padSoft', m, t + 0.45, 1.0, 0.8));
    } },
    dock: { len: 1.8, cooldown: 4, play(d, t) {
      [77, 81, 84, 88].forEach((m, i) => _note(d, 'bell', m, t + i * 0.15, 0.6, 0.75));
      [53, 57, 60, 64].forEach(m => _note(d, 'padSoft', m, t, 1.4, 0.8));
    } },
    job: { len: 1.0, cooldown: 1.5, play(d, t) {
      [76, 80, 83].forEach((m, i) => _note(d, 'bell', m, t + i * 0.08, 0.25, 0.8));
      _note(d, 'bell', 88, t + 0.24, 0.6, 0.9);
    } },
    contract: { len: 3.8, cooldown: 20, play(d, t) {
      for (let i = 0; i < 8; i++) _drum(d, 'snare', t + i * 0.06, 0.35 + i * 0.06);
      [67, 72, 76, 79].forEach((m, i) => _note(d, 'brass', m - 12, t + 0.5 + i * 0.16, 0.18, 1));
      [60, 64, 67, 72].forEach(m => _note(d, 'brass', m, t + 1.15, 2.2, 0.9));
      [48, 55, 60].forEach(m => _note(d, 'padSoft', m, t + 1.15, 2.2, 1));
      [84, 88, 91, 96].forEach((m, i) => _note(d, 'bell', m, t + 1.15 + i * 0.12, 0.8, 0.6));
      _drum(d, 'kick', t + 1.15, 1); _drum(d, 'crash', t + 1.15, 1.2);
    } },
    /* THE STREAK (update173): a blow, two, a roar — rising with the tier. */
    double: { len: 0.9, cooldown: 0.5, play(d, t) {
      [64, 71].forEach((m, i) => _note(d, 'brass', m, t + i * 0.09, 0.3, 0.9));
      _drum(d, 'kick', t, 1);
    } },
    overkill: { len: 1.3, cooldown: 0.5, play(d, t) {
      [64, 67, 71].forEach((m, i) => _note(d, 'brass', m, t + i * 0.08, 0.25, 1));
      [76, 79, 83].forEach(m => _note(d, 'brass', m - 12, t + 0.26, 0.8, 0.9));
      _drum(d, 'kick', t + 0.26, 1); _drum(d, 'crash', t + 0.26, 0.8);
    } },
    massacre: { len: 1.8, cooldown: 0.5, play(d, t) {
      for (let i = 0; i < 4; i++) _drum(d, 'tom', t + i * 0.07, 0.7 + i * 0.1);
      [52, 59, 64, 67].forEach(m => _note(d, 'brass', m, t + 0.3, 1.2, 1.1));
      _note(d, 'bell', 88, t + 0.3, 0.9, 0.8);
      _drum(d, 'kick', t + 0.3, 1.2); _drum(d, 'crash', t + 0.3, 1.2);
    } },
    boarding: { len: 1.9, cooldown: 6, bus: 'sfx', play(d, t) {
      for (let i = 0; i < 4; i++) {
        _tone({ freq: i % 2 ? 520 : 660, type: 'square', duration: 0.32, gain: 0.07, attack: 0.01, release: 0.06, destination: d, when: t + i * 0.42 });
        _tone({ freq: i % 2 ? 260 : 330, type: 'sawtooth', duration: 0.32, gain: 0.05, attack: 0.01, release: 0.06, destination: d, when: t + i * 0.42 });
      }
    } },
    tractor: { len: 2.4, cooldown: 8, play(d, t) {
      [36, 42].forEach(m => _note(d, 'pad', m, t, 2.0, 1.4));
      _tone({ freq: 320, freqEnd: 70, type: 'sine', duration: 1.8, gain: 0.18, attack: 0.05, release: 0.6, destination: d, when: t });
      _noise({ duration: 1.8, gain: 0.08, filter: 'lowpass', freq: 3000, freqEnd: 200, attack: 0.1, release: 0.8, destination: d, when: t });
      _drum(d, 'tom', t, 1);
    } },
  };
  const _stingerAt  = {};
  const _stingerLog = [];
  const _wall = () => ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) / 1000;

  /** Play one stinger by name. False when unknown, hushed, or said too recently. */
  function stinger(name) {
    const st = STINGERS[name];
    if (!st || _hush > 0) return false;
    const now = _wall();
    if (now - (_stingerAt[name] ?? -1e9) < st.cooldown) return false;
    _stingerAt[name] = now;
    _stingerLog.push(name);
    if (_stingerLog.length > 20) _stingerLog.shift();
    if (!_enabled || !ctx) return true;
    const t0 = ctx.currentTime + 0.02;
    _duck(st.len);
    st.play(st.bus === 'sfx' ? sfxGain : stingerGain, t0);
    return true;
  }
  function stingers() { return Object.keys(STINGERS); }
  function stingerLog() { return _stingerLog.slice(); }

  /** The song steps back while a stinger speaks, then comes back up. */
  function _duck(len, depth = 0.35) {
    if (!duckGain || !ctx) return;
    const now = ctx.currentTime, g = duckGain.gain;
    g.cancelScheduledValues?.(now);
    g.setValueAtTime?.(g.value, now);
    g.linearRampToValueAtTime(depth, now + 0.1);
    g.setValueAtTime?.(depth, now + len);
    g.linearRampToValueAtTime(1, now + len + 0.9);
  }

  // ── Ambience: fire and air (update172) ───────────────────

  /* While our ship burns or leaks there is a bed under everything: a low
     roar and crackle per fire, a hiss per open breach. Set from the
     fight every frame; only a CHANGE does anything. */
  let _amb = { fire: 0, breach: 0 };
  let _ambNodes = null;
  let _ambTimer = null;

  function _ambBuild() {
    if (_ambNodes || !ctx) return _ambNodes;
    const mk = (type, freq, Q) => {
      const src = ctx.createBufferSource();
      src.buffer = _noiseBuffer(); src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (f.Q) f.Q.value = Q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(sfxGain);
      src.start();
      return { src, f, g };
    };
    _ambNodes = { fire: mk('bandpass', 700, 0.6), breach: mk('highpass', 2800, 0.7) };
    return _ambNodes;
  }

  function setAmbience({ fire = 0, breach = 0 } = {}) {
    fire = Math.max(0, fire | 0); breach = Math.max(0, breach | 0);
    if (fire === _amb.fire && breach === _amb.breach) return false;
    _amb = { fire, breach };
    if (!_enabled || !ctx) return true;
    if (!_ambNodes && !fire && !breach) return true;
    const n = _ambBuild();
    const now = ctx.currentTime;
    n.fire.g.gain.setTargetAtTime(fire ? Math.min(0.12, 0.05 + 0.025 * fire) : 0, now, 0.4);
    n.breach.g.gain.setTargetAtTime(breach ? Math.min(0.1, 0.04 + 0.02 * breach) : 0, now, 0.4);
    if (fire && !_ambTimer) _crackle();
    return true;
  }
  function ambience() { return { ..._amb }; }

  /** The pops in a fire, a few a second, only while something burns. */
  function _crackle() {
    _ambTimer = null;
    if (!_amb.fire || !ctx) return;
    const n = Math.min(3, _amb.fire);
    for (let i = 0; i < n; i++) {
      if (Math.random() < 0.55) {
        _noise({ duration: 0.03 + Math.random() * 0.04, gain: 0.05 + Math.random() * 0.05,
                 filter: 'bandpass', freq: 1500 + Math.random() * 2500, Q: 2, release: 0.02,
                 when: ctx.currentTime + Math.random() * 0.15 });
      }
    }
    _ambTimer = setTimeout(_crackle, 160);
  }

  // ── Volume controls ───────────────────────────────────────

  /* The gain nodes are the truth, but they do not exist before init()
     and a headless test has no Web Audio at all — so mirror the three
     levels here. The options screen reads these. */
  let _vol = { master: 0.8, sfx: 1.0, music: 0.35 };

  /* A stinger is music, so the music slider sets it — a little above
     the song, so a victory is heard over the band it interrupts. */
  function _stingerLevel() { return Math.min(1, _vol.music * 1.5); }

  /* MUTE IS A SWITCH, NOT AN ERASER (update42). The old MUTE button
     wrote masterVolume = 0 straight into the save, so the level the
     player had picked was destroyed, the zero survived F5 — the game
     booted silent every time — and UNMUTE guessed 0.8 back. Mute is
     now its own flag: the slider keeps its value underneath. */
  let _muted = false;

  function _applyMaster() {
    if (masterGain) masterGain.gain.value = _muted ? 0 : _vol.master;
  }

  function setMasterVolume(v) {
    _vol.master = Utils.clamp(v, 0, 1);
    _applyMaster();
  }
  function setSfxVolume(v) {
    _vol.sfx = Utils.clamp(v, 0, 1);
    if (sfxGain) sfxGain.gain.value = _vol.sfx;
  }
  function setMusicVolume(v) {
    _vol.music = Utils.clamp(v, 0, 1);
    _restoreMusicGain();
    if (stingerGain) stingerGain.gain.value = _stingerLevel();
  }
  function setMuted(on) {
    _muted = !!on;
    _applyMaster();
  }
  function isMuted() { return _muted; }
  function getVolumes() { return { ..._vol, muted: _muted }; }

  /** What the gain nodes ACTUALLY hold. The mirror above can lie —
   *  it did for the whole life of the music slider, which is why this
   *  exists and why the tests assert on it and not on getVolumes(). */
  function getNodeLevels() {
    return {
      master:  masterGain  ? masterGain.gain.value  : null,
      sfx:     sfxGain     ? sfxGain.gain.value     : null,
      music:   musicGain   ? musicGain.gain.value   : null,
      stinger: stingerGain ? stingerGain.gain.value : null,
    };
  }

  /**
   * Pull the saved levels out of the save and apply them.
   * Called once at boot — until update40 the whole settings block in
   * save.js was written, persisted and never read by anything.
   */
  function applySettings() {
    const g = (k, d) => {
      const v = (typeof Save !== 'undefined' && Save.getSetting) ? Save.getSetting(k) : undefined;
      return (typeof v === 'number') ? v : d;
    };
    setMasterVolume(g('masterVolume', 0.8));
    setSfxVolume(g('sfxVolume', 1.0));
    setMusicVolume(g('musicVolume', 0.35));
    setMuted(Save?.getSetting?.('muted') === true);
  }

  // ── Public API ───────────────────────────────────────────

  return {
    init,
    resume,
    sfx: SFX,
    playMusic,
    stopMusic,
    setTension, getTension, musicState, composeBar, chordOf,
    songs: () => Object.keys(SONGS), songDef: (m) => SONGS[m] || null,
    playlists: () => JSON.parse(JSON.stringify(PLAYLISTS)), nextSong: _nextSong, barsFor: (m) => _barsFor(_songDef(m)),   // update261
    setTrack, trackFor, playTitle,
    stinger, stingers, stingerLog,
    setAmbience, ambience,
    fireVoice, impactVoice, radioVoice, radioClip, voicesLoad,
    setMasterVolume,
    setSfxVolume,
    setMusicVolume,
    setMuted,
    isMuted,
    getVolumes,
    getNodeLevels,
    applySettings,
    hoverCue, hush, hushed,
  };

})();
