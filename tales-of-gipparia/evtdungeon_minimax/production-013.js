(function(root,factory){const api=factory(typeof module==='object'?require('./state-013.js'):root.Gipparia013,typeof module==='object'?require('./world-013.js'):root.World013,typeof module==='object'?require('./adventure-013.js'):root.Adventure013);if(typeof module==='object')module.exports=api;else root.Production013=api;})(globalThis,function(M,C,B){
 'use strict';
 const RECIPES={axe:{branch:2,stone:3},pickaxe:{branch:2,stone:4}},TOOLS={axe:{total:.78,impact:.32,node:'tree',item:'wood'},pickaxe:{total:.70,impact:.29,node:'ore',item:'ore'}};
 const BENCH={id:'workbench',kind:'bench',name:'Banco de trabajo',zone:'home',x:5.5,y:2.5};
 function populate(s){if(s.world.productionInitialized)return;s.world.productionInitialized=true;
  const nodes=[];for(const [kind,points] of Object.entries({branch:[[4.8,5.3],[6.5,5.3],[7.8,5.3]],stone:[[5,6.5],[6.5,6.5],[8,6.5]],tree:[[6.5,2.5],[7.5,8.5],[2.5,8.5]],ore:[[8.5,6.5],[12.5,6.5],[17.5,8.5]]}))points.forEach(([x,y],i)=>nodes.push({id:kind+'-'+i,kind,zone:kind==='ore'?'dungeon':'outside',x,y,remaining:kind==='branch'?2:3}));s.world.nodes=nodes;
 }
 function gather(s,id){const n=s.world.nodes.find(n=>n.id===id);M.requireThat(n&&['branch','stone'].includes(n.kind)&&n.remaining>0&&C.near(s,n),'Recurso no disponible');const bag=M.clone(s.player.bag);M.add(bag,n.kind,n.remaining);M.container(bag,M.CAPACITY.bag);s.player.bag=bag;n.remaining=0;}
 function craft(s,id){M.requireThat(Object.hasOwn(RECIPES,id)&&C.near(s,BENCH),'Acercate al banco de trabajo');const bag=M.clone(s.player.bag);for(const [item,q] of Object.entries(RECIPES[id]))M.take(bag,item,q);M.add(bag,id,1);M.container(bag,M.CAPACITY.bag);s.player.bag=bag;}
 function facing(s,n){const angle=Math.atan2(n.y-s.player.y,n.x-s.player.x)-s.player.a;return Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.65;}
 function extract(s,id){const n=s.world.nodes.find(n=>n.id===id),tool=TOOLS[s.player.equipment.hand];M.requireThat(n&&n.remaining>0&&tool&&tool.node===n.kind&&C.near(s,n)&&facing(s,n),'Herramienta incompatible, objetivo agotado o fuera de alcance');const bag=M.clone(s.player.bag);M.add(bag,tool.item,1);M.container(bag,M.CAPACITY.bag);s.player.bag=bag;n.remaining--;}
 function swing(s,previous,current){const tool=TOOLS[s.player.equipment.hand];if(!tool||!(previous<tool.impact&&current>=tool.impact))return false;const nodes=s.world.nodes.filter(n=>n.remaining>0&&n.kind===tool.node&&C.near(s,n)&&facing(s,n));nodes.sort((a,b)=>Math.hypot(a.x-s.player.x,a.y-s.player.y)-Math.hypot(b.x-s.player.x,b.y-s.player.y)||a.id.localeCompare(b.id));if(!nodes[0])return false;extract(s,nodes[0].id);return true;}
 return {RECIPES,TOOLS,BENCH,populate,gather,craft,extract,swing};
});
