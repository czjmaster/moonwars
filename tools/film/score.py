import numpy as np,json,subprocess
from scipy.signal import butter,sosfilt,fftconvolve
SR=44100;r=np.random.default_rng(5)
RAD=json.loads(subprocess.check_output(['node','-e','const S=require("/tmp/film/segs.js");console.log(JSON.stringify({P1:S.P1.radio,P2:S.P2.radio}))']))
S=json.loads(subprocess.check_output(['node','-e','const S=require("/tmp/film/segs.js");console.log(JSON.stringify(Object.fromEntries(Object.entries(S).filter(([k,v])=>v&&v.t1).map(([k,v])=>[k,[v.t0,v.t0+(v.t1-v.t0)/(v.rate||1),v.rate||1]]))))']))
O="N0 A1 A2 A3 B1 B2 B3 B4 B6 U1 D1 P1 P2 C1 C3 H1 R1 C4 C5 O1 S1 E1 L1 X1 X2 Q0 W1 W2 QM W3 W4 F1 F2 F3 LG".split()
TR=[('fadeblack',.5),('fade',.6),('fadeblack',.6),('fade',.5),('hblur',.35),('fade',.35),('hblur',.35),('fade',.35),('hblur',.35),('fadeblack',.8),('fadeblack',.8),('fade',.6),('fadeblack',.7),('fade',.35),('hblur',.25),('fade',.35),('hblur',.25),('fade',.35),('fadeblack',.6),('fadeblack',.5),('hblur',.25),('fadeblack',.5),('fadeblack',.5),('fade',.4),('fadeblack',.5),('fade',.35),('fadeblack',.6),('fadeblack',.5),('fade',.4),('fadeblack',.6),('fadeblack',.6),('fade',.5),('fadeblack',.6),('fadeblack',.6)]
D=[round((S[x][1]-S[x][0])*30)/30 for x in O];st={};t=0
for i,x in enumerate(O):
    st[x]=t;t+=D[i]-(TR[i][1] if i<len(TR) else 0)
T=t;N=int(T*SR)
json.dump(dict(st=st,D=D,TR=TR,T=T),open('tl.json','w'));print({k:round(v,2) for k,v in st.items()},round(T,2))
mus=np.zeros((N+SR*8,2),np.float32);fx=np.zeros_like(mus);dry=np.zeros_like(mus)
f=lambda m:440*2**((m-69)/12)
def put(b,t,x,g=1,p=0):
    i=int(t*SR)
    if i<0:x=x[-i:];i=0
    n=min(len(x),len(b)-i)
    if n<=0:return
    b[i:i+n,0]+=(x[:n]*g*np.cos((p+1)*np.pi/4)*1.41).astype(np.float32);b[i:i+n,1]+=(x[:n]*g*np.sin((p+1)*np.pi/4)*1.41).astype(np.float32)
