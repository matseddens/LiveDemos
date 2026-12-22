const CJGitHub=(()=>{
const repository='matseddens/journaldemati', identity=1507616479, branch='main', file='biblioteca.json';
const endpoint='https://api.github.com/repos/'+repository;
const gitHash=/^[0-9a-f]{40}$/;
const err=(code,message)=>Object.assign(new Error(message),{code});
const shape=x=>x?.version===1&&Array.isArray(x?.shelves);
function toBase64(bytes){
 let out='';
 // Chunk size divisible by three, so concatenation has padding only at the end.
 for(let i=0;i<bytes.length;i+=24576)out+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
 return out;
}
function createGitHubStorage({token,fetchImpl=fetch}={}){
 if(typeof token!=='string'||!token.length||/\s/.test(token))throw err('auth','La sesión de GitHub no está disponible.');
 async function request(path,{method='GET',raw=false,body}={}){
   let r;
   try{r=await fetchImpl(endpoint+path,{method,credentials:'omit',redirect:'error',cache:'no-store',
    headers:{Authorization:'Bearer '+token,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json',
    'X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});}
   catch{throw err('network','No se pudo contactar con GitHub. La copia local no cambia.')}
   if(r.status===401||r.status===403)throw err('auth','GitHub no autorizó esta operación.');
   if(r.status===409||r.status===422)throw err('conflict','GitHub rechazó guardar sobre la versión indicada. Releé el remoto sin descartar la copia local.');
   if(!r.ok)throw err('github','GitHub no confirmó la operación (HTTP '+r.status+').');
   return r;
 }
 async function check(write=false){
   const d=await (await request('')).json();
   if(d.id!==identity||d.full_name!==repository||d.private!==true||d.default_branch!==branch)throw err('repo_scope','El repositorio privado esperado no coincide.');
   if(write&&d.permissions?.push!==true)throw err('auth','No hay permiso de escritura en la biblioteca.');
 }
 async function read(){
   await check();
   const t=await (await request('/git/trees/'+branch)).json();
   const sha=t.tree?.find(x=>x.path===file&&x.type==='blob')?.sha;
   if(!gitHash.test(sha??''))throw err('missing','No encontré la biblioteca en la rama esperada.');
   const object=await (await request('/git/blobs/'+sha,{raw:true})).json();
   if(!shape(object))throw err('data','El contenido remoto no es una biblioteca compatible.');
   return {library:object,sha};
 }
 async function write(library,expectedSha){
   if(!gitHash.test(expectedSha??''))throw err('conflict','Hace falta una revisión previa del repositorio.');
   if(!shape(library))throw err('data','La biblioteca no es compatible.');
   const data=new TextEncoder().encode(JSON.stringify(library));
   if(data.length>48*1024*1024)throw err('limit','La biblioteca es demasiado grande para este almacenamiento de prueba.');
   await check(true);
   const a=await (await request('/contents/'+file,{method:'PUT',body:{branch,message:'Guardar biblioteca de Cozy Journal',content:toBase64(data),sha:expectedSha}})).json();
   if(!gitHash.test(a.content?.sha??'')||!gitHash.test(a.commit?.sha??''))throw err('unverified','GitHub no confirmó la versión guardada.');
   return {sha:a.content.sha,commit:a.commit.sha};
 }
 return {read,write};
}
return {createGitHubStorage};
})();if(typeof module!=='undefined')module.exports=CJGitHub;
