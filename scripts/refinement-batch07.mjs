import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import vm from 'node:vm';
import { authorize } from '../server/src/storage.js';
const root=resolve(import.meta.dirname,'..'),snapshot=[];
const paths=['assets/shared/js/06l-remote-adapter.js','assets/shared/js/06m-database-profiles.js','assets/shared/js/06o-database-editor.js','assets/shared/js/06q-folder-sync.js','assets/shared/js/06v-linked-review.js','server/src/storage.js','server/src/staging.js','server/src/project-sessions.js','server/src/http.js','server/src/cloud-administration.js'];
const sources={};for(const path of paths){const source=await readFile(resolve(root,path),'utf8');sources[path.split('/').at(-1)]=source;snapshot.push({path,sha256:createHash('sha256').update(source).digest('hex')});}
const probes=[];let query;
await authorize({query:async sql=>{query=sql;return {rows:[{}]};}},randomUUID(),randomUUID());
probes.push({name:'shared project authorization predicate',checksBlockedFlag:query.includes('admin_blocked'),checksDeletedFlag:query.includes('deletedAt'),checksOwner:query.includes('owner_id')});
const win={fetch:async()=>{},localStorage:{getItem:()=> '[null]'}};
vm.runInNewContext(sources['06m-database-profiles.js'],{window:win,console});
try{win.LmDatabaseProfiles.list();probes.push({name:'profile list containing null',threw:false});}catch(error){probes.push({name:'profile list containing null',threw:true,message:error.message});}
const remote={fetch:async()=>{}};
vm.runInNewContext(sources['06l-remote-adapter.js'],{window:remote,URL,URLSearchParams,AbortController,setTimeout,clearTimeout,TextEncoder});
const adapter=remote.LmRemoteAdapter.create({baseUrl:'https://fixture',token:'fixture',fetchImpl:async()=>({ok:false,status:403,json:async()=>null})});
try{await adapter.request('/me');}catch(error){probes.push({name:'remote error response JSON null',code:error.code,status:error.status,message:error.message});}
await writeFile(resolve(root,'docs/refinement/BATCH_07_EVIDENCE.json'),JSON.stringify({generatedAt:new Date().toISOString(),isolation:'Mock SQL predicates, VM profile and fake fetch; no real database/network/files changed',snapshot,probes},null,2)+'\n');console.log(JSON.stringify(probes));
