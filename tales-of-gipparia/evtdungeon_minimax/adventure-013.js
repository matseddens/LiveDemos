(function(root,factory){const api=factory(typeof module==='object'?require('./state-013.js'):root.Gipparia013);if(typeof module==='object')module.exports=api;else root.Adventure013=api;})(globalThis,function(M){
 'use strict';
 const SPECIES={bat:{hp:2,damage:3,xp:5,gold:0,speed:1.1,windup:.3,recovery:1.5},demon:{hp:5,damage:9,xp:50,gold:24,speed:.48,windup:.5,recovery:2}};
 function enemy(id,species,x,y){return {id,species,zone:'dungeon',x,y,hp:SPECIES[species].hp,mode:'idle',timer:0,age:0};}
 function populate(s){if(!s.world.initialized){s.world.enemies=[enemy('don-catastrofe','demon',7.4,5.5),enemy('bat-01','bat',7.5,2.5),enemy('bat-02','bat',9.5,7.5)];s.world.initialized=true;}}
 function visible(a,b,solid){const d=Math.hypot(b.x-a.x,b.y-a.y),n=Math.ceil(d/.025);for(let i=0;i<=n;i++){const f=n?i/n:0;if(solid(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f))return false;}return true;}
 function reachable(s,target,solid,range=1.65){return target.zone===s.player.zone&&s.player.hp>0&&Math.hypot(target.x-s.player.x,target.y-s.player.y)<=range&&visible(s.player,target,solid);}
 function heal(s,amount){M.requireThat(Number.isFinite(amount)&&amount>=0,'Curación inválida');if(s.player.hp>0)s.player.hp=Math.min(100,s.player.hp+amount);}
 function swing(s,previous,current,solid){
  if(!(previous<.22&&current>=.22)||s.player.hp<=0||s.player.equipment.hand!=='sword')return false;
  const p=s.player,targets=s.world.enemies.filter(e=>e.hp>0&&e.zone===p.zone&&Math.hypot(e.x-p.x,e.y-p.y)<2.3&&Math.abs(Math.atan2(Math.sin(Math.atan2(e.y-p.y,e.x-p.x)-p.a),Math.cos(Math.atan2(e.y-p.y,e.x-p.x)-p.a)))<.62&&visible(p,e,solid));
  targets.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)||a.id.localeCompare(b.id));
  const e=targets[0];if(!e)return false;e.hp--;p.quiet=0;
  if(e.hp===0){const def=SPECIES[e.species];p.xp+=def.xp;s.world.loot.push({id:'loot-'+e.id,zone:e.zone,x:e.x,y:e.y,items:e.species==='bat'?{wing:1,fang:1}:{horn:1},gold:def.gold,claimed:false});}
  return true;
 }
 function collect(s,id,solid){const loot=s.world.loot.find(l=>l.id===id);M.requireThat(loot&&!loot.claimed&&reachable(s,loot,solid),'Botín no disponible o fuera de alcance');const bag=M.clone(s.player.bag);for(const [item,q] of Object.entries(loot.items))M.add(bag,item,q);M.container(bag,M.CAPACITY.bag);s.player.bag=bag;s.player.gold+=loot.gold;loot.claimed=true;}
 function tick(s,seconds,solid,paused=false){
  if(paused||s.player.hp<=0)return false;M.requireThat(Number.isFinite(seconds)&&seconds>=0,'Tiempo inválido');let damaged=false;
  for(let remaining=seconds;remaining>1e-9;){const dt=Math.min(.01,remaining);remaining-=dt;const p=s.player;let threat=false;
   for(const e of s.world.enemies){if(e.hp<=0||e.zone!==p.zone||p.hp<=0)continue;const def=SPECIES[e.species],d=Math.hypot(e.x-p.x,e.y-p.y);e.age+=dt;
    const sees=d<5&&visible(e,p,solid);if(!sees){e.mode='idle';e.timer=0;continue;}threat=true;e.timer=Math.max(0,e.timer-dt);
    if(e.mode==='dash'){const dx=e.vx*3*dt,dy=e.vy*3*dt;if(!solid(e.x+dx+Math.sign(dx)*.15,e.y))e.x+=dx;if(!solid(e.x,e.y+dy+Math.sign(dy)*.15))e.y+=dy;
     if(!e.dashHit&&Math.hypot(e.x-p.x,e.y-p.y)<.65&&visible(e,p,solid)){p.hp=Math.max(0,p.hp-def.damage);damaged=true;e.dashHit=true;}
     if(e.timer<=1e-8){e.mode='recovery';e.timer=def.recovery;}continue;}
    if(e.mode==='windup'){if(e.timer<=1e-8){if(e.species==='bat'){e.mode='dash';e.timer=.18;e.dashHit=false;}else{if(d<1.35&&visible(e,p,solid)){p.hp=Math.max(0,p.hp-def.damage);damaged=true;}e.mode='recovery';e.timer=def.recovery;}}continue;}
    if(e.mode==='recovery'&&e.timer>1e-8)continue;
    if(d<1.35){e.mode='windup';e.timer=def.windup;e.vx=(p.x-e.x)/Math.max(.001,d);e.vy=(p.y-e.y)/Math.max(.001,d);continue;}
    e.mode='chase';const wobble=e.species==='bat'?Math.sin(e.age*5)*.3:0;
    const dx=((p.x-e.x)/d-(p.y-e.y)/d*wobble)*def.speed*dt,dy=((p.y-e.y)/d+(p.x-e.x)/d*wobble)*def.speed*dt;
    if(!solid(e.x+dx+Math.sign(dx)*.15,e.y))e.x+=dx;if(!solid(e.x,e.y+dy+Math.sign(dy)*.15))e.y+=dy;
   }
   if(threat)p.quiet=0;else{const before=p.quiet||0;p.quiet=before+dt;heal(s,.5*Math.max(0,p.quiet-Math.max(15,before)));}
  }
  return damaged;
 }
 return {SPECIES,enemy,populate,visible,reachable,heal,swing,collect,tick};
});
