const S=require('./scenes.js');
/* helpers in the page */
const H=`
window.HX={
 man(name,race,sk={},arm,rar){const c=new CrewMember({name,race,isPlayer:true,skills:Object.fromEntries(Object.entries(sk).map(([k,v])=>[k,{level:v,xp:0}]))});const d=c.serialise();if(arm){d.sidearm=arm;d.sidearmRarity=rar||'metal'}return d},
 cap(name,race,recs=[]){const c=Commander.fromCrew({id:'cap'+name,name,race,skills:{combat:{level:3,xp:0},weapons:{level:3,xp:0}}});c.level=24;c.karma=50;for(let i=0;i<4;i++)Commander.spendPoint(c,'knowledge');c.knowledge=Commander.knowledgeMax(c);
  if(recs.length){const g=Chips.board(c);recs.forEach(k=>{const it=new CargoItem(Chips.recordItemKey(k));for(let y=0,d=0;y<Chips.ROWS&&!d;y++)for(const x of [4,3])if(!d&&g.place(it,x,y))d=1});Chips.commit(c,g)}return c},
 base(corp){T._newGame();Base.setCorp(corp);Story.on=()=>true;Story.isDone=()=>true;const b=Base.get();b.warehouseLvl=2;b.barracksLvl=6;b.messLvl=4;b.slotsLvl=4;b.petsLvl=2;Base.earn(9000);return b},
 stock(list){const g=Base.warehouseGrid();list.forEach(([k,q])=>{const it=new CargoItem(k);if(q&&it.isStack)it.qty=q;if(!g.autoPlace(it))console.log('F:no room '+k)});Base.commitWarehouse(g)},
 mouse(type,x,y){const c=document.getElementById('game-canvas'),r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent(type,{clientX:r.left+x*r.width/1280,clientY:r.top+y*r.height/720,button:0,buttons:type==='mousemove'?1:0,bubbles:true}))},
 q:[],drag(at,a,b,d=.45){this.q.push({at,a,b,d,s:0})},click(at,a){this.q.push({at,a,s:0,click:1})},
 run(t){for(const o of this.q){if(o.s===9||t<o.at)continue;if(o.s===0){o.A=typeof o.a==='function'?o.a():o.a;if(!o.A){console.log('F:no src '+o.at);o.s=9;continue}this.mouse('mousemove',...o.A);o.s=1;o.n=0;continue}
   if(o.s===1){this.mouse('mousedown',...o.A);o.s=2;o.t=t;if(o.click){o.s=5}continue}
   if(o.s===5){this.mouse('mouseup',...o.A);o.s=9;continue}
   if(o.s===2){o.B=o.B||(typeof o.b==='function'?o.b():o.b);let u=Math.min(1,(t-o.t)/o.d);const e=u*u*(3-2*u);this.mouse('mousemove',o.A[0]+(o.B[0]-o.A[0])*e,o.A[1]+(o.B[1]-o.A[1])*e-Math.sin(e*3.14)*24);if(u>=1)o.s=3;continue}
   if(o.s===3){this.mouse('mouseup',...o.B);o.s=9}}},
};`;
const crewAq=`b.barracks=[];[['Zola','aquarius',{piloting:2},'plasma_pistol','gold'],['Vega','aquarius',{combat:3},'laser_knife','helium'],['Ines','aquarius',{weapons:3},'laser_rifle','gold'],['Kai','aquarius',{combat:3},'laser_knife','gold'],['Noor','aquarius',{engines:2},'plasma_pistol','silver']].forEach(a=>Base.addCrew(HX.man(...a)));`;
const crewPg=crewAq.replace(/'aquarius'/g,"'pegasus'");
const isis=`{const sh=new Ship('isis',true,80,120);sh.weapons.forEach((w,i)=>sh.weapons[i]=null);console.log('F:mod '+sh.addModule('weapons')+sh.addModule('weapons')+' slots '+sh.weaponSlots);console.log('F:guns '+['laser_burst','beam_basic','laser_heavy'].map((k,i)=>sh.installWeapon(k,i)).join());Base.get().ships=[{key:'isis',data:sh.serialise()}]}`;
const war=(ship,extra='',opt='{syndicate:true}',foe='enemy_gunship')=>`${H}{const up=Utils.pick;Utils.pick=a=>Array.isArray(a)&&typeof a[0]==='string'&&a.some(k=>/^enemy_/.test(k))?'${foe}':up(a)}Commander.pointsOwed=()=>0;const b=HX.base('pegasus');window.__nobar=true;${isis}b.pets=[];${crewPg}const CAP=HX.cap('Mira Vance','pegasus',['meltdown']);b.commanders=[CAP];
 Base.fillShipTanks(0,'full:he2');Base.fillShipTanks(0,'he2');Base.fillShipTanks(0,'air');
 {const r=Base.launch({shipIndex:0,crewIds:b.barracks.map(c=>c.id),commanderId:CAP.id,mission:'courier',story:'ch1',fuel:4});if(!r.ok)console.log('F:launch '+r.message);T._startContract(r)}
 T._storyCard=null;T.event=null;T.STATE='map';CombatManager._raiseSurrender=()=>{};CombatManager.surrenderOdds=()=>0;
 T._startCombat('normal',false,${opt});
 {const P=T.playerShip,E=T.enemyShip;console.log('F:'+P.layoutKey+' vs '+E.layoutKey+' slots '+P.weaponSlots+' cap '+(Commander.active()?.name)+' crew '+P.crew.map(c=>c.name+':'+c.sidearm).join()+' foes '+E.crew.length+' rooms '+E.rooms.map(r=>r.type).join());
  P.hullMax=P.hull=48;E.hullMax=Math.max(E.hullMax,40);E.hull=E.hullMax;E.shieldLayers=0;
  console.log('F:guns '+P.weapons.map(x=>x&&x.defKey+'@'+x.roomId).join()+' slots '+P.weaponSlots);window.P=P;window.E=E;Object.defineProperty(E,'evasion',{get:()=>0});}
 
 window.fire=(i,type)=>{const w=P.weapons[i];w.powered=true;w.armed=true;w.charge=1;const r=E.rooms.find(r=>r.type===type)||E.rooms[(i*3)%E.rooms.length];const why=CombatManager.playerFire(w,r);if(why)console.log('F:'+why+' '+__t().toFixed(1))};
 window.spread=(z=.86,ax=30,right=1262)=>{Object.assign(Lens.VIEW,{z,ax,ay:400});Lens.set(true);const g=E.hullArtGeometry(),R=g?.shaped?g.box.x+g.box.w:E.roomBounds().x+E.roomBounds().w+60;E.shiftX(Math.round(ax+(right-ax)/z-R));if(CombatManager.chase)CombatManager.chase.gap=CombatManager.chase.gap;console.log('F:view '+z+' foe right '+R)};if(!window.__noview)spread();
 ${extra}`;
