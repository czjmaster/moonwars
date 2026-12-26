python3 score.py | tail -2
ffmpeg -y -v error -f s16le -ar 44100 -ac 2 -i trailer.pcm -af "loudnorm=I=-15:TP=-2:LRA=15" -ar 48000 t.wav
python3 - <<'P'
import subprocess,numpy as np
from scipy.signal import butter,sosfilt
x=np.frombuffer(subprocess.check_output('ffmpeg -v error -i t.wav -f f32le -ac 1 -ar 22050 -',shell=True),np.float32)
db=lambda y:round(20*np.log10(np.sqrt((y**2).mean())+1e-6));lo=sosfilt(butter(4,120,'low',fs=22050,output='sos'),x);W=66150
print('all',[db(x[i:i+W]) for i in range(0,len(x),W)]);print('low',[db(lo[i:i+W]) for i in range(0,len(x),W)])
w=2205;p=np.array([np.abs(lo[i:i+w]).max() for i in range(0,len(lo),w)]);print([(round(float(i/10),1),round(float(p[i]),2)) for i in np.argsort(-p)[:12]])
P
