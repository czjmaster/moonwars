// node film.js probe|film scene t0 t1 [out]
const R='/home/claude/czjmaster/moonwars',H=require(R+'/tests/harness.js');
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');const {chromium}=require('playwright');
const S=require('./scenes2.js');let [,,mode,name,A,B]=process.argv;const SEG=require('./segs.js');const seg=(mode==='shot'||mode==='seg')?SEG[name]:null;
const sc=S[seg?seg.scene:name],t0=seg?seg.t0:+A,t1=seg?seg.t1:+B,FPS=30;
const M={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const must=(s,a,b)=>{if(s.split(a).length!==2)throw new Error('patch '+a.slice(0,60));return s.replace(a,()=>b)};
const FV=s=>{
 s=must(s,"    if (_light && _ground) LightFX.ground(","    const _V=window.__view;if(_V){ctx.save();ctx.translate(_V.ax,_V.ay);ctx.scale(_V.z,_V.z);ctx.translate(-_V.ax,-_V.ay)}\n    if (_light && _ground) LightFX.ground(");
 s=must(s,"    if (_jolt) ctx.restore();\n","    if (_jolt) ctx.restore();\n    if(_V)ctx.restore();\n");
 s=must(s,"const fx = _cine.x, fy = _cine.y, drift","const _W=window.__view,fx=_W?_W.ax+(_cine.x-_W.ax)*_W.z:_cine.x,fy=_W?_W.ay+(_cine.y-_W.ay)*_W.z:_cine.y, drift");
 s=must(s,"    if (typeof CrewTalk !== 'undefined') CrewTalk.draw(ctx, [_playerShip, _enemyShip]);","    if(_V){ctx.save();ctx.translate(_V.ax,_V.ay);ctx.scale(_V.z,_V.z);ctx.translate(-_V.ax,-_V.ay)}\n    if (typeof CrewTalk !== 'undefined') CrewTalk.draw(ctx, [_playerShip, _enemyShip]);if(_V)ctx.restore();");
 s=must(s,"  function _menuFightTick(dt, now = Date.now() / 1000) {","  function _menuFightTick(dt, now = Date.now() / 1000) { return;");
 s=must(s,"flyY: 0.56, flyScale: 0.72 }","flyY: 0.42, flyScale: 0.44 }");s=must(s,"const MENU_CHASE = { foeScale: 0.72","const MENU_CHASE = { foeScale: 0.44");
 s=must(s,"  function _menuFlyby(t, ship, foeShip = null) {","  function _menuFlyby(t, ship, foeShip = null) { window.__mt ??= t; t = t - window.__mt + 27.2;");
 return s};
(async()=>{
const s=http.createServer((q,r)=>{let f=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':M[path.extname(f)]||'application/octet-stream'});if(f.endsWith('js/game.js'))r.end(FV(H.exposeGameInternals(fs.readFileSync(f,'utf8'))).replace("if (_orderRefused('board'))",'if (false)').replace('  let _boardingParty = null;','  window.__eb=t=>{_enemyParty=_makeParty(_enemyShip,_playerShip,t);return !!_enemyParty};\n  let _boardingParty = null;'));else if(f.endsWith('js/lootscreen.js'))r.end(fs.readFileSync(f,'utf8').replace('function _drawHoverTip(ctx) {','function _drawHoverTip(ctx) { return;').replace('function drawTip(ctx, it, mx, my) {','function drawTip(ctx, it, mx, my) { return;'));else if(f.endsWith('js/stationhull.js'))r.end(must(must(fs.readFileSync(f,'utf8'),'ship.moored = fp ? !fp.engines : true; ship.roofAlpha = opts.roof ?? 1;','ship.moored = fp ? !fp.engines : true; ship.roofAlpha = window.__roof ?? opts.roof ?? 1;'),'return { draw, drawHome,','return { _home: () => _home, draw, drawHome,'));else if(f.endsWith('js/lightfx.js'))r.end(must(fs.readFileSync(f,'utf8'),'const MAP = { k: 0.25, w: 1280,','const MAP = { k: 0.25, w: 1520,'));else if(f.endsWith('js/finish.js'))r.end(fs.readFileSync(f,'utf8').replace('Math.round(H * 0.14)','Math.round(H * 0.15)').replace(/ZOOM: +1\.14/,'ZOOM: 1.05'));else if(f.endsWith('js/crewtalk.js'))r.end(fs.readFileSync(f,'utf8').replace("say(killer, 'gotHim');",''));else if(f.endsWith('js/crew.js'))r.end(fs.readFileSync(f,'utf8').replace('const noBar = quietAtPost ||','const noBar = !!window.__nobar || quietAtPost ||'));else if(f.endsWith('js/basescreen.js'))r.end(fs.readFileSync(f,'utf8').replace('say: _meiSay(dt)','say: null').replace('if (!_hand) _loTips(ctx);','').replace('loadoutShip: () => _preview,','loadoutShip: () => _preview, liveShelf, holdGrid: () => _hold,'));else fs.createReadStream(f).pipe(r)});
await new Promise(r=>s.listen(0,'127.0.0.1',r));
const b=await chromium.launch().catch(()=>chromium.launch({executablePath:'/opt/pw-browsers/chromium'}));
const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:seg?(seg.dsf??2):mode==='film'?1.5:1});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.text().startsWith('F:')&&console.log(m.text()));
await p.addInitScript(({sec,seed})=>{
 let rs=seed>>>0;Math.random=()=>{rs|=0;rs=rs+0x6D2B79F5|0;let t=Math.imul(rs^rs>>>15,1|rs);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 let v=null,q=[],tm=[],id=1e6,z=0;const pn=performance.now.bind(performance),dn=Date.now,raf=window.requestAnimationFrame.bind(window),st=window.setTimeout.bind(window),ct=window.clearTimeout.bind(window);
 performance.now=()=>v??pn();Date.now=()=>v==null?dn():Math.round(d0+v-z);let d0=0;
 window.requestAnimationFrame=f=>v==null?raf(t=>v==null?f(t):q.push(f)):(q.push(f),++id);
 window.setTimeout=(f,ms=0,...a)=>v==null?st(()=>{f(...a)},ms):(tm.push({at:v+ms,f:()=>f(...a),id:++id}),id);
 window.clearTimeout=i=>{tm=tm.filter(t=>t.id!==i);ct(i)};
 const OAC=window.OfflineAudioContext;window.AudioContext=window.webkitAudioContext=function(){const c=new OAC(2,44100*sec,44100);Object.defineProperty(c,'currentTime',{get:()=>v==null?0:(v-z)/1000});Object.defineProperty(c,'state',{get:()=>'running'});c.resume=async()=>{};window.__ac=c;return c};
 window.__start=()=>{d0=dn();z=v=pn()};window.__t=()=>(v-z)/1000;
 window.__step=(n,fps)=>{for(let i=0;i<n;i++){v+=1000/fps;const due=tm.filter(t=>t.at<=v).sort((a,b)=>a.at-b.at);tm=tm.filter(t=>t.at>v);due.forEach(t=>{try{t.f()}catch(e){console.log('F:'+e.message)}});const c=q;q=[];c.forEach(f=>f(v));window.__tick?.(__t())}};
 window.__wav=async()=>{const b=await __ac.startRendering(),L=b.getChannelData(0),Q=b.getChannelData(1),o=new Int16Array(L.length*2);for(let i=0;i<L.length;i++){o[2*i]=Math.max(-1,Math.min(1,L[i]))*32767;o[2*i+1]=Math.max(-1,Math.min(1,Q[i]))*32767}let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
},{sec:Math.ceil(t1+1),seed:sc.seed??7});
await p.goto('http://127.0.0.1:'+s.address().port+'/index.html');
await p.waitForFunction(()=>typeof Assets!=='undefined'&&!!Renderer.getCtx()&&document.getElementById('loading-bar')?.style.width==='100%',null,{timeout:90000});await p.waitForTimeout(1500);
await p.evaluate(()=>{Save.reset();Save.load();Save.setSetting?.('tutorial',false);Audio.setMusicVolume(0);Audio.setSfxVolume(1);if(typeof FIRST_RUN!=='undefined')FIRST_RUN.on=false;Drill.DRILL.on=false;ModuleTips.FL.on=false;UI.notify=()=>{};window.T=Game.__test;__start()});
await p.evaluate(sc.setup);if(sc.tick)await p.evaluate(`window.__tick=${sc.tick}`);
if(seg&&/town/.test(seg.scene)){await p.evaluate(()=>__step(2,30));await p.waitForTimeout(5000)}
if(t0>0)await p.evaluate(([n,f])=>__step(n,f),[Math.round(t0*FPS),FPS]);
const grab=(w)=>p.evaluate(w=>{const c=document.getElementById('game-canvas');if(!w)return c.toDataURL('image/jpeg',.95);const d=document.createElement('canvas');d.width=w;d.height=w*9/16;d.getContext('2d').drawImage(c,0,0,d.width,d.height);return d.toDataURL('image/jpeg',.85)},w).then(d=>Buffer.from(d.split(',')[1],'base64'));
const RT=seg?.rate??1,N=Math.round((t1-t0)/RT*FPS),SF=FPS/RT;
if(mode==='music'){const m=process.argv[6];await p.evaluate(m=>{Audio.setSfxVolume(0);Audio.setMusicVolume(1);if(m==='stinger')Audio.stinger('victory');else{Audio.playMusic(m);Audio.setTension(m==='combat'?2:1)}Audio.playMusic=()=>{};Audio.stopMusic=()=>{};Audio.setTension=()=>{}},m)}
if(seg){await p.evaluate(()=>Promise.all([document.fonts.load('700 84px Orbitron'),document.fonts.load('46px "Share Tech Mono"')]));await p.evaluate(({cam=[[0,640,360,1280]],cap,n,black,capY,card,flash,label,radio,dark,capTop,note})=>{
 const E=u=>u<0?0:u>1?1:u*u*(3-2*u);const d=document.createElement('canvas');d.width=1920;d.height=1080;const g=d.getContext('2d');
 window.__grab=i=>{const c=document.getElementById('game-canvas');const T=i/30,D=n/30;let k=cam[0];for(let j=0;j<cam.length-1;j++)if(T>=cam[j][0]){const a=cam[j],b=cam[j+1],u=E((T-a[0])/(b[0]-a[0]));k=[0,...[1,2,3].map(q=>a[q]+(b[q]-a[q])*u)]}
  let [,x,y,w]=k,h=w*9/16,R=c.width/1280;x=Math.max(0,Math.min(1280-w,x-w/2));y=Math.max(0,Math.min(720-h,y-h/2));
  g.globalAlpha=1;g.imageSmoothingQuality='high';g.drawImage(c,x*R,y*R,w*R,h*R,0,0,1920,1080);
  const BAR=0;
  if(card){g.fillStyle='#000';g.fillRect(0,0,1920,1080);const u=T/D,al=Math.min(E(T/.35),E((D-T)/.3));g.textAlign='center';g.textBaseline='middle';
   const G=g.createRadialGradient(960,540,50,960,540,900);G.addColorStop(0,'rgba(70,42,14,'+.35*al+')');G.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=G;g.fillRect(0,0,1920,1080);
   g.globalAlpha=al;g.fillStyle='#f3dcae';g.font='700 '+(card[1]||78)+'px Orbitron';g.letterSpacing=(8+7*u)+'px';g.save();g.translate(960,540);g.scale(1+.05*u,1+.05*u);const L=[].concat(card[0]);L.forEach((s,k)=>g.fillText(s,0,(k-(L.length-1)/2)*110));g.restore();g.letterSpacing='0px'}
  if(dark){let a=dark[0][1];for(const [t,v] of dark)if(T>=t)a=(T-t<.28&&t>0)?(Math.sin((T-t)*95)>0?v:Math.min(1,v+.28)):v;if(a>0){g.globalAlpha=a;g.fillStyle='#01030a';g.fillRect(0,0,1920,1080);g.globalAlpha=1}}
  if(radio){const G=g.createLinearGradient(0,800,0,1080);G.addColorStop(0,'rgba(2,4,10,0)');G.addColorStop(.55,'rgba(2,4,10,.72)');G.addColorStop(1,'rgba(2,4,10,.92)');g.fillStyle=G;g.fillRect(0,800,1920,280);
   for(const [a,b,who,text] of radio){const al=Math.min(E((T-a)/.15),E((b-T)/.2));if(al<=0)continue;const tw=who==='TOWER',co=tw?'#7fd8ff':'#ffc46b',n=Math.floor((T-a)*34),on=n<text.length+6;g.globalAlpha=al;g.textAlign='left';g.textBaseline='middle';
    g.font='700 34px Orbitron';g.fillStyle=co;g.fillText(who,300,950);const w0=300+g.measureText(who).width+26;for(let j=0;j<22;j++){const h=on?4+22*Math.abs(Math.sin(T*(9+j%5*3)+j*1.9))*Math.sin((j+1)/23*Math.PI):3;g.fillRect(w0+j*9,950-h/2,5,h)}
    g.font='46px "Share Tech Mono"';g.fillStyle='#f2f6ff';g.fillText(text.slice(0,Math.max(0,n))+(on&&Math.floor(T*8)%2?'_':''),300,1008);g.globalAlpha=1}}
  if(note){g.fillStyle='#000';g.fillRect(0,0,1920,1080);const al=Math.min(E(T/.4),E((D-T)/.4));g.globalAlpha=al;g.textAlign='center';g.textBaseline='middle';
   g.letterSpacing='10px';g.font='700 34px Orbitron';g.fillStyle='#c9b48a';g.fillText(note[0],960,500);g.strokeStyle='rgba(201,180,138,.45)';g.lineWidth=2;g.beginPath();g.moveTo(960-150,540);g.lineTo(960+150,540);g.stroke();
   g.letterSpacing='6px';g.font='36px "Share Tech Mono"';g.fillStyle='#dfe8f6';g.fillText(note[1],960,585);g.letterSpacing='0px';g.globalAlpha=1}
  if(flash){for(const [a,d] of flash){const u=(T-a)/d;if(u>=0&&u<1){g.globalAlpha=(1-u)*(1-u)*.9;g.fillStyle='#fff';g.fillRect(0,0,1920,1080);g.globalAlpha=1}}}
  if(cap)for(const [a,b,big,small,YY,XX=960] of cap){const al=Math.min(E((T-a)/.25),E((b-T)/.25));if(al<=0)continue;const Y=YY??(capTop?218:(capY??978)),mid=capTop||YY;
   g.save();g.globalAlpha=al;
   if(mid){g.save();g.translate(XX,Y);g.scale(1,.17);const G=g.createRadialGradient(0,0,0,0,0,760);G.addColorStop(0,'rgba(2,4,10,.82)');G.addColorStop(.55,'rgba(2,4,10,.55)');G.addColorStop(1,'rgba(2,4,10,0)');g.fillStyle=G;g.fillRect(-760,-760,1520,1520);g.restore()}
   else{const G=g.createLinearGradient(0,Y-130,0,1080);G.addColorStop(0,'rgba(2,4,10,0)');G.addColorStop(.42,'rgba(2,4,10,.74)');G.addColorStop(1,'rgba(2,4,10,.95)');g.fillStyle=G;g.fillRect(0,Y-130,1920,1210-Y)}
   g.textAlign='center';g.textBaseline='middle';g.font='700 '+(mid?58:62)+'px Orbitron';g.letterSpacing=(8+3*(T-a))+'px';g.shadowColor='rgba(0,0,0,.95)';g.shadowBlur=16;g.fillStyle='#ffe6b8';g.fillText(big,XX,Y);if(small){g.shadowBlur=8;g.letterSpacing='6px';g.font='34px "Share Tech Mono"';g.fillStyle='#9fd8ff';g.fillText(small,XX,Y+62)}g.restore()}
  g.globalAlpha=1;g.fillStyle='#000';if(!label){g.fillRect(0,0,1920,BAR);g.fillRect(0,1080-BAR,1920,BAR)}
  else{const [no,ti,su,co]=label;g.fillStyle='rgba(3,5,12,.88)';g.fillRect(0,960,1920,120);g.fillStyle=co;g.fillRect(0,960,1920,4);g.textBaseline='middle';g.textAlign='left';g.font='700 66px Orbitron';g.fillText(no,48,1022);g.fillStyle='#fff';g.font='700 50px Orbitron';g.fillText(ti,190,1022);g.textAlign='right';g.fillStyle='#c9d6ea';g.font='34px "Share Tech Mono"';g.fillText(su,1880,1024)}
  const f=Math.max(black?.[0]?1-T/black[0]:0,black?.[1]?1-(D-1/30-T)/black[1]:0);if(f>0){g.globalAlpha=Math.min(1,f);g.fillStyle='#000';g.fillRect(0,0,1920,1080)}g.globalAlpha=1;
  return d.toDataURL('image/jpeg',.94)}},{...seg,n:N});}
const cut=i=>p.evaluate(i=>__grab(i),i).then(d=>Buffer.from(d.split(',')[1],'base64'));
if(mode==='shot'){const at=(seg.at??[.35,.6,.95]).map(f=>Math.round(f*(N-1)));let c=0;for(const i of at){if(i>c)await p.evaluate(([n,f])=>__step(n,f),[i-c,SF]);c=i;fs.writeFileSync(`/tmp/film/s_${name}_${at.indexOf(i)}.jpg`,await cut(i))}console.log(name,'shots');process.exit()}
if(mode==='probe'){const every=sc.every??15;const dir='/tmp/film/p_'+name;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir);for(let i=0,k=0;i<N;i+=every,k++){fs.writeFileSync(`${dir}/${String(k).padStart(3,'0')}.jpg`,await grab(480));await p.evaluate(([n,f])=>__step(n,f),[every,FPS])}
 spawn('ffmpeg',['-y','-v','error','-i',dir+'/%03d.jpg','-vf',`tile=4x${Math.ceil(N/every/4)}`,'-frames:v','1',`/tmp/film/${name}.jpg`],{stdio:'inherit'}).on('close',()=>process.exit())}
else if(mode==='music'){await p.evaluate(([n,f])=>{for(let i=0;i<n;i+=30)__step(30,f)},[N,FPS]);fs.writeFileSync('/tmp/film/m_'+process.argv[6]+'.pcm',Buffer.from(await p.evaluate(()=>__wav()),'base64'));process.exit()}
else{const out=`/tmp/film/${name}`;const ff=spawn('ffmpeg',['-y','-v','error','-f','mjpeg','-framerate','30','-i','-','-an','-c:v','libx264','-crf','16','-preset','veryfast','-pix_fmt','yuv420p',out+'.tmp.mp4'],{stdio:['pipe','inherit','inherit']});
 for(let i=0;i<N;i++){const f=seg?await cut(i):await grab();if(!ff.stdin.write(f))await new Promise(r=>ff.stdin.once('drain',r));await p.evaluate(f=>__step(1,f),SF)}ff.stdin.end();await new Promise(r=>ff.on('close',r));fs.renameSync(out+'.tmp.mp4',out+'.mp4');
 fs.writeFileSync(out+'.pcm',Buffer.from(await p.evaluate(()=>__wav()),'base64'));console.log(name,N,'frames');process.exit()}
})().catch(e=>{console.log(e.message);process.exit(1)});
