/* Native pixel clusters, deterministic organic silhouettes; no image assets. */
(function(root){
 'use strict';
 function treeSprite(seed=1){
  const canvas=document.createElement('canvas');canvas.width=144;canvas.height=192;const g=canvas.getContext('2d');
  const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7+seed*53.3)*43758.5453;return v-Math.floor(v);};
  function poly(points,color){g.fillStyle=color;const low=Math.floor(Math.min(...points.map(p=>p[1]))),high=Math.ceil(Math.max(...points.map(p=>p[1])));for(let y=low;y<high;y++){const cuts=[];for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[j],b=points[i];if((a[1]<=y+.5&&b[1]>y+.5)||(b[1]<=y+.5&&a[1]>y+.5))cuts.push(a[0]+(y+.5-a[1])*(b[0]-a[0])/(b[1]-a[1]));}cuts.sort((a,b)=>a-b);for(let i=0;i<cuts.length;i+=2)g.fillRect(Math.round(cuts[i]),y,Math.max(1,Math.round(cuts[i+1])-Math.round(cuts[i])),1);}}
  const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  // Grounded roots, taper and forks, with the same masses in shade and light.
  poly([[31,187],[43,182],[89,181],[106,186],[97,190],[41,190]],'#27392c');
  poly([[44,185],[54,169],[57,147],[54,127],[59,109],[66,88],[75,81],[82,84],[80,103],[73,125],[77,148],[78,170],[94,186],[80,185],[66,175],[55,186],[36,188]],'#2d292b');
  poly([[50,182],[60,165],[61,147],[59,128],[65,108],[70,88],[77,86],[75,105],[69,127],[73,150],[74,170],[85,182],[72,178],[65,170],[57,181]],'#70513c');
  poly([[54,178],[63,165],[65,145],[62,129],[67,110],[73,90],[73,108],[66,128],[69,147],[67,167],[60,176]],'#a17a50');
  poly([[67,174],[70,160],[68,142],[71,150],[72,171],[80,181]],'#463b33');
  poly([[62,137],[51,123],[42,113],[36,94],[26,86],[29,80],[42,88],[49,106],[60,116],[66,121]],'#2d292b');
  poly([[62,130],[54,119],[47,110],[41,94],[31,85],[40,90],[52,107],[64,120]],'#876343');
  poly([[70,123],[79,102],[95,89],[99,71],[107,66],[108,72],[104,95],[91,107],[76,133]],'#2d292b');
  poly([[74,121],[84,103],[99,90],[103,72],[104,91],[88,106],[77,125]],'#9e764b');
  // Bark follows the taper; short broken ribbons rather than random grain.
  for(const [x,y,w,h] of [[62,151,2,12],[64,133,2,8],[68,111,2,8],[61,166,2,7],[71,152,2,6],[72,95,2,7]]){R(x,y,w,h,'#473a33');R(x-2,y+2,1,h-3,'#c29962');}
  poly([[69,140],[73,135],[75,140],[72,146],[68,145]],'#382e2d');R(71,139,2,4,'#b68a58');
  function crown(cx,cy,rx,ry,level,index){
   const outline=[];for(let i=0;i<20;i++){const a=i*Math.PI/10,r=.88+hash(i,index)*.18;outline.push([Math.round(cx+Math.cos(a)*rx*r),Math.round(cy+Math.sin(a)*ry*r)]);}
   poly(outline,'#19372c');const inner=outline.map(([x,y])=>[cx+(x-cx)*.91,cy+(y-cy)*.89-1]);poly(inner,level?'#376344':'#284e38');
   poly([[cx-rx*.55,cy-ry*.3],[cx-rx*.3,cy-ry*.72],[cx+rx*.05,cy-ry*.8],[cx+rx*.4,cy-ry*.46],[cx+rx*.54,cy-ry*.05],[cx+rx*.2,cy+ry*.12],[cx-rx*.1,cy],[cx-rx*.33,cy+ry*.2],[cx-rx*.64,cy-ry*.02]],level?'#537d4c':'#3c6843');
   const colors=level?['#6b9257','#799c61','#486e43','#31583b']:['#426e45','#537e4c','#234b35','#315b3b'];
   for(let y=Math.ceil(cy-ry*.65);y<cy+ry*.65;y+=4)for(let x=Math.ceil(cx-rx*.72);x<cx+rx*.72;x+=5){const u=(x-cx)/rx,v=(y-cy)/ry,n=hash(x+index*9,y);if(u*u+v*v>.64||n<.38)continue;const col=colors[v<-.05?Math.floor(n*2):2+Math.floor(n*2)];R(x,y,n>.8?5:3,2,col);if(n>.65)R(x+1,y+2,2,1,col);}
   // Sparse notches and leaf tips break the outside edge at a useful scale.
   for(let i=2;i<outline.length;i+=3){const [x,y]=outline[i];R(x-1,y-1,3,2,cy>y?'#537d4c':'#254a35');}
  }
  // Back crown, side masses and the front crown overlap asymmetrically.
  [[78,35,29,28,0],[45,39,27,25,0],[106,48,25,28,0],[119,73,23,24,0],[31,85,27,24,0],[92,91,31,24,0],[17,66,16,22,0],[33,62,28,27,1],[66,57,33,33,1],[100,67,29,27,1],[60,86,29,23,1],[80,30,23,23,1]].forEach((c,i)=>crown(...c,i));
  return canvas;
 }
 root.Scenery013={treeSprite};
})(globalThis);
