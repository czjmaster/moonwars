const fs=require('fs');let s=fs.readFileSync('/tmp/film/film.js','utf8');const [,,scene,t,out]=process.argv;
s=s.replace("let [,,mode,name,A,B]=process.argv;","let mode='x',name="+JSON.stringify(scene)+",A='0',B='"+t+"';").replace("deviceScaleFactor:seg?(seg.dsf??2):mode==='film'?1.5:1","deviceScaleFactor:2");
s=s.replace("const grab=","{await p.evaluate(([n,f])=>__step(n,f),[Math.round("+t+"*30),30]);const d=await p.evaluate(()=>document.getElementById('game-canvas').toDataURL('image/jpeg',.93));fs.writeFileSync('"+out+"',Buffer.from(d.split(',')[1],'base64'));console.log('ok');process.exit()}const grab=");
fs.writeFileSync('/tmp/film/_full_'+scene+'.js',s);require('/tmp/film/_full_'+scene+'.js');
