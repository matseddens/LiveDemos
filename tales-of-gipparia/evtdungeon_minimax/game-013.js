'use strict';
const M=Gipparia013,c=document.querySelector('#game'),g=c.getContext('2d',{alpha:false}),W=480,H=270;
g.imageSmoothingEnabled=false;
const dungeon=['111111111111','100000000001','101100001101','100000000001','100010000001','100010000001','100000000001','101000010001','100000000001','111111111111'];
let store,blocked=false,ownsSave=false,paused=false,keys={},clock=0,last=0,saveClock=0,torch=true,swing=0,step=0,wasLocked=false;
const status=document.querySelector('#status'),panel=document.querySelector('#panel'),depth=new Float32Array(W);
const state=()=>store.state;
const solid=(x,y)=>World013.solid(state(),x,y);
const renderer=Renderer013.create(g,W,H,solid),B=Adventure013,C=World013,D=Production013,E=Economy013;
function message(text){status.textContent=text;}
function critical(fn){if(blocked)return false;try{store.transact(fn);refresh();return true;}catch(e){message('No se guardó: '+e.message);return false;}}
function refresh(){if(!store)return;const p=state().player;document.querySelector('#summary').textContent=`Vida ${Math.ceil(p.hp)} · ${p.xp} XP · ${p.gold} oro · ${M.slots(p.bag)}/${M.CAPACITY.bag} espacios`;}
function inventory(){if(!store||blocked)return;paused=true;keys={};if(document.pointerLockElement===c)document.exitPointerLock();panel.hidden=false;panel.replaceChildren();const h=document.createElement('h2');h.textContent='Mochila';panel.append(h);
 for(const [id,q] of Object.entries(state().player.bag)){const row=document.createElement('div');row.textContent=M.ITEMS[id].name+' × '+q;if(['sword','axe','pickaxe'].includes(id)){const b=document.createElement('button');b.textContent='Equipar';b.onclick=()=>{if(critical(s=>M.equip(s,id)))inventory();};row.append(b);}panel.append(row);}
 const unequip=document.createElement('button');unequip.textContent='Guardar herramienta en mochila';unequip.onclick=()=>{if(critical(s=>M.equip(s,null)))inventory();};panel.append(unequip);
 const close=document.createElement('button');close.textContent='Continuar';close.onclick=()=>{panel.hidden=true;paused=false;};panel.append(close);
}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;panel.append(b);return b;}
function storagePanel(){inventory();const h=document.createElement('h3');h.textContent='Cofre doméstico';panel.append(h);
 for(const [from,contents,to] of [['bag',state().player.bag,'chest'],['chest',state().home.chest,'bag']])for(const [id,q] of Object.entries(contents))button(`${from==='bag'?'Guardar':'Retirar'} ${M.ITEMS[id].name} × ${q}`,()=>{if(critical(s=>C.transfer(s,from,to,id,q)))storagePanel();});
}
function workbench(){inventory();const h=document.createElement('h3');h.textContent='Banco de trabajo · Recetas provisionales';panel.append(h);for(const [id,ingredients] of Object.entries(D.RECIPES))button(`Fabricar ${M.ITEMS[id].name} (${Object.entries(ingredients).map(([i,q])=>q+' '+M.ITEMS[i].name).join(' + ')})`,()=>{if(critical(s=>D.craft(s,id)))workbench();});}
let shippingOpen=false;
function shippingPanel(){inventory();shippingOpen=true;const h=document.createElement('h3');h.textContent='Mercader local · Gipparia';panel.append(h);const info=document.createElement('p'),s=state(),lines=E.quote(s);info.textContent=`Recogida cada 24 horas reales. Próxima: ${new Date(s.economy.next).toLocaleString()}. Estimación: ${lines.reduce((n,l)=>n+l.total,0)} oro. Tarifas provisionales. La recogida se procesa al volver si cerrás el juego.`;panel.append(info);
 for(const [from,contents,to] of [['bag',s.player.bag,'shipping'],['shipping',s.home.shipping,'bag']])for(const [id,q] of Object.entries(contents)){const rate=E.RATES[s.economy.city][id];if(rate)button(`${from==='bag'?'Depositar':'Retirar'} ${M.ITEMS[id].name} × ${q} (${rate} oro/u)`,()=>{if(critical(s=>E.transfer(s,from,to,id,q,Date.now())))shippingPanel();});}
 const receipt=s.economy.receipts.at(-1),p=document.createElement('p');p.id='receipt';p.textContent=receipt?`Recogida del mercader local · Recibo ${receipt.id}\n${receipt.lines.map(l=>M.ITEMS[l.id].name+' × '+l.quantity+' · '+l.rate+' oro/u').join('\n')}\nTotal acreditado: ${receipt.total} oro`:'El mercader local todavía no ha recogido mercancía.';panel.append(p);
}
function reconcile(){if(!store||blocked||Date.now()<state().economy.next)return;if(critical(s=>E.reconcile(s,Date.now()))){message('Recogida del mercader local procesada. Consultá el recibo del shipping bin.');if(shippingOpen&&!panel.hidden)shippingPanel();}}
function props(){return [...C.props(state()),...(state().player.zone==='home'?[D.BENCH]:[]),...(state().player.zone==='outside'?[E.BIN]:[])];}
function target(){const s=state();return [...props(),...s.world.loot.filter(l=>!l.claimed).map(l=>({...l,kind:'loot',name:'Recoger botín'})),...s.world.nodes.filter(n=>n.remaining>0&&['branch','stone'].includes(n.kind)).map(n=>({...n,name:'Recoger '+M.ITEMS[n.kind].name}))].filter(p=>C.near(s,p)).sort((a,b)=>Math.hypot(a.x-s.player.x,a.y-s.player.y)-Math.hypot(b.x-s.player.x,b.y-s.player.y)||a.id.localeCompare(b.id))[0];}
function interaction(){if(!store||paused||blocked)return;const p=target();
 if(!p){message('Acercate a una puerta, un cofre o un objeto para interactuar.');return;}
 if(p.kind==='loot'){critical(s=>B.collect(s,p.id,solid));return;}if(['branch','stone'].includes(p.kind)){critical(s=>D.gather(s,p.id));return;}
 if(p.to){if(critical(s=>C.transition(s,p.id))){swing=0;keys={};message(p.name);}return;}if(p.id==='home-chest'){storagePanel();return;}
 if(p.id==='workbench'){workbench();return;}
 if(p.id==='shipping-bin'){shippingPanel();return;}
 if(p.kind==='chest')critical(s=>C.openChest(s,p.id));
}
function update(dt){if(paused||blocked||!store||state().player.hp<=0)return;clock+=dt;const p=state().player;
 p.a+=((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*dt*1.8;
 let fw=(keys.KeyW?1:0)-(keys.KeyS?1:0),side=(keys.KeyD?1:0)-(keys.KeyA?1:0),norm=Math.max(1,Math.hypot(fw,side)),speed=(keys.ShiftLeft?3.6:2.2)*dt/norm;
 let mx=(Math.cos(p.a)*fw-Math.sin(p.a)*side)*speed,my=(Math.sin(p.a)*fw+Math.cos(p.a)*side)*speed;
 if(fw||side)step+=dt*4;
 if(!solid(p.x+mx+Math.sign(mx)*.19,p.y))p.x+=mx;if(!solid(p.x,p.y+my+Math.sign(my)*.19))p.y+=my;
 if(swing>0){const prev=swing;swing+=dt;const tool=D.TOOLS[state().player.equipment.hand],impact=tool?.impact||.22;if(prev<impact&&swing>=impact)critical(s=>tool?D.swing(s,prev,swing):B.swing(s,prev,swing,solid));if(swing>=(tool?.total||.54))swing=0;}
 const next=M.clone(state());if(B.tick(next,dt,solid))critical(s=>Object.assign(s,next));else Object.assign(state(),next);
 saveClock+=dt;if(saveClock>=1){saveClock=0;critical(()=>{});}
}
function scene(){if(!store){g.fillStyle='#171528';g.fillRect(0,0,W,H);return;}const p=state().player;
 const lights=[Dungeon011012.playerLight(p,torch,2.8,solid)];if(p.zone==='home')lights.push({id:'home-lamp',space:'world',position:{x:3.5,y:3.5,z:.7},color:[1,.8,.55],intensity:2.8,range:7,attenuation:.15,enabled:true,variation:0});renderer.render(state(),clock,lights,depth);
 const held=p.equipment.hand||'empty',duration=D.TOOLS[held]?.total||.54;HandRig010.draw(g,{time:swing*.54/duration,bob:Math.sin(step*10)*2,torch:false,clock,right:held});if(torch)Dungeon011012.drawFire(g,HandRig010.anchors(0,'torch',Math.sin(step*10)*2),clock);
 g.fillStyle='#fff1d5';g.font='10px monospace';g.fillText('VIDA '+Math.ceil(p.hp)+'  XP '+p.xp+'  ORO '+p.gold,12,20);
 g.fillText(({outside:'EXTERIOR',home:'TU CASA',dungeon:'CRIPTA'})[p.zone]+' · '+(p.equipment.hand?M.ITEMS[p.equipment.hand].name:'Manos libres'),12,35);
 const near=target(),node=state().world.nodes.find(e=>e.remaining>0&&['tree','ore'].includes(e.kind)&&C.near(state(),e));if(near||node)g.fillText(near?'E · '+near.name:'Espacio · '+(node.kind==='tree'?'Talar con hacha':'Minar con pico'),12,H-15);
 const map=C.MAPS[p.zone],scale=3;for(let y=0;y<map.length;y++)for(let x=0;x<map[y].length;x++){g.fillStyle=map[y][x]==='1'?'#87768c':'#211f2c';g.fillRect(W-map[0].length*scale-10+x*scale,10+y*scale,scale,scale);}g.fillStyle='#ffe5a5';g.fillRect(W-map[0].length*scale-10+p.x*scale-1,10+p.y*scale-1,3,3);
 if(p.hp<=0){g.fillStyle='#171528df';g.fillRect(100,98,280,65);g.fillStyle='#f3acb5';g.fillText('HAS CAÍDO · Nueva partida para reiniciar',120,130);}
 if(paused){g.fillStyle='#171528ba';g.fillRect(120,110,240,40);g.fillStyle='#fff1d5';g.fillText('PAUSA · ESC para continuar',157,134);}
}
function attack(){if(!paused&&!blocked&&store&&state().player.hp>0&&!swing)swing=.000001;}
function frame(t){const dt=Math.min(.05,(t-last)/1000||0);last=t;reconcile();update(dt);scene();requestAnimationFrame(frame);}
document.addEventListener('keydown',e=>{if(['Space','ArrowLeft','ArrowRight','Escape'].includes(e.code))e.preventDefault();if(e.repeat)return;
 if(e.code==='Escape'){paused=!paused;keys={};panel.hidden=true;return;}if(e.code==='KeyI'){if(store)inventory();return;}
 if(paused)return;keys[e.code]=true;if(e.code==='Space')attack();if(e.code==='KeyF')torch=!torch;
 if(e.code==='KeyE')interaction();
});
document.addEventListener('keyup',e=>keys[e.code]=false);
c.addEventListener('click',()=>{if(paused){paused=false;panel.hidden=true;return;}try{c.requestPointerLock?.()?.catch(()=>message('Podés mirar con ← →.'));}catch{}attack();});
document.addEventListener('mousemove',e=>{if(!paused&&store&&document.pointerLockElement===c)state().player.a+=e.movementX*.003;});
document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===c;if(wasLocked&&!locked){paused=true;keys={};}wasLocked=locked;});
window.addEventListener('blur',()=>{paused=true;keys={};});document.addEventListener('visibilitychange',()=>{if(document.hidden){paused=true;keys={};}});
document.querySelector('#inventory').onclick=()=>store&&inventory();document.querySelector('#save').onclick=()=>{if(critical(()=>{}))message('Partida guardada.');};
document.querySelector('#reset').onclick=()=>{if(ownsSave&&confirm('¿Borrar esta partida 013 y comenzar otra?')){try{localStorage.removeItem(M.KEY);location.reload();}catch(e){message('No se pudo borrar: '+e.message);}}};
function initialize(){try{store=M.open(localStorage,Date.now(),C.validate);if(!critical(s=>{B.populate(s);C.populate(s);D.populate(s);E.reconcile(s,Date.now());})){blocked=true;paused=true;message('No se pudo guardar la inicialización. Recargá para reintentar; el guardado anterior se conserva.');return;}refresh();}catch(e){blocked=true;message('No se pudo abrir la partida: '+e.message+'. El guardado original se conserva.');}}
if(navigator.locks){navigator.locks.request('gipparia-evtdungeon-minimax-writer',{ifAvailable:true},async lock=>{if(!lock){blocked=true;message('La partida está abierta en otra pestaña. Cerrala y recargá esta para continuar.');document.querySelectorAll('button').forEach(b=>b.disabled=true);return;}ownsSave=true;initialize();await new Promise(()=>{});}).catch(e=>{blocked=true;message('No se pudo abrir la partida: '+e.message);});}
else{blocked=true;message('Este navegador no admite el bloqueo local de partida. Abrí la demo en un navegador actualizado.');document.querySelectorAll('button').forEach(b=>b.disabled=true);}
requestAnimationFrame(frame);
