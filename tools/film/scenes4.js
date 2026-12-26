// v4 probes: whole frames as the game draws them
module.exports=(S,{H,war,isis,crewPg})=>Object.assign(S,{
 bossreal:{seed:3,setup:war('isis',`CombatManager.end();T.enemyShip=(()=>{const a=Ship.bossStation('boss_station');return BossManager.start(0,a.x,a.y,'station')})();window.E=T.enemyShip;P.seatAgainst(E);CombatManager.begin(P,E,'boss');window.__view=null;console.log('F:boss '+JSON.stringify(E.roomBounds())+' '+E.worldX+','+E.worldY)`)},
 carrier:{seed:3,setup:war('isis',`CombatManager.end();{const a=Ship.bossStation('enemy_geb');T.enemyShip=BossManager.start(0,a.x,a.y,'carrier')};window.E=T.enemyShip;P.seatAgainst(E);CombatManager.begin(P,E,'boss');console.log('F:boss '+JSON.stringify(E.roomBounds()))`)},
 bunker:{seed:3,setup:war('isis',`console.log('F:b '+JSON.stringify(E.roomBounds())+E.layoutKey)`,`{ground:'bunker_small'}`,'bunker_small')},
 pair1:{seed:3,setup:war('isis',`console.log('F:P '+JSON.stringify(P.roomBounds())+' E '+JSON.stringify(E.roomBounds()))`)},
});
