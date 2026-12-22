/* Offline Crossword Studio exporters. No network, fonts, or runtime dependencies. */
(function (root) {
  'use strict';
  var NS='http://www.w3.org/2000/svg';
  function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c];});}
  function style(p){
    var s=(p&&p.preferences&&p.preferences.style)||{}, cell=+s.cell||42;
    return {cell:cell,blocked:s.blocked||'#263238',text:s.text||'#17202a',background:s.background||'#fff',border:s.border||'#17202a',borderWidth:Number.isFinite(+s.borderWidth)&&s.borderWidth!=null?Math.max(0,Math.min(20,+s.borderWidth)):1,font:s.fontFamily||s.font||'Arial',fontSize:+s.fontSize||Math.round(cell*.52),color:s.color||s.text||'#17202a'};
  }
  function sections(p, es, o){
    var en=o.language==='en';
    return ['A','D'].map(function(dir,i){
      return {heading:en?['Across','Down'][i]:['Horizontales','Verticales'][i],items:es.filter(function(e){return e.dir===dir;}).sort(function(a,b){return a.number-b.number;}).map(function(e){return e.number+'. '+((p.clues&&p.clues[e.id])||e.clue||'');})};
    });
  }
  // Conservative wrapping works offline for standard proportional and monospace fonts.
  function wrap(text,width,size){
    var max=Math.max(1,Math.floor(width/(size*.8))), lines=[], line='';
    String(text).replace(/\s+/g,' ').trim().split(' ').forEach(function(word){
      if(line&&line.length+1+word.length>max){lines.push(line);line='';}
      while(word.length>max){lines.push(word.slice(0,max));word=word.slice(max);}
      if(word)line+=(line?' ':'')+word;
    });
    if(line||!lines.length)lines.push(line);
    return lines;
  }
  function entries(p){if(Array.isArray(p.derived))return p.derived;var out=[],n=0,w=p.width,h=p.height,c=p.cells||[];for(var y=0;y<h;y++)for(var x=0;x<w;x++){if(c[y][x]===null)continue;var a=x===0||c[y][x-1]===null,d=y===0||c[y-1][x]===null;if((a&&x+1<w&&c[y][x+1]!==null)||(d&&y+1<h&&c[y+1][x]!==null))n++;if(a&&x+1<w&&c[y][x+1]!==null){var t='',xx=x;while(xx<w&&c[y][xx]!==null)t+=c[y][xx]||'',xx++;out.push({id:'A'+y+'-'+x,dir:'A',number:n,row:y,col:x,text:t});}if(d&&y+1<h&&c[y+1][x]!==null){var u='',yy=y;while(yy<h&&c[yy][x]!==null)u+=c[yy][x]||'',yy++;out.push({id:'D'+y+'-'+x,dir:'D',number:n,row:y,col:x,text:u});}}return out;}
  function mode(o){return (o&&o.type)||'solution';}
  function svg(p,o){
    o=o||{};
    var s=style(p),w=p.width*s.cell,h=p.height*s.cell,type=mode(o),show=type==='solution'||type==='both',c=p.cells||[],es=entries(p),nums={};
    es.forEach(function(e){nums[e.row+','+e.col]=e.number;});
    var title=o.title===false?'':(o.title||p.title||'Crossword'), pad=title?Math.max(28,s.cell*.8):0,
        clues=o.clues!==false, margin=Math.max(1,s.borderWidth/2), W=Math.max(w+2*margin,clues?480:0),
        gridX=(W-w)/2,gridY=pad+margin, gap=20, colW=(W-2*margin-gap)/2,
        clueSize=13,lineH=18, clueTop=gridY+h+margin+26;
    var groups=clues?sections(p,es,o).map(function(group){return {heading:group.heading,items:group.items.map(function(e){return wrap(e,colW,clueSize);})};}):[];
    var H=gridY+h+margin+(clues?26+24+Math.max.apply(null,groups.map(function(g){return g.items.reduce(function(n,ls){return n+ls.length*lineH+4;},0); }))+8:0);
    var q=['<svg xmlns="'+NS+'" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img">'];
    function txt(x,y,value,size,center,bold,color){q.push('<text x="'+x+'" y="'+y+'" font-family="'+esc(s.font)+'" font-size="'+size+'" fill="'+esc(color||s.text)+'"'+(center?' text-anchor="middle"':'')+(bold?' font-weight="700"':'')+'>'+esc(value)+'</text>');}
    if(title)txt(W/2,s.cell*.58,title,Math.max(16,s.cell*.48),true,true);
    for(var y=0;y<p.height;y++)for(var x=0;x<p.width;x++){
      var v=c[y]&&c[y][x],X=gridX+x*s.cell,Y=gridY+y*s.cell;
      if(v===null&&p.mode!=='classic')continue;
      q.push('<rect x="'+X+'" y="'+Y+'" width="'+s.cell+'" height="'+s.cell+'" fill="'+esc(v===null?s.blocked:s.background)+'" stroke="'+esc(s.border)+'" stroke-width="'+s.borderWidth+'"/>');
    }
    for(var y=0;y<p.height;y++)for(var x=0;x<p.width;x++){
      var v=c[y]&&c[y][x],X=gridX+x*s.cell,Y=gridY+y*s.cell;
      if(v===null)continue;
      if(nums[y+','+x])txt(X+Math.max(3,s.borderWidth/2+1),Y+Math.max(12,s.borderWidth/2+9),nums[y+','+x],Math.max(8,s.cell*.22));
      if(show&&v)txt(X+s.cell/2,Y+s.cell*.5+s.fontSize*.34,v,s.fontSize,true,false,s.color);
    }
    groups.forEach(function(g,i){
      var tx=margin+i*(colW+gap),ty=clueTop;
      txt(tx,ty,g.heading,16,false,true);ty+=24;
      g.items.forEach(function(ls){ls.forEach(function(line){txt(tx,ty,line,clueSize);ty+=lineH;});ty+=4;});
    });
    q.push('</svg>');return q.join('');
  }
  function pngPhys(blob,dpi){return blob.arrayBuffer().then(function(ab){var a=new Uint8Array(ab),ppm=Math.round(dpi/0.0254),out=[],p=8;function u32(n){return [(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];}function crc32(v){var c=0xffffffff;for(var i=0;i<v.length;i++){c^=v[i];for(var j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}function chunk(type,data){var t=new Uint8Array(type.length+data.length);for(var i=0;i<type.length;i++)t[i]=type.charCodeAt(i);t.set(data,type.length);return new Uint8Array(u32(data.length).concat(Array.from(t),u32(crc32(t))));}out.push(a.slice(0,8));var inserted=false;while(p+12<=a.length){var n=((a[p]<<24)>>>0)|(a[p+1]<<16)|(a[p+2]<<8)|a[p+3],end=p+12+n;if(end>a.length)break;var type=String.fromCharCode(a[p+4],a[p+5],a[p+6],a[p+7]);if(type==='pHYs'){p=end;continue;}out.push(a.slice(p,end));p=end;if(type==='IHDR'&&!inserted){var d=new Uint8Array(9);d.set(u32(ppm),0);d.set(u32(ppm),4);d[8]=1;out.push(chunk('pHYs',d));inserted=true;}}if(p<a.length)out.push(a.slice(p));return new Blob(out,{type:'image/png'});});}
  function png(p,o){o=o||{};var dpi=+o.dpi||300,xml=svg(p,o),scale=dpi/96;return new Promise(function(resolve,reject){var canvas=document.createElement('canvas'),im=new Image();im.onload=function(){canvas.width=Math.ceil(im.width*scale);canvas.height=Math.ceil(im.height*scale);var c=canvas.getContext('2d',{alpha:true});c.drawImage(im,0,0,canvas.width,canvas.height);canvas.toBlob(function(b){if(!b)return reject(Error('PNG encoding unavailable'));pngPhys(b,dpi).then(resolve,reject);},'image/png');};im.onerror=reject;im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);});}
  function pdf(p,o){
    o=o||{};
    var s=style(p),pageW=595,pageH=842,margin=36,c=p.cells||[],es=entries(p),nums={},clues=o.clues!==false;
    var font=/courier|mono/i.test(s.font)?'Courier':/times|georgia|serif/i.test(s.font)&&!/sans/i.test(s.font)?'Times-Roman':'Helvetica';
    var boldFont=font==='Times-Roman'?'Times-Bold':font+'-Bold';
    var scale=Math.min(520/(p.width*s.cell+s.borderWidth), (clues?485:730)/(p.height*s.cell+s.borderWidth));
    var ox=(pageW-p.width*s.cell*scale)/2, top=pageH-76, oy=top-p.height*s.cell*scale;
    es.forEach(function(e){nums[e.row+','+e.col]=e.number;});
    function rgb(hex){
      var str=String(hex).replace('#','');if(str.length===3)str=str.replace(/./g,function(ch){return ch+ch;});
      var n=parseInt(str.slice(0,6),16);if(!Number.isFinite(n))n=0;
      return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255].map(function(x){return x.toFixed(3);}).join(' ');
    }
    // WinAnsi octal escapes keep the PDF byte offsets correct and preserve Spanish accents.
    function literal(value){
      var extras={'€':128,'‘':145,'’':146,'“':147,'”':148,'–':150,'—':151,'…':133};
      return Array.from(String(value)).map(function(ch){var n=ch.charCodeAt(0);if(extras[ch])n=extras[ch];if(n>255)n=63;if(n<32||n>=127)return '\\'+n.toString(8).padStart(3,'0');return ch==='('||ch===')'||ch==='\\'?'\\'+ch:ch;}).join('');
    }
    function txt(x,y,value,size,bold,color){return rgb(color||s.text)+' rg BT /'+(bold?'F2':'F1')+' '+size+' Tf '+x+' '+y+' Td ('+literal(value)+') Tj ET ';}
    function makePages(show){
      var pages=[],z='',title=o.title===false?'':(o.title||p.title||'Crossword');
      if(title)z+=txt(margin,pageH-39,title,18,true);
      z+=txt(margin,pageH-57,o.language==='en'?(show?'Solution':'Activity'):(show?'Solución':'Actividad'),10,false);
      for(var y=0;y<p.height;y++)for(var x=0;x<p.width;x++){
        var v=c[y]&&c[y][x],X=ox+x*s.cell*scale,Y=oy+(p.height-y-1)*s.cell*scale,W=s.cell*scale;
        if(v===null&&p.mode!=='classic')continue;
        z+=rgb(v===null?s.blocked:s.background)+' rg '+X+' '+Y+' '+W+' '+W+' re f ';
        if(s.borderWidth>0)z+=rgb(s.border)+' RG '+(s.borderWidth*scale)+' w '+X+' '+Y+' '+W+' '+W+' re S ';
      }
      for(var y=0;y<p.height;y++)for(var x=0;x<p.width;x++){
        var v=c[y]&&c[y][x],X=ox+x*s.cell*scale,Y=oy+(p.height-y-1)*s.cell*scale,W=s.cell*scale;
        if(v===null)continue;
        var numSize=s.cell*.22*scale,letterSize=s.fontSize*scale;
        if(nums[y+','+x])z+=txt(X+Math.max(2,s.borderWidth*scale/2),Y+W-numSize-2,nums[y+','+x],numSize,false);
        if(show&&v)z+=txt(X+W/2-letterSize*.31,Y+W/2-letterSize*.32,v,letterSize,false,s.color);
      }
      var cursor=oy-s.borderWidth*scale/2-25;
      function nextPage(){pages.push(z);z=title?txt(margin,pageH-39,title,18,true):'';cursor=pageH-70;}
      if(clues)sections(p,es,o).forEach(function(group){
        if(cursor<margin+45)nextPage();
        z+=txt(margin,cursor,group.heading,14,true);cursor-=21;
        group.items.forEach(function(item){
          wrap(item,pageW-2*margin,11).forEach(function(line){
            if(cursor<margin+12){nextPage();z+=txt(margin,cursor,group.heading,14,true);cursor-=21;}
            z+=txt(margin,cursor,line,11,false);cursor-=15;
          });cursor-=3;
        });cursor-=9;
      });
      pages.push(z);return pages;
    }
    var streams=mode(o)==='both'?makePages(false).concat(makePages(true)):makePages(mode(o)==='solution'),objs=[],kids=[];
    objs.push('<< /Type /Catalog /Pages 2 0 R >>','');
    var pageStart=3,contentStart=pageStart+streams.length,fontStart=contentStart+streams.length;
    for(var i=0;i<streams.length;i++){
      kids.push((pageStart+i)+' 0 R');
      objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pageW+' '+pageH+'] /Resources << /Font << /F1 '+fontStart+' 0 R /F2 '+(fontStart+1)+' 0 R >> >> /Contents '+(contentStart+i)+' 0 R >>');
    }
    streams.forEach(function(stream){objs.push('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');});
    [font,boldFont].forEach(function(f){objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>');});
    objs[1]='<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+streams.length+' >>';
    var out='%PDF-1.4\n',offs=[0];objs.forEach(function(x,k){offs[k+1]=out.length;out+=(k+1)+' 0 obj\n'+x+'\nendobj\n';});
    var xref=out.length;out+='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n';
    for(var q=1;q<=objs.length;q++)out+=(String(offs[q]).padStart(10,'0'))+' 00000 n \n';
    out+='trailer\n<< /Size '+(objs.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
    return new Blob([out],{type:'application/pdf'});
  }
  root.CrosswordExport={svg:svg,png:png,pdf:pdf};
})(typeof window!=='undefined'?window:self);

