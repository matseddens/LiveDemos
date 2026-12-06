/* Procedural billboards share 011/012 world lights and wall-column depth. */
(function(root){
 'use strict';
 function batSprite(phase=0){const c=document.createElement('canvas');c.width=64;c.height=48;const g=c.getContext('2d');
  const poly=(p,color)=>{g.fillStyle=color;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
  for(const side of [-1,1]){g.save();g.translate(32,24);g.scale(side,1);const joint=[10,-4+Math.sin(phase)*7],tip=[29,-13+Math.sin(phase)*13];
   poly([[2,-1],joint,tip,[24,7],[19,4],[15,13],[11,8],[6,12],[2,5]],'#201c36');
   poly([[4,0],joint,[tip[0]-2,tip[1]+3],[22,5],[18,2],[14,10],[10,6],[6,9]],'#735080');
   poly([[4,-1],[joint[0],joint[1]-1],tip,[tip[0],tip[1]+2],joint,[4,2]],'#b394b0');
   poly([joint,[19,4],[17,5]],'#b394b0');poly([joint,[11,8],[9,7]],'#b394b0');g.restore();}
  poly([[25,13],[24,4],[30,10],[34,10],[40,4],[39,15],[38,29],[34,36],[28,33],[25,25]],'#211c31');
  poly([[28,13],[31,11],[36,13],[37,22],[34,30],[29,29],[27,23]],'#8f778e');
  poly([[26,15],[31,17],[30,20],[26,18]],'#f4bc6a');poly([[34,17],[38,15],[38,18],[35,20]],'#f4bc6a');
  poly([[29,23],[31,24],[30,27]],'#f3e5cd');poly([[34,24],[36,23],[35,27]],'#f3e5cd');return c;
 }
 function lootSprite(){const c=document.createElement('canvas');c.width=24;c.height=24;const g=c.getContext('2d');g.fillStyle='#211b30';g.fillRect(5,7,15,15);g.fillStyle='#a8804c';g.fillRect(7,9,11,11);g.fillStyle='#e4c38a';g.fillRect(8,5,9,4);g.fillRect(9,12,3,5);return c;}
 function propSprite(kind){if(kind==='tree'&&root.Scenery013)return Scenery013.treeSprite();const c=document.createElement('canvas');c.width=48;c.height=64;const g=c.getContext('2d');const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
  const p=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
  if(kind==='tree'){p([[18,26],[30,25],[29,55],[36,63],[12,63],[20,54]],'#352d32');p([[21,29],[27,29],[26,57],[30,61],[18,61],[23,53]],'#946846');r(24,38,2,17,'#c18f57');p([[23,1],[35,7],[38,14],[46,18],[44,30],[37,35],[35,43],[23,47],[13,41],[3,34],[1,22],[7,16],[11,6]],'#21372f');p([[23,4],[33,10],[33,17],[42,20],[39,30],[32,34],[30,40],[20,40],[15,34],[7,31],[6,22],[14,19],[15,10]],'#356043');p([[20,8],[29,9],[29,15],[34,20],[29,25],[21,23],[17,29],[9,26],[16,20]],'#62834e');r(20,13,5,3,'#91a466');r(32,28,6,3,'#6b8b52');}
  else if(kind==='ore'||kind==='stone'){p([[5,53],[9,39],[20,29],[35,34],[44,48],[40,61],[13,63]],'#2b2a38');p([[9,52],[13,41],[22,34],[34,39],[39,49],[35,57],[15,59]],'#7b7980');p([[13,41],[22,34],[29,39],[20,45]],'#b5b2ad');if(kind==='ore'){p([[15,46],[21,40],[24,51],[19,54]],'#86b8bd');p([[29,44],[34,49],[30,54],[27,49]],'#c2d8cf');}}
  else if(kind==='branch'){p([[7,58],[10,53],[25,46],[31,34],[35,35],[29,47],[41,45],[43,49],[27,52],[12,62]],'#322734');p([[11,56],[25,49],[32,39],[29,49],[38,48],[25,53],[13,59]],'#b78c59');}
  else if(kind==='bench'){r(4,27,40,11,'#302331');r(6,29,36,6,'#be8d5d');r(8,38,6,24,'#754f3a');r(34,38,6,24,'#754f3a');r(7,51,33,4,'#9d704b');r(15,19,5,10,'#c8c0ac');r(13,16,12,5,'#6d7b86');r(30,23,8,4,'#a9a4ad');}
  else if(kind==='shipping'){r(2,24,44,39,'#292c39');r(5,27,38,32,'#648377');r(7,31,34,4,'#95aa80');r(7,43,34,4,'#95aa80');r(22,27,4,31,'#c0b084');r(9,14,30,13,'#3a514a');r(15,17,18,3,'#c5c3a1');}
  else if(kind==='chest'){r(3,28,42,32,'#261d2d');r(5,30,38,26,'#8e603d');r(5,32,38,6,'#bd8d55');r(9,30,4,26,'#b6a58a');r(35,30,4,26,'#b6a58a');r(21,40,6,7,'#e2bc65');}
  else{r(4,3,40,59,'#252238');r(7,7,34,53,kind==='portal'?'#6f6688':'#906543');r(12,12,24,48,'#302637');r(15,15,18,45,kind==='portal'?'#466071':'#654430');r(28,36,3,3,'#e4c585');r(18,4,12,4,'#c1b6bc');}
  return c;
 }
 function environment(ctx,W,H,p,time,lights,depth,solid){const frame=ctx.createImageData(W,H),pix=frame.data,co=Math.cos(p.a),si=Math.sin(p.a),focal=W/2/Math.tan(Math.PI/2.75/2),outside=p.zone==='outside';
  const paint=(x,y,col,l)=>{for(let dy=0;dy<2&&y+dy<H;dy++)for(let dx=0;dx<2&&x+dx<W;dx++){const off=((y+dy)*W+x+dx)*4;for(let k=0;k<3;k++)pix[off+k]=col[k]*((outside?.78:.28)+l[k]);pix[off+3]=255;}};
  for(let x=0;x<W;x+=2){const lateral=(x+1-W/2)/focal,rx=co-si*lateral,ry=si+co*lateral;let mx=Math.floor(p.x),my=Math.floor(p.y),sx=rx<0?-1:1,sy=ry<0?-1:1,tx=(rx<0?p.x-mx:mx+1-p.x)*Math.abs(1/rx),ty=(ry<0?p.y-my:my+1-p.y)*Math.abs(1/ry),d=24,side=0;
   for(let i=0;i<64;i++){if(tx<ty){d=tx;tx+=Math.abs(1/rx);mx+=sx;side=0;}else{d=ty;ty+=Math.abs(1/ry);my+=sy;side=1;}if(solid(mx+.5,my+.5))break;}
   depth[x]=depth[x+1]=d;const wx=p.x+rx*d,wy=p.y+ry*d,house=outside&&mx>=2&&mx<=4&&my<=3,wallHeight=outside?(house?1.4:.7):1;
   const bottom=H/2+focal*.5/d,top=bottom-focal*wallHeight/d;
   for(let y=0;y<H;y+=2){if(y>=top&&y<bottom){const u=side?wx:wy,v=(y-top)/(bottom-top),tile=Dungeon011012.material('wall',u,v),l=Dungeon011012.irradiance(lights,{x:wx-(side?0:sx*.025),y:wy-(side?sy*.025:0),z:(1-v)*wallHeight},time,solid);
     const wood=!outside||house,col=wood?[tile[0]*1.4,tile[1]*.95,tile[2]*.58]:[tile[0]*.8,tile[1],tile[2]*.85];paint(x,y,col,l);
    }else if(outside&&y<H/2){const f=y/(H/2);paint(x,y,[65+30*f,95+24*f,135+15*f],[0,0,0]);}
    else{const dist=Math.min(24,focal*.5/Math.max(1,Math.abs(y+1-H/2))),px=p.x+rx*dist,py=p.y+ry*dist,noise=Math.sin(Math.floor(px*18)*12.8+Math.floor(py*18)*78.2)*6;
     const path=outside&&(Math.abs(py-5.3)<.7||Math.abs(px-10.5)<.6),floor=y>=H/2;
     const col=outside?(path?[118+noise,98+noise,66+noise]:[48+noise,87+noise,53+noise]):floor?[96+noise,66+noise,44+noise]:[60+noise,44+noise,37+noise];
     const l=Dungeon011012.irradiance(lights,{x:px,y:py,z:floor?0:1},time,solid);paint(x,y,col,l);
    }
   }
  }ctx.putImageData(frame,0,0);
 }
 function create(ctx,W,H,solid){const base=Dungeon011012.create(ctx,W,H,solid),demon=base.sprite,bats=Array.from({length:12},(_,i)=>batSprite(i*Math.PI/6)),loot=lootSprite();
  const focal=W/2/Math.tan(Math.PI/2.75/2);let stats={};
  const props=Object.fromEntries(['chest','door','portal','tree','ore','stone','branch','bench','shipping'].map(k=>[k,propSprite(k)]));
  function render(s,time,lights,depth){const p=s.player;if(p.zone==='dungeon')base.render(p,{hp:0},time,lights,depth);else environment(ctx,W,H,p,time,lights,depth,solid);const image=ctx.getImageData(0,0,W,H),pixels=image.data;let columns=0;
   const entities=[...s.world.enemies.filter(e=>e.hp>0&&e.zone===p.zone).map(e=>({...e,kind:e.species})),...s.world.loot.filter(e=>!e.claimed&&e.zone===p.zone).map(e=>({...e,kind:'loot'}))];
   if(root.World013)entities.push(...World013.props(s));
   if(root.Production013){if(p.zone==='home')entities.push(Production013.BENCH);entities.push(...s.world.nodes.filter(n=>n.zone===p.zone&&n.remaining>0));}
   if(root.Economy013&&p.zone==='outside')entities.push(Economy013.BIN);
   entities.sort((a,b)=>(b.x-a.x)*Math.cos(p.a)+(b.y-a.y)*Math.sin(p.a));
   for(const e of entities){const bat=e.kind==='bat',sprite=bat?bats[Math.floor((time*12)%12)]:e.kind==='loot'?loot:props[e.kind]||demon,sp=sprite.getContext('2d').getImageData(0,0,sprite.width,sprite.height).data;
    const dx=e.x-p.x,dy=e.y-p.y,co=Math.cos(p.a),si=Math.sin(p.a),d=dx*co+dy*si;if(d<=.15)continue;
    const size=bat?.45:e.kind==='loot'?.22:e.kind==='tree'?1.6:['chest','stone','ore'].includes(e.kind)?.5:e.kind==='branch'?.3:.94,h=focal*size/d,w=h*sprite.width/sprite.height,sx=W/2+(-dx*si+dy*co)*focal/d,left=sx-w/2;
    const bottom=bat?H/2+focal*(-.05+Math.sin(time*5+e.x)*.045)/d:H/2+focal*.5/d,top=bottom-h;
    for(let x=Math.max(0,Math.ceil(left));x<Math.min(W,left+w);x++){if(d>=depth[x])continue;columns++;const u=(x-left)/w,ix=Math.min(sprite.width-1,Math.floor(u*sprite.width));
     const worldX=e.x-si*(u-.5)*size,worldY=e.y+co*(u-.5)*size;
     for(let y=Math.max(0,Math.ceil(top));y<Math.min(H,top+h);y++){const v=(y-top)/h,iy=Math.min(sprite.height-1,Math.floor(v*sprite.height)),i=(iy*sprite.width+ix)*4;if(!sp[i+3])continue;
      const light=Dungeon011012.irradiance(lights,{x:worldX-co*.1,y:worldY-si*.1,z:bat?.6+(1-v)*size:(1-v)*size,normal:{x:-co,y:-si,z:0}},time,solid),energy=light[0]*.2126+light[1]*.7152+light[2]*.0722,off=(y*W+x)*4;
      for(let k=0;k<3;k++)pixels[off+k]=sp[i+k]*(p.zone==='outside'?Math.min(1.4,.78+energy*.35+light[k]*.15):.25+energy*.75+light[k]*.25);
     }
    }
   }
   ctx.putImageData(image,0,0);stats={visibleColumns:columns,entities:entities.length};
  }
  return {render,get stats(){return stats;}};
 }
 root.Renderer013={batSprite,create};
})(globalThis);
