(function(root,factory){const api=factory(typeof module==='object'?require('./state-013.js'):root.Gipparia013,typeof module==='object'?require('./world-013.js'):root.World013);if(typeof module==='object')module.exports=api;else root.Economy013=api;})(globalThis,function(M,C){
 'use strict';
 const DAY=86400000,RATES={gipparia:{branch:1,stone:1,wood:3,ore:5,wing:2,fang:2,horn:12}};
 const BIN={id:'shipping-bin',kind:'shipping',name:'Shipping bin · Mercader local',zone:'outside',x:5,y:4};
 function quote(s){const rates=RATES[s.economy.city];M.requireThat(rates,'Ciudad sin tarifa local');return Object.entries(s.home.shipping).map(([id,quantity])=>{M.requireThat(Object.hasOwn(rates,id),'Objeto no vendible');return {id,quantity,rate:rates[id],total:quantity*rates[id]};});}
 function reconcile(s,now){M.requireThat(Number.isFinite(now)&&now>=0,'Reloj inválido');if(now<s.economy.next)return false;
  const lines=quote(s),total=lines.reduce((n,l)=>n+l.total,0),cycles=Math.floor((now-s.economy.next)/DAY)+1;
  if(lines.length){s.economy.receipts.push({id:'local-'+(s.economy.cycle+1),cycle:s.economy.cycle+1,city:s.economy.city,due:s.economy.next,processed:now,lines,total});s.player.gold+=total;s.home.shipping={};}
  s.economy.next+=cycles*DAY;s.economy.cycle+=cycles;return true;
 }
 function transfer(s,from,to,id,q,now){M.requireThat((from==='bag'&&to==='shipping')||(from==='shipping'&&to==='bag'),'Transferencia inválida');M.requireThat(C.near(s,BIN),'Acercate al shipping bin');M.requireThat(Object.hasOwn(RATES[s.economy.city]||{},id),'No tiene tarifa de compra local');
  const next=M.clone(s);reconcile(next,now);const source=from==='bag'?next.player.bag:next.home.shipping,dest=to==='bag'?next.player.bag:next.home.shipping;
  M.take(source,id,q);M.add(dest,id,q);M.container(dest,M.CAPACITY[to]);Object.assign(s,next);
 }
 return {DAY,RATES,BIN,quote,reconcile,transfer};
});
