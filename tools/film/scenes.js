const run=`Base.earn(9000);Base.fillShipTanks(0,'full:he2');Base.fillShipTanks(0,'full:air');T._startContract(Base.launch({shipIndex:0,mission:'courier',story:'ch1',fuel:4}));T._storyCard=null;T.event=null;T.STATE='map';`;
const town=c=>({setup:`T._newGame();Base.setCorp('${c}');T._openBase();BaseScreen._set({screen:null,town:true,loadout:false})`});
module.exports={
 title:{setup:``},
 pick:{setup:`T._startNewGame?.();`},
 town_terra:town('terra'),town_pegasus:town('pegasus'),town_aquarius:town('aquarius'),town_phoenix:town('phoenix'),
 depart:{setup:`T._newGame();Base.setCorp('terra');Base.earn(9000);Base.fillShipTanks(0,'full:he2');Base.fillShipTanks(0,'full:air');T._openBase();BaseScreen._set({town:false});BaseScreen._act('loadout');BaseScreen._act('dest');BaseScreen._act('destZoom','luna');console.log('F:'+JSON.stringify(Object.keys(BaseScreen._state()).slice(0,40)));setTimeout(()=>BaseScreen._act('launch'),1500)`},
 map:{setup:`T._newGame();Base.setCorp('aquarius');${run}`},

 fightA:{seed:11,every:15,setup:`T._newGame();Base.setCorp('terra');${run}Story.on=()=>true;CombatManager._raiseSurrender=()=>{};CombatManager.surrenderOdds=()=>0;T._startCombat('normal',false,{syndicate:true});
  {const P=T.playerShip,E=T.enemyShip;[ 'laser_heavy','beam_basic','laser_burst'].forEach((k,i)=>{while(P.weapons.length<4)P.weapons.push(null);const w=new Weapon(k,i+1);w.roomId=P.weaponRooms[0]?.id;P.weapons[i+1]=w;});P.weaponSlots=4;P.hullMax=P.hull=60;E.hullMax=E.hull=60;E.shieldLayers=0;}`,
  tick:`(t)=>{const P=T.playerShip,E=T.enemyShip;if(!P||!E||t<2.6)return;const n=Math.round(t*30);const C=CombatManager;
   if(n%26===0){const ws=P.weapons.filter(Boolean),w=ws[(n/26)%ws.length];w.powered=true;w.armed=true;w.charge=1;const why=C.playerFire(w,E.rooms[(n*7)%E.rooms.length]);if(why&&!window.__s)console.log('F:'+(window.__s=why))}
   if(n%40===0)(E.weapons||[]).filter(Boolean).forEach(w=>{w.armed=true;w.charge=1});
   if(n===170){[[P,'crew'],[E,'engines'],[E,'medbay'],[E,'weapons']].forEach(([S,t])=>{const r=S.rooms.find(r=>r.type===t)||S.rooms[3];for(let i=0;i<4;i++)S.fires.start(r.id,r.x+r.w*(.2+.2*i),r.cy)})}
   if(n===330){E.hull=1}
   if(E.destroyed&&!window.__d){window.__d=1;console.log('F:dead '+t)}}`},
 fightB:{seed:23,every:15,setup:`T._newGame();Base.setCorp('aquarius');${run}Story.on=()=>true;Story.isDone=()=>true;Commander.setEnemy?.(null);T._startCombat('normal',false,{});
  {const P=T.playerShip,E=T.enemyShip;console.log('F:'+E.layoutKey+' '+P.layoutKey+' '+E.crew.length);P.hullMax=P.hull=60;E.hullMax=E.hull=60;P.crew.forEach(c=>{c.hpMax=c.maxHp=300;c.hp=300});}
  CombatManager._raiseSurrender=()=>{};UI.notify=m=>console.log('F:'+m);setTimeout(()=>{window.__b=1;UI.deselectCrew();T.playerShip.crew.filter(c=>!c.isPet).forEach(c=>UI.selectCrew(c,true));T._launchBoarders()},3500)`},
 cat:{every:20,setup:`T._newGame();Base.setCorp('pegasus');Base.get().story.done=['ch1'];Base.earn(9000);Base.fillShipTanks(0,'full:he2');Base.fillShipTanks(0,'full:air');T._startContract(Base.launch({shipIndex:0,mission:'courier',story:'ch2',fuel:4}));T._storyCard=null;T.event=null;
  {const P=T.playerShip;if(!P.crew.some(c=>c.isPet))P.addCrew(new CrewMember({name:'Ginger',race:'cat_ginger',isPlayer:true}),true);const c=P.crew.find(c=>c.isPet),r=P.rooms.find(r=>r.type==='piloting');const [x,y]=P.stationSpot(r,c);c.x=x;c.y=y;c.targetX=x;c.targetY=y;c.roomId=r.id;c.inRoom=true;c.hunger=50}T.STATE='map';T._rollForRats();['squeak','cat'].forEach(k=>{const q=Audio.sfx[k];Audio.sfx[k]=a=>{const c=T.playerShip.crew.find(c=>c.isPet);console.log('F:'+k+' '+(a??'')+' t='+__t().toFixed(1)+' cat '+Math.round(c.x)+','+Math.round(c.y));q(a)}})`},
 chart:{every:15,setup:`T._newGame();Base.setCorp('aquarius');${run}{let m,sd=1;do{m=new SectorMap(2,(sd++)*977)}while(!m.nodes.some(n=>n.col<=2&&T._allyNode(n,m)));T.sectorMap=m;m.nodes.forEach(n=>{if(n.col<=4)n.locked=false})}window.dispatchEvent(new KeyboardEvent('keydown',{key:'m',code:'KeyM'}))`},
 wanted:{setup:`T._newGame();Base.setCorp('pegasus');Story.isDone=()=>true;for(let i=0;i<4;i++)Save.addWanted?.();T._openBase();BaseScreen._set({screen:null,town:false,tab:'WANTED'})`},
 port:{setup:`T._newGame();Base.setCorp('phoenix');${run}T.station=new Station(1,5,{type:'military'});T.STATE='station';UI.openStation(T.station,T.playerShip);T._openPort(false)`},
};
