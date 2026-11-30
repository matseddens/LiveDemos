/* 010 hand rig. Shared by the visual bench and the playable prototype.
   Coordinates are game pixels (480x270). All equipment uses the same grip.
   Raster scan conversion keeps the authored clusters on a pixel grid. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.HandRig010=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const spec=Object.freeze({gripWidth:10,gripLength:45,handWidth:38,handLength:40,
   wristWidth:22,bladeWidth:18,bladeLength:142,hitTime:.22,total:.54});
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const ease=x=>{x=clamp(x,0,1);return x*x*x*(x*(x*6-15)+10);};
 const equipment={sword:{side:'right'},torch:{side:'left'}};
 function registerEquipment(id,{side='right',paint}={}){
   if(equipment[id]||!['right','left'].includes(side)||typeof paint!=='function')throw new Error('Equipment needs a unique id, side and paint callback');
   equipment[id]={side,paint};
 }
 function pose(time){
   if(time<=0||time>=.54)return{x:0,y:0,angle:-.16};
   if(time<.13){const u=ease(time/.13);return{x:18*u,y:12*u,angle:-.16+.34*u};}
   if(time<.31){const u=ease((time-.13)/.18);return{x:18-132*u,y:12-30*u,angle:.18-1.36*u};}
   const u=ease((time-.31)/.23);return{x:-114*(1-u),y:-18*(1-u),angle:-.16-1.02*(1-u)};
 }
 function transform(point,origin,angle,mirror=1){const x=point.x*mirror,y=point.y;return{x:origin.x+x*Math.cos(angle)-y*Math.sin(angle),y:origin.y+x*Math.sin(angle)+y*Math.cos(angle)};}
 function anchors(time=0,item='sword',bob=0){
   if(!Object.hasOwn(equipment,item))throw new Error('Unknown equipment: '+item);
   const right=equipment[item].side==='right';
   const p=right?pose(time):{x:0,y:0,angle:.12};
   const grip={x:(right?378:68)+p.x,y:(right?210:216)+p.y+bob};
   const mirror=right?1:-1;
   const wrist=transform({x:14,y:27},grip,p.angle,mirror);
   // Follow the hand axis towards an offscreen elbow; cap reach, not the wrist.
   const rootX=right?clamp(wrist.x-Math.sin(p.angle)*(310-wrist.y)/Math.max(.38,Math.cos(p.angle)),360,500):14;
   return{handGrip:{...grip},objectGrip:{...grip},
     wrist,
     root:{x:rootX,y:310},angle:p.angle,mirror};
 }
 const C={ink:'#211b29',deep:'#633d40',shadow:'#90584c',skin:'#c38967',warm:'#dda27a',light:'#efbd8e',shine:'#ffdab0',crease:'#75483f',cloth:'#35334a',clothMid:'#4e4a64',clothLight:'#73667c',gold:'#b58448',goldLight:'#e4c17b',goldWhite:'#ffedb3'};
 // Fill polygon by scanline, without vector antialiasing.
 function polygon(ctx,pts,color){ctx.fillStyle=color;const min=Math.floor(Math.min(...pts.map(p=>p[1]))),max=Math.ceil(Math.max(...pts.map(p=>p[1])));for(let y=min;y<max;y++){const cuts=[];for(let i=0,j=pts.length-1;i<pts.length;j=i++){
   const a=pts[j],b=pts[i];if((a[1]<=y+.5&&b[1]>y+.5)||(b[1]<=y+.5&&a[1]>y+.5))cuts.push(a[0]+(y+.5-a[1])*(b[0]-a[0])/(b[1]-a[1]));}
   cuts.sort((a,b)=>a-b);for(let i=0;i<cuts.length;i+=2)ctx.fillRect(Math.round(cuts[i]),y,Math.max(1,Math.round(cuts[i+1])-Math.round(cuts[i])),1);}}
 function paintSprite(item){
   const a=document.createElement('canvas');a.width=112;a.height=232;const t=a.getContext('2d');
   const ox=42,oy=181;const P=(pts,col)=>polygon(t,pts.map(([x,y])=>[x+ox,y+oy]),col);
   const R=(x,y,w,h,col)=>{t.fillStyle=col;t.fillRect(ox+x,oy+y,w,h);};
   // Far palm and curled fingertips sit BEHIND equipment.
   P([[-11,-17],[0,-22],[14,-19],[23,-10],[26,5],[22,21],[7,32],[-5,24],[-13,8]],C.ink);
   P([[-8,-14],[1,-19],[13,-16],[20,-8],[23,6],[18,20],[7,28],[-3,22],[-10,7]],C.shadow);
   P([[8,-15],[17,-8],[20,6],[16,15],[5,22],[-1,11],[0,-4]],C.skin);
   if(item==='sword'){
     // Blade and hilt share the origin with the fist, in immutable units.
     P([[-7,-26],[-10,-145],[0,-171],[9,-145],[7,-26]],C.ink);
     P([[-5,-28],[-7,-144],[0,-165],[6,-143],[5,-28]],'#719cab');
     P([[-5,-29],[-7,-144],[0,-165],[-1,-30]],'#c4dfda');
     P([[-4,-42],[-5,-143],[0,-159],[-1,-40]],'#eff8e7');
     P([[0,-162],[6,-143],[5,-29],[1,-29]],'#4e788e');
     R(-1,-141,2,103,'#91bcc1');R(-4,-119,1,24,'#ffffff');
     R(3,-88,1,25,'#a1cdd0');R(-3,-59,1,13,'#e0e6cd');
     // Narrow ricasso and a swept guard, deliberately smaller than the hand.
     P([[-27,-30],[-22,-36],[-13,-29],[12,-29],[23,-36],[28,-31],[24,-22],[9,-21],[-10,-21],[-24,-22]],C.ink);
     P([[-24,-29],[-21,-32],[-12,-26],[12,-26],[23,-32],[25,-29],[22,-25],[8,-24],[-9,-24],[-22,-25]],C.gold);
     R(-18,-27,10,1,C.goldLight);R(9,-27,9,1,C.goldLight);
     P([[-6,-24],[5,-24],[6,24],[3,29],[-5,26]],C.ink);
     R(-4,-21,8,45,'#523b39');R(-3,-20,2,40,'#a57654');R(3,-20,1,43,'#302731');
     for(let y=-18;y<24;y+=6){P([[-3,y],[4,y-2],[4,y],[ -3,y+2]],'#b99165');}
     P([[-6,24],[6,24],[9,29],[5,35],[-4,35],[-9,30]],C.ink);
     P([[-5,26],[5,26],[6,29],[3,32],[-3,32],[-6,29]],C.gold);R(-3,26,6,2,C.goldLight);
     P([[-5,-27],[0,-31],[5,-27],[4,-21],[-3,-20]],C.ink);
     P([[-3,-26],[0,-28],[3,-26],[2,-23],[-2,-23]],'#75b5ba');R(-1,-27,2,2,'#d5f5de');
   }else if(item==='torch'){
     P([[-6,-77],[6,-77],[5,30],[-5,32]],C.ink);R(-4,-74,8,103,'#73503e');R(-3,-72,2,96,'#c18a53');R(2,-70,2,96,'#493135');
     for(let y=-68;y<25;y+=13)R(-2,y,3,2,'#96633d');
     P([[-12,-79],[11,-79],[9,-54],[-10,-54]],C.ink);
     P([[-9,-76],[8,-76],[6,-56],[-7,-56]],'#5b4e4a');
     for(let x=-7;x<8;x+=4)R(x,-74,2,17,'#b7a084');
     R(-11,-80,22,4,C.ink);R(-10,-78,20,2,C.goldLight);R(-9,-57,18,3,C.gold);
   }else equipment[item].paint({polygon:P,rect:R,spec});
   // Closed grip: the pads meet across the handle. Creases are short,
   // warm shadows rather than four complete black cuts through the fist.
   P([[-9,-17],[3,-20],[13,-15],[21,-6],[22,8],[16,21],[6,27],[-5,22],[-13,9],[-14,-5]],C.shadow);
   P([[-8,-15],[3,-17],[12,-13],[18,-5],[19,8],[14,18],[5,23],[-4,19],[-10,7],[-11,-4]],C.skin);
   const fingers=[{x:-11,y:-16,w:19},{x:-13,y:-7,w:21},{x:-12,y:2,w:20},{x:-8,y:11,w:16}];
   for(let i=0;i<fingers.length;i++){
     const {x,y,w}=fingers[i];
     P([[x+3,y],[x+w-4,y-1],[x+w,y+3],[x+w-1,y+7],[x+w-5,y+9],[x+2,y+7],[x,y+4]],C.shadow);
     P([[x+3,y+1],[x+w-4,y],[x+w-1,y+3],[x+w-3,y+6],[x+3,y+6],[x+1,y+3]],i===3?C.skin:C.warm);
     R(x+4,y+1,w-10,2,C.light);R(x+2,y+3,2,2,C.light);
     R(x+w-5,y+4,2,2,C.skin);R(x+5,y+7,5,1,C.crease);
   }
   // Thenar volume blends into the wrist. The opposed thumb lies diagonally
   // across the index pad, with one small nail plane at its distal end.
   P([[12,-16],[19,-10],[23,0],[20,12],[15,22],[8,27],[3,22],[3,13],[7,5],[9,0],[5,-3],[2,-8],[5,-13]],C.shadow);
   P([[12,-13],[17,-8],[20,0],[17,11],[13,20],[8,23],[6,20],[6,12],[11,3],[12,-1],[7,-5],[5,-8],[7,-11]],C.skin);
   P([[12,-11],[16,-7],[18,0],[15,6],[11,5],[13,0],[8,-5],[7,-8]],C.warm);
   P([[7,-10],[11,-10],[14,-6],[12,-3],[8,-5],[5,-8]],C.light);
   R(7,-9,3,2,C.shine);
   P([[15,7],[16,10],[12,19],[9,21],[8,17],[11,10]],C.warm);
   // Broad open bridge: no outlined cuff at the skin junction.
   P([[7,20],[17,18],[25,27],[24,38],[7,38],[3,29]],C.shadow);
   P([[9,22],[16,21],[22,28],[22,40],[8,40],[5,29]],C.skin);
   P([[13,24],[16,23],[20,29],[19,40],[13,40],[10,29]],C.warm);
   P([[7,29],[9,28],[11,38],[9,38]],C.shadow);
   return{canvas:a,ox,oy};
 }
 const sprites={};
 function draw(ctx,{time=0,bob=0,torch=true,clock=0,debug=false,silhouette=false,right='sword',left='torch'}={}){
   for(const item of [left,right]){
     const a=anchors(time,item,bob),w=a.wrist,r=a.root;
     const dx=r.x-w.x,dy=r.y-w.y,len=Math.hypot(dx,dy),nx=dy/len,ny=-dx/len;
     const corners=(near,far)=>[[w.x+nx*near,w.y+ny*near],[r.x+nx*far,r.y+ny*far],[r.x-nx*far,r.y-ny*far],[w.x-nx*near,w.y-ny*near]];
     polygon(ctx,corners(11,32),C.ink);
     polygon(ctx,corners(9,29),C.shadow);
     polygon(ctx,[[w.x+nx*7,w.y+ny*7],[r.x+nx*23,r.y+ny*23],[r.x-nx*12,r.y-ny*12],[w.x-nx*6,w.y-ny*6]],C.skin);
     polygon(ctx,[[w.x+nx*5,w.y+ny*5],[r.x+nx*18,r.y+ny*18],[r.x+nx*7,r.y+ny*7],[w.x,w.y]],C.warm);
     // Sleeve cuff follows the forearm, rather than an independently moved prop.
     const cuff={x:w.x+dx*.52,y:w.y+dy*.52};
     polygon(ctx,[[cuff.x+nx*23,cuff.y+ny*23],[r.x+nx*34,r.y+ny*34],[r.x-nx*34,r.y-ny*34],[cuff.x-nx*23,cuff.y-ny*23]],C.ink);
     polygon(ctx,[[cuff.x+nx*20,cuff.y+ny*20+3],[r.x+nx*31,r.y+ny*31],[r.x-nx*30,r.y-ny*30],[cuff.x-nx*20,cuff.y-ny*20+3]],C.cloth);
     polygon(ctx,[[cuff.x+nx*19,cuff.y+ny*19+4],[r.x+nx*27,r.y+ny*27],[r.x+nx*9,r.y+ny*9],[cuff.x+nx*4,cuff.y+ny*4+4]],C.clothMid);
     polygon(ctx,[[cuff.x+nx*20,cuff.y+ny*20],[cuff.x-nx*20,cuff.y-ny*20],[cuff.x-nx*20+dx*.055,cuff.y-ny*20+dy*.055],[cuff.x+nx*20+dx*.055,cuff.y+ny*20+dy*.055]],C.gold);
     ctx.save();ctx.translate(a.objectGrip.x,a.objectGrip.y);ctx.rotate(a.angle);ctx.scale(a.mirror,1);
     const s=sprites[item]||(sprites[item]=paintSprite(item));ctx.imageSmoothingEnabled=false;ctx.drawImage(s.canvas,-s.ox,-s.oy);
     if(item==='torch'&&torch){const flick=Math.round(Math.sin(clock*16)*3);
       polygon(ctx,[[-8,-80],[-13,-93],[-7,-110],[-4,-103],[2,-127-flick],[7,-111],[12,-97],[7,-80]],'#ba4c33');
       polygon(ctx,[[-6,-81],[-8,-94],[-3,-109],[0,-103],[3,-117+flick],[8,-96],[5,-82]],'#f39b45');
       polygon(ctx,[[-3,-82],[-4,-95],[1,-107],[5,-94],[3,-82]],'#ffe0a0');
     }
     ctx.restore();
     if(debug){ctx.save();ctx.lineWidth=.6;ctx.strokeStyle='#70c9c7';ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(w.x,w.y);ctx.lineTo(a.objectGrip.x,a.objectGrip.y);ctx.stroke();
       for(const [name,p,color] of [['grip',a.objectGrip,'#ffcc64'],['wrist',w,'#72ecb4'],['root',r,'#a397ff']]){ctx.strokeStyle=color;ctx.strokeRect(p.x-2,p.y-2,4,4);ctx.fillStyle=color;ctx.font='6px monospace';ctx.fillText(name, p.x+5,Math.min(263,p.y-4));}ctx.restore();}
   }
   if(silhouette){ctx.save();ctx.globalCompositeOperation='source-in';ctx.fillStyle='#e1d6be';ctx.fillRect(0,0,480,270);ctx.restore();}
 }
 return{spec,pose,anchors,draw,registerEquipment};
});