const finscene=(key,foe,opt)=>({seed:8,setup:war('isis',`Object.defineProperty(CombatManager,'enemyEscapeActive',{get:()=>false,set:()=>{}});{const g=Chips.board(CAP);g.items.slice().forEach(i=>g.remove(i));const it=new CargoItem(Chips.recordItemKey('${key}'));const fat=Chips.RECORDS['${key}'].kind==='fatality';let d=0;for(let y=0;y<Chips.ROWS&&!d;y++)for(const x of (fat?[4,3]:[0,1]))if(!d&&g.place(it,x,y))d=1;Chips.commit(CAP,g);const a=Commander.active();if(a&&a!==CAP)a.board=JSON.parse(JSON.stringify(CAP.board??null))??a.board;console.log('F:${key} placed '+d+' '+JSON.stringify(Chips.records(Commander.active())))}`,opt,foe),
  tick:`t=>{const n=Math.round(t*30);if(n===80)fire(0,'engines');if(n===92)fire(1,'weapons');if(n===105)E.hull=5;if(n===106&&'${key}'==='hindenburg')E.rooms.slice(0,3).forEach(r=>{for(let i=0;i<3;i++)E.fires.start(r.id,r.x+r.w*(.25+.25*i),r.cy)});if(n===150){E.hull=Math.max(1,Math.min(5,E.hull));Finish.RECIPES['${key}']=()=>true;const R=E.rooms.find(r=>r.type==='reactor')??E.rooms[0];const o=Finish.noteHit({fromPlayer:true,type:'laser',gun:'a'},R);console.log('F:${key} fired '+JSON.stringify(o)+' '+Finish.refusal(Commander.active(),'${key}'))}}`});
