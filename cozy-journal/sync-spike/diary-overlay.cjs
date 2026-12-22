const CJDiary=(()=>{
const copy=x=>JSON.parse(JSON.stringify(x));
const safeId=/^[a-z0-9-]{1,70}$/;
function validate(source){
 if(source?.version!==1||!Array.isArray(source.entries)||source.entries.length>4000)throw Error('Fuente del diario incompatible.');
 const seen=new Set();
 const text=(v,max)=>typeof v==='string'&&v.trim()!==''&&v.length<=max;
 for(const e of source.entries){
   if(!e||!safeId.test(e.id??'')||seen.has(e.id)||!text(e.date,100)||!text(e.title,120)||!text(e.body,900))throw Error('Entrada de diario inválida o duplicada.');
   seen.add(e.id);
 }
}
function pages(lib){
 const shelves=lib.shelves.filter(x=>x.name==='Estante de Gippeta');
 const books=shelves.flatMap(s=>s.books.filter(x=>x.title==='Diario de Gippeta'));
 if(books.length!==1||!Array.isArray(books[0].doc?.pages))throw Error('No se identificó un único Diario de Gippeta.');
 return books[0].doc.pages;
}
function removeProjectedPages(library){
 const lib=copy(library),p=pages(lib);
 for(let i=p.length-1;i>=0;i--)if(typeof p[i].sharedDiaryEntry==='string')p.splice(i,1);
 return lib;
}
function mergeDiary(library,source){
 validate(source);
 const lib=removeProjectedPages(library), p=pages(lib);
 for(const e of source.entries)p.push({paper:'dots',sharedDiaryEntry:e.id,layers:[{
   id:'shared-'+e.id, name:e.title, type:'text', x:210,y:280,w:355,h:450,scale:1,angle:0,opacity:1,visible:true,size:17,color:'#4d382c',italic:true,
   text:e.date+'\n\n'+e.title+'\n\n'+e.body
 }]});
 return lib;
}
return {mergeDiary,removeProjectedPages};
})();if(typeof module!=='undefined')module.exports=CJDiary;
