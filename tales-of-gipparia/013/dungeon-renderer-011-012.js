/* EVT 011/012: procedural materials, shared world lighting and column depth.
   No game state mutations; seconds and world-space XYZ throughout. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.Dungeon011012=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const ambient=[.24,.25,.34];
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const fract=x=>x-Math.floor(x);
 const hash=(x,y)=>fract(Math.sin(x*127.1+y*311.7)*43758.5453);
 function fireState(t){return {energy:1+.065*Math.sin(t*4.7)+.035*Math.sin(t*9.3+.7)+.018*Math.sin(t*17.1),tip:Math.sin(t*5.1)*3+Math.sin(t*8.7)*1.5,lean:Math.sin(t*3.8)*2.5+Math.sin(t*7.1)*1.2};}
 function visible(a,b,solid){
  if(solid(a.x,a.y)||solid(b.x,b.y))return false;
  const dx=b.x-a.x,dy=b.y-a.y,sx=dx<0?-1:1,sy=dy<0?-1:1,ddx=Math.abs(1/dx),ddy=Math.abs(1/dy);
  let x=Math.floor(a.x),y=Math.floor(a.y);const ex=Math.floor(b.x),ey=Math.floor(b.y);
  let tx=(dx<0?a.x-x:x+1-a.x)*ddx,ty=(dy<0?a.y-y:y+1-a.y)*ddy;
  const count=Math.abs(ex-x)+Math.abs(ey-y)+2;
  for(let i=0;i<count&&(x!==ex||y!==ey);i++){if(tx<ty){x+=sx;tx+=ddx;}else{y+=sy;ty+=ddy;}if(solid(x+.5,y+.5))return false;}
  return true;
 }
 function irradiance(lights,point,time,solid){const sum=[0,0,0];for(const l of lights){if(!l.enabled||l.space!=='world'||l.range<=0)continue;const a=l.position,d=Math.hypot(point.x-a.x,point.y-a.y,point.z-a.z);if(d>=l.range||!visible(a,point,solid))continue;const fall=Math.pow(1-d/l.range,2)/(1+l.attenuation*d*d);const v=l.variation?1+(fireState(time).energy-1)*l.variation:1;const n=point.normal,diffuse=n?Math.max(0,((a.x-point.x)*n.x+(a.y-point.y)*n.y+(a.z-point.z)*n.z)/Math.max(.001,d)):1;const e=l.intensity*fall*v*diffuse;for(let k=0;k<3;k++)sum[k]+=l.color[k]*e;}return sum;}
 function playerLight(p,enabled=true,intensity=2.8,solid=()=>false){
  const dx=Math.sin(p.a)*.22+Math.cos(p.a)*.12,dy=-Math.cos(p.a)*.22+Math.sin(p.a)*.12;
  let fraction=1;const candidate={x:p.x+dx,y:p.y+dy};
  // Retract only the emitter against architecture; the 010 viewmodel stays intact.
  if(!visible(p,candidate,solid)){let lo=0,hi=1;for(let i=0;i<12;i++){const mid=(lo+hi)/2;if(visible(p,{x:p.x+dx*mid,y:p.y+dy*mid},solid))lo=mid;else hi=mid;}fraction=Math.max(0,lo-.02/Math.hypot(dx,dy));}
  return {id:'held-torch',space:'world',position:{x:p.x+dx*fraction,y:p.y+dy*fraction,z:.64},color:[1,.63,.29],intensity,range:7,attenuation:.26,enabled,variation:1};
 }
 function material(kind,u,v){
  const x=Math.floor(fract(u)*64),y=Math.floor(fract(v)*64);
  const row=Math.floor(y/16),bx=(x+(row%2)*16)%32,by=y%16;
  const n=hash(Math.floor(u*2)+(row%2)*.5,Math.floor(v*4));
  let c;
  if(kind==='wall'){
   let level=bx<2||by<2?-27:by===2||bx===2?19:by>13||bx>29?-17:0;
   const grain=hash(x+Math.floor(u)*64,y+Math.floor(v)*64);
   if(grain>.94)level+=12;if(grain<.065)level-=14;
   // Small stepped chips and interrupted cracks, never screen-space noise.
   if(by>5&&by<11&&bx===9+Math.floor(by/3)&&n>.6)level-=24;
   c=[83+n*15+level,79+n*13+level,91+n*17+level];
  }else{
   const tx=x%32,ty=y%32,seam=tx<2||ty<2;
   let level=seam?-23:tx===2||ty===2?8:tx>29||ty>29?-10:0;
   const n2=hash(Math.floor(u*2),Math.floor(v*2));
   if(hash(x,y)>.97)level+=13;
   if(tx===Math.floor(10+ty*.27)&&ty>6&&n2>.5)level-=17;
   c=kind==='floor'?[74+n2*13+level,68+n2*12+level,75+n2*12+level]:[64+n2*9+level,65+n2*9+level,79+n2*11+level];
  }return c;
 }
 function monsterSprite(){
  const a=document.createElement('canvas');a.width=96;a.height=128;const t=a.getContext('2d');t.imageSmoothingEnabled=false;
  const P=(pts,c)=>{t.fillStyle=c;t.beginPath();pts.forEach(([x,y],i)=>i?t.lineTo(x,y):t.moveTo(x,y));t.closePath();t.fill();};
  const R=(x,y,w,h,c)=>{t.fillStyle=c;t.fillRect(x,y,w,h);};
  const ink='#20192f',deep='#312345',shade='#493367',base='#704e9e',light='#9b77c2',shine='#c5a5dc',horn='#b5acb8';
  // Membranes behind shoulders: scallops, struts, warm translucency planes.
  for(const flip of [false,true]){t.save();if(flip){t.translate(96,0);t.scale(-1,1);}
   P([[34,57],[21,34],[8,31],[10,48],[2,65],[12,65],[15,76],[28,70],[38,77]],ink);
   P([[33,61],[20,40],[13,36],[16,51],[7,61],[16,60],[19,69],[29,65],[35,71]],shade);
   P([[20,43],[25,56],[30,63],[19,61],[17,54]],base);
   P([[12,34],[16,35],[22,50],[31,61],[29,63],[19,51]],light);
   P([[17,51],[18,53],[11,61],[8,61]],deep);
   t.restore();}
  // Tail and digitigrade legs: pelvis -> thigh -> hock -> planted toes.
  P([[62,85],[76,92],[81,106],[88,107],[84,101],[92,109],[86,116],[75,111],[70,98],[58,94]],ink);
  P([[66,91],[73,96],[77,109],[84,112],[85,109],[80,109],[76,96]],shade);
  for(const flip of [false,true]){t.save();if(flip){t.translate(96,0);t.scale(-1,1);}
   P([[31,85],[45,88],[42,102],[34,111],[35,119],[39,122],[36,125],[16,125],[14,121],[24,111],[24,99]],ink);
   P([[32,90],[40,91],[36,102],[29,110],[29,118],[21,120],[29,108],[28,100]],shade);
   P([[32,92],[37,92],[33,101],[29,105],[29,98]],base);
   P([[21,119],[29,116],[32,120],[34,122],[19,122]],base);
   for(const x of [18,24,30])P([[x,121],[x+3,120],[x+3,124],[x-2,124]],horn);
   t.restore();}
  // Rib cage tapers into pelvis; chest and abdomen are separate masses.
  P([[34,48],[47,46],[61,49],[70,60],[68,76],[61,93],[36,94],[28,77],[26,61]],ink);
  P([[34,52],[47,50],[60,53],[65,62],[62,77],[57,89],[39,90],[33,76],[31,62]],shade);
  P([[35,56],[46,53],[48,64],[45,73],[36,70],[33,63]],light);
  P([[50,54],[59,57],[63,64],[59,70],[50,72],[48,65]],base);
  P([[39,74],[47,76],[56,73],[56,83],[51,88],[43,86]],base);
  P([[43,77],[47,79],[52,77],[51,84],[46,85]],light);
  R(47,57,2,13,deep);R(39,72,16,2,deep);
  // Upper arms, elbows and forearms have shared connections, wrist and fingers.
  for(const flip of [false,true]){t.save();if(flip){t.translate(96,0);t.scale(-1,1);}
   P([[30,54],[23,58],[19,70],[18,79],[12,87],[13,97],[20,102],[28,97],[31,88],[27,81],[31,72],[36,63]],ink);
   P([[28,58],[24,62],[23,72],[22,81],[17,87],[17,94],[22,97],[26,92],[26,86],[23,81],[28,69],[32,63]],base);
   P([[27,59],[25,63],[25,70],[28,69],[31,62]],light);
   P([[18,87],[21,83],[24,86],[23,93],[19,94]],light);
   for(const [x,y] of [[16,96],[21,98],[26,96]])P([[x-2,y-3],[x+1,y-3],[x+2,y+4],[x-1,y+2]],horn);
   t.restore();}
  // Smaller skull, jaw, cheek planes, tapered horns: same creature identity.
  for(const flip of [false,true]){t.save();if(flip){t.translate(96,0);t.scale(-1,1);}
   P([[32,31],[22,22],[22,8],[27,16],[30,23],[38,27]],ink);
   P([[32,28],[25,21],[24,13],[29,23],[35,27]],horn);
   P([[26,18],[26,22],[32,27],[30,28],[24,23]],shade);
   t.restore();}
  P([[32,24],[45,19],[60,23],[69,32],[67,46],[60,54],[53,60],[43,59],[34,53],[27,44],[26,34]],ink);
  P([[34,27],[45,23],[58,27],[64,34],[62,44],[57,51],[51,56],[44,55],[37,49],[32,42],[30,34]],base);
  P([[35,28],[43,25],[47,28],[44,34],[34,38],[31,34]],light);
  P([[52,28],[59,30],[64,36],[61,44],[55,41]],shade);
  // Heavy inward-sloping brows, narrow eyes and a tense, unsmiling muzzle.
  P([[31,34],[44,39],[45,43],[33,39]],deep);
  P([[51,39],[64,34],[63,39],[50,43]],deep);
  P([[34,39],[43,42],[41,45],[35,43]],'#d9b75f');
  P([[52,42],[61,39],[59,43],[53,45]],'#d9b75f');
  R(40,42,2,3,ink);R(53,42,2,3,ink);
  P([[45,36],[49,35],[52,45],[48,48],[44,45]],shade);
  P([[46,38],[48,37],[49,44],[46,45]],light);
  P([[34,44],[41,46],[43,49],[36,47]],shade);
  P([[54,46],[61,44],[59,48],[53,49]],deep);
  P([[38,50],[44,48],[51,48],[58,50],[55,54],[48,53],[41,54]],ink);
  P([[40,50],[43,49],[42,55]],shine);P([[53,49],[56,50],[54,55]],shine);
  P([[43,55],[48,56],[53,55],[50,58],[45,58]],shade);
  return a;
 }
 function drawFire(ctx,anchor,time){const f=fireState(time),tip=-123-f.tip,lean=f.lean;ctx.save();ctx.translate(anchor.objectGrip.x,anchor.objectGrip.y);ctx.rotate(anchor.angle);ctx.scale(anchor.mirror,1);
  const P=(pts,c)=>{ctx.fillStyle=c;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));ctx.closePath();ctx.fill();};
  P([[-7,-80],[-12,-90],[-10,-101],[-4+lean,-113],[-5+lean,tip],[2+lean,-115],[6,-108],[9+lean,-118-f.tip*.4],[10,-100],[12,-91],[6,-80]],'#9f3e2d');
  P([[-6,-81],[-9,-92],[-5,-103],[lean,-112],[lean,tip+8],[6,-104],[8,-94],[5,-82]],'#e77735');
  P([[-4,-81],[-6,-91],[-2,-102],[1+lean,-111],[2,-101],[6,-94],[3,-82]],'#ffbd58');
  P([[-2,-82],[-3,-91],[1,-101],[3,-92],[2,-82]],'#ffe6a6');
  // Analytic particle trajectories: deterministic at fixed t, no frame RNG.
  for(let i=0;i<5;i++){const age=fract(time*(.28+i*.023)+i*.219);const x=Math.round(Math.sin(i*7+age*5)*5+lean*age),y=Math.round(-91-age*54);ctx.globalAlpha=(1-age)*.8;ctx.fillStyle=i%2?'#f6b958':'#df743b';ctx.fillRect(x,y,1,2);}ctx.restore();
 }
 function create(ctx,W=480,H=270,solid){
  const focal=W/2/Math.tan(Math.PI/2.75/2),half=H/2,frame=ctx.createImageData(W,H),pixels=frame.data;
  const sprite=monsterSprite(),sp=sprite.getContext('2d').getImageData(0,0,96,128).data;
  let lastStats={};
  const tiles={wall:[],floor:[],ceiling:[]};
  function tex(kind,u,v){
   const ux=Math.floor(u*64),vy=Math.floor(v*64),cx=Math.floor(ux/64),cy=Math.floor(vy/64),key=(cx+32)+(cy+32)*64;
   let tile=tiles[kind][key];
   if(!tile){tile=tiles[kind][key]=new Array(4096);for(let y=0;y<64;y++)for(let x=0;x<64;x++)tile[y*64+x]=material(kind,cx+x/64,cy+y/64);}
   return tile[(vy-cy*64)*64+ux-cx*64];
  }
  function render(p,enemy,time,lights,depth,feedback=0){
   const co=Math.cos(p.a),si=Math.sin(p.a),cache=new Map(),tops=new Int16Array(W),bottoms=new Int16Array(W);let samples=0;
   function lightAt(x,y,z,normal,face=0){const key=2097152*face+(Math.floor(x*8)+128)+512*(Math.floor(y*8)+128)+262144*Math.floor(z*8);let l=cache.get(key);if(!l){l=irradiance(lights,{x,y,z,normal},time,solid);cache.set(key,l);samples++;}return l;}
   function paint(x,y,col,l,orient=1,alpha=1){const off=(y*W+x)*4;
    if(alpha===1){pixels[off]=col[0]*(ambient[0]+l[0]*orient);pixels[off+1]=col[1]*(ambient[1]+l[1]*orient);pixels[off+2]=col[2]*(ambient[2]+l[2]*orient);}
    else for(let k=0;k<3;k++){const value=clamp(col[k]*(ambient[k]+l[k]*orient),0,255);pixels[off+k]=value*alpha+pixels[off+k]*(1-alpha);}
    pixels[off+3]=255;
   }
   for(let x=0;x<W;x++){
    const lateral=(x+.5-W/2)/focal,dx=co-si*lateral,dy=si+co*lateral;
    let mx=Math.floor(p.x),my=Math.floor(p.y),sx=dx<0?-1:1,sy=dy<0?-1:1;
    const ddx=Math.abs(1/dx),ddy=Math.abs(1/dy);let tx=(dx<0?p.x-mx:mx+1-p.x)*ddx,ty=(dy<0?p.y-my:my+1-p.y)*ddy,side=0,d=24;
    for(let n=0;n<64;n++){if(tx<ty){d=tx;tx+=ddx;mx+=sx;side=0;}else{d=ty;ty+=ddy;my+=sy;side=1;}if(solid(mx+.5,my+.5))break;}
    depth[x]=d;const wx=p.x+dx*d,wy=p.y+dy*d,u=side?wx:wy,height=focal/Math.max(.025,d),top=half-height/2;
    tops[x]=Math.max(0,Math.ceil(top));bottoms[x]=Math.min(H,Math.ceil(top+height));
    const lx=wx-(side?0:sx*.025),ly=wy-(side?sy*.025:0),normal={x:side?0:-sx,y:side?-sy:0,z:0},face=side?(sy>0?3:4):(sx>0?5:6);
    for(let y=Math.max(0,Math.ceil(top));y<Math.min(H,top+height);y++){
     const v=(y-top)/height,col=tex('wall',u,v),l=lightAt(lx,ly,1-v,normal,face);paint(x,y,col,l,1);
    }
   }
   // All surfaces use one camera plane; 2x2 material samples retain a native pixel grid.
   for(let y=0;y<H;y+=2){const floor=y>=half,dy=Math.abs(y+1-half),d=Math.min(24,focal*.5/Math.max(1,dy));
    for(let x=0;x<W;x+=2){if(y>=tops[x]&&y+2<=bottoms[x]&&y>=tops[x+1]&&y+2<=bottoms[x+1])continue;const lateral=(x+1-W/2)/focal,wx=p.x+d*(co-si*lateral),wy=p.y+d*(si+co*lateral),col=tex(floor?'floor':'ceiling',wx,wy),l=lightAt(wx,wy,floor?.035:.965,{x:0,y:0,z:floor?1:-1},floor?1:2);
     for(let yy=y;yy<Math.min(y+2,H);yy++)for(let xx=x;xx<x+2;xx++)if(yy<tops[xx]||yy>=bottoms[xx])paint(xx,yy,col,l,floor?.8:.65);
    }
   }
   // Billboard with per-column wall depth and world-space illumination per texel.
   let visibleColumns=0;const skinLight=[0,0,0],skinColor=[0,0,0],feedbackMix=clamp(feedback)*.3;
   if(enemy.hp>0){const dx=enemy.x-p.x,dy=enemy.y-p.y,d=dx*co+dy*si,lat=-dx*si+dy*co;
    if(d>.2){const sx=W/2+lat*focal/d,h=focal*.94/d,w=h*.75,bottom=half+focal*.5/d,top=bottom-h+Math.sin(time*3)*.7,left=sx-w/2;
     // Ground contact shadow, clipped by the same wall depth as the creature.
     for(let y=Math.max(0,Math.floor(bottom-h*.04));y<Math.min(H,bottom+h*.015);y++)for(let x=Math.max(0,Math.floor(sx-w*.35));x<Math.min(W,sx+w*.35);x++){
      if(d>=depth[x])continue;const q=Math.pow((x-sx)/(w*.35),2)+Math.pow((y-(bottom-h*.012))/(h*.028),2);if(q>1)continue;
      const off=(y*W+x)*4;for(let k=0;k<3;k++)pixels[off+k]*=1-.3*(1-q);
     }
     for(let x=Math.max(0,Math.ceil(left));x<Math.min(W,left+w);x++){if(d>=depth[x])continue;visibleColumns++;
      const u=(x-left)/w,ix=Math.min(95,Math.floor(u*96));
      const worldX=enemy.x-si*(u-.5)*.705,worldY=enemy.y+co*(u-.5)*.705,nx=(u-.5)*1.1,front=Math.sqrt(1-nx*nx),normal={x:-co*front-si*nx,y:-si*front+co*nx,z:0};
      for(let y=Math.max(0,Math.ceil(top));y<Math.min(H,top+h);y++){const v=(y-top)/h,iy=Math.min(127,Math.floor(v*128)),i=(iy*96+ix)*4;if(!sp[i+3])continue;
       const z=(1-v)*.94;
       const direct=lightAt(worldX-co*.1,worldY-si*.1,z,normal,7+Math.floor(u*4));
       // Violet skin response: shared energy/direction, restrained warm chroma.
       // Stylized material response keeps species identity under orange fire.
       const energy=direct[0]*.2126+direct[1]*.7152+direct[2]*.0722;
       for(let k=0;k<3;k++){skinLight[k]=energy*.75+direct[k]*.25;skinColor[k]=sp[i+k]+(240-sp[i+k])*feedbackMix;}paint(x,y,skinColor,skinLight,1,sp[i+3]/255);
      }
     }
    }
   }
   ctx.putImageData(frame,0,0);lastStats={lightSamples:samples,visibleColumns};return lastStats;
  }
  return {render,sprite,get stats(){return lastStats;}};
 }
 return {fireState,visible,irradiance,playerLight,material,monsterSprite,drawFire,create};
});
