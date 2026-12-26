import json,subprocess
j=json.load(open('tl.json'));O=list(j['st']);inp=[]
for x in O:inp+=['-i',x+'.mp4']
g=''.join(f'[{i}:v]settb=1/30,setpts=N,fps=30,format=yuv420p[v{i}];' for i in range(len(O)));p='v0'
for i,(k,d) in enumerate(j['TR']):
    g+=f"[{p}][v{i+1}]xfade=transition={k}:duration={d:.4f}:offset={j['st'][O[i+1]]:.4f}[x{i}];";p=f'x{i}'
subprocess.check_call(['ffmpeg','-y','-v','error',*inp,'-filter_complex',g+f'[{p}]null[o]','-map','[o]','-c:v','libx264','-crf','14','-preset','veryfast','-pix_fmt','yuv420p','tv.mp4'])