flt=lambda x,c,k='low',o=2:sosfilt(butter(o,c,k,fs=SR,output='sos'),x)
def env(n,a,rl):
    e=np.ones(n);A=min(int(a*SR),n//2);R=min(int(rl*SR),n//2);e[:A]=np.sin(np.linspace(0,np.pi/2,A))**2;e[-R:]=np.cos(np.linspace(0,np.pi/2,R))**2;return e
def saw(fr,n,c=0):return 2*((fr*2**(c/1200)*np.arange(n)/SR+r.random())%1)-1
def pad(ch,d,g,cut=900,a=.8,rl=1.2,t=0):          # warm strings, two channels
    n=int((d+rl*.6)*SR)
    for p in(-.7,.7):
        x=sum(saw(f(m),n,c)for m in ch for c in(-7,5))/len(ch)/2;put(mus,t,flt(x,cut)*env(n,a,rl),g,p)
def pluck(m,t,g,p=0,d=.42,cut=1500):               # short low strings
    n=int(d*SR);x=saw(f(m),n,-5)+saw(f(m),n,6);put(mus,t,flt(x,cut)*np.exp(-np.arange(n)/SR*9)*env(n,.008,.05),g,p)
def bell(m,t,g,p=0,d=3.4):
    k=np.arange(int(d*SR))/SR;x=sum(np.sin(2*np.pi*f(m)*h*k)*a*np.exp(-k*q)for h,a,q in((1,1,1.3),(2,.35,2.2),(3,.12,3.5)));put(mus,t,x*env(len(k),.006,.4),g,p)
def tom(t,g,fr=74):                                 # a soft hand drum, no sub blast
    k=np.arange(int(.42*SR))/SR;x=np.sin(2*np.pi*np.cumsum(fr*(1+.5*np.exp(-k*35)))/SR)*np.exp(-k*11)+flt(r.standard_normal(len(k)),420)*np.exp(-k*28)*.5;put(mus,t,x*env(len(k),.004,.05),g)
def shaker(t,g,p):
    n=int(.09*SR);put(mus,t,flt(r.standard_normal(n),5200,'high')*np.hanning(n),g,p)
def drone(t,d,g,m=38):
    n=int(d*SR);k=np.arange(n)/SR;x=np.sin(2*np.pi*f(m)*k)+.35*np.sin(2*np.pi*f(m+7)*k+1)+.25*flt(saw(f(m),n),260);put(mus,t,x*(1+.18*np.sin(2*np.pi*.17*k))*env(n,1.2,1.2),g*.38)
Dm=[50,57,62,65];Bb=[46,53,58,62];F=[41,53,57,60];C=[48,55,60,64];Gm=[43,55,58,62];A=[45,52,57,61]
def section(t0,t1,chords,bar,lvl,drums=0,six=0,cut=900,ramp=0,mel=None):
    q=bar/(16 if six else 8);t=t0;i=0
    while t<t1-.05:
        ch=chords[i%len(chords)];d=min(bar,t1-t);u=(t-t0)/(t1-t0);g=lvl*(1+ramp*u)
        pad(ch,d,g*.30,cut*(1+ramp*u*.6),.35 if drums else .7,.9,t)
        pat=[0,1,2,1,3,1,2,1]*2
        for k in range(16 if six else 8):
            tt=t+k*q
            if tt>=t1-.04:break
            pluck(ch[pat[k]%4]-(12 if k%8==0 else 0),tt,g*(.12 if k%4==0 else .11),(-.35,.35)[k%2],.3 if six else .5,1100+900*u*ramp)
            if six and k%2==1:shaker(tt,g*.035,.5)
        if drums:
            for k,a in((0,1),(1.5,.5),(2.5,.7),(3.25,.4)):
                if t+k*bar/4<t1-.05:tom(t+k*bar/4,g*.23*drums*a,(74,92,82,98)[int(k)%4])
        if mel:
            for k,m in mel[i%len(mel)]:
                if t+k*bar<t1:bell(m,t+k*bar,g*.12,.25)
        t+=bar;i+=1
s=st
L0=lambda x,t:st[x]+(t-S[x][0])/S[x][2]
drone(0,s['B1']+1,.16);bell(69,.5,.06,0,4);pad(Dm,s['A2'],.16,500,1.5,1,0.1)
pad(Bb,2.2,.24,700,.9,1,s['A2']);pad(F,2.2,.24,760,.8,1,s['A2']+2.0);pad(C,2.4,.24,800,.8,1,s['A3'])
for t,m in((.9,74),(s['A2']+.4,77),(s['A2']+2.1,76),(s['A3']+.3,74),(s['A3']+1.4,69)):bell(m,t,.09,(-.3,.3)[int(m)%2])
section(s['B1'],s['D1']+.2,[Dm,Bb,F,C],2.6,1.1,0,0,850,.45,[[(0,74)],[(0,77),(.5,74)],[(0,72)],[(0,76),(.5,79)]])
for i,ch in enumerate((Bb,F,C,Dm)):pad(ch,1.4,.26,720,.6,1.3,s['D1']+.45+i*1.25)
for k,m in enumerate((74,77,72,76,74)):bell(m,s['D1']+.6+k*.98,.12,(-.35,.35)[k%2],3)
# the launch: dark, then a slow climb to the lift-off
drone(s['P1']-.2,8.2,.24,38)
for i,ch in enumerate(([50,57],[50,57,62],[46,53,58,62])):pad(ch,2.4,[.12,.17,.22][i],[380,480,620][i],1.4,1.4,s['P1']+.6+i*2.1)
lift=s['P2']+4.6
for i,(ch,d) in enumerate(((Gm,2.2),(A,2.4),(Dm,4.2))):pad(ch,d,[.24,.32,.5][i],[700,950,1500][i],.7,1.6,s['P2']+i*2.3)
for k in range(12):pluck((57,62,65,69)[k%4],s['P2']+1.0+k*.3,.05+.006*k,(-.3,.3)[k%2],.4,900+90*k)
for t,m in((.1,74),(.9,81),(1.8,79),(2.7,86)):bell(m,lift+t,.13,(-.3,.3)[int(m)%2])
drone(s['C1']-.1,2.4,.18,38)
section(s['C3'],s['R1']+.1,[Dm,Dm,Bb,A],2.4,.95,1,1,1300,.25)
drone(s['R1'],s['C4']-s['R1']+.4,.16,38);section(s['R1']+.1,s['C4']+.05,[Gm,A],2.8,.8,.45,1,900,.6)
section(s['C4']+.05,s['O1']+.3,[Dm,Bb,Gm,A],2.4,.95,1,1,1300,.35)
drone(s['O1']+.2,s['S1']-s['O1']+.3,.24,33)
for k,m in enumerate((69,70,69,65,64)):bell(m,s['O1']+.7+k*.95,.10,(-.35,.35)[k%2],3.2)
section(s['S1']+.1,s['E1'],[Gm,A],1.9,.7,.35,0,800,.4)
section(s['E1'],s['L1']+.25,[Dm,Bb,A],1.5,1.0,1.1,1,1500,.2)
section(s['L1']+.25,s['X1']+.2,[Bb,C],1.8,.75,.3,0,1000,0,[[(0,77),(.5,81)],[(0,79)]])
drone(s['X1']-.1,2.3,.16,33);pad([33,45,52],1.7,.2,420,1.0,.6,s['X1']+.1)
section(s['X2'],s['Q0']+.2,[Dm,Bb,Gm,A],1.75,1.05,.95,1,1600,.35)
drone(s['Q0'],3.0,.16,38);pad([50,57],2.0,.14,480,.9,.9,s['Q0']+.1)
fire=L0('W1',5.0);hit=L0('W1',10.35);kill=L0('W1',12.0)
drone(fire,hit-fire+.6,.22,38)
for i,ch in enumerate(([50,57,62,65],[48,55,60,64],[46,53,58,62],[45,52,57,61])):pad(ch,1.35,.26,820-90*i,.4,1.1,fire+.25+i*1.2)      # going down with her
for k,m in enumerate((81,79,77,76,74,72,70,69)):bell(m,fire+.6+k*.56,.075,(-.35,.35)[k%2],2.2)
pad([33,45,52,57],1.7,.36,620,.05,1.0,hit);pad([38,50,53,57],2.2,.34,900,.06,1.2,kill)
for i,ch in enumerate((Gm,Dm,Bb,A)):pad(ch,1.75,.24,640,.7,1.3,s['W2']+.3+i*1.6)
for k,m in enumerate((74,70,69,65,67,62)):bell(m,s['W2']+.7+k*1.0,.10,(-.35,.35)[k%2],3)
pad([53,57,60,65],2.2,.28,900,.9,1.1,s['QM']+.05);bell(77,s['QM']+.35,.10);bell(84,s['QM']+.95,.09)
for i,ch in enumerate((Bb,F,C,F)):pad(ch,1.5,.28,820+70*i,.6,1.3,s['W3']+.2+i*1.4)
for t,m in((.8,74),(2.0,77),(3.2,79),(4.4,81)):bell(m,s['W3']+t,.11,(-.3,.3)[int(m)%2])
section(s['W4']+.1,s['F1']+.1,[Bb,C,F],1.72,1.05,.55,1,1500,.2,[[(0,81),(.5,82)],[(0,84),(.5,86)],[(0,89)]])
pad([38,50,57,62],2.6,.3,700,.6,1.0,s['F1']);bell(74,s['F1']+.3,.12);bell(81,s['F1']+1.3,.12)
for k in range(8):pluck((50,57,62,57)[k%4]+12,s['F2']+.3+k*.36,.10,(-.3,.3)[k%2],.35,1800)
pad([38,50,57,62,65,69],4.2,.5,1500,.35,2.2,s['F3']+.2);drone(s['F3'],5.2,.18)
for t,m in((.5,74),(1.15,77),(1.8,81),(2.6,86)):bell(m,s['F3']+t,.13,(-.3,.3)[int(m)%2])
# the house logo: his animation is silent, so it gets its own breath — the light, the letters, the last flash
lg=s['LG'];drone(lg,5.6,.14,33);pad([45,52,57,64],1.4,.16,520,.6,.8,lg+.1);pad([38,50,57,62,64,69],3.4,.42,1500,.25,1.8,lg+.95)
for t,m in((.95,69),(1.45,74),(1.95,76),(2.45,81),(3.1,86)):bell(m,lg+t,.12,(-.3,.3)[int(m)%2],3.6)
# transitions: soft air, never a bang
def whoosh(tc,d=.8,g=.1,lo=300,hi=2600,pan=1):
    n=int(d*SR);u=np.linspace(0,1,n);x=r.standard_normal(n);y=np.zeros(n);B=8
    for j in range(B):
        c=lo*(hi/lo)**(j/(B-1));w=np.exp(-((np.sin(np.pi*u)-j/(B-1))**2)*14);y+=flt(x,[c*.75,min(c*1.35,18000)],'band')*w
    e=np.sin(np.pi*u)**2;p=np.linspace(-.6,.6,n)*pan;i=int((tc-d/2)*SR)
    for ch,q in((0,1-p),(1,1+p)):
        a=max(0,i);m=min(n,len(fx)-a);fx[a:a+m,ch]+=(y*e*g*q)[:m]
def swell(t1,d,g):
    n=int(d*SR);u=np.linspace(0,1,n);x=flt(r.standard_normal(n),[500,5000],'band')*u**3;put(fx,t1-d,x*env(n,.05,.04),g)
for i,(k,d) in enumerate(TR):
    c=st[O[i+1]]+d/2
    if k in('hblur','smoothleft','smoothup'):whoosh(c,.7,.13,350,3000,1 if i%2 else -1)
    elif k=='zoomin':whoosh(c,.9,.13,200,1900,0)
swell(s['C1']+.1,1.8,.11);swell(s['C3']+.1,1.2,.09);swell(s['E1']+.2,1.0,.08);swell(s['X2']+.1,1.6,.12);swell(hit+.05,2.6,.12);swell(kill,1.2,.09);swell(s['LG']+1.0,.95,.15);swell(s['LG']+5.35,1.1,.11);swell(lift+.2,3.4,.15);swell(s['F3']+.25,1.0,.07)
# foley, at the picture
L=L0
def noise(d,a,b,g,t,p=0,bf=fx):n=int(d*SR);put(bf,t,flt(r.standard_normal(n),[a,b],'band')*env(n,d*.2,d*.6),g,p)
n=int(2.4*SR);k=np.arange(n)/SR
hum=flt(saw(58,n)+.5*saw(87,n),300)*.5+flt(r.standard_normal(n),[250,900],'band')*(.5+.25*np.sin(2*np.pi*5.5*k))
put(fx,L('B3',.95),hum*env(n,.25,.4),.10);put(fx,L('B3',.95),np.sin(2*np.pi*np.cumsum(170+150*k/2.4)/SR)*env(n,.3,.4),.018)
def slide(t,g=.09,p=.2):noise(.42,250,1100,g,t,p);k=np.arange(int(.12*SR))/SR;put(fx,t+.36,np.sin(2*np.pi*95*k)*np.hanning(len(k)),g*.8,p)
def thup(t,g=.12,p=.3):k=np.arange(int(.16*SR))/SR;put(fx,t,(np.sin(2*np.pi*120*k)*np.exp(-k*28)+flt(r.standard_normal(len(k)),[300,1800],'band')*np.exp(-k*45)*.5)*env(len(k),.003,.03),g,p)
def rack(t,g=.07):
    for dt,fr in((0,1900),(.11,1300)):
        k=np.arange(int(.2*SR))/SR;put(fx,t+dt,(flt(r.standard_normal(len(k)),[fr*.7,fr*1.6],'band')*np.exp(-k*32)+.25*np.sin(2*np.pi*fr*1.4*k)*np.exp(-k*26))*env(len(k),.002,.03),g,0)
slide(L('B4',4.0));slide(L('B4',5.35));slide(L('B4',6.25))
for t in(3.5,4.8,6.0):rack(L('U1',t),.06)
for i in range(4):thup(L('L1',3.8+i*.8),.1)
# the radio: a squelch, then a voice you cannot quite make out
def radio(t,text,hi):
    d=len(text)/34+.25;n=int(d*SR);k=np.arange(n)/SR;y=np.zeros(n);i=0;F1=((730,1090),(530,1840),(390,1990),(570,840),(440,1020),(640,1190))
    f0=(118 if hi else 98)
    while i<n:
        m=int(r.uniform(.085,.17)*SR);m=min(m,n-i)
        if m<900:break
        if r.random()<.86:
            a,b_=F1[r.integers(0,6)];pit=f0*r.uniform(.9,1.18);x=saw(pit,m)*.8+r.standard_normal(m)*.12
            y[i:i+m]+=(flt(x,[a*.8,a*1.25],'band')+.6*flt(x,[b_*.85,b_*1.15],'band'))*np.hanning(m)
        i+=int(m*.86)
    y=np.tanh(flt(y,[480,2500],'band',3)*9)*.5+flt(r.standard_normal(n),[700,2800],'band')*.05
    put(fx,t,y*env(n,.02,.04),.085,-.15 if hi else .2)
    for tt in(t-.09,t+d):noise(.075,1300,3400,.10,tt)
for x in('P1','P2'):
    for a,_,who,text in RAD[x]:radio(st[x]+a+.05,text,who=='TOWER')
for i in range(8):                                     # the modules come alive, one by one
    t=L('P1',3.92+i*.55);thup(t,.11,(-.3,.3)[i%2]);k=np.arange(int(1.5*SR))/SR;put(fx,t,np.sin(2*np.pi*f((50,53,57,60,62,65,69,74)[i])*k*(1+.01*np.exp(-k*6)))*np.exp(-k*2.6)*env(len(k),.02,.3),.05,(-.3,.3)[i%2])
for t in(0,.5,1.0,1.6):thup(st['P2']+t+.02,.16,0)        # the bay's lights
slide(st['P2']+.9,.12,-.3);slide(st['P2']+1.5,.12,.3)
n=int(6.6*SR);k=np.arange(n)/SR;br=flt(r.standard_normal(n),230,'low',3)*6;ev=np.interp(k,[0,1.6,2.0,4.2,5.2,6.6],[0,.25,.55,.8,.35,0]);put(fx,st['P2']+1.6,(br*.55+flt(r.standard_normal(n),[400,1500],'band')*.35)*ev,.16)
for t in(9.45,10.2,10.95,11.7):
    if t<S['B6'][1]:thup(L('B6',t))
for x,g in(('A2',.03),('D1',.045)):
    d=S[x][1]-S[x][0];n=int(d*SR);k=np.arange(n)/SR;w=flt(r.standard_normal(n),[180,700],'band')*(1+.6*np.sin(2*np.pi*.23*k));put(fx,st[x],w*env(n,1,1),g*3)
# a hall round the music
n=int(2.6*SR);k=np.arange(n)/SR;ir=np.stack([flt(r.standard_normal(n),3800)*np.exp(-k*2.6)for _ in(0,1)],1);ir/=np.sqrt((ir**2).sum(0))
wet=np.stack([fftconvolve(mus[:,c],ir[:,c])[:len(mus)]for c in(0,1)],1);mus=mus+.32*wet
wf=np.stack([fftconvolve(fx[:,c],ir[:,c])[:len(fx)]for c in(0,1)],1);fx=fx+.18*wf
# the game's own sound of the fights, the lift-off and the cat
G=dict(C3=.72,H1=.7,R1=.6,C4=.7,C5=.85,O1=.75,S1=.5,E1=.8,X2=.7,W1=.75,W2=.8,W3=.75,W4=.6,F2=1.5);game=np.zeros((N,2),np.float32)
for i,x in enumerate(O):
    if x not in G:continue
    d=np.fromfile(x+'.pcm','<i2').reshape(-1,2).astype(np.float32)/32768;a=round(S[x][0]*SR);q=S[x][2];n_=int(D[i]*SR);c=d[a:a+n_].copy() if q==1 else np.stack([np.interp(np.arange(n_)*q+a,np.arange(len(d)),d[:,z])for z in(0,1)],1)
    fi=int((TR[i-1][1])*SR);fo=int((TR[i][1] if i<len(TR) else .3)*SR);c[:fi]*=np.linspace(0,1,fi)[:,None];c[-fo:]*=np.linspace(1,0,fo)[:,None]
    p=int(st[x]*SR);m=min(len(c),N-p);game[p:p+m]+=c[:m]*G[x]
game=np.tanh(game*1.1)/1.1
e=np.sqrt(np.convolve((game**2).mean(1)[::64],np.ones(400)/400,'same'));e=np.interp(np.arange(N),np.arange(len(e))*64,e);duck=1/(1+2.2*e)
rms=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
print('music',rms(mus[:N]),'fx',rms(fx[:N]),'game',rms(game))
tt=np.arange(N)/SR;m=mus[:N]*np.interp(tt,[0,s['B1'],s['B1']+1,s['U1']+2,s['D1'],s['D1']+1,s['P1'],lift,lift+2,s['C3']-.3,s['C3']+.3,s['O1'],s['O1']+.6,s['E1'],s['X1'],s['X2'],s['Q0'],s['W1']+1,s['W2'],s['W3'],s['W4'],T],[.55,.62,.62,.95,.7,.75,.8,1.15,1.15,.8,1.1,1.1,.85,1.15,.85,1.25,.8,.95,.85,1.0,1.1,1.0])[:,None];m=m*(10**(-19/20)/np.sqrt((m**2).mean()));mix=m*duck[:,None]+fx[:N]*1.5+game*.8
print('peak',np.abs(mix).max());k=min(1,.95/np.percentile(np.abs(mix),99.97));mix=np.tanh(mix*k);mix[-int(.5*SR):]*=np.linspace(1,0,int(.5*SR))[:,None]
(mix*32000).astype('<i2').tofile('trailer.pcm');(m*32000).clip(-32000,32000).astype('<i2').tofile('music_only.pcm')
