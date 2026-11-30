(function(root,factory){const api=factory(typeof module==='object'?require('./state-013.js'):root.Gipparia013,typeof module==='object'?require('./adventure-013.js'):root.Adventure013);if(typeof module==='object')module.exports=api;else root.World013=api;})(globalThis,function(M,B){
 'use strict';
 const core=['111111111111','100000000001','101100001101','100000000001','100010000001','100010000001','100000000001','101000010001','100000000001','111111111111'];
 const extension=['11111111','00000001','00100001','00100001','11101111','00000001','00000001','00000001','00000001','11111111'];
 const MAPS={dungeon:core.map((row,y)=>(y===3||y===6?row.slice(0,-1)+'0':row)+extension[y]),home:['1111111','1000001','1000001','1000001','1000001','1000001','1111111'],outside:['11111111111111','10000000000001','10111000000001','10111000000001','10000000000001','10000000000001','10000000000001','10000000000001','10000000011101','10000000011101','10000000000001','11111111111111']};
 const PROPS=[
  {id:'home-enter',name:'Entrar a tu casa',kind:'door',zone:'outside',x:3.5,y:4.35,to:'home',arrival:[3.5,4.8,-Math.PI/2]},
  {id:'home-exit',name:'Salir al exterior',kind:'door',zone:'home',x:3.5,y:5.5,to:'outside',arrival:[3.5,4.8,Math.PI/2]},
  {id:'dungeon-enter',name:'Entrar a la cripta',kind:'portal',zone:'outside',x:10.5,y:7.5,to:'dungeon',arrival:[2.5,6.5,0]},
  {id:'dungeon-exit',name:'Volver al exterior',kind:'portal',zone:'dungeon',x:1.5,y:6.5,to:'outside',arrival:[10.5,6.8,-Math.PI/2]},
  {id:'home-chest',name:'Cofre doméstico',kind:'chest',zone:'home',x:1.5,y:2.5},
  {id:'treasure-chest',name:'Cofre del tesoro',kind:'chest',zone:'dungeon',x:17.5,y:2.5},
  {id:'boss-chest',name:'Cofre de Don Catástrofe',kind:'chest',zone:'dungeon',x:18.5,y:7.5}
 ];
 function solid(s,x,y){return MAPS[s.player.zone]?.[Math.floor(y)]?.[Math.floor(x)]!=='0';}
 function near(s,prop){return B.reachable(s,prop,(x,y)=>solid(s,x,y));}
 function populate(s){if(s.world.regionInitialized)return;s.world.regionInitialized=true;
  for(const e of s.world.enemies){if(e.hp<=0)continue;if(e.id==='don-catastrofe'){e.x=17.5;e.y=6.5;}if(e.id==='bat-01'){e.x=13.5;e.y=2.5;}if(e.id==='bat-02'){e.x=15.5;e.y=7.5;}}
  Object.assign(s.player,{zone:'outside',x:5.5,y:5.5,a:-2.6});
 }
 function transition(s,id){const prop=PROPS.find(p=>p.id===id);M.requireThat(prop?.to&&near(s,prop),'Puerta fuera de alcance');Object.assign(s.player,{zone:prop.to,x:prop.arrival[0],y:prop.arrival[1],a:prop.arrival[2],quiet:0});}
 function transfer(s,from,to,id,q){
  M.requireThat(from!==to&&['bag','chest','shipping'].includes(from)&&['bag','chest','shipping'].includes(to),'Transferencia inválida');
  M.requireThat((from==='bag'||to==='bag')&&![from,to].includes('shipping'),'Contenedor no disponible');
  M.requireThat(near(s,PROPS.find(p=>p.id==='home-chest')),'Acercate al cofre');
  const source=from==='bag'?s.player.bag:s.home[from],dest=to==='bag'?s.player.bag:s.home[to],a=M.clone(source),b=M.clone(dest);
  M.take(a,id,q);M.add(b,id,q);M.container(b,M.CAPACITY[to]);Object.keys(source).forEach(k=>delete source[k]);Object.assign(source,a);Object.keys(dest).forEach(k=>delete dest[k]);Object.assign(dest,b);
 }
 function openChest(s,id){const p=PROPS.find(p=>p.id===id);M.requireThat(p&&p.kind==='chest'&&id!=='home-chest'&&near(s,p)&&!s.world.opened.includes(id),'Cofre no disponible');
  if(id==='boss-chest')M.requireThat(s.world.enemies.find(e=>e.id==='don-catastrofe')?.hp===0,'Don Catástrofe guarda el cofre');
  const bag=M.clone(s.player.bag);if(id==='boss-chest')M.add(bag,'relic',1);M.container(bag,M.CAPACITY.bag);s.player.bag=bag;s.player.gold+=id==='boss-chest'?30:12;s.world.opened.push(id);
 }
 function props(s){return PROPS.filter(p=>p.zone===s.player.zone);}
 function validate(s){for(const p of [s.player,...s.world.enemies,...s.world.loot,...s.world.nodes])M.requireThat(MAPS[p.zone]?.[Math.floor(p.y)]?.[Math.floor(p.x)]==='0','Posición guardada dentro de pared');}
 return {MAPS,PROPS,solid,near,populate,transition,transfer,openChest,props,validate};
});
