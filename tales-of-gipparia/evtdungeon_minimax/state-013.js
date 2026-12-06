/* 013: serializable local state. Renderer objects never enter the save. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.Gipparia013=api;})(globalThis,function(){
 'use strict';
 const KEY='gipparia.evtdungeon_minimax.save',VERSION=1;
 const ITEMS={
  sword:{name:'Espada',stack:1},torch:{name:'Antorcha',stack:1},
  branch:{name:'Rama',stack:20},stone:{name:'Piedra',stack:20},
  wood:{name:'Madera',stack:20},ore:{name:'Mineral de hierro',stack:20},
  wing:{name:'Ala de murciélago',stack:20},fang:{name:'Colmillo',stack:20},horn:{name:'Cuerno demoníaco',stack:20},
  axe:{name:'Hacha de piedra',stack:1},pickaxe:{name:'Pico de piedra',stack:1},relic:{name:'Reliquia violeta',stack:1}
 };
 const CAPACITY={bag:16,chest:32,shipping:24};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const requireThat=(ok,message)=>{if(!ok)throw Error(message);};
 const integer=n=>Number.isSafeInteger(n)&&n>=0;
 function slots(bag){return Object.entries(bag).reduce((n,[id,q])=>n+Math.ceil(q/ITEMS[id].stack),0);}
 function container(bag,capacity){
  requireThat(bag&&typeof bag==='object'&&!Array.isArray(bag),'Contenedor inválido');
  for(const [id,q] of Object.entries(bag))requireThat(Object.hasOwn(ITEMS,id)&&integer(q)&&q>0,'Objeto o cantidad inválidos');
  requireThat(slots(bag)<=capacity,'No hay espacio');
 }
 function createState(now){return {version:VERSION,revision:0,player:{zone:'dungeon',x:2.6,y:5.7,a:-.25,hp:100,xp:0,gold:0,bag:{sword:1},equipment:{hand:null,torch:'torch'}},world:{enemies:[],loot:[],opened:[],nodes:[]},home:{chest:{},shipping:{}},economy:{city:'gipparia',next:now+86400000,cycle:0,receipts:[]}};}
 function validate(s){
  requireThat(s?.version===VERSION&&integer(s.revision),'Versión de guardado inválida');
  const p=s.player;requireThat(p&&['dungeon','outside','home'].includes(p.zone),'Zona inválida');
  requireThat([p.x,p.y,p.a,p.hp].every(Number.isFinite)&&p.hp>=0&&p.hp<=100&&integer(p.xp)&&integer(p.gold),'Jugador inválido');
  requireThat(p.quiet===undefined||(Number.isFinite(p.quiet)&&p.quiet>=0),'Tiempo de reposo inválido');
  container(p.bag,CAPACITY.bag);container(s.home?.chest,CAPACITY.chest);container(s.home?.shipping,CAPACITY.shipping);
  requireThat(p.equipment&&[null,'sword','axe','pickaxe'].includes(p.equipment.hand)&&p.equipment.torch==='torch','Equipo inválido');
  requireThat(s.world&&['enemies','loot','opened','nodes'].every(k=>Array.isArray(s.world[k])),'Mundo inválido');
  const located=e=>e&&['dungeon','outside','home'].includes(e.zone)&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&e.x>=0&&e.y>=0&&e.x<64&&e.y<64;
  for(const k of ['enemies','loot','nodes']){const ids=s.world[k].map(e=>e?.id);requireThat(ids.every(id=>typeof id==='string'&&id.length>0)&&new Set(ids).size===ids.length,'IDs duplicados');requireThat(s.world[k].every(located),'Posición inválida');}
  for(const e of s.world.enemies)requireThat(['bat','demon'].includes(e.species)&&integer(e.hp)&&e.hp<=(e.species==='bat'?2:5)&&['idle','chase','windup','dash','recovery'].includes(e.mode)&&Number.isFinite(e.timer)&&e.timer>=0&&Number.isFinite(e.age)&&e.age>=0&&(e.mode!=='dash'||[e.vx,e.vy].every(Number.isFinite)),'Enemigo inválido');
  for(const l of s.world.loot){requireThat(typeof l.claimed==='boolean'&&integer(l.gold),'Botín inválido');container(l.items,100);}
  for(const n of s.world.nodes)requireThat(['branch','stone','tree','ore'].includes(n.kind)&&integer(n.remaining)&&n.remaining<=3,'Nodo inválido');
  requireThat(s.world.opened.every(id=>['boss-chest','treasure-chest'].includes(id))&&new Set(s.world.opened).size===s.world.opened.length,'Cofres inválidos');
  requireThat(s.economy&&s.economy.city==='gipparia'&&integer(s.economy.next)&&integer(s.economy.cycle)&&Array.isArray(s.economy.receipts),'Economía inválida');
  const receipts=new Set();for(const r of s.economy.receipts){requireThat(r&&r.id==='local-'+r.cycle&&!receipts.has(r.id)&&integer(r.cycle)&&r.cycle>0&&r.cycle<=s.economy.cycle&&r.city==='gipparia'&&integer(r.due)&&integer(r.processed)&&r.processed>=r.due&&Array.isArray(r.lines)&&r.lines.length>0&&integer(r.total),'Recibo inválido');receipts.add(r.id);const items=new Set();let total=0;for(const line of r.lines){requireThat(Object.hasOwn(ITEMS,line.id)&&!items.has(line.id)&&integer(line.quantity)&&line.quantity>0&&integer(line.rate)&&line.rate>0&&line.total===line.quantity*line.rate,'Línea de recibo inválida');items.add(line.id);total+=line.total;}requireThat(total===r.total,'Total de recibo inválido');}
  return true;
 }
 function add(bag,id,q){requireThat(Object.hasOwn(ITEMS,id)&&integer(q)&&q>0,'Cantidad inválida');bag[id]=(bag[id]||0)+q;}
 function take(bag,id,q){requireThat(integer(q)&&q>0&&(bag[id]||0)>=q,'Cantidad insuficiente');bag[id]-=q;if(!bag[id])delete bag[id];}
 function equip(s,id){
  requireThat([null,'sword','axe','pickaxe'].includes(id),'No equipable');
  const bag=clone(s.player.bag),old=s.player.equipment.hand;
  if(id)take(bag,id,1);if(old)add(bag,old,1);container(bag,CAPACITY.bag);
  s.player.bag=bag;s.player.equipment.hand=id;
 }
 function open(storage,now=Date.now(),validateRegion=()=>{}){
  const raw=storage.getItem(KEY);let state=raw===null?createState(now):JSON.parse(raw);validate(state);validateRegion(state);
  let durable=raw;
  if(raw===null){storage.setItem(KEY,JSON.stringify(state));durable=JSON.stringify(state);}
  return {get state(){return state;},transact(command){
   requireThat(storage.getItem(KEY)===durable,'La partida cambió en otra pestaña. Recargá.');
   const next=clone(state),result=command(next);next.revision++;validate(next);validateRegion(next);
   const serialized=JSON.stringify(next);storage.setItem(KEY,serialized);durable=serialized;state=next;return result;
  }};
 }
 return {KEY,VERSION,ITEMS,CAPACITY,clone,requireThat,integer,slots,container,createState,validate,add,take,equip,open};
});