const load=`${H}const b=HX.base('pegasus');${isis}b.barracks=[];
 [['Zola','pegasus',{piloting:2}],['Noor','pegasus',{engines:2}],['Vega','pegasus',{combat:3}],['Ines','pegasus',{weapons:3}]].forEach(([n,r,s])=>Base.addCrew(HX.man(n,r,s)));
 b.commanders=[HX.cap('Mira Vance','pegasus')];b.pets=[];
 {const g=Base.warehouseGrid();g.items.slice().forEach(i=>g.remove(i));Base.commitWarehouse(g)}
 HX.stock([['he2_large'],['he2_large'],['he2_med'],['air_large'],['air_large'],['air_large'],['missile_rack',8],['missile_rack',8],['medkit',3],['medkit',3],['ration_pack',2],['field_meal_m',4],['arm_laser_rifle_gold'],['arm_plasma_pistol'],['arm_laser_knife_helium'],['antiviral_serum',1],['torpedo_rack',4]]);
 Base.storeWeapon('laser_heavy');T._openBase();BaseScreen._set({town:false});BaseScreen._act('loadout');
 {const p=BaseScreen.pickedIds();b.barracks.slice(2).forEach(c=>{if(p.includes(c.id))BaseScreen._act('crew',c.id)});b.barracks.slice(0,2).forEach(c=>{if(!p.includes(c.id))BaseScreen._act('crew',c.id)});if(BaseScreen._state().commanderId)BaseScreen._act('pickCommander',BaseScreen._state().commanderId)}
 console.log('F:cells '+Base.warehouseGrid().items.map(i=>i.defKey+'@'+i.x+','+i.y).join(' '));
 window.R=()=>BaseScreen.loadoutRects(1280,720);
 window.shelf=(k,n=0)=>()=>{const g=BaseScreen.liveShelf(),it=g.items.filter(i=>i.defKey===k)[n];if(!it)return null;const s=R().shelf;return[s.x+(it.x+.5)*s.pitch,s.y+(it.y+.5)*s.pitch]};
 window.hold=(x,y)=>()=>{const s=R().hold;return[s.x+(x+.5)*s.pitch,s.y+(y+.5)*s.pitch]};
 window.barr=(i=0)=>()=>{const z=R().barr;return[z.x+140,z.y+i*z.pitch+34]};
 window.deck=(i)=>()=>{const z=R().crewArea;return[z.x+70+(i%3)*158,z.y+16+Math.floor(i/3)*34]};
`;
S.cat.setup='window.__nobar=true;'+S.cat.setup;
module.exports=Object.assign(S,{
 hangar:{setup:`${H}const b=HX.base('pegasus');b.ships=['enemy_frigate','enemy_hathor','enemy_tefnut','isis'].map(key=>({key,data:null}));T._openBase();BaseScreen._set({town:false,tab:'HANGAR'});[1,2,3].forEach(i=>setTimeout(()=>BaseScreen._act('ship',i),i*700))`},
 load:{setup:load+`
  for(let i=0;i<40;i++){setTimeout(()=>BaseScreen._act('fillTanks','step:he2'),900+i*55);setTimeout(()=>BaseScreen._act('fillTanks','step:air'),1300+i*45)}
  HX.click(4,barr(2));HX.drag(5,barr(0),deck(2));HX.drag(5.9,barr(0),deck(3));
  HX.drag(7,shelf('arm_laser_rifle_gold'),deck(3));HX.drag(7.9,shelf('arm_laser_knife_helium'),deck(2));
  HX.drag(9,shelf('medkit'),hold(.5,.5));HX.drag(9.75,shelf('field_meal_m'),hold(3,0));HX.drag(10.5,shelf('missile_rack'),hold(3,1));HX.drag(11.25,shelf('torpedo_rack'),hold(4,3));[8.9,9.7,10.4,11.2,12.4].forEach(t=>setTimeout(()=>console.log('F:'+t+' shelf '+BaseScreen.liveShelf().items.map(i=>i.defKey+'@'+i.x+','+i.y+'x'+i.w+'x'+i.h).join(' ')+' HOLD '+BaseScreen.holdGrid().cols+'x'+BaseScreen.holdGrid().rows+' '+BaseScreen.holdGrid().items.map(i=>i.defKey+'@'+i.x+','+i.y).join(' ')),t*1000));`,tick:`t=>HX.run(t)`},
 hill:{setup:`${H}const b=HX.base('terra');const N=['Rook','Ines','Milo','Kira','Dax','Zola','Vega','Odo','Lars','Nell','Tomas','Juno','Pike','Sela','Bram','Yuri','Cleo','Hugo','Mara','Finn'];for(let i=0;i<150;i++){const r=(i*7919)%97;Save.addToGraveyard({id:'g'+i,name:N[i%20],race:['terra','aquarius','pegasus','phoenix'][i%4],skills:{},isPet:i%19===7,isRobot:i%23===9,battles:r%14,wins:r%9,kills:r%7,escapes:1});}Save.getGraveyard().forEach(g=>g.buried=true);T._openBase();BaseScreen._set({town:false,screen:null,tab:'MEMORIAL'})`},
 triple:{seed:5,setup:war('isis',`window.R3=E.rooms.find(r=>r.type==='weapons')||E.rooms[2];while(E.crew.length<5)E.addCrew(new CrewMember({name:'Thug '+E.crew.length,race:'phoenix',isPlayer:false}));`),
  tick:`t=>{if(t<2.2)return;const n=Math.round(t*30);if(t<9)E.crew.slice(0,3).forEach((c,i)=>{if(!c.alive)return;c.hp=1;c.x=R3.x+R3.w*(.25+.25*i);c.y=R3.y+R3.h*.62;c.targetX=c.x;c.targetY=c.y;c.roomId=R3.id;c.inRoom=true;c.path=null});if(n===118)fire(1,'engines');if(n===126)fire(0,'oxygen');if(n===138)fire(2,'weapons');const b=CrewTalk.banner?.();if(b&&b.title!==window.__q){__q=b.title;console.log('F:'+t.toFixed(1)+' '+b.title)}}`},
 fatal:{seed:8,setup:war('frigate',`UI.notify=m=>console.log('F:'+m);`),
  tick:`t=>{const n=Math.round(t*30);if(n===70)fire(0,'engines');if(n===95)fire(1,'weapons');if(n===120)E.hull=5;if(n===150){const R=E.rooms.find(r=>r.type==='reactor');const s=g=>({fromPlayer:true,type:'laser',gun:g});console.log('F:choose '+Finish.canChoose()+' '+Finish.refusal(Commander.active(),'meltdown'));fire(2,'reactor')}if(n===190){const R=E.rooms.find(r=>r.type==='reactor');E.hull=Math.max(1,Math.min(5,E.hull));const s=g=>({fromPlayer:true,type:'laser',gun:g});Finish.noteHit(s('a'),R);const o=Finish.noteHit(s('b'),R);console.log('F:fired '+JSON.stringify(o))}}`},
 brawl:{seed:23,setup:war('frigate',`E.crew.forEach((c,i)=>{c.maxHp=c.hpMax=c.hp=260;c.sidearm=['laser_rifle','laser_knife','plasma_pistol'][i%3];c.sidearmRarity='gold'});P.crew.forEach(c=>{c.maxHp=c.hpMax=c.hp=400});
   while(E.crew.length<5)E.addCrew(new CrewMember({name:['Skar','Brix','Moro','Vell'][E.crew.length%4],race:'phoenix',isPlayer:false,sidearm:'laser_knife'}));
   Object.defineProperty(E,'gravityActive',{get:()=>__t()<1});Object.defineProperty(P,'gravityActive',{get:()=>__t()<1});
   setTimeout(()=>{UI.deselectCrew();P.crew.filter(c=>['Vega','Kai','Ines'].includes(c.name)).forEach(c=>UI.selectCrew(c,true));T._launchBoarders();setTimeout(()=>UI.deselectCrew(),200)},4000)`),
  tick:`t=>{const n=Math.round(t*30);if(n%60===0)console.log('F:t'+t.toFixed(0)+' '+P.crew.map(c=>c.name+'@'+Math.round(c.x)+','+Math.round(c.y)).join(' ')+' | '+E.crew.map(c=>(c.alive?'':'x')+Math.round(c.x)+','+Math.round(c.y)).join(' '))}`},
 battle:{seed:11,setup:war('frigate','','{syndicate:true}','enemy_raider'),
  tick:`t=>{if(t<2.4)return;const n=Math.round(t*30);const K=['weapons','engines','oxygen','piloting','reactor'];if(n%22===0){const i=(n/22)%3;fire(i,K[(n/22)%5])}
   if(n%36===0)(E.weapons||[]).filter(Boolean).forEach(w=>{w.armed=true;w.charge=1});
   if(n===150)[[P,'medbay'],[E,'weapons'],[E,'engines'],[P,'weapons']].forEach(([S,k])=>{const r=S.rooms.find(r=>r.type===k)||S.rooms[2];for(let i=0;i<4;i++)S.fires.start(r.id,r.x+r.w*(.2+.2*i),r.cy)});
   if(E.hull<20)E.hull=30;if(!window.__q)window.__q='';const b=CrewTalk.banner?.();if(b&&b.title!==__q){__q=b.title;console.log('F:'+t.toFixed(1)+' '+b.title)}}`},
 departA:{setup:`${H}const b=HX.base('pegasus');${isis}b.pets=[];${crewPg}b.commanders=[HX.cap('Mira Vance','pegasus')];Base.fillShipTanks(0,'he2');Base.fillShipTanks(0,'air');T._openBase();BaseScreen._set({town:false});BaseScreen._act('loadout');if(!BaseScreen._state().commanderId)BaseScreen._act('pickCommander',b.commanders[0].id);BaseScreen._act('dest');BaseScreen._act('destZoom','luna');BaseScreen._act('mission','courier');setTimeout(()=>{const m=BaseScreen._state();BaseScreen._act('launch');console.log('F:'+m.mission+' '+m.story+' '+m.commanderId+' '+JSON.stringify(m.confirm))},1500)`},
 brawl2:{seed:23,setup:war('frigate',`P.crew.forEach(c=>{if(c.name==='Vega')c.sidearmRarity='gold'});E.crew.forEach((c,i)=>{c.maxHp=c.hpMax=c.hp=260;c.sidearm=['laser_rifle','laser_knife','plasma_pistol'][i%3];c.sidearmRarity='gold'});P.crew.forEach(c=>{c.maxHp=c.hpMax=c.hp=400});
   while(E.crew.length<5)E.addCrew(new CrewMember({name:['Skar','Brix','Moro','Vell'][E.crew.length%4],race:'phoenix',isPlayer:false,sidearm:'laser_knife'}));
   Object.defineProperty(E,'gravityActive',{get:()=>__t()<1});Object.defineProperty(P,'gravityActive',{get:()=>__t()<1});
   setTimeout(()=>{UI.deselectCrew();P.crew.filter(c=>['Vega','Ines'].includes(c.name)).forEach(c=>UI.selectCrew(c,true));T._launchBoarders();setTimeout(()=>UI.deselectCrew(),200)},4000)`),
  tick:`t=>{const n=Math.round(t*30);if(n%60===0)console.log('F:t'+t.toFixed(0)+' '+P.crew.map(c=>c.name+'@'+Math.round(c.x)+','+Math.round(c.y)).join(' ')+' | '+E.crew.map(c=>(c.alive?'':'x')+Math.round(c.x)+','+Math.round(c.y)).join(' '))}`},
 battle:{seed:11,setup:war('frigate','','{syndicate:true}','enemy_raider'),
  tick:`t=>{if(t<2.4)return;const n=Math.round(t*30);const K=['weapons','engines','oxygen','piloting','reactor'];if(n%22===0){const i=(n/22)%3;fire(i,K[(n/22)%5])}
   if(n%36===0)(E.weapons||[]).filter(Boolean).forEach(w=>{w.armed=true;w.charge=1});
   if(n===150)[[P,'medbay'],[E,'weapons'],[E,'engines'],[P,'weapons']].forEach(([S,k])=>{const r=S.rooms.find(r=>r.type===k)||S.rooms[2];for(let i=0;i<4;i++)S.fires.start(r.id,r.x+r.w*(.2+.2*i),r.cy)});
   if(E.hull<20)E.hull=30;if(!window.__q)window.__q='';const b=CrewTalk.banner?.();if(b&&b.title!==__q){__q=b.title;console.log('F:'+t.toFixed(1)+' '+b.title)}}`},
 storm:{seed:23,setup:war('isis',`while(E.crew.length<6)E.addCrew(new CrewMember({name:['Skar','Brix','Moro','Vell'][E.crew.length%4],race:'phoenix',isPlayer:false,sidearm:'laser_knife'}));setTimeout(()=>{const a=E.crew.filter(c=>c.alive).slice(-3),er=E.rooms.find(r=>r.type==='engines');a.forEach((c,i)=>{c.x=er.x+er.w*(.15+.3*i);c.y=E.stationSlot(er,1)[1];c.targetX=c.x;c.targetY=c.y;c.roomId=er.id;c.inRoom=true;c.path=null;c._waypoints=[];c.task=TASK.IDLE;c.sidearm='laser_knife'});console.log('F:eb '+__eb(a))},3000)`),
  tick:`t=>{const n=Math.round(t*30);if(n%30===0&&T.enemyParty)console.log('F:'+t.toFixed(1)+' '+T.enemyParty.members.map(m=>m.phase+' '+Math.round((m.crew||m.c||m).x)+','+Math.round((m.crew||m.c||m).y)).join(' | '))}`},
 melee:{seed:31,setup:war('isis',`window.stand=(S,c,r,f,i=1)=>{const y=S.stationSlot(r,i)[1];c.x=r.x+r.w*f;c.y=y;c.targetX=c.x;c.targetY=y;c.roomId=r.id;c.inRoom=true;c.path=null;c._waypoints=[];c.task=TASK.IDLE};
   const ox=P.rooms.find(r=>r.type==='oxygen'),next=P.rooms.filter(r=>r.y===ox.y&&r.x>ox.x).sort((a,b)=>a.x-b.x)[0];window.RL=ox;window.RR=next;console.log('F:rooms '+ox.id+' '+next.id+' '+next.type);
   Object.defineProperty(P,'gravityActive',{get:()=>__t()<3.2});
   const g=n=>P.crew.find(c=>c.name===n);window.VE=g('Vega');window.IN=g('Ines');window.KA=g('Kai');KA.sidearm='laser_rifle';KA.sidearmRarity='gold';VE.sidearmRarity='gold';VE.maxHp=VE.hpMax=VE.hp=400;
   window.AT=['Skar','Brix'].map(n=>{const c=new CrewMember({name:n,race:'phoenix',isPlayer:false});c.sidearm='laser_knife';c.sidearmRarity='silver';c.maxHp=c.hpMax=c.hp=165;return c});
   CombatManager.intrudersAboard=()=>false;window.DR=()=>P.doors.filter(d=>[d.roomA,d.roomB].includes(RL.id)&&[d.roomA,d.roomB].includes(RR.id));`),
  tick:`t=>{const n=Math.round(t*30);DR().forEach(d=>{d.open=true;d.mode='open'});if(n<96){stand(P,IN,RL,.62);stand(P,KA,RL,.34);stand(P,VE,RR,.28)}
   if(n===90)AT.forEach((c,i)=>{P.addCrew(c,true);stand(P,c,RR,.66+.22*i)});
   if(n>=96){[IN,KA].forEach((c,i)=>{if(c.roomId===RL.id){c.x=RL.x+RL.w*[.78,.5][i];c._waypoints=[];c.path=null;c._aimDir=1;c._facing=1;c._aimT=.8;c._ammo=8;c._reloadT=0;}});
     if(n>=112&&n%19===(n%38<19?17:15)){const c=[IN,KA][Math.floor(n/19)%2],tg=AT.filter(x=>x.alive).sort((p,q)=>p.hp-q.hp)[0];if(tg){c._armCd=0;c._ammo=8;c._reloadT=0;const o=CrewArms.fireAt(c,P,tg);c._ammo=8;console.log('F:'+t.toFixed(2)+' shot '+c.name+' '+o+' '+AT.map(x=>Math.round(x.hp)))}}}
   if(0)console.log('F:'+t.toFixed(1)+' '+[VE,IN,KA,...AT].map(c=>c.name+(c.alive?'':'X')+Math.round(c.hp)+'@'+Math.round(c.x-RL.x)+','+Math.round(c.y-RL.y)+(c._shot?'*':'')).join(' '))}`},
 fin_meltdown:finscene('meltdown'),
 fin_vaporized:finscene('vaporized'),
 fin_clipped_wings:finscene('clipped_wings','enemy_gunship'),
 fin_hindenburg:finscene('hindenburg'),
 fin_ashes:finscene('ashes','enemy_raider'),
 fin_stand_down:finscene('stand_down','enemy_geb','{}'),
 fin_white_flag:finscene('white_flag'),
 fin_open_hand:finscene('open_hand','enemy_frigate','{}'),
 fin_sanctuary:finscene('sanctuary'),
 lifts:{setup:`${H}HX.base('terra');window.LS=['isis','thoth','scout','osiris'].map((k,i)=>{const s=new Ship(k,true,60+(i%2)*640,60+Math.floor(i/2)*330);s._allocateDefaultPower?.();return s});window.__draw=(f)=>{const c=Renderer.getCtx();c.fillStyle='#0a0d16';c.fillRect(0,0,1280,720);LS.forEach(s=>{s.elevators.shafts.forEach(h=>{h.powered=true;h._moving=false;h._cabinY=h.floorYs[f%h.floorYs.length];h._cabinFloor=f%h.floorYs.length});const m=s.__m||(s.__m=[]);s.elevators.shafts.forEach((h,i)=>{let g=m[i];if(!g){g=m[i]=new CrewMember({name:'A'+i,race:'pegasus',isPlayer:true});s.addCrew(g,true)}g.x=h.x;g.y=h._cabinY;g.targetX=g.x;g.targetY=g.y});s.draw(c)})}`},
 arms:{setup:`${H}HX.base('pegasus');window.MEN=[];['laser_rifle','plasma_pistol','laser_knife'].forEach((k,r)=>['shoot','fight','walk','fight','fight'].forEach((st,i)=>{const c=new CrewMember({name:'m'+r+i,race:'pegasus',isPlayer:i<4});c.sidearm=k;c.sidearmRarity=['gold','silver','jadeite','helium','metal'][i];c.x=30+i*42;c.y=60+r*40;c._facing=i===4?-1:1;c.__st=st;c.__f=Math.max(0,i-1);MEN.push(c)}));
  window.__arms=()=>{const g=Renderer.getCtx();g.fillStyle='#1a4a55';g.fillRect(0,0,1280,720);g.save();g.scale(5.6,5.6);g.translate(-5,-18);MEN.forEach(c=>{c._setAnim(c.__st);c._animState=c.__st;c._noHpBar=true;if(c.anim)c.anim.frame=c.__f;c.draw(g);CrewArms.drawHeld(g,c)});g.restore()}`},
 cats:{setup:`${H}window.__cats=()=>{const g=Renderer.getCtx();g.fillStyle='#1a4a55';g.fillRect(0,0,1280,720);g.save();g.scale(6,6);['idle','walk','fight','eat'].forEach((m,r)=>[0,1,2,3].forEach(o=>{const a=Animation.catAnim(m,['#d98a3a','#3a3a42','#d98a3a','#8a8f9c'][r],o);a.frame=[1,1,1,1][o]+(o===3?0:0);a.draw(g,25+o*48,22+r*28,32,32)}));g.restore()}`},
});
require('./scenes3.js')(module.exports,{H,war,isis,crewPg});
require('./scenes4.js')(module.exports,{H,war,isis,crewPg});
