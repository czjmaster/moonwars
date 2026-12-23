import numpy as np, cv2, potrace, json, sys
from PIL import Image
# jj's own logos from Phase 1 (23.12), traced into clean outlines for UIKit.LOGO: python3 tools/v382/trace_logos.py > paths.json (pip install potracer)
src={k:k for k in ('crime','pegasus','phoenix','terra')}
out={'aquarius':None}
def shape(k,bm,S):
    yy,xx=np.mgrid[0:100*S,0:100*S]; 
    if k=='terra':      # exact rings round the traced land
        ys,xs=np.nonzero(bm); cx,cy=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2; R=(xs.max()-xs.min()+ys.max()-ys.min())/4
        r=np.hypot(xx-cx,yy-cy)/R
        return ((r<0.885)&bm)|((r>0.952)&(r<1.0))|((r>0.86)&(r<0.905))
    if k=='crime':      # exact rings and cuts round the traced skull
        ys,xs=np.nonzero(bm); cx,cy=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2; R=(xs.max()-xs.min()+ys.max()-ys.min())/4
        x,y=(xx-cx)/R,(yy-cy)/R; r=np.hypot(x,y); d=np.minimum(abs(x-y),abs(x+y))/2**.5
        ring=((r>0.945)&(r<1.0)&(d>0.045))|((r<0.885)&(d>0.012+0.035*np.clip((r-0.5)/0.4,0,1)))
        skull=(x/0.56)**2+((y-0.02)/0.79)**2<1
        return np.where(skull,bm,ring)
    return bm
def path(k,f):
    a=np.asarray(Image.open(f'tools/v382/phase1_{f}.png').convert('RGBA')).astype(np.float32)/255
    rgb,al=a[...,:3],a[...,3]
    sat=rgb.max(2)-rgb.min(2)
    if k=='pegasus': cov=np.clip((1-rgb[...,0])/0.45,0,1)*al
    elif k=='terra': cov=np.clip((rgb[...,0]-0.45)/0.45,0,1)*np.clip(sat/0.6,0,1)*al
    else: cov=np.clip(sat/0.6,0,1)*al
    S=16
    big=cv2.resize(cov,(100*S,100*S),interpolation=cv2.INTER_CUBIC); big=cv2.GaussianBlur(big,(0,0),S*(0.62 if k!='crime' else 0.5))
    bm=big>0.5
    bm=shape(k,bm,S)
    pl=potrace.Bitmap(~bm).trace(turdsize=int(S*S*(2.2 if k!='crime' else 1.2)),alphamax=1.0,opticurve=True,opttolerance=S*0.16)
    q=lambda p:(round(p.x/S-50,1),round(p.y/S-50,1))
    d=[]
    for c in pl:
        d.append('M%g %g'%q(c.start_point))
        for s in c.segments:
            if s.is_corner: d.append('L%g %gL%g %g'%(*q(s.c),*q(s.end_point)))
            else: d.append('C%g %g %g %g %g %g'%(*q(s.c1),*q(s.c2),*q(s.end_point)))
        d.append('Z')
    return ''.join(d)
for k,f in src.items(): out[k]=path(k,f)
# Aquarius: the two zigzags, drawn exact
def zig(dy):
    top=[(-44,-5),(-20,-24),(-12,-10),(6,-24),(13,-10),(31,-24),(44,-6)]; bot=[(37,-1),(29,-14),(12,-1),(5,-13),(-13,-2),(-21,-13),(-39,0)]
    p=[(x,y+dy) for x,y in top+bot]; return 'M'+'L'.join('%g %g'%q for q in p)+'Z'
out['aquarius']=zig(0)+zig(30)
print(json.dumps(out))
