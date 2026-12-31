"""THE TOWER'S VOICE (update408, jj 31.12: „lektor, głos z tower control, tak profesjonalne"): every piece of the lines in js/radio.js, spoken by Kokoro (Apache 2.0, on this computer, no service:
github.com/thewh1teagle/kokoro-onnx), put on a radio channel and packed into js/voicedata.js.  python3 tools/voice/say.py <dir with kokoro-v1.0.int8.onnx and voices-v1.0.bin>"""
import sys, os, re, json, base64, subprocess, tempfile, numpy as np
from kokoro_onnx import Kokoro
HERE = os.path.dirname(os.path.abspath(__file__)); JS = os.path.join(HERE, '..', '..', 'js'); K = Kokoro(*(os.path.join(sys.argv[1], f) for f in ('kokoro-v1.0.int8.onnx', 'voices-v1.0.bin')))
WHO = {'T': ('bf_emma', 1.12), 'S': ('am_michael', 1.18), 'P': ('bm_george', 1.12)}; SIDE = dict(tower='T', ship='S', port='P')
NAMES = ['Bastet', 'Hapi', 'Horus', 'Set', 'Sobek', 'Anubis', 'Thoth', 'Isis', 'Osiris', 'Ra', 'Nephthys', 'Maat', 'Khnum', 'Hathor', 'Montu', 'Geb', 'Tefnut', 'Sopdet']
SOUND = {'Hapi': 'Happy', 'Maat': 'Mah-aht', 'Khnum': 'Kuh-noom', 'Thoth': 'Thohth', 'Set': 'Set', 'Geb': 'Geb', 'Ra': 'Rah', 'Nephthys': 'Nefthis', 'Tefnut': 'Tefnoot', 'Sopdet': 'Sopdet', 'Montu': 'Montoo', 'Bastet': 'Bastet', 'Hathor': 'Hathor'}
src = open(os.path.join(JS, 'radio.js'), encoding='utf-8').read(); src = src[src.index('const LAUNCH = ['):src.index('let _last')]; want = {}
for side, text in re.findall(r"\['(tower|ship|port)', '([^']+)'\]", src):
    for p in text.split('|'):
        if not re.fullmatch(r'\{N\}[,.]', p): want[f'{SIDE[side]}:{p}'] = p
        else: want.update({f'{SIDE[side]}:N:{n}': SOUND.get(n, n) + ',' for n in NAMES})
SR = 24000; at, parts, t = {}, [], 0.0; gap = np.zeros(int(.12 * SR), np.float32)
for key, text in want.items():
    v, sp = WHO[key[0]]; a, sr = K.create(text, voice=v, speed=sp, lang='en-gb' if v[0] == 'b' else 'en-us'); assert sr == SR
    loud = np.where(np.abs(a) > .012)[0]; a = a[max(0, loud[0] - 500):loud[-1] + 1100]; a = a / np.abs(a).max() * .8; at[key] = [round(t + .012, 3), round(len(a) / SR, 3)]; parts += [a.astype(np.float32), gap]; t += (len(a) + len(gap)) / SR; print(key, at[key][1], flush=True)
raw = np.concatenate(parts); f = tempfile.mktemp('.mp3')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'highpass=f=330:p=2,lowpass=f=3300:p=2,acompressor=threshold=0.09:ratio=6:attack=4:release=90:makeup=3,volume=2.2,alimiter=limit=0.72,highpass=f=300,lowpass=f=3500', '-ar', '16000', '-b:a', '32k', f], input=raw.tobytes(), check=True)
d = open(f, 'rb').read(); print(round(t, 1), 's', len(d), 'bytes')
open(os.path.join(JS, 'voicedata.js'), 'w', encoding='utf-8').write("/* THE TOWER'S RECORDED VOICE (update408): one recording and where each piece of a line lies in it, [from, seconds]. Written by tools/voice/say.py — not by hand. */\nif (typeof window !== 'undefined') window.VoiceData = " + json.dumps(dict(at=at, src='data:audio/mpeg;base64,' + base64.b64encode(d).decode()), ensure_ascii=False, separators=(',', ':')) + ';\n')
