const A=require('node:assert/strict');
const {createGitHubStorage}=require('./repo-sync.cjs');
(async()=>{
const expectedRepo='matseddens/journaldemati',sha='a'.repeat(40),newsha='b'.repeat(40),commit='c'.repeat(40);
const lib={version:1,shelves:[{name:'Trabajo',books:[]}]};
const checked={id:1507616479,private:true,full_name:expectedRepo,permissions:{push:true},default_branch:'main'};
const reply=(data,status=200)=>Response.json(data,{status});
let calls=[],privateOK=true,write=200;
const f=async(url,req)=>{
 calls.push([url,req]);
 if(url.endsWith('/journaldemati'))return reply({...checked,private:privateOK});
 if(url.endsWith('/git/trees/main'))return reply({tree:[{path:'biblioteca.json',type:'blob',sha}]});
 if(url.endsWith('/git/blobs/'+sha))return new Response(JSON.stringify(lib));
 if(url.endsWith('/contents/biblioteca.json'))return write===200?reply({content:{sha:newsha},commit:{sha:commit}}):reply({},write);
 throw Error('URL fuera del contrato');
};
const p=createGitHubStorage({fetchImpl:f,token:'ug-fixture'});
const data=await p.read();A.deepEqual(data.library,lib);A.equal(data.sha,sha);
const w=await p.write(data.library,sha);A.equal(w.sha,newsha);
const req=calls.find(c=>c[1].method==='PUT')[1];const body=JSON.parse(req.body);
A.deepEqual(JSON.parse(Buffer.from(body.content,'base64').toString('utf8')),lib);
A.equal(body.sha,sha);A.equal(req.credentials,'omit');A.equal(req.redirect,'error');
A(await p.write(lib,'old').then(()=>false,()=>true));
write=409;await A.rejects(p.write(lib,sha),e=>e.code==='conflict');
privateOK=false;calls=[];await A.rejects(p.read(),e=>e.code==='repo_scope');A.equal(calls.length,1);
console.log('PASS: lectura GitHub privada, escritura con SHA, rechazo de conflictos y de repos públicos.');
})().catch(e=>{console.error(e);process.exit(1)});
