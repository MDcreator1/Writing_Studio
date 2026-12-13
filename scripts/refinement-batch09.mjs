import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { PGlite } from '../server/node_modules/@electric-sql/pglite/dist/index.js';
import { migrate } from '../server/src/db.js';
import { storage } from '../server/src/storage.js';
import { createApi, tokenDigest } from '../server/src/http.js';
const root=resolve(import.meta.dirname,'..'),snapshot=[],sources={};
for(const path of ['assets/shared/js/06a-project-storage-foundation.js','assets/pages/project-details/js/00c-details-facts-graphs.js','assets/pages/project-details/js/00d-details-tabs-browsers.js','project-details.html','server/src/storage.js','server/src/http.js']){const value=await readFile(resolve(root,path),'utf8');sources[path.split('/').at(-1)]=value;snapshot.push({path,sha256:createHash('sha256').update(value).digest('hex')});}
function extract(name,start,end){const value=sources[name],a=value.indexOf(start),b=value.indexOf(end,a+start.length);assert(a>=0&&b>a,'Source boundaries changed');return value.slice(a,b);}
const probes=[];
// In-memory filesystem. Execute actual details -> manifest writer functions.
for(const inputFacts of [[{id:'fact',text:'new fact',pinned:true}],[]]){
  const disk=new Map([['Story_Facts.json',JSON.stringify({facts:[{id:'fact',text:'old fact',pinned:false}]})]]),browser=new Map(),before=disk.get('Story_Facts.json');
  const ctx=vm.createContext({window:{},projectDirectoryHandle:{},projectManifest:{title:'Fixture',chapters:[],parts:[]},storyFacts:inputFacts,FACTS_STORAGE_KEY:'facts',PROJECT_MANIFEST_KEY:'manifest',PROJECT_MANIFEST_FILE:'Chapters_info.json',localStorage:{setItem:(k,v)=>browser.set(k,v)},normalizeStoryFacts:v=>v,normalizeProjectManifest:v=>v,projectDetailsEditManifest:()=>({title:'Fixture',chapters:[],parts:[]}),getProjectFileHandle:async path=>({path}),writeFileText:async(handle,text)=>disk.set(handle.path,text),readFileText:async handle=>disk.get(handle.path),cacheProjectManifest(){}});
  vm.runInContext(extract('06a-project-storage-foundation.js','function projectManifestForStorage(','function cacheProjectManifest('),ctx);
  vm.runInContext(extract('06a-project-storage-foundation.js','async function writeProjectManifest(','function isNewsProjectType('),ctx);
  vm.runInContext(extract('00d-details-tabs-browsers.js','async function projectDetailsPersistEditedManifest(','async function saveProjectDetailsFromPanel('),ctx);
  vm.runInContext(extract('00c-details-facts-graphs.js','async function projectDetailsPersistFacts(','function projectDetailsToggleFactPin('),ctx);
  await ctx.projectDetailsPersistFacts();
  assert.equal(disk.get('Story_Facts.json'),before);assert(!('facts' in JSON.parse(disk.get('Chapters_info.json'))));
  probes.push({name:'details facts save then reload dedicated file',input:inputFacts.length?'edit/pin':'empty/delete-all',saveResolved:true,browserFacts:JSON.parse(browser.get('facts')),reloadedFacts:JSON.parse(disk.get('Story_Facts.json')).facts,manifestHasFacts:false});
}
// Actual reader/writer pair, with transient first read failure and successful writes.
for(const failure of ['SyntaxError','NotAllowedError']){
  const old=JSON.stringify({drafts:[{id:'original',title:'Original',contentPath:'Drafts/original.txt'}]}),disk=new Map([['Story_Drafts.json',old],['Drafts/original.txt','original text']]);let first=true;
  const ctx=vm.createContext({window:{},projectDirectoryHandle:{},chapterDrafts:[],PROJECT_DRAFTS_FILE:'Story_Drafts.json',DRAFTS_STORAGE_KEY:'drafts',localStorage:{setItem(){}},normalizeDrafts:v=>v,draftsForStorage:()=>[],getProjectFileHandle:async path=>({path}),readFileText:async handle=>{if(first){first=false;throw Object.assign(Error('Fixture failure'),{name:failure});}return disk.get(handle.path);},writeFileText:async(handle,value)=>disk.set(handle.path,value)});
  vm.runInContext(extract('06a-project-storage-foundation.js','async function readDraftsDataFromProject(','async function readTrashDraftsDataFromProject('),ctx);
  await ctx.readDraftsDataFromProject();assert.notEqual(disk.get('Story_Drafts.json'),old);assert.equal(disk.get('Drafts/original.txt'),'original text');
  probes.push({name:'metadata read failure with writable backing fixture',failure,metadataBefore:JSON.parse(old),metadataAfter:JSON.parse(disk.get('Story_Drafts.json')),bodyPreserved:true,readerResolved:true});
}
// Real SQL engine in memory plus real HTTP routes, ephemeral loopback listener.
assert(!process.env.LEKHAK_TEST_DATABASE_URL,'Do not run with a live test database configured');
const pg=new PGlite(),client={query:(sql,params)=>!params&&sql.includes(';')?pg.exec(sql):pg.query(sql,params)},database={withClient:fn=>fn(client)};let server;
try{
  await migrate(database);const owner=randomUUID(),outsider=randomUUID(),project=randomUUID(),service=storage(database);
  await service.createProject(owner,{id:project,title:'Original',type:'novel',language:'hi'});
  server=createApi({database,instanceId:randomUUID(),tokens:new Map([[tokenDigest('owner-fixture'),owner],[tokenDigest('outsider-fixture'),outsider]])});
  await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});
  const base=`http://127.0.0.1:${server.address().port}/api/v1`;
  const call=async(path,token='owner-fixture',body)=>{const response=await fetch(base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,body:await response.json()};};
  const beforeBlock=await call(`/projects/${project}/manifest`);assert.equal(beforeBlock.status,200);
  const beforeOutsider=await call(`/projects/${project}/manifest`,'outsider-fixture');assert.equal(beforeOutsider.status,403);
  await client.query('UPDATE projects SET admin_blocked=true WHERE id=$1',[project]);
  const list=await call('/projects'),manifest=await call(`/projects/${project}/manifest`),denied=await call(`/projects/${project}/manifest`,'outsider-fixture');
  const write=await call(`/projects/${project}/operations`,'owner-fixture',{protocolVersion:1,operationId:randomUUID(),operations:[{type:'project.update',baseRevision:0,title:'Changed while blocked'}]});
  const stored=(await client.query('SELECT title,admin_blocked FROM projects WHERE id=$1',[project])).rows[0];
  assert.equal(manifest.status,404);assert.equal(denied.status,404);assert.equal(write.status,404);assert.equal(stored.title,'Original');assert.deepEqual(list.body.projects,[]);
  probes.push({name:'blocked project real HTTP/in-memory PostgreSQL semantics',beforeBlockOwnerStatus:beforeBlock.status,beforeBlockOutsiderStatus:beforeOutsider.status,listStatus:list.status,listBody:list.body,ownerManifestStatus:manifest.status,outsiderManifestStatus:denied.status,ownerWriteStatus:write.status,stored});
}finally{if(server)await new Promise(yes=>server.close(yes));await pg.close();}
await writeFile(resolve(root,'docs/refinement/BATCH_09_EVIDENCE.json'),JSON.stringify({generatedAt:new Date().toISOString(),isolation:'Fake disk/browser state; disposable in-memory PGlite and ephemeral localhost API; no persistent project, cloud account or live DB touched',snapshot,probes},null,2)+'\n');console.log(JSON.stringify({checks:probes.length,probes:probes.map(p=>({name:p.name,input:p.input,failure:p.failure,ownerManifestStatus:p.ownerManifestStatus,ownerWriteStatus:p.ownerWriteStatus}))}));
