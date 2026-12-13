'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/shared/js/06a-project-storage-foundation.js'), 'utf8');
const names = ['getProjectFileHandle', 'getProjectDirectoryHandle', 'removeProjectFileIfExists', 'readFileText', 'writeFileText'];
const functions = names.map(name => source.match(new RegExp(`async function ${name}\\([^]*?\\n\\}`))[0]).join('\n');
const split = source.match(/function splitProjectPath\([^]*?\n\}/)[0];
fs.mkdirSync(path.join(root, 'tmp'), { recursive: true });
fs.writeFileSync(path.join(root, 'tmp/storage-browser-test.html'), `<!doctype html><meta charset="utf-8"><pre id="result">RUNNING</pre>
<script src="/assets/shared/js/06e-storage-contracts.js"></script>
<script src="/assets/shared/js/06f-local-folder-adapter.js"></script>
<script src="/assets/shared/js/06g-project-repository.js"></script>
<script src="/assets/shared/js/06h-paragraph-model.js"></script>
<script src="/assets/shared/js/06i-working-store.js"></script>
<script src="/assets/shared/js/06j-editor-working-copy.js"></script>
<script src="/assets/shared/js/06k-sync-identity.js"></script>
<script>
let projectDirectoryHandle;
${split}
${functions}
(async()=>{
 const results=[];
 const identity={scopeId:'test-account-profile',projectId:'p1',documentId:'d1'};
 const databaseName='milestone3-test-'+crypto.randomUUID();
 let store=await LmWorkingStore.open(databaseName);
 const paragraphs=LmParagraphModel.fromText('क्‍ष 👩‍💻\\r\\n\\r\\nअंत\\n');
 const operation={...identity,operationId:'op1',baseVersion:0,paragraphs};
 const legacyName='milestone3-upgrade-'+crypto.randomUUID();
 const legacyDb=await new Promise((resolve,reject)=>{
   const request=indexedDB.open(legacyName,1);
   request.onupgradeneeded=()=>{
     request.result.createObjectStore('documents',{keyPath:['scopeId','projectId','documentId']});
     request.result.createObjectStore('outbox',{keyPath:['scopeId','projectId','operationId']});
   };
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 await new Promise((resolve,reject)=>{
   const tx=legacyDb.transaction(['documents','outbox'],'readwrite');
   tx.objectStore('documents').put({...identity,paragraphs,localVersion:1});
   tx.objectStore('outbox').put({...operation,localVersion:1,state:'queued',fingerprint:JSON.stringify([identity.documentId,0,paragraphs])});
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
 });
 try{await LmWorkingStore.open(legacyName);throw Error('Blocked upgrade was not reported')}catch(e){if(!e.message.includes('blocked'))throw e}
 legacyDb.close();
 await new Promise(r=>setTimeout(r,100));
 const upgraded=await LmWorkingStore.open(legacyName);
 if(await upgraded.stage(operation)!==1)throw Error('Upgrade broke legacy retry receipt');
 if((await upgraded.getDocument(identity)).localVersion!==1)throw Error('Upgrade lost old document');
 upgraded.close();results.push('PASS blocked-upgrade recovery / v1 migration / preserved retry receipt');
 const blobName='remote-v3-upgrade-'+crypto.randomUUID();
 const blob={scopeId:'migration-scope',projectId:'migration-project',cacheVersion:7,manifest:{documents:[],metadata:[]},documents:{a:{metadata:{id:'a'},paragraphs:[{text:'पुराना पाठ'}]},b:{metadata:{id:'b'},paragraphs:[{text:'दूसरा पाठ'}]}},metadataRows:{},pendingBatches:[{operationId:'pending-1',payload:'retry'}],conflictArchives:[{id:'archive-1',payload:'backup'}]};
 const old=await new Promise((resolve,reject)=>{const r=indexedDB.open(blobName,3);r.onupgradeneeded=()=>r.result.createObjectStore('remote_projects',{keyPath:['scopeId','projectId']});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 await new Promise((resolve,reject)=>{const tx=old.transaction('remote_projects','readwrite');tx.objectStore('remote_projects').put(blob);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});old.close();
 const normalized=await LmWorkingStore.open(blobName);
 let migrated=await normalized.readRemoteProject(blob.scopeId,blob.projectId);
 if(migrated.documents.a.paragraphs[0].text!=='पुराना पाठ'||migrated.pendingBatches[0].payload!=='retry'||migrated.conflictArchives[0].payload!=='backup')throw Error('v3 migration lost content or recovery');
 if(!Object.isFrozen(migrated.documents.b.paragraphs))throw Error('Cached entities are mutable');
 const puts=[],originalPut=IDBObjectStore.prototype.put;
 IDBObjectStore.prototype.put=function(value,...args){if(this.name==='remote_entities')puts.push(value.type+':'+value.id);return originalPut.call(this,value,...args);};
 try{await normalized.writeRemoteProject({...migrated,documents:{...migrated.documents,a:{...migrated.documents.a,paragraphs:[{text:'बदला पाठ'}]}}},7,{documents:['a'],metadataRows:[]});}finally{IDBObjectStore.prototype.put=originalPut;}
 if(JSON.stringify(puts)!==JSON.stringify(['documents:a']))throw Error('Single document save rewrote other entities: '+puts.join(','));
 const inspect=await new Promise((resolve,reject)=>{const r=indexedDB.open(blobName,4);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 const header=await new Promise((resolve,reject)=>{const tx=inspect.transaction('remote_projects');const r=tx.objectStore('remote_projects').get([blob.scopeId,blob.projectId]);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});inspect.close();
 if(header.documents||header.pendingBatches||header.manifest.documents.length||header.entityVersions.documents.a!==2||header.entityVersions.documents.b!==1)throw Error('Normalized header contains bodies or invalid entity revisions');
 const other=await LmWorkingStore.open(blobName);const fresh=await other.readRemoteProject(blob.scopeId,blob.projectId);
 await other.writeRemoteProject({...fresh,projectInfo:{name:'second tab'}},8,{documents:[],metadataRows:[]});
 try{await normalized.writeRemoteProject(migrated,8,{documents:[],metadataRows:[]});throw Error('Stale normalized write accepted');}catch(e){if(e.code!=='cache_conflict')throw e;}
 migrated=await normalized.readRemoteProject(blob.scopeId,blob.projectId);
 if(migrated.documents.a.paragraphs[0].text!=='बदला पाठ'||migrated.projectInfo.name!=='second tab'||migrated.pendingBatches.length!==1)throw Error('Cross-tab normalized read lost edits');
 normalized.close();other.close();results.push('PASS v3→v4 migration / single-entity writes / immutable cache / compact header / cross-tab CAS');
 const cancel=new AbortController();
 const interrupted=store.stage({...operation,operationId:'cancelled'}, {signal:cancel.signal});cancel.abort();
 try{await interrupted;throw Error('Cancelled stage committed')}catch(e){if(!e.message.includes('cancelled'))throw e}
 if(await store.getDocument(identity))throw Error('Aborted stage leaked document');
 if((await store.pending(identity.scopeId,identity.projectId)).length)throw Error('Aborted stage leaked operation');
 if(await store.stage(operation)!==1)throw Error('Stage version');
 if(await store.stage(operation)!==1)throw Error('Retry is not idempotent');
 try{await store.stage({...operation,operationId:'op2'});throw Error('Conflict accepted')}catch(e){if(!e.message.includes('version conflict'))throw e}
 if((await store.pending(identity.scopeId,identity.projectId)).length!==1)throw Error('Failed transaction leaked outbox');
 if((await store.pending('different-account',identity.projectId)).length!==0)throw Error('Account leakage');
 const expected=LmParagraphModel.toText(paragraphs);store.close();store=await LmWorkingStore.open(databaseName);
 if(LmParagraphModel.toText((await store.getDocument(identity)).paragraphs)!==expected)throw Error('Reopen lost text');
 if((await store.pending(identity.scopeId,identity.projectId)).length!==1)throw Error('Reopen lost pending edits');
 const updated=LmEditorWorkingCopy.reconcile(paragraphs,'बदला टेक्स्ट');
 await store.stage({...identity,...updated,operationId:'op2',baseVersion:1});
 if(LmParagraphModel.toText((await store.readRecovery(identity,1)).paragraphs)!==expected)throw Error('Recovery baseline lost');
 const queued=await store.pending(identity.scopeId,identity.projectId);
 if(queued.length!==2||queued[0].sequence>=queued[1].sequence)throw Error('Outbox ordering failed');
 await store.acknowledge(identity,'op1');await store.acknowledge(identity,'op2');
 if(await store.hasPending())throw Error('Acknowledged queue is still pending');
 const remoteCache={scopeId:identity.scopeId,projectId:'remote-cache-project',pendingBatches:[{operationId:'offline-operation'}]};
 await store.writeRemoteProject(remoteCache,0);
 if(!await store.hasPending())throw Error('Remote pending edits not protected');
 try{await store.writeRemoteProject({...remoteCache,pendingBatches:[]},0);throw Error('Cache conflict accepted')}catch(e){if(e.code!=='cache_conflict')throw e}
 store.close();store=await LmWorkingStore.open(databaseName);
 if((await store.readRemoteProject(identity.scopeId,'remote-cache-project')).pendingBatches.length!==1)throw Error('Remote pending edits lost on reopen');
 await store.writeRemoteProject({...remoteCache,pendingBatches:[]},1);
 results.push('PASS remote project cache / pending protection / compare-and-swap / reopen');
 if(await store.stage(operation)!==1)throw Error('Acknowledged retry lost receipt');
 try{await store.stage({...operation,paragraphs:updated.paragraphs});throw Error('ID collision accepted')}catch(e){if(!e.message.includes('different content'))throw e}
 store.close();results.push('PASS atomic staging / retry / recovery / ordered queue / acknowledgement / isolation / reopen');
 const folder=await (await navigator.storage.getDirectory()).getDirectoryHandle('milestone2',{create:true});
 projectDirectoryHandle=folder;
 const text='हिंदी क्‍ष 👩‍💻\\n\\nअंतिम पंक्ति\\n';
 await writeFileText(await getProjectFileHandle('Chapters/test.txt',{create:true}),text);
 if(await readFileText(await getProjectFileHandle('Chapters/test.txt'))!==text)throw Error('Native file round trip mismatch');
 results.push('PASS native folder/text write-read-reopen');
 const adapter=LmProjectRepository.forFolder(folder);
 const registry=LmSyncIdentity.create(adapter);
 const documentRef={kind:'draft',contentPath:'Drafts/old.txt'};
 const stable=await registry.documentIdentity('test-profile',documentRef);
 await registry.remap(documentRef,{...documentRef,contentPath:'Drafts/renamed.txt'});
 const reloaded=await LmSyncIdentity.create(adapter).documentIdentity('test-profile',{...documentRef,contentPath:'Drafts/renamed.txt'});
 if(stable.projectId!==reloaded.projectId||stable.documentId!==reloaded.documentId)throw Error('Portable identities changed after rename/reopen');
 results.push('PASS persistent project/document IDs and rename/reopen');
 await adapter.writeJson('metadata.json',{drafts:[{title:'नाम',contentPath:'Chapters/test.txt'}]});
 if((await adapter.readJson('metadata.json')).drafts[0].title!=='नाम')throw Error('JSON mismatch');
 results.push('PASS native verified metadata');
 await removeProjectFileIfExists('Chapters/test.txt');
 try{await getProjectFileHandle('Chapters/test.txt');throw Error('Delete failed')}catch(e){if(e.name!=='NotFoundError')throw e}
 results.push('PASS native delete');
 for(const page of ['home.html','story-novel-project-editor.html','project-details.html','news-article-editor.html']){
   const frame=document.createElement('iframe');document.body.append(frame);
   const errors=[];let html=await(await fetch('/'+page)).text();
   if(page==='story-novel-project-editor.html')html=html.split('<script').filter(part=>!part.includes('04-editor-boot.js')).join('<script');
   frame.contentWindow.__testErrors=errors;
   frame.contentDocument.open();
   frame.contentDocument.write('<base href="/">'+'<script>window.onerror=function(m){window.__testErrors.push(String(m))}<'+ '/script>'+html);
   frame.contentDocument.close();
   await new Promise(r=>setTimeout(r,1200));
   if(page==='story-novel-project-editor.html'){
     for(let attempt=0;attempt<50&&typeof frame.contentWindow.addDraft!=='function';attempt++)await new Promise(r=>setTimeout(r,100));
   }
   if(errors.length)throw Error(page+': '+errors.join(';'));
   if(!frame.contentWindow.LmProjectRepository)throw Error(page+' repository not loaded');
   results.push('PASS page script load '+page);
   if(page==='home.html'){
     await frame.contentWindow.eval(\`(async()=>{
       const sandbox=await (await navigator.storage.getDirectory()).getDirectoryHandle('editor-fixture',{create:true});
       const manifest=createProjectManifest('Storage fixture');
       manifest.chapters=[{no:1,title:'Fixture',contentPath:'Chapters/initial.txt',wordCount:2}];
       await LmProjectRepository.forFolder(sandbox).writeText('Chapters/initial.txt','Fixture chapter');
       const handle=await sandbox.getFileHandle(PROJECT_MANIFEST_FILE,{create:true});
       await writeFileText(handle,JSON.stringify(manifest));
       if(parent.location.search.includes('apiPort=')){
         const testFolder=await (await navigator.storage.getDirectory()).getDirectoryHandle('linked-folder-fixture',{create:true});
         const io=LmLocalFolderAdapter.create(testFolder);
         await io.writeJson('Chapters_info.json',{title:'Hybrid fixture',type:'novel',language:'hi',chapters:[],parts:[{title:'Part A',chapters:[{id:'chapter-a',title:'Chapter A',contentPath:'Chapters/a.txt'}]}]});
         await io.writeText('Chapters/a.txt','Part chapter');
         await io.writeJson('Story_Drafts.json',{drafts:[{id:'legacy-a',title:'Folder draft',contentPath:'Drafts/a.txt'}]});
         await io.writeText('Drafts/a.txt','Original');
         const conn=await LmDatabaseProfiles.connect({name:'Hybrid fixture',baseUrl:'http://127.0.0.1:'+new URLSearchParams(parent.location.search).get('apiPort'),token:'browser-synthetic-token'});
         setLocalProjectSession(false);
         const engine=LmFolderSync.create(testFolder,conn);
         const result=await engine.sync({linkNew:true});
         const link=await engine.readLink();
         const documentId=Object.entries(link.documents).find(([,row])=>row.path==='Drafts/a.txt')[0];
         const remoteLease=await LmProjectSession.acquire(conn,result.projectId);
         async function acceptCloud(){
           const panel=window.LmLinkedReviewPanel;
           window.LmLinkedReviewPanel={...panel,open:(review,apply)=>apply({choices:Object.fromEntries(review.rows.map(row=>[row.key,'cloud']))})};
           try{return await LmLinkedReview.synchronize(engine.reviewContext,{interactive:true});}
           finally{window.LmLinkedReviewPanel=panel;}
         }
         const state=await conn.adapter.manifest(result.projectId);
         if(result.pushed!==2||state.documents.length!==2||!state.parts.some(part=>state.documents.some(doc=>doc.kind==='chapter'&&doc.part_id===part.id))||!state.metadata.some(row=>row.payload.id==='naming-state'))throw Error('Folder migration failed');
         await conn.adapter.apply(result.projectId,{protocolVersion:1,operationId:crypto.randomUUID(),operations:[
           {type:'part.put',id:state.parts[0].id,baseRevision:state.parts[0].revision,orderKey:Number(state.parts[0].order_key),title:'Part changed online',synopsis:'New part summary'},
           {type:'project.update',baseRevision:state.project.revision,title:state.project.title,author:'Sync Author'}
         ]});
         const reviewed=await acceptCloud();
         const syncedInfo=await io.readJson('Chapters_info.json');
         if(syncedInfo.author!=='Sync Author'||syncedInfo.parts[0].synopsis!=='New part summary'||syncedInfo.parts[0].chapters.length!==1)throw Error('Project and Part details did not sync without losing chapters '+JSON.stringify({reviewed,syncedInfo,localOnly:isLocalOnlyProjectSession()}));
         await io.writeText('Drafts/a.txt','Local edit');
         if((await engine.sync()).pushed!==1)throw Error('Local push failed');
         async function serverEdit(text){
           const body=await conn.adapter.readDocument(documentId);
           await conn.adapter.apply(result.projectId,{protocolVersion:1,operationId:crypto.randomUUID(),operations:[{type:'document.patch',id:documentId,baseRevision:body.revision,deletedIds:[],upserts:[{...body.paragraphs[0],text}]}]});
         }
         let unlock;let acquired;const ready=new Promise(resolve=>{acquired=resolve;});
         const localEditor=navigator.locks.request(await LmFolderSync.lockKey(testFolder),{mode:'shared'},()=>new Promise(resolve=>{unlock=resolve;acquired();}));
         await ready;await serverEdit('Remote edit');
         try{const deferred=await engine.sync();if(!deferred.deferred||await io.readText('Drafts/a.txt')!=='Local edit')throw Error('Active editor download guard failed');}
         finally{unlock();await localEditor;}
         if((await acceptCloud()).pulled!==1||await io.readText('Drafts/a.txt')!=='Remote edit')throw Error('Remote pull failed');
         await io.writeText('Drafts/a.txt','Both local');await serverEdit('Both remote');
         const conflict=(await engine.sync()).conflicts[0];
         if(!conflict||await io.readText('Drafts/a.txt')!=='Both local')throw Error('Concurrent changes were not preserved');
         await acceptCloud();
         const dir=await io.getDirectoryHandle('.lekhak-sync/review-backups');
         let backedUp=false;
         for await(const entry of dir.values())if(JSON.parse(await (await entry.getFile()).text()).files['Drafts/a.txt']==='Both local')backedUp=true;
         if(await io.readText('Drafts/a.txt')!=='Both remote'||!backedUp)throw Error('Conflict selection did not preserve backup');
         const newDraft=crypto.randomUUID(),paragraph=crypto.randomUUID();
         await conn.adapter.apply(result.projectId,{protocolVersion:1,operationId:crypto.randomUUID(),operations:[{type:'document.create',id:newDraft,kind:'draft',title:'Mobile draft'},{type:'document.patch',id:newDraft,baseRevision:0,deletedIds:[],upserts:[{id:paragraph,orderKey:1024,text:'From phone',separator:''}]}]});
         await acceptCloud();await LmFolderSync.create(testFolder,conn).sync();
         const rows=(await io.readJson('Story_Drafts.json')).drafts;
         if(rows.filter(row=>row.id===newDraft).length!==1||await io.readText(rows.find(row=>row.id===newDraft).contentPath)!=='From phone')throw Error('New server draft copy or reopen failed');
         await io.writeJson('Story_Facts.json',{facts:[{id:'fact-1',keyword:'Place',description:'Local fact',createdAt:'2026-01-01T00:00:00.000Z'}]});
         await engine.sync();
         const fact=(await conn.adapter.manifest(result.projectId)).metadata.find(row=>row.kind==='fact'&&row.payload.id==='fact-1');
         if(fact?.payload.description!=='Local fact')throw Error('Metadata push failed');
         await conn.adapter.apply(result.projectId,{protocolVersion:1,operationId:crypto.randomUUID(),operations:[{type:'metadata.put',id:fact.id,kind:'fact',baseRevision:fact.revision,payload:{...fact.payload,description:'Remote fact'}}]});
         await acceptCloud();await remoteLease.release();
         if((await io.readJson('Story_Facts.json')).facts[0].description!=='Remote fact')throw Error('Metadata pull failed');
         const homeStore=await LmWorkingStore.open();let reads=0;
         const limited={...conn,adapter:{...conn.adapter,readDocument(...args){reads++;return conn.adapter.readDocument(...args);}}};
         const homeWorkspace=LmRemoteWorkspace.create({connection:limited,store:homeStore});
         await LmDatabaseEditor.prepareNavigation(homeWorkspace,conn.profile.id,result.projectId);
         if(reads!==1)throw Error('Home must load only the first selected document: '+reads);
         homeStore.close();
         window.eval(await (await fetch('/assets/shared/js/06m-database-profiles.js')).text());
         if(!(await LmDatabaseProfiles.resume(conn.profile.id)))throw Error('Database session did not survive script reload');

         LmDatabasePanel.open();
         let historyDialog=document.querySelector('.lm-app-panel[data-database-ui]');
         historyDialog.querySelector('[aria-label="Remove Hybrid fixture"]').click();
         for(let i=0;i<100&&LmDatabaseProfiles.list().some(row=>row.id===conn.profile.id);i++)await new Promise(resolve=>setTimeout(resolve,20));
         if(LmDatabaseProfiles.list().some(row=>row.id===conn.profile.id))throw Error('Remove connection button failed');
         historyDialog.close();await new Promise(resolve=>setTimeout(resolve,50));
         const endpoint='http://127.0.0.1:'+new URLSearchParams(parent.location.search).get('apiPort');
         for(const name of ['Remove A','Remove B'])await LmDatabaseProfiles.connect({name,baseUrl:endpoint,token:'browser-synthetic-token'});
         LmDatabasePanel.open();historyDialog=document.querySelector('.lm-app-panel[data-database-ui]');
         const confirm=window.confirm;window.confirm=()=>true;
         [...historyDialog.querySelectorAll('button')].find(button=>button.textContent==='Remove All Connections').click();
         window.confirm=confirm;
         for(let i=0;i<100&&LmDatabaseProfiles.list().length;i++)await new Promise(resolve=>setTimeout(resolve,20));
         if(LmDatabaseProfiles.list().length)throw Error('Clear history failed');
         historyDialog.close();await new Promise(resolve=>setTimeout(resolve,50));
         if(LmDatabaseProfiles.list().some(profile=>profile.id===conn.profile.id))throw Error('Profile removal failed');
         const fixtureRoot=await (await navigator.storage.getDirectory()).getDirectoryHandle('home-delete-fixtures',{create:true});
         await LmDatabasePanel.disconnectHome();
         const library=document.getElementById('storyLibraryBtn');
         const tabs=document.getElementById('homeRecentStorageTabs');
         if(getComputedStyle(library).display!=='none')throw Error('Disconnected Library visible');
         await loadWorkspaceFolder(fixtureRoot);
         await renderHomeRecentProjectsPanel('local');
         if(library.hidden||!tabs.hidden)throw Error('Local Library mode incorrect');
         closeHomeRecentProjectsPanel();
         await LmDatabasePanel.disconnectHome();
         LmDatabasePanel.open();
         const setup=document.querySelector('.lm-app-panel[data-database-ui]');
         setup.querySelector('[aria-label="API server URL"]').value=endpoint;
         setup.querySelector('[aria-label="Session token"]').value='browser-synthetic-token';
         [...setup.querySelectorAll('button')].find(button=>button.textContent==='Connect / Test').click();
         for(let i=0;i<100&&!LmDatabasePanel.homeConnection();i++)await new Promise(r=>setTimeout(r,25));
         const connection=LmDatabasePanel.homeConnection();
         if(!connection)throw Error('Home cloud connection failed');
         setup.close();
         const preference='lekhak-linked-folder:'+JSON.stringify([connection.profile.instanceId,connection.profile.userId])+':without-sync';
         localStorage.setItem(preference,'true');
         await showMyFolderLibrary();
         const cloudLibrary=document.getElementById('myFolderLibrary');
         if(!cloudLibrary.textContent.includes('Hybrid fixture'))throw Error('Local folder preference hid signed-in cloud projects');
         cloudLibrary.close();
         localStorage.removeItem(preference);
         await renderHomeRecentProjectsPanel('cloud');
         if(library.hidden||!tabs.hidden)throw Error('Recent filters must stay hidden for cloud accounts');
         closeHomeRecentProjectsPanel();
         openNewStoryPanel();
         if(document.getElementById('homeNewProjectStorage').value!=='cloud')throw Error('Cloud New Project default incorrect');
         closeStoryInfoModal();
         await selectLocalProjectFolder();
         if(workspaceDirectoryHandle)throw Error('Cloud mode allowed unrelated folder selection');
         workspaceDirectoryHandle=fixtureRoot;
         for(const choice of ['local','cloud','both']){
           const handle=await fixtureRoot.getDirectoryHandle(choice,{create:true});
           await LmLocalFolderAdapter.create(handle).writeJson('Chapters_info.json',{title:'Delete '+choice,type:'story',language:'hi',chapters:[],parts:[]});
           const linked=await LmDatabasePanel.linkNewHomeProject(handle);
           const project=(await connection.adapter.manifest(linked.projectId)).project;
           rememberAccountRecentProject(connection,{id:project.id,cloudId:project.id,source:'cloud',linked:true,title:project.title,type:project.type});
           await synchronizeAccountRecentProjects(connection);
           await renderHomeRecentProjectsPanel('cloud');
           if(!document.getElementById('homeRecentProjectsPanelList').textContent.includes(project.title))throw Error('Synced fixture missing');
           if(document.querySelector('#homeRecentProjectsPanelList .recent-project-storage-tags'))throw Error('Duplicate recent storage icons must not be added');
           const task=removeHomeProject({reference:choice,handle},project);
           document.querySelector('.lm-app-panel form button[value="'+choice+'"]').click();
           await task;
           const cloud=(await LmDatabasePanel.homeProjects()).some(item=>item.id===project.id);
           const local=await fixtureRoot.getDirectoryHandle(choice).then(()=>true,error=>{if(error.name!=='NotFoundError')throw error;return false;});
           if(cloud!==(choice==='local')||local!==(choice==='cloud'))throw Error('Wrong copies retained after '+choice);
           if(local&&await LmFolderSync.create(handle,connection).readLink())throw Error('Cloud-only delete retained sync link');
         }
         closeHomeRecentProjectsPanel();

       }
       await saveProjectHandle(sandbox);
       localStorage.setItem(PROJECT_FOLDER_KEY,sandbox.name);
       localStorage.setItem(PROJECT_MODE_KEY,'local');
     })()\`);
   }
   if(page==='home.html'&&location.search.includes('apiPort='))results.push('PASS folder migration / document and Facts sync / conflict backup / connection history / disconnected, local and cloud Home modes / three synced deletion choices');
   if(page==='story-novel-project-editor.html'){
     if(typeof frame.contentWindow.addDraft!=='function')throw Error('Editor readiness: '+frame.contentWindow.location.href+' scripts='+frame.contentDocument.scripts.length+' errors='+JSON.stringify(frame.contentWindow.__testErrors));
     await frame.contentWindow.eval(\`(async()=>{
       const sandbox=await (await navigator.storage.getDirectory()).getDirectoryHandle('editor-fixture',{create:true});
       const manifest=createProjectManifest('Storage fixture');
       manifest.chapters=[{no:1,title:'Fixture',contentPath:'Chapters/initial.txt',wordCount:2}];
       await LmProjectRepository.forFolder(sandbox).writeText('Chapters/initial.txt','Fixture chapter');
       const writer=await (await sandbox.getFileHandle(PROJECT_MANIFEST_FILE,{create:true})).createWritable();
       await writer.write(JSON.stringify(manifest));await writer.close();
       const connected=await LmEditorWorkingCopy.connectFolder({folderHandle:sandbox,scopeId:'test-profile'});
       if(parent.location.search.includes('legacy=1')){
         window.LmProjectRepository=undefined;window.LmLocalFolderAdapter=undefined;
       }
       if(!await loadLocalProject(sandbox,false))throw Error('Project open failed');
       await addDraft();
       const draft=chapterDrafts[curDraft];
       if(!draft)throw Error('Draft creation failed');
       const workingStore=connected.store;
       const workingIdentity=await connected.registry.documentIdentity('test-profile',{kind:'draft',contentPath:draft.contentPath});
       const editor=document.getElementById('editor');
       editor.textContent='पहला पैराग्राफ\\\\n\\\\nदूसरा पैराग्राफ';
       editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:'प'}));
       await saveCurrentProject();
       if((await workingStore.pending(workingIdentity.scopeId,workingIdentity.projectId)).length!==1)throw Error('Editor save did not enqueue operation');
       try{await LmEditorWorkingCopy.assertCacheResetSafe();throw Error('Unsafe cache reset allowed')}catch(e){if(!e.message.includes('pending edits'))throw e}
       const persisted=await readFileText(await getProjectFileHandle(draft.contentPath));
       if(!persisted.includes('पहला पैराग्राफ')||!persisted.includes('दूसरा पैराग्राफ'))throw Error('Editor draft persistence mismatch');
       await loadLocalProject(sandbox,false);
       await ensureDraftContentLoaded(0);
       if(!chapterDrafts[0].content.includes('पहला'))throw Error('Draft reopen mismatch');
       LmEditorWorkingCopy.disconnect();workingStore.close();
     })()\`);
     results.push('PASS editor open / draft input / save / durable queue / cache-reset guard / reopen');
     if(!new URLSearchParams(location.search).has('apiPort')){
       window.__testStage='Alias edit and graph refresh';
       await frame.contentWindow.eval(\`(async()=>{
         const folder=await (await navigator.storage.getDirectory()).getDirectoryHandle('alias-preview-fixture',{create:true});
         const repo=LmProjectRepository.forFolder(folder);
         const manifest=createProjectManifest('Alias fixture');
         const chapterText='Ravi Kumar met Ravi. क़ाम and क़ाम; क़ामदार.';
         manifest.chapters=[{id:'alias-chapter',no:1,title:'Alias chapter',contentPath:'Chapters/alias.txt',wordCount:8}];
         await repo.writeText('Chapters/alias.txt',chapterText);
         await writeFileText(await folder.getFileHandle(PROJECT_MANIFEST_FILE,{create:true}),JSON.stringify(manifest));
         const entryId='alias-name';
         const dataset=normalizeNamingData();
         dataset.entries=[{id:entryId,name:'Ravi Kumar',similarNames:['Ravi'],categoryId:dataset.categories[0].id,source:null}];
         await writeFileText(await folder.getFileHandle(PROJECT_NAMING_FILE,{create:true}),JSON.stringify(dataset));
         if(!await loadLocalProject(folder,false))throw Error('Alias editor project did not open');
         const previousDetailsHandle=await readProjectHandle();
         await saveProjectHandle(folder);
         const detailsFrame=document.createElement('iframe');
         document.body.append(detailsFrame);
         try{
           detailsFrame.src='/project-details.html';
           const details=detailsFrame.contentWindow;
           const pause=()=>new Promise(resolve=>setTimeout(resolve,50));
           async function until(read,label){
             for(let attempt=0;attempt<100;attempt++){if(read())return;await pause();}
             throw Error(label);
           }
           await until(()=>typeof details.projectDetailsLoadState==='function'&&details.document.readyState==='complete','Details page did not load');
           await details.eval("(async()=>{projectDirectoryHandle=await (await navigator.storage.getDirectory()).getDirectoryHandle('alias-preview-fixture');await projectDetailsRenderAll(await projectDetailsLoadState(),'changes');})()");
           const graphPoint=()=>details.document.querySelector('.project-details-graph-line-card svg circle title')?.textContent;
           const entity=()=>details.document.querySelector('[data-project-details-graph-entity-key="name:alias-name"]');
           await until(entity,'Naming graph entity did not render: '+details.document.getElementById('projectDetailsGraphView')?.textContent.trim().slice(0,250));
           if(!graphPoint())entity().click();
           await until(()=>graphPoint()?.includes('2 mentions'),'Original alias graph did not count 2: '+graphPoint());
           await LmInitialRendering.ensureFullNamingData();
           activeNamingEntryId=entryId;
           openNameDetailEditPanel();
           const removeAlias=document.querySelector('#namingSimilarNamesList button');
           if(!removeAlias)throw Error('Original alias chip did not open for editing');
           removeAlias.click();
           const input=document.getElementById('namingSimilarNameInp');
           const addAlias=document.querySelector('#namingNameInputRow [onclick="addNamingSimilarName()"]');
           if(input.hidden)addAlias.click();
           input.value='क़ाम';
           addAlias.click();
           document.getElementById('namingSaveBtn').click();
           let savedAlias;
           for(let attempt=0;attempt<100;attempt++){
             try{
               const data=JSON.parse(await readFileText(await folder.getFileHandle(PROJECT_NAMING_FILE)));
               savedAlias=data.entries.find(entry=>entry.id===entryId)?.similarNames;
             }catch(error){if(error.name!=='NotReadableError')throw error;}
             if(savedAlias?.[0]==='क़ाम')break;
             await pause();
           }
           if(savedAlias?.length!==1||savedAlias[0]!=='क़ाम')throw Error('Alias did not save: '+JSON.stringify(savedAlias));
           details.document.getElementById('projectDetailsSectionRefreshBtn').click();
           await until(()=>graphPoint()?.includes('3 mentions'),'Graph refresh did not count primary and updated alias: '+graphPoint());
           details.document.querySelector('[data-project-details-tab="notes"]').click();
           const appearance=()=>details.document.querySelector('[data-project-details-name-appearance-entry="alias-name"]');
           await until(appearance,'Naming appearance row not found');
           appearance().click();
           const marks=()=>Array.from(details.document.querySelectorAll('.project-details-document-preview-mention'));
           await until(()=>marks().some(mark=>mark.classList.contains('is-active')),'Preview was not ready');
           const actual=marks().map(mark=>mark.textContent);
           if(JSON.stringify(actual)!==JSON.stringify(['Ravi Kumar','क़ाम','क़ाम']))throw Error('Preview highlighted: '+JSON.stringify(actual));
           details.document.querySelector('[data-project-details-preview-mention="after"]').click();
           if(!marks()[1]?.classList.contains('is-active'))throw Error('Next mention did not select alias');
           details.document.querySelector('[data-project-details-preview-mention="before"]').click();
           if(!marks()[0]?.classList.contains('is-active'))throw Error('Previous mention did not return to primary');
         }finally{
           detailsFrame.remove();
           if(previousDetailsHandle)await saveProjectHandle(previousDetailsHandle);
         }
       })()\`);
       results.push('PASS alias edit / durable save / graph refresh / Unicode preview highlighting and navigation');
     }
     if(new URLSearchParams(location.search).has('stabilityPort')){
       await frame.contentWindow.eval(\`(async()=>{
         const baseUrl='http://127.0.0.1:'+new URLSearchParams(parent.location.search).get('stabilityPort');
         const token='browser-synthetic-token',id=crypto.randomUUID(),other=crypto.randomUUID();
         let offline=false;
         const laptop=LmRemoteAdapter.create({baseUrl,token,fetchImpl:(...args)=>offline?Promise.reject(Error('Offline')):fetch(...args)});
         const phone=LmRemoteAdapter.create({baseUrl,token});
         const {capabilities,account}=await laptop.connect();
         const profile={id:crypto.randomUUID(),instanceId:capabilities.instanceId,userId:account.userId};
         await laptop.createProject({id,title:'Reconnect',type:'story',language:'en'});
         await LmDatabaseEditor.open({adapter:laptop,profile,capabilities,scopeId:JSON.stringify([profile.instanceId,profile.userId,profile.id])},id);
         await LmDatabaseEditor.sync();
         const doc=activeEditorDocument().id;
         const body={sessionId:other,deviceName:'Phone'};
         if((await phone.projectSession(id,'acquire',body)).acquired)throw Error('Occupied project acquired');
         const second=crypto.randomUUID();
         await phone.createProject({id:second,title:'Second',type:'story',language:'en'});
         if(!(await phone.projectSession(second,'acquire',body)).acquired)throw Error('Different project blocked');
         const editor=document.getElementById('editor');
         for(const trigger of ['timer','online']){
           offline=true;editor.textContent='Pending edit '+trigger;
           editor.dispatchEvent(new InputEvent('input',{bubbles:true}));
           await LmDatabaseEditor.save();
           await LmDatabaseEditor.sync().catch(()=>{});
           if(!LmDatabaseEditor.current().pending)throw Error('Offline queue missing');
           offline=false;
           if(trigger==='online')window.dispatchEvent(new Event('online'));
           for(let i=0;i<160&&LmDatabaseEditor.current().pending;i++)await new Promise(r=>setTimeout(r,50));
           if(LmDatabaseEditor.current().pending||LmParagraphModel.toText((await phone.readDocument(doc)).paragraphs)!=='Pending edit '+trigger)throw Error('Retry failed '+trigger);
         }
         await LmDatabaseProfiles.connect({id:profile.id,name:'Reconnect',baseUrl,token});
         const profiles=LmDatabaseProfiles;
         window.LmDatabaseProfiles={...profiles,async resume(){if(offline)throw Object.assign(Error('Offline'),{status:0});return {adapter:laptop,profile,capabilities,scopeId:JSON.stringify([profile.instanceId,profile.userId,profile.id])};}};
         offline=true;editor.textContent='Offline startup edit';
         editor.dispatchEvent(new InputEvent('input',{bubbles:true}));
         await LmDatabaseEditor.save();await LmDatabaseEditor.sync().catch(()=>{});
         LmDatabaseEditor.leave();
         history.replaceState({},'', '/story-novel-project-editor.html?'+new URLSearchParams({databaseProfile:profile.id,databaseProject:id}));
         await LmDatabaseEditor.restore();
         if(!LmDatabaseEditor.current().offline||!getCleanEditorText().includes('Offline startup edit'))throw Error('Offline startup lost working copy');
         offline=false;window.dispatchEvent(new Event('online'));
         for(let i=0;i<160&&(LmDatabaseEditor.current().offline||LmDatabaseEditor.current().pending);i++)await new Promise(r=>setTimeout(r,50));
         if(LmDatabaseEditor.current().offline||LmDatabaseEditor.current().pending||LmParagraphModel.toText((await phone.readDocument(doc)).paragraphs)!=='Offline startup edit')throw Error('Offline startup did not reconnect');
         window.LmDatabaseProfiles=profiles;
         await phone.projectSession(id,'takeover',body);
         window.dispatchEvent(new Event('pageshow'));
         for(let i=0;i<100&&!LmDatabaseEditor.current().sessionLost;i++)await new Promise(r=>setTimeout(r,25));
         if(!LmDatabaseEditor.current().sessionLost||editor.contentEditable!=='false')throw Error('Old editor still active');
         const old=await phone.readDocument(doc);
         try{await laptop.updateDocument(id,doc,old.revision,{title:'Stale write'});throw Error('Accepted stale write');}catch(error){if(error.status!==423)throw error;}
         await phone.projectSession(id,'release',body);
       })()\`);
       results.push('PASS independent sessions / offline queue / automatic retry and reconnect / takeover and stale-write rejection');
     }
     const apiPort=new URLSearchParams(location.search).get('apiPort');
     if(apiPort){
       frame.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;border:0';
       await frame.contentWindow.eval(\`(async()=>{
         LmDatabasePanel.open();
         const panel=document.querySelector('.lm-app-panel[data-database-ui]');
         panel.querySelector('[aria-label="Connection name"]').value='Browser connection';
         panel.querySelector('[aria-label="API server URL"]').value='http://127.0.0.1:\${apiPort}';
         panel.querySelector('[aria-label="Session token"]').value='browser-synthetic-token';
         [...panel.querySelectorAll('button')].find(button=>button.textContent==='Connect / Test').click();
         for(let attempt=0;attempt<100&&(!panel.querySelector('select').value||panel.querySelector('select').disabled);attempt++)await new Promise(r=>setTimeout(r,50));
         const profileId=panel.querySelector('select').value;
         if(!profileId)throw Error('Connection panel did not authenticate: '+panel.querySelector('[role="status"]').textContent);
         panel.querySelector('[aria-label="New project name"]').value='Database browser fixture';
         [...panel.querySelectorAll('button')].find(button=>button.textContent==='Create database project').click();
         for(let attempt=0;attempt<150&&!LmDatabaseEditor.active();attempt++)await new Promise(r=>setTimeout(r,50));
         if(!LmDatabaseEditor.active())throw Error('Database-only editor did not activate: '+panel.querySelector('[role="status"]').textContent);
         if(projectDirectoryHandle!==null)throw Error('Database editor unexpectedly requires folder');
         const editor=document.getElementById('editor');
         editor.textContent='Database में हिंदी draft';
         parent.__testStage='await manualSave();await LmDatabaseEditor.sync();';await manualSave();await LmDatabaseEditor.sync();
         const target=LmDatabaseEditor.current();
         const connection=LmDatabaseProfiles.connection(profileId);
         const documentId=activeEditorDocument().id;
         if(!LmParagraphModel.toText((await connection.adapter.readDocument(documentId)).paragraphs).includes('हिंदी draft'))throw Error('Database editor did not save to server');
         LmDatabaseProfiles.disconnect(profileId);
         editor.textContent='Offline सुरक्षित draft';await manualSave();
         if(!LmDatabaseEditor.current().pending)throw Error('Offline save not staged');
         history.replaceState({},'', '/story-novel-project-editor.html?'+new URLSearchParams({databaseProfile:profileId,databaseProject:target.projectId}));
         parent.__testStage='LmDatabaseEditor.leave();await init();';LmDatabaseEditor.leave();await init();
         if(!getCleanEditorText().includes('Offline सुरक्षित'))throw Error('Cached database reopen lost edits');
         isAutoSaveEnabled=false;
         editor.focus();editor.textContent='Keyboard offline draft';
         editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:'t'}));
         parent.__databaseKeyboardSaveRequested=true;
         const cache=await LmWorkingStore.open();
         const scope=connection.scopeId;
         let keyboardSaved=false;
         for(let attempt=0;attempt<80;attempt++){
           const state=await cache.readRemoteProject(scope,target.projectId);
           if(LmParagraphModel.toText(state.documents[documentId].paragraphs).includes('Keyboard offline')){keyboardSaved=true;break;}
           await new Promise(r=>setTimeout(r,50));
         }
         cache.close();if(!keyboardSaved)throw Error('Keyboard Ctrl+S did not persist draft');
         parent.__testStage='const reconnected=await LmDatabaseProfiles.connect';const reconnected=await LmDatabaseProfiles.connect({id:profileId,name:'Browser connection',baseUrl:'http://127.0.0.1:\${apiPort}',token:'browser-synthetic-token'});
         await LmDatabaseEditor.open(reconnected,target.projectId);await LmDatabaseEditor.sync();
         if(LmDatabaseEditor.current().pending)throw Error('Reconnect did not flush queue');
         if(!LmParagraphModel.toText((await reconnected.adapter.readDocument(documentId)).paragraphs).includes('Keyboard offline'))throw Error('Offline edit did not reach server');
         parent.__testStage='const firstDraftId=activeEditorDocument().id';const firstDraftId=activeEditorDocument().id,addButton=document.getElementById('addChapterBtn');
         if(addButton.textContent!==text().addDraft)throw Error('Existing add button should be labelled New Draft in Database mode');
         addButton.click();
         for(let attempt=0;attempt<100&&activeEditorDocument().id===firstDraftId;attempt++)await new Promise(r=>setTimeout(r,25));
         const secondDocumentId=activeEditorDocument().id;
         if(secondDocumentId===firstDraftId)throw Error('Existing add button did not create a database draft');
         document.getElementById('editor').textContent='Second draft before navigation';
         document.querySelector('[onclick="handleDraftItemClick(event, 0)"]').click();
         for(let attempt=0;attempt<80&&curDraft!==0;attempt++)await new Promise(r=>setTimeout(r,25));
         if(!getCleanEditorText().includes('Keyboard offline'))throw Error('First draft navigation mismatch');
         document.querySelector('[onclick="handleDraftItemClick(event, 1)"]').click();
         for(let attempt=0;attempt<80&&curDraft!==1;attempt++)await new Promise(r=>setTimeout(r,25));
         if(!getCleanEditorText().includes('Second draft before navigation'))throw Error('Navigation lost unsaved draft');
         await LmDatabaseEditor.sync();
         if(!LmParagraphModel.toText((await reconnected.adapter.readDocument(secondDocumentId)).paragraphs).includes('Second draft'))throw Error('Navigation did not persist previous draft');
         if(document.getElementById('databaseEditorBanner')||document.getElementById('databaseSaveActions'))throw Error('Database save actions misplaced');
         parent.__testStage='const promote=document.getElementById';const promote=document.getElementById('promoteDraftBtn');
         if(promote.disabled)throw Error('Existing draft promotion button is disabled');
         promote.click();
         for(let attempt=0;attempt<100&&isDraftActive();attempt++)await new Promise(r=>setTimeout(r,25));
         await LmDatabaseEditor.sync();
         if(isDraftActive()||isChapterEditUnlocked)throw Error('Promoted chapter is not locked');
         document.getElementById('chapterEditBtn').click();
         for(let attempt=0;attempt<100&&!isChapterEditDraftActive();attempt++)await new Promise(r=>setTimeout(r,25));
         if(!isChapterEditDraftActive())throw Error('Chapter unlock did not create recovery');
         parent.__testStage='Hindi cursor / single paragraph chapter edit';
         const hindiEditor=document.getElementById('editor'),hindiOriginalText=getCleanEditorText();
         if(!isEditorPlainTextMode(hindiEditor)||hindiEditor.querySelectorAll(':scope > p').length!==1||hindiEditor.querySelectorAll('p').length!==1)throw Error('Chapter edit is not a single plain paragraph');
         renderEditorDocumentContent(hindiEditor,{...activeEditorDocument(),content:'<p class="saved-block">First line</p><p style="margin:0">Second line</p>'});
         if(hindiEditor.querySelectorAll('p').length!==1||hindiEditor.textContent!==['First line','Second line'].join(String.fromCharCode(10)))throw Error('Styled saved chapter blocks were not flattened into one edit paragraph');
         const hindiCaret=()=>{
           hindiEditor.focus();const range=document.createRange();range.selectNodeContents(hindiEditor);range.collapse(false);
           const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
         };
         const hindiType=data=>{
           const event=new InputEvent('beforeinput',{bubbles:true,cancelable:true,inputType:'insertText',data});
           hindiEditor.dispatchEvent(event);
           if(!event.defaultPrevented)document.execCommand('insertText',false,data);
         };
         for(const [text,marks,expected] of [['रवी','ि','रवि'],['रवी ','ि','रवी '],['ट','्््','ट्'],['क','िीी','की'],['क','ंं','कं'],['क्ष','ि','क्षि'],['','्','']]){
           setPlainTextEditorValue(hindiEditor,text);resetEditorHistoryForActiveDocument();hindiCaret();
           for(const mark of marks)hindiType(mark);
           if(hindiEditor.textContent!==expected)throw Error('Hindi typing rule failed: '+JSON.stringify({text,marks,expected,actual:hindiEditor.textContent}));
           if(expected.trim()&&hindiEditor.querySelectorAll('p').length!==1)throw Error('Hindi input split the edit paragraph');
         }
         setPlainTextEditorValue(hindiEditor,'क');resetEditorHistoryForActiveDocument();hindiCaret();hindiType('्');hindiType('ष');
         if(hindiEditor.textContent!=='क्ष')throw Error('Valid virama conjunct typing was blocked');
         for(const [text,inserted,expected] of [['रवी ','ि','रवी '],['रवी','ि','रवि'],['ट','्््','ट्']]){
           setPlainTextEditorValue(hindiEditor,text);resetEditorHistoryForActiveDocument();hindiCaret();
           hindiEditor.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
           hindiEditor.querySelector('p').textContent=text+inserted;hindiCaret();
           hindiEditor.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:inserted}));
           await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
           if(hindiEditor.textContent!==expected)throw Error('IME dependent-mark validation failed: '+JSON.stringify({text,inserted,expected,actual:hindiEditor.textContent}));
         }
         setPlainTextEditorValue(hindiEditor,'क');
         clearTimeout(editorHistoryTimer);editorHistoryTimer=null;editorHistoryInputContext=null;editorHistoryStack=[];editorHistoryIndex=-1;
         resetEditorHistoryForActiveDocument();hindiCaret();hindiType('ि');
         if(getCleanEditorText()!=='कि')throw Error('Hindi editor buffer did not track the replacement');
         undoEditorHistory();await new Promise(resolve=>requestAnimationFrame(resolve));
         if(getCleanEditorText()!=='क')throw Error('Hindi undo mismatch: '+JSON.stringify({text:getCleanEditorText(),index:editorHistoryIndex,stack:editorHistoryStack.map(row=>row.html)}));
         redoEditorHistory();await new Promise(resolve=>requestAnimationFrame(resolve));
         if(getCleanEditorText()!=='कि'||hindiEditor.querySelectorAll('p').length!==1)throw Error('Hindi redo changed text or split the paragraph');
         const paragraphEvent=new InputEvent('beforeinput',{bubbles:true,cancelable:true,inputType:'insertParagraph'});
         hindiEditor.dispatchEvent(paragraphEvent);
         if(!paragraphEvent.defaultPrevented||hindiEditor.querySelectorAll('p').length!==1)throw Error('Enter split the recovery editor into multiple paragraphs');

         setPlainTextEditorValue(hindiEditor,hindiOriginalText);resetEditorHistoryForActiveDocument();handleEditorContentInput();

         const recoveryId=activeEditorDocument().id;
         document.getElementById('editor').textContent='Recovery autosave text';
         parent.__testStage='await saveCurrentProject();await LmDatabaseEditor.sync();';await saveCurrentProject();await LmDatabaseEditor.sync();
         if(!LmParagraphModel.toText((await reconnected.adapter.readDocument(secondDocumentId)).paragraphs).includes('Second draft'))throw Error('Autosave overwrote saved chapter');
         await unlockChapterEditing();await unlockChapterEditing();
         if(!document.getElementById('chapter-edit-recovery-modal').classList.contains('is-visible'))throw Error('Recovery review dialog missing');
         await useChapterEditRecovery();
         if(!getCleanEditorText().includes('Recovery autosave'))throw Error('Recovery was not resumed');
         parent.__testStage='await manualSave();await LmDatabaseEditor.sync();';await manualSave();await LmDatabaseEditor.sync();
         if(isChapterEditUnlocked)throw Error('Manual chapter save did not lock editor');
         if(!LmParagraphModel.toText((await reconnected.adapter.readDocument(secondDocumentId)).paragraphs).includes('Recovery autosave'))throw Error('Manual chapter commit failed');
         try{await reconnected.adapter.readDocument(recoveryId);throw Error('Committed recovery still active')}catch(e){if(e.status!==410)throw e}
         await unlockChapterEditing();
         document.getElementById('editor').textContent='Discard this recovery';parent.__testStage='await saveCurrentProject();await LmDatabaseEditor.sync();';await saveCurrentProject();await LmDatabaseEditor.sync();
         await unlockChapterEditing();await unlockChapterEditing();await discardChapterEditRecovery();await LmDatabaseEditor.sync();
         if(!LmParagraphModel.toText((await reconnected.adapter.readDocument(secondDocumentId)).paragraphs).includes('Recovery autosave'))throw Error('Discard changed canonical chapter');
         await unlockChapterEditing();document.getElementById('editor').textContent='Local conflict text';parent.__testStage='await saveCurrentProject();await LmDatabaseEditor.sync();';await saveCurrentProject();await LmDatabaseEditor.sync();
         const sourceBody=await reconnected.adapter.readDocument(secondDocumentId);
         await reconnected.adapter.apply(target.projectId,{protocolVersion:1,operationId:crypto.randomUUID(),operations:[{type:'document.patch',id:secondDocumentId,baseRevision:sourceBody.revision,deletedIds:[],upserts:[{...sourceBody.paragraphs[0],orderKey:sourceBody.paragraphs[0].orderKey,text:'Other device chapter',separator:''}]}]});
         await manualSave();try{await LmDatabaseEditor.sync();}catch{}
         if(!LmDatabaseEditor.label().includes('conflict'))throw Error('Chapter conflict status was not shown');
         const conflictIcon=document.querySelector('.linked-editor-cloud');
         if(!conflictIcon||conflictIcon.getAttribute('role')!=='button')throw Error('Cloud conflict action missing');
         conflictIcon.click();
         let choice;
         for(let attempt=0;attempt<100&&!choice;attempt++){choice=[...document.querySelectorAll('button')].find(button=>button.textContent==='Keep my text as new drafts');if(!choice)await new Promise(r=>setTimeout(r,25));}
         if(!choice)throw Error('Conflict choice dialog missing');choice.click();for(let attempt=0;attempt<120&&LmDatabaseEditor.current().error;attempt++)await new Promise(r=>setTimeout(r,25));await LmDatabaseEditor.sync();
         if(!isDraftActive()||!getCleanEditorText().includes('Local conflict'))throw Error('Conflict did not preserve local text as draft');
         if(!LmParagraphModel.toText((await reconnected.adapter.readDocument(secondDocumentId)).paragraphs).includes('Other device'))throw Error('Conflict resolution overwrote server chapter');
         toggleCategoryInputPanel(document.querySelector('[onclick="toggleCategoryInputPanel(this)"]'));
         document.getElementById('newNamingCategoryInp').value='Remote names';document.getElementById('categoryInputSaveBtn').click();
         await LmDatabaseEditor.metadataFlush();
         const category=namingData.categories.find(item=>item.title==='Remote names');if(!category)throw Error('Naming category add failed');
         openNamingEntryPanel(category.id);
         document.getElementById('namingNameInp').value='वीर';document.getElementById('namingDescriptionInp').value='पहला विवरण';document.getElementById('namingSaveBtn').click();
         await LmDatabaseEditor.metadataFlush();
         const name=namingData.entries.find(item=>item.name==='वीर');if(!name)throw Error('Naming add failed');
         activeNamingEntryId=name.id;openNameDetailEditPanel();document.getElementById('namingDescriptionInp').value='संशोधित विवरण';document.getElementById('namingSaveBtn').click();
         await LmDatabaseEditor.metadataFlush();
         openFactComposer();document.getElementById('factKeywordInp').value='परीक्षण तथ्य';document.getElementById('factDescriptionInp').value='स्थायी विवरण';document.getElementById('addFactBtn').click();
         await LmDatabaseEditor.metadataFlush();await LmDatabaseEditor.sync();
         const fact=storyFacts.find(item=>item.keyword==='परीक्षण तथ्य');if(!fact)throw Error('Fact add failed');
         await LmDatabaseEditor.open(reconnected,target.projectId);
         if(namingData.entries.find(item=>item.id===name.id)?.description!=='संशोधित विवरण')throw Error('Naming reopen lost description');
         if(!namingData.entries.find(item=>item.id===name.id)?.descriptionHistory.length)throw Error('Naming description history lost');
         if(!storyFacts.some(item=>item.id===fact.id))throw Error('Facts reopen lost metadata');
         activeNamingEntryId=name.id;await deleteActiveNamingEntry();await LmDatabaseEditor.metadataFlush();
         deleteFact(fact.id);await LmDatabaseEditor.metadataFlush();await LmDatabaseEditor.sync();
         const metadata=(await reconnected.adapter.manifest(target.projectId)).metadata;
         if(!metadata.find(item=>item.kind==='naming-entry'&&item.payload.id===name.id)?.deleted)throw Error('Naming delete tombstone missing');
         if(!metadata.find(item=>item.kind==='fact'&&item.payload.id===fact.id)?.deleted)throw Error('Fact delete tombstone missing');
         lmAdvancedWordEditing.loadDictionaryPayload({version:1,categories:['General'],rules:[
           {id:'rule-first',aliases:['shadow'],replace:'first',category:'General',order:9},
           {id:'rule-second',aliases:['shadow'],replace:'second',category:'General',order:0}
         ]},{projectHandle:null});
         if(!await lmAdvancedWordEditing.flush())throw Error('Dictionary metadata save failed');await LmDatabaseEditor.sync();
         await LmDatabaseEditor.open(reconnected,target.projectId);
         if(lmAdvancedWordEditing.getRules().map(rule=>rule.id).join(',')!=='rule-first,rule-second')throw Error('Dictionary rule priority order changed on reopen');
         if(lmAdvancedWordEditing.runReplacementEngine('shadow').text!=='first')throw Error('Dictionary effective winner changed on reopen');
         const dictionary=await readWordEditingDataFromProject();
         dictionary.rules=dictionary.rules.filter(rule=>rule.id!=='rule-first');lmAdvancedWordEditing.loadDictionaryPayload(dictionary,{projectHandle:null});
         if(!await lmAdvancedWordEditing.flush())throw Error('Dictionary deletion save failed');await LmDatabaseEditor.sync();
         const dictionaryRows=(await reconnected.adapter.manifest(target.projectId)).metadata;
         if(!dictionaryRows.find(row=>row.kind==='dictionary-rule'&&row.payload.id==='rule-first')?.deleted)throw Error('Dictionary delete tombstone missing');
         const renamedId=activeEditorDocument().id;beginChapterTitleEdit();document.getElementById('chapterTitleInput').value='Remote renamed draft';
         if(!await commitChapterTitleEdit())throw Error('Database title commit failed');await LmDatabaseEditor.sync();
         if((await reconnected.adapter.manifest(target.projectId)).documents.find(item=>item.id===renamedId)?.title!=='Remote renamed draft')throw Error('Renamed title not saved');
         const originalFactory=LmRemoteWorkspace;let failOnce=true;
         window.LmRemoteWorkspace={...originalFactory,create(options){const workspace=originalFactory.create(options);return {...workspace,putDatasets(...args){if(failOnce){failOnce=false;return Promise.reject(Error('injected quota failure'));}return workspace.putDatasets(...args);}};}};
         await LmDatabaseEditor.open(reconnected,target.projectId);window.LmRemoteWorkspace=originalFactory;
         try{await LmDatabaseEditor.stageMetadata('failure-test',[{kind:'note',entries:[{id:'retry-note',text:'Durable retry note'}]}]);throw Error('Metadata failure not surfaced')}catch(error){if(!error.message.includes('injected quota'))throw error}
         if(!LmDatabaseEditor.metadataUnsaved())throw Error('Failed metadata not protected');
         try{LmDatabaseEditor.leave();throw Error('Unsafe project close allowed')}catch(error){if(!error.message.includes('Metadata'))throw error}
         try{await LmEditorWorkingCopy.assertCacheResetSafe();throw Error('Unsafe metadata cache reset allowed')}catch(error){if(!error.message.includes('Metadata'))throw error}
         document.querySelector('.linked-editor-cloud').click();
         let retryButton;
         for(let i=0;i<100&&!retryButton;i++){
           retryButton=[...document.querySelectorAll('button')].find(node=>node.textContent==='Retry sync');
           if(!retryButton)await new Promise(r=>setTimeout(r,20));
         }
         if(!retryButton)throw Error('Cloud retry action missing');
         retryButton.click();
         for(let i=0;i<100&&LmDatabaseEditor.metadataUnsaved();i++)await new Promise(r=>setTimeout(r,20));
         await LmDatabaseEditor.sync();
         if(LmDatabaseEditor.metadataUnsaved())throw Error('Successful metadata retry remained blocked');
         if(!(await reconnected.adapter.manifest(target.projectId)).metadata.some(row=>row.kind==='note'&&row.payload.id==='retry-note'))throw Error('Retry note not durable');
         const lazyProjectId=crypto.randomUUID(),lazyDraftId=crypto.randomUUID(),lazyChapterId=crypto.randomUUID();
         await reconnected.adapter.createProject({id:lazyProjectId,title:'Lazy browser fixture',type:'novel',language:'hi'});
         const partId=crypto.randomUUID();
         const operations=[{type:"part.put",id:partId,baseRevision:0,title:"Existing database part",synopsis:"Part notes",orderKey:1024}];
         for(const [id,kind,text] of [[lazyDraftId,'draft','पहला उपलब्ध draft'],[lazyChapterId,'chapter','सर्वर वाला पूरा chapter']]){
           operations.push({type:'document.create',id,title:kind,kind,...(kind==='chapter'?{partId}:{})});
           operations.push({type:'document.patch',id,baseRevision:0,deletedIds:[],upserts:LmParagraphModel.fromText(text).map((p,i)=>({...p,orderKey:(i+1)*1024}))});
         }
         await reconnected.adapter.apply(lazyProjectId,{protocolVersion:1,operationId:crypto.randomUUID(),operations});
         let lazyReads=0,missingOffline=false;
         const lazyConnection={...reconnected,adapter:{...reconnected.adapter,async readDocument(...args){if(missingOffline){const error=Error('synthetic offline');error.status=0;throw error;}lazyReads++;return reconnected.adapter.readDocument(...args);}}};
         await LmDatabaseEditor.open(lazyConnection,lazyProjectId,{documentId:lazyDraftId});
         await new Promise(r=>setTimeout(r,1400));
         if(lazyReads!==1||chapterDrafts[0]._contentLoadState!=='loaded'||chapters[0]._contentLoadState!=='unloaded')throw Error('Lazy open downloaded adjacent chapter or mislabelled placeholders');
         if(chapters[0]._wordCount!==4)throw Error('Unloaded chapter word count missing');
         await openAdvancedEditorSettings();
         const advanced=document.getElementById('advancedEditorSettingsModal');
         LmDatabaseEditor.renderStorageControls?.();
         const size=advanced.querySelector('[data-advanced-runtime-key="globalFontSize"]');
         size.value='22';size.dispatchEvent(new Event('input',{bubbles:true}));
         const saveAdvanced=advanced.querySelector('[data-advanced-settings-footer] .is-primary');
         if(saveAdvanced.disabled)throw Error('Advanced Settings save is blocked');
         saveAdvanced.click();
         for(let i=0;i<100&&projectManifest.globalTextFormatting?.globalFontSize!==22;i++)await new Promise(r=>setTimeout(r,25));
         if(projectManifest.globalTextFormatting?.globalFontSize!==22)throw Error('Advanced Settings Save did not apply font size');
         await LmDatabaseEditor.metadataFlush();
         closeAdvancedEditorSettings();
         await LmDatabaseEditor.persistAdvancedSettings({formatting:{fontSize:22}});
         await LmDatabaseEditor.sync();
         const preferences=await reconnected.adapter.manifest(lazyProjectId);
         if(preferences.documents.find(d=>d.id===lazyChapterId)?.settings?.formatting?.fontSize!==22)throw Error('Unopened chapter formatting was not saved');
         if(!preferences.metadata.some(row=>row.payload.id==='editor-advanced'&&row.payload.globalTextFormatting?.globalFontSize===22))throw Error('Project formatting was not saved');
         if(lazyReads!==1)throw Error('Settings save loaded chapter text');

         const portable={format:NAMING_PORTABLE_FORMAT,version:NAMING_PORTABLE_VERSION,names:[{name:'सर्वर',aliases:[],category:'Remote',description:'Scan fixture'}]};
         await loadPortableNamingImportFile(new File([JSON.stringify(portable)],'fixture.json'));
         if(namingPortableTransferState.stage!=='complete')throw Error('Naming import failed: '+namingPortableTransferState.warning);
         await LmDatabaseEditor.sync();
         const imported=(await reconnected.adapter.manifest(lazyProjectId)).metadata.find(row=>row.kind==='naming-entry'&&row.payload.name==='सर्वर');
         if(!imported||imported.payload.source?.documentId!==lazyChapterId)throw Error('Naming import did not find name in unloaded chapter');
         const exported=portableNamingExportPayload(await LmInitialRendering.ensureFullNamingData());
         if(!exported.names.some(name=>name.name==='सर्वर'))throw Error('Naming export lost imported name');
         if(chapters[0]._contentLoadState!=='unloaded')throw Error('Naming scan changed lazy document state');
         lazyReads=1;
         missingOffline=true;
         try{await LmDatabaseEditor.navigate('chapter',0);throw Error('Unavailable offline chapter opened')}catch(e){if(e.message!=='synthetic offline')throw e;}
         if(activeEditorDocument().id!==lazyDraftId||!getCleanEditorText().includes('पहला उपलब्ध'))throw Error('Failed lazy navigation replaced active text');
         missingOffline=false;expandedPartIndex=-1;renderChapters();
         const partButton=document.querySelector('[onclick="togglePartExpansion(0)"]');
         if(!partButton||partButton.disabled||projectManifest.parts[0].title!=='Existing database part')throw Error('Database Parts were not rendered');
         const partHeader=partButton.closest('.part-header');
         // This fixture navigates programmatically while chapter sections may be collapsed.
         for(let node=partHeader;node&&node!==document.body;node=node.parentElement)if(getComputedStyle(node).display==='none')node.style.setProperty('display','block','important');
         const partSummary=partHeader.querySelector('.part-meta-summary');
         if(!partSummary||partSummary.textContent.includes('Part notes'))throw Error('Part summary still includes synopsis');
         partHeader.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
         await new Promise(resolve=>setTimeout(resolve,500));
         const partPreview=document.querySelector('.part-hover-preview');
         if(!partPreview||partPreview.hidden||!partPreview.textContent.includes('Existing database part')||!partPreview.textContent.includes('Part notes'))throw Error('Part hover preview lacks full title or synopsis');
         if(partPreview.style.bottom!=='auto'||!Number.isFinite(parseFloat(partPreview.style.top))||!Number.isFinite(parseFloat(partPreview.style.left)))throw Error('Part hover preview does not use the details panel anchor positioning');
         const savedPartSynopsis=projectManifest.parts[0].synopsis;
         projectManifest.parts[0].synopsis='  ';showPartHoverPreview(partHeader);
         if(!partPreview.hidden)throw Error('Part without synopsis shows a hover preview');
         projectManifest.parts[0].synopsis=savedPartSynopsis;
         openPartDetailsPanel(0,partHeader.querySelector('.part-details-menu-btn'));
         await new Promise(resolve=>requestAnimationFrame(resolve));
         const roomyPanel=document.getElementById('partDetailsPanel');
         const oldSynopsis=projectManifest.parts[0].synopsis;
         const readOnlySynopsis=document.querySelector('#partSynopsisSummary .part-summary-display');
         const synopsisScroller=readOnlySynopsis.parentElement;
         readOnlySynopsis.textContent='Long read-only synopsis. '.repeat(500);
         if(synopsisScroller.scrollHeight<=synopsisScroller.clientHeight)throw Error('Read-only synopsis cannot scroll');
         const editOverlay=document.querySelector('#partSynopsisSummary > .chapter-title-edit-btn');
         const editBeforeScroll=editOverlay.getBoundingClientRect();
         synopsisScroller.scrollTop=60;
         if(synopsisScroller.scrollTop<=0||getComputedStyle(synopsisScroller).scrollbarWidth!=='none')throw Error('Read-only synopsis scrollbar behavior is incorrect');
         if(Math.abs(editOverlay.getBoundingClientRect().bottom-editBeforeScroll.bottom)>1)throw Error('Synopsis edit button moves when text scrolls');
         if(getComputedStyle(editOverlay).position!=='absolute')throw Error('Synopsis edit button does not float over text');
         if(parseFloat(getComputedStyle(editOverlay).bottom)!==6||parseFloat(getComputedStyle(readOnlySynopsis).paddingRight)!==0)throw Error('Synopsis edit button or full-width text layout is incorrect');
         const roomyWidth=parseFloat(roomyPanel.style.getPropertyValue('--part-details-expanded-width'));
         if(Math.abs(roomyPanel.offsetWidth-Math.min(roomyWidth,innerWidth-24))>2)throw Error('Part details width did not grow by 50 percent');
         readOnlySynopsis.textContent=oldSynopsis;
         synopsisScroller.scrollTop=0;
         const synopsisViewHeight=synopsisScroller.clientHeight;
         const synopsisLabel=document.querySelector('#partSynopsisSummary .chapter-title-display-row > .part-details-kicker');
         if(!synopsisLabel)throw Error('Synopsis label is not inside its field card');
         const labelTop=synopsisLabel.getBoundingClientRect().top;
         beginPartDetailsSummaryEdit();await new Promise(resolve=>requestAnimationFrame(resolve));
         const details=document.getElementById('partDetailsPanel'),synopsisInput=document.getElementById('partDetailsSynopsisInp');
         if(details.style.bottom!=='auto'||!Number.isFinite(parseFloat(details.style.top)))throw Error('Part details did not use its original anchor positioning');
         if(getComputedStyle(synopsisInput).scrollbarWidth!=='none')throw Error('Part synopsis scrollbar is visible');
         if(Math.abs(synopsisInput.offsetHeight-synopsisViewHeight)>1)throw Error('Synopsis editor height differs from its read-only view: '+synopsisInput.offsetHeight+' / '+synopsisViewHeight);
         if(Math.abs(synopsisLabel.getBoundingClientRect().top-labelTop)>1)throw Error('Synopsis label moved when editing started');
         synopsisInput.style.height='120px';
         await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
         deactivatePartDetailsFieldEdit('partSynopsisSummary','partDetailsSynopsisInp');
         if(Math.abs(readOnlySynopsis.offsetHeight-120)>1)throw Error('Read-only synopsis did not retain the resized editor height');
         const contentBox=readOnlySynopsis.parentElement.getBoundingClientRect();
         if(Math.abs(contentBox.bottom-readOnlySynopsis.getBoundingClientRect().bottom)>1)throw Error('Extra gap remains below read-only synopsis');
         closePartDetailsPanel();hidePartHoverPreview();
         partButton.click();
         document.querySelector('[onclick="handleChapterItemClick(event, 0)"]').click();
         for(let attempt=0;attempt<100&&activeEditorDocument().id!==lazyChapterId;attempt++)await new Promise(r=>setTimeout(r,25));
         if(activeEditorDocument().id!==lazyChapterId||!getCleanEditorText().includes('पूरा chapter')||lazyReads!==2)throw Error('Selected chapter not loaded correctly');
         missingOffline=true;await LmDatabaseEditor.navigate('draft',0);
         if(activeEditorDocument().id!==lazyDraftId||lazyReads!==2)throw Error('Cached draft did not open offline');
         missingOffline=false;
         document.getElementById('storySummaryTitle').click();
         document.querySelector('[onclick="beginStoryInfoEdit()"]').click();
         document.getElementById('storyTitleInp').value='Renamed database project';
         document.getElementById('storyAuthorInp').value='Database Author';markStoryInfoEdited();
         document.getElementById('storyInfoSaveBtn').click();
         for(let i=0;i<100&&projectManifest.title!=='Renamed database project';i++)await new Promise(r=>setTimeout(r,25));
         const info=(await reconnected.adapter.manifest(lazyProjectId)).project;
         if(info.title!=='Renamed database project'||info.metadata.author!=='Database Author')throw Error('Project Info form did not save to Database');
         lmAdvancedWordEditing.loadDictionaryPayload({version:1,categories:['General'],rules:[{id:'bulk-draft',aliases:['draft'],replace:'लेखन',category:'General'},{id:'bulk-chapter',aliases:['chapter'],replace:'अध्याय',category:'General'}]},{projectHandle:null});
         await lmAdvancedWordEditing.flush();await LmDatabaseEditor.sync();
         const bulkResult=await lmAdvancedWordEditing.applyDictionaryToAllDrafts();
         if(!bulkResult.changed||bulkResult.count!==2||!getCleanEditorText().includes('लेखन'))throw Error('Database dictionary bulk action failed');
         await LmDatabaseEditor.sync();
         if(!LmParagraphModel.toText((await reconnected.adapter.readDocument(lazyChapterId)).paragraphs).includes('अध्याय'))throw Error('Bulk action skipped saved chapter');
         const bigStore=await LmWorkingStore.open();
         const bigWorkspace=LmRemoteWorkspace.create({connection:lazyConnection,store:bigStore});
         const bigText=Array.from({length:1501},(_,i)=>'draft '+i).join(String.fromCharCode(10));
         const bigId=await bigWorkspace.createDocument(lazyProjectId,{title:'Large browser draft',text:bigText});await bigWorkspace.flush(lazyProjectId);bigStore.close();
         await LmDatabaseEditor.open(lazyConnection,lazyProjectId,{documentId:bigId});
         const bigResult=await lmAdvancedWordEditing.applyDictionaryToAllDrafts();
         if(!bigResult.changed||bigResult.count!==1501)throw Error('Large dictionary action did not cover every paragraph: '+JSON.stringify(bigResult));
         await LmDatabaseEditor.sync();
         const bigSaved=await reconnected.adapter.readDocument(bigId);
         if(bigSaved.paragraphs.length!==1501||bigSaved.paragraphs.some(p=>p.text.includes('draft')))throw Error('Large staged editor save incomplete');
         selectedDraftIndexes.clear();selectedDraftIndexes.add(chapterDrafts.findIndex(d=>d.id===lazyDraftId));selectedDraftIndexes.add(chapterDrafts.findIndex(d=>d.id===bigId));
         openDraftMergePanel();if(document.getElementById('draftDetailsPanel').hidden)throw Error('Database merge panel did not open');
         await confirmDraftMerge(true);await LmDatabaseEditor.sync();
         const copyMergeId=activeEditorDocument().id;
         if(copyMergeId===bigId||copyMergeId===lazyDraftId||!getCleanEditorText().includes('पहला उपलब्ध लेखन'))throw Error('Copy & Merge did not open merged text');
         if((await reconnected.adapter.manifest(lazyProjectId)).documents.find(d=>d.id===lazyDraftId).deleted)throw Error('Copy merge removed source');
         selectedDraftIndexes.clear();selectedDraftIndexes.add(chapterDrafts.findIndex(d=>d.id===lazyDraftId));selectedDraftIndexes.add(chapterDrafts.findIndex(d=>d.id===bigId));
         openDraftMergePanel();await confirmDraftMerge(false);await LmDatabaseEditor.sync();
         const mergeManifest=await reconnected.adapter.manifest(lazyProjectId);
         if(!mergeManifest.documents.find(d=>d.id===lazyDraftId).deleted||!mergeManifest.documents.find(d=>d.id===bigId).deleted||mergeManifest.documents.find(d=>d.id===copyMergeId).deleted)throw Error('Merge source deletion/preserved copy incorrect');
         const refreshId=activeEditorDocument().id,refreshText=getCleanEditorText(),refreshMetadata=mergeManifest.documents.find(d=>d.id===refreshId);
         await reconnected.adapter.apply(lazyProjectId,{protocolVersion:1,operationId:crypto.randomUUID(),operations:[{type:'document.patch',id:refreshId,baseRevision:refreshMetadata.revision,title:'Other device title',upserts:[],deletedIds:[]}]});
         document.querySelector('.linked-editor-cloud').click();
         for(let i=0;i<100&&!([...document.querySelectorAll('button')].find(n=>n.textContent==='Retry sync'));i++)await new Promise(r=>setTimeout(r,20));
         [...document.querySelectorAll('button')].find(n=>n.textContent==='Retry sync').click();
         for(let attempt=0;attempt<100&&activeEditorDocument().title!=='Other device title';attempt++)await new Promise(r=>setTimeout(r,50));
         if(activeEditorDocument().title!=='Other device title'||getCleanEditorText()!==refreshText)throw Error('Sync did not refresh remote metadata while preserving selected text');




         const draftCount=chapterDrafts.length;
         const controls=['editorAutoScrollApplyAllBtn','editorAutoScrollClickRepositionToggleBtn','toolDockToggle','wordEditingCollectSettingsBtn'];
         if(controls.some(id=>document.getElementById(id)?.hasAttribute('data-database-disabled')))throw Error('Database filter disabled an editor control');
         document.getElementById('toolDockToggle').click();
         if(document.getElementById('toolDockToggle').getAttribute('aria-expanded')!=='true')throw Error('Writing Tools did not open');
         document.getElementById('toolDockToggle').click();
         const trigger=document.getElementById('textImportTrigger');
         if(trigger.disabled)throw Error('Text Import trigger is disabled');
         trigger.click();
         if(document.getElementById('textImportModal')?.hidden!==false)throw Error('Text Import trigger did not open the panel');
         openDroppedTextImportText('A raw draft from text import '.repeat(textImportActionMinimumWords()));
         await runRawTextImport();
         if(!getCleanEditorText().includes('A raw draft from text import'))throw Error('Raw imported draft was not opened: '+textImportState?.error);
         await LmTextImportProgress.apply({importTarget:'chapters',remainderText:'Keep this remainder'},[{title:'Imported chapter fixture',text:'Chapter imported from text'}]);
         await LmDatabaseEditor.sync();
         const importedDocs=(await reconnected.adapter.manifest(lazyProjectId)).documents;
         if(!importedDocs.some(doc=>doc.title==='Imported chapter fixture'&&doc.part_id===partId))throw Error('Advanced import did not save chapter in the Part');
         if(importedDocs.filter(doc=>doc.kind==='draft'&&!doc.deleted).length!==draftCount+2)throw Error('Raw draft and advanced remainder not persisted');

         await LmDatabaseEditor.deletePart(0);
         const detached=(await reconnected.adapter.manifest(lazyProjectId));
         if(!detached.parts.find(part=>part.id===partId)?.deleted||detached.documents.find(doc=>doc.id===lazyChapterId)?.part_id!==null)throw Error('Part deletion did not move chapter to Raw');
         await LmDatabaseEditor.moveChaptersToDraft([chapters.findIndex(item=>item.id===lazyChapterId)]);
         await LmDatabaseEditor.sync();
         const converted=(await reconnected.adapter.manifest(lazyProjectId)).documents.find(doc=>doc.id===lazyChapterId);
         if(converted?.kind!=='draft'||activeEditorDocument()?.id!==lazyChapterId)throw Error('Saved chapter did not become active draft');
         const linkedFolder=await (await navigator.storage.getDirectory()).getDirectoryHandle('navigation-linked-fixture',{create:true});
         const linkedIO=LmLocalFolderAdapter.create(linkedFolder);
         await linkedIO.writeJson('Chapters_info.json',{title:'Linked navigation fixture',type:'novel',language:'en',chapters:[],parts:[]});
         await linkedIO.writeJson('Story_Drafts.json',{drafts:[{id:'navigation-draft',title:'Draft',contentPath:'Drafts/one.txt'}]});
         await linkedIO.writeText('Drafts/one.txt','Local original text');
         const linkedEngine=LmFolderSync.create(linkedFolder,reconnected);
         const linkedResult=await linkedEngine.sync({linkNew:true});
         await LmDatabasePanel.rememberLibraryFolder(linkedFolder,linkedResult.projectId,reconnected);
         const navigationLease=await LmProjectSession.acquire(reconnected,linkedResult.projectId);
         const navigationDoc=(await reconnected.adapter.manifest(linkedResult.projectId)).documents.find(doc=>doc.kind==='draft');
         await reconnected.adapter.updateDocument(linkedResult.projectId,navigationDoc.id,navigationDoc.revision,{title:'Remote renamed'});
         await navigationLease.release();
         await showMyFolderLibrary();
         const navigationLibrary=document.getElementById('myFolderLibrary');
         const navigationButton=[...navigationLibrary.querySelectorAll('.story-library-story-btn')].find(node=>node.textContent.includes('Linked navigation fixture'));
         if(!navigationButton)throw Error('Linked navigation project missing');
         if(navigationButton.dataset.projectSource!=='synced'||!navigationButton.textContent.includes('Cloud Linked'))throw Error('Saved linked state must appear before the project has been opened');
         const readHandle=readStoredDirectoryHandle;
         const picker=window.showDirectoryPicker;
         const desktopTabHost=window.LmProjectTabsHost;
         // This fixture exercises the inline reconnect path. The desktop tab
         // host and its iframe prompts are exercised by the live-tabs fixture.
         window.LmProjectTabsHost={...desktopTabHost,shouldIntercept:()=>false};
         const staleKey='lekhak-linked-folder:'+JSON.stringify([reconnected.profile.instanceId,reconnected.profile.userId])+':'+linkedResult.projectId;
         window.readStoredDirectoryHandle=async key=>key===staleKey?{queryPermission:()=>new Promise(()=>{})}:readHandle(key);
         window.showDirectoryPicker=async()=>linkedFolder;
         navigationButton.click();
         let reconnect;
         for(let i=0;i<250&&!reconnect;i++){
           reconnect=document.querySelector('dialog[aria-label="Reconnect linked folder"][open]');
           if(!reconnect)await new Promise(r=>setTimeout(r,25));
         }
         if(!reconnect)throw Error('Stale folder handle did not offer reconnect: '+JSON.stringify({
           status:navigationLibrary.querySelector('[role="alert"]')?.textContent,
           row:navigationButton.closest('.story-library-action-row')?.textContent,
           tabs:LmProjectTabsHost?.snapshot().records.map(row=>({title:row.title,booting:row.booting,dialogs:row.win?.document.querySelectorAll('dialog[open]').length}))
         }));
         const gateRect=reconnect.getBoundingClientRect();
         if(Math.abs(gateRect.x+gateRect.width/2-innerWidth/2)>4||Math.abs(gateRect.y+gateRect.height/2-innerHeight/2)>4)throw Error('Folder access panel is not centered');
         if(!reconnect.querySelector('[aria-label="Close folder access"]')||![...reconnect.querySelectorAll('button')].some(node=>node.textContent==='Make Cloud Only'))throw Error('Folder access actions are incomplete');
         if([...reconnect.querySelectorAll('button')].some(node=>node.textContent==='Cancel'))throw Error('Folder access must use the close icon');
         [...reconnect.querySelectorAll('button')].find(node=>node.textContent==='Reconnect Folder').click();

         let navigationReview;
         for(let i=0;i<200&&!navigationReview;i++){
           navigationReview=[...document.querySelectorAll('.linked-review-dialog[open]')].find(node=>node.textContent.includes('Review project changes'));
           if(!navigationReview)await new Promise(r=>setTimeout(r,25));
         }
         if(!navigationReview)throw Error('Library click did not open linked review: '+navigationLibrary.querySelector('[role="alert"]').textContent);
         [...navigationReview.querySelectorAll('button')].find(node=>node.textContent==='Cancel').click();
         for(let i=0;i<100&&!navigationButton.querySelector('.library-project-open-status')?.textContent.includes('cancelled');i++)await new Promise(r=>setTimeout(r,20));
         if(!navigationButton.querySelector('.library-project-open-status')?.textContent.includes('cancelled'))throw Error('Review cancellation did not return to the project row');
         window.readStoredDirectoryHandle=readHandle;window.showDirectoryPicker=picker;
         const persistHandle=saveStoredDirectoryHandle;
         window.saveStoredDirectoryHandle=async(value,key)=>{
           if(Array.isArray(value)&&value.some(entry=>entry.handle))throw Error('Failed to write blobs (Error)');
           return persistHandle(value,key);
         };
         navigationButton.click();
         navigationReview=null;
         for(let i=0;i<200&&!navigationReview;i++){
           navigationReview=[...document.querySelectorAll('.linked-review-dialog[open]')].find(node=>node.textContent.includes('Review project changes'));
           if(!navigationReview)await new Promise(r=>setTimeout(r,25));
         }
         if(!navigationReview)throw Error('Retry did not open linked review');
         for(const select of navigationReview.querySelectorAll('select')){
           if([...select.options].some(option=>option.value==='cloud')){select.value='cloud';select.dispatchEvent(new Event('change',{bubbles:true}));}
         }
         [...navigationReview.querySelectorAll('button')].find(node=>node.textContent==='Apply choices & open').click();
         for(let i=0;i<300&&(LmDatabaseEditor.active()||isProjectDataLoading);i++)await new Promise(r=>setTimeout(r,25));
         if(LmDatabaseEditor.active()||!projectDirectoryHandle||!await projectDirectoryHandle.isSameEntry(linkedFolder))
           throw Error('Linked project did not open the local folder editor: '+navigationReview.querySelector('[role="alert"]').textContent);
         if(new URLSearchParams(location.search).has('databaseProject'))throw Error('Linked editor retained the cloud-only route');
         if(LmProjectRepository.sessions.current()?.mode!=='hybrid')throw Error('Linked editor storage binding is not hybrid');
         window.LmProjectTabsHost=desktopTabHost;
         const libraryMetadata=await readStoredDirectoryHandle('opened-project-history-metadata-v2');
         if(libraryMetadata?.version!==2||libraryMetadata.projects.some(entry=>'handle' in entry))throw Error('Library metadata still contains native handles');
         if(document.getElementById('miniFloatingReminder')?.textContent.includes('library entry could not be saved'))throw Error('Native handle serialization still blocked project history');
         window.saveStoredDirectoryHandle=persistHandle;
         await switchDraft(0);
         document.getElementById('editor').textContent='Saved in local folder and cloud';
         document.getElementById('editor').dispatchEvent(new InputEvent('input',{bubbles:true}));
         await manualSave();
         if(await linkedIO.readText('Drafts/one.txt')!=='Saved in local folder and cloud')throw Error('Linked manual save missed local file');
         window.dispatchEvent(new CustomEvent('lm-local-save-status',{detail:'saved'}));
         let bothSaved=false;
         for(let i=0;i<150&&!bothSaved;i++){
           bothSaved=LmParagraphModel.toText((await reconnected.adapter.readDocument(navigationDoc.id)).paragraphs)==='Saved in local folder and cloud';
           if(!bothSaved)await new Promise(r=>setTimeout(r,100));
         }
         if(!bothSaved)throw Error('Linked manual save did not reach cloud: '+document.querySelector('.linked-editor-cloud')?.title);
         await showMyFolderLibrary();
         const linkedRow=[...document.querySelectorAll('#myFolderLibrary .story-library-story-btn')].find(node=>node.textContent.includes('Linked navigation fixture'));
         if(!linkedRow||linkedRow.dataset.projectSource!=='synced')throw Error('Reconnected local project is not shown as Cloud Linked in My Library');
         document.getElementById('myFolderLibrary').close();
         if(new URLSearchParams(location.search).get('linkedProject')!==linkedResult.projectId)throw Error('Linked route lost project identity');
         const savedWorkspaceReader=readWorkspaceHandle;
         window.readWorkspaceHandle=()=>new Promise(()=>{});
         await init();
         window.readWorkspaceHandle=savedWorkspaceReader;
         if(LmDatabaseEditor.active()||LmProjectRepository.sessions.current()?.mode!=='hybrid'||getCleanEditorText()!=='Saved in local folder and cloud')
           throw Error('Linked startup did not restore selected saved data '+JSON.stringify({cloud:LmDatabaseEditor.active(),binding:LmProjectRepository.sessions.current()?.mode,text:getCleanEditorText(),gate:document.getElementById('projectGateBody')?.textContent,reminder:document.getElementById('miniFloatingReminder')?.textContent}));
         await linkedEngine.close();
         LmLinkedReview.abortOpen(projectDirectoryHandle);LmFolderSync.releaseLocalEditor();

         parent.__linkedReloadURL=location.href;
         parent.__databaseScreenshotRequested='database-editor';
         for(let attempt=0;attempt<50&&parent.__databaseScreenshotRequested;attempt++)await new Promise(r=>setTimeout(r,50));
         LmDatabaseEditor.leave();
       })()\`);
       const restoredPage=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
       frame.src=window.__linkedReloadURL;
       await restoredPage;
       let startupReady=false;
       for(let i=0;i<400&&!startupReady;i++){
         startupReady=frame.contentWindow.LmProjectRepository?.sessions.current()?.mode==='hybrid'&&frame.contentDocument.getElementById('editor')?.textContent==='Saved in local folder and cloud';
         if(!startupReady)await new Promise(r=>setTimeout(r,25));
       }
       if(!startupReady)throw Error('Full-page linked startup did not restore saved data: '+frame.contentDocument.getElementById('projectGateBody')?.textContent+' / '+frame.contentDocument.getElementById('miniFloatingReminder')?.textContent);
       await frame.contentWindow.eval(\`(async()=>{
         const routeBefore=location.href;
         const connectionBefore=await LmDatabaseProfiles.resume(new URLSearchParams(location.search).get('linkedProfile'));
         const localChoiceBefore=sessionStorage.getItem('lm_local_workspace_only');
         let pickerCalled=false;const originalPicker=window.showDirectoryPicker;
         window.showDirectoryPicker=async()=>{pickerCalled=true;throw Error('Workspace picker must not open inside editor');};
         showProjectGate('Missing Trash/draft_01.txt');
         const failure=document.getElementById('editorProjectLoadFailure');
         if(!failure?.open||document.getElementById('project-gate')?.classList.contains('is-visible'))throw Error('Editor load error opened the Home workspace chooser');
         if(failure.textContent.includes('Choose Folder'))throw Error('Editor recovery has a workspace picker action');
         await selectLocalProjectFolder();
         if(pickerCalled||location.href!==routeBefore||sessionStorage.getItem('lm_local_workspace_only')!==localChoiceBefore)throw Error('Editor workspace action changed the cloud session');
         const connectionAfter=await LmDatabaseProfiles.resume(connectionBefore.profile.id);
         if(!connectionAfter||connectionAfter.profile.userId!==connectionBefore.profile.userId)throw Error('Editor recovery logged out the account');
         document.getElementById('editorProjectLoadFailure').close();window.showDirectoryPicker=originalPicker;
         const another=await (await navigator.storage.getDirectory()).getDirectoryHandle('unlinked-startup-fixture',{create:true});
         const io=LmLocalFolderAdapter.create(another);
         await io.writeJson('Chapters_info.json',{title:'Other local project',type:'story',language:'en',chapters:[],parts:[]});
         await io.writeJson('Story_Drafts.json',{drafts:[{id:'local-only-draft',title:'Local draft',contentPath:'Drafts/local.txt'}]});
         await io.writeText('Drafts/local.txt','Another project text');
         setLocalProjectSession(true);
         await loadLocalProject(another,false,{typeFolderName:'@external-other'});
         if(new URLSearchParams(location.search).has('linkedProject')||new URLSearchParams(location.search).has('databaseProject'))throw Error('Previous cloud identity remained on another local project');
         if(LmProjectRepository.sessions.current()?.mode!=='local')throw Error('Other local project kept the hybrid storage binding');
         const beforeCancel=location.href;
         setLocalProjectSession(false);
         const accountLocalScope='@external-'+crypto.randomUUID();
         const accountTabHost=window.LmProjectTabsHost;
         window.LmProjectTabsHost={...accountTabHost,shouldIntercept:()=>false};
         const chooseLocal=async choice=>{
           const task=openProjectFromLibrary(async()=>({handle:another,typeFolderName:accountLocalScope,askCloudUpload:true,accountConnection:connectionAfter}),{throwErrors:true});
           let prompt;
           for(let i=0;i<200&&!prompt;i++){prompt=[...document.querySelectorAll('.lm-app-panel')].find(node=>node.textContent.includes('Upload this project to Cloud?'));if(!prompt)await new Promise(r=>setTimeout(r,20));}
           if(!prompt)throw Error('Local project choice panel did not open');
           [...prompt.querySelectorAll('button')].find(node=>node.textContent===choice).click();await task;
         };
         await chooseLocal('Cancel');
         if(location.href!==beforeCancel||projectDirectoryHandle!==another||!await LmDatabaseProfiles.resume(connectionAfter.profile.id))throw Error('Cancelling a local open changed the project or account');
         await chooseLocal('Open locally');
         const localRoute=new URLSearchParams(location.search);
         if(!localRoute.get('localProject')||localRoute.get('localProfile')!==connectionAfter.profile.id)throw Error('Local selection did not preserve its exact folder and cloud account in navigation');
         if(!readAccountRecentProjects(connectionAfter).some(item=>item.folderName===another.name&&item.source==='local'))throw Error('Local folder did not enter the signed-in account Recent list');
         const beforeRecent=readAccountRecentProjects(connectionAfter).find(item=>item.folderName===another.name);
         await openProjectFromLibrary(async()=>({handle:another,typeFolderName:'@external-'+crypto.randomUUID(),askCloudUpload:true,accountConnection:connectionAfter}),{throwErrors:true});
         const afterRecent=readAccountRecentProjects(connectionAfter).filter(item=>item.folderName===another.name);
         if(afterRecent.length!==1||afterRecent[0].id!==beforeRecent.id)throw Error('Reopening an existing account folder added a duplicate Recent path');
         if([...document.querySelectorAll('.lm-app-panel')].some(node=>node.textContent.includes('Upload this project to Cloud?')))throw Error('Known recent folder asked for upload instead of opening directly');
         parent.__accountLocalReloadURL=location.href;
         window.LmProjectTabsHost=accountTabHost;
       })()\`);
       const localReload=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
       frame.src=window.__accountLocalReloadURL;await localReload;
       let localReady=false;
       for(let i=0;i<300&&!localReady;i++){
         localReady=frame.contentDocument.getElementById('editor')?.textContent==='Another project text'&&frame.contentWindow.LmProjectRepository?.sessions.current()?.mode==='local';
         if(!localReady)await new Promise(r=>setTimeout(r,25));
       }
       if(!localReady)throw Error('Explicit local startup restored the wrong project or failed: '+frame.contentDocument.getElementById('editorProjectLoadFailure')?.textContent);
       const restoredAccount=await frame.contentWindow.LmDatabaseProfiles.resume(new URL(window.__accountLocalReloadURL).searchParams.get('localProfile'));
       if(!restoredAccount)throw Error('Local startup lost the signed-in account');
       await frame.contentWindow.eval(\`(async()=>{
         const connection=await LmDatabaseProfiles.resume(new URLSearchParams(location.search).get('localProfile'));
         const handle=await (await navigator.storage.getDirectory()).getDirectoryHandle('new-upload-account-fixture',{create:true}),typeFolderName='@external-'+crypto.randomUUID();
         const uploadIo=LmLocalFolderAdapter.create(handle);
         await uploadIo.writeJson('Chapters_info.json',{title:'New upload account fixture',type:'story',language:'en',chapters:[],parts:[]});
         await uploadIo.writeJson('Story_Drafts.json',{drafts:[{id:'upload-draft',title:'Local draft',contentPath:'Drafts/local.txt'}]});
         await uploadIo.writeText('Drafts/local.txt','Another project text');
         const task=openProjectFromLibrary(async()=>({handle,typeFolderName,askCloudUpload:true,accountConnection:connection}),{throwErrors:true});
         let prompt;
         for(let i=0;i<200&&!prompt;i++){prompt=[...document.querySelectorAll('.lm-app-panel')].find(node=>node.textContent.includes('Upload this project to Cloud?'));if(!prompt)await new Promise(r=>setTimeout(r,20));}
         if(!prompt)throw Error('Upload choice did not appear for signed-in local editor');
         [...prompt.querySelectorAll('button')].find(node=>node.textContent==='Upload to Cloud').click();
         await task;
         if(!await LmDatabaseProfiles.resume(connection.profile.id)||LmProjectRepository.sessions.current()?.mode!=='hybrid')throw Error('Upload lost the account or failed to activate the uploaded local folder');
         if(!await projectDirectoryHandle.isSameEntry(handle)||document.getElementById('editor').textContent!=='Another project text')throw Error('Upload switched to the old local project: '+projectDirectoryHandle?.name+' / '+document.getElementById('editor').textContent);
       })()\`);
       results.push('PASS local open / cancel / account-specific Recent / exact selected folder across full-page startup');
       results.push('PASS Upload to Cloud from signed-in local editor / same folder and text / account retained');
       await frame.contentWindow.eval(\`(async()=>{
         const storage=await navigator.storage.getDirectory();
         const root=await storage.getDirectoryHandle('guest-library-context-fixture',{create:true});
         const novels=await root.getDirectoryHandle('Novels',{create:true});
         for(const name of ['Guest story A','Guest story B']){
           const folder=await novels.getDirectoryHandle(name,{create:true});
           await LmLocalFolderAdapter.create(folder).writeJson('Chapters_info.json',{title:name,type:'novel',language:'en',chapters:[],parts:[]});
         }
         const external=await storage.getDirectoryHandle('guest-external-recent-fixture',{create:true});
         const io=LmLocalFolderAdapter.create(external);
         await io.writeJson('Chapters_info.json',{title:'Guest external recent',type:'story',language:'en',chapters:[],parts:[]});
         await io.writeJson('Story_Drafts.json',{drafts:[{id:'guest-draft',title:'Guest draft',contentPath:'Drafts/guest.txt'}]});
         await io.writeText('Drafts/guest.txt','Guest external story text');
         await saveWorkspaceHandle(root);workspaceDirectoryHandle=root;
         await LmLocalFolderAdapter.create(root).writeJson('Local_Project_Library.json',{version:1,projects:[]});
         setLocalProjectSession(true);await loadLocalProject(external,true,{typeFolderName:'@external-guest-recent',localOnly:true});
         await finishProjectLibraryOpen({id:'guest-recent',handle:external,typeFolderName:'@external-guest-recent'},{title:'Guest external recent',type:'story'});
         parent.__guestLibraryReloadURL=location.href;
         LmLinkedReview.abortOpen(projectDirectoryHandle);LmFolderSync.releaseLocalEditor();
       })()\`);
       const guestReload=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));
       frame.src=window.__guestLibraryReloadURL;await guestReload;
       let guestReady=false;
       for(let i=0;i<300&&!guestReady;i++){
         guestReady=frame.contentDocument.getElementById('editor')?.textContent==='Guest external story text';
         if(!guestReady)await new Promise(r=>setTimeout(r,25));
       }
       if(!guestReady)throw Error('Guest external project did not restore');
       await frame.contentWindow.eval(\`(async()=>{
         if(workspaceDirectoryHandle?.name!=='guest-library-context-fixture')throw Error('Guest library context was not restored');
         await showMyFolderLibrary();
         const library=document.getElementById('myFolderLibrary');
         if(!library.textContent.includes('Guest story A')||!library.textContent.includes('Guest story B'))throw Error('Nested guest workspace projects missing from My Library');
         if(library.querySelector('[data-library-transfer="upload"],[data-library-transfer="cloud-info"]'))throw Error('Guest library contains cloud action buttons');
         library.close();await renderRecentProjectsList();
         if(!document.getElementById('storyLibraryList').textContent.includes('Guest external recent'))throw Error('External guest project missing from editor Recent');
         const root=workspaceDirectoryHandle,target=await (await root.getDirectoryHandle('Novels')).getDirectoryHandle('Guest story A');
         const io=LmLocalFolderAdapter.create(target);
         await io.writeJson('Story_Drafts.json',{drafts:[{id:'tab-target-draft',title:'Tab target',contentPath:'Drafts/target.txt'}]});
         await io.writeText('Drafts/target.txt','Target project tab text');
         await withProjectHistoryLock(async()=>{
           const rows=await readProjectHistoryEntries();
           await writeProjectHistoryEntries([...rows,{id:'guest-tab-target',title:'Guest story A',folderName:'Guest story A',typeFolderName:'Novels',handle:target,type:'novel',lastOpenedAt:new Date().toISOString()}],{refreshHandleId:'guest-tab-target'});
         });
         closeStoryLibraryPanel();requestProjectTabsRefresh();
         parent.__testStage='live-tabs: initial editor';
         const before=document.getElementById('editor');
         before.textContent='Saved before project tab switch';
         parent.__testStage='live-tabs: library picker';
         document.querySelector('.project-tab-add').click();
         let targetButton;
         for(let i=0;i<200&&!targetButton;i++){targetButton=[...document.querySelectorAll('#myFolderLibrary [data-folder-library-project]')].find(node=>node.textContent.includes('Guest story A'));if(!targetButton)await new Promise(r=>setTimeout(r,25));}
         if(!targetButton)throw Error('New tab picker did not show My Library projects');
         if(![...document.querySelectorAll('.project-tab-picker-actions button')].some(button=>button.textContent.includes('Open Local File')&&!button.disabled))throw Error('Local file action is unavailable');
         if(document.querySelectorAll('#recentProjectTabs .recent-project-tab').length!==1)throw Error('Unopened recents leaked into the open tab strip');
         parent.__testStage='live-tabs: launching second editor';
         const panel=document.getElementById('myFolderLibrary'),plus=document.querySelector('.project-tab-add');
         for(let i=0;i<100&&targetButton.querySelector('span');i++)await new Promise(r=>setTimeout(r,20));
         if(panel.matches(':modal'))throw Error('The plus picker must not dim or blur the editor');
         for(const button of panel.querySelectorAll('.story-library-story-btn')){
           const style=getComputedStyle(button);
           if(parseFloat(style.paddingLeft)>8||parseFloat(style.paddingRight)>8)throw Error('The tab picker still reserves space for hidden library icons or actions');
         }
         const loadingList=panel.querySelector('.story-library-list');
         const heldRows=[...loadingList.childNodes];
         showProjectListLoading(loadingList,'tab-picker');
         const skeleton=loadingList.querySelector('.project-library-skeleton-row');
         if(skeleton.getBoundingClientRect().height!==32||getComputedStyle(skeleton.querySelector('.project-library-skeleton-icon')).display!=='none'||getComputedStyle(skeleton.querySelector('.project-library-skeleton-meta')).display!=='none')throw Error('The tab picker shimmer still uses the large My Library layout');
         loadingList.replaceChildren(...heldRows);

         const panelStyle=getComputedStyle(panel),listStyle=getComputedStyle(panel.querySelector('.story-library-list'));
         if(!panelStyle.backdropFilter.includes('blur'))throw Error('The compact picker lost its glass background');
         if(parseFloat(listStyle.borderTopWidth)!==0)throw Error('The extra top list divider is still visible');
         const footer=panel.querySelector('.project-tab-picker-actions'),footerButtons=footer.querySelectorAll('button');
         if(getComputedStyle(footer).flexDirection!=='row'||Math.abs(footerButtons[0].getBoundingClientRect().top-footerButtons[1].getBoundingClientRect().top)>1)throw Error('The two footer buttons are not side by side');
         if(parseFloat(getComputedStyle(footer).borderTopWidth)===0)throw Error('The bottom separator was removed');

         if(panel.querySelector('.story-library-story-btn small'))throw Error('Extra project details remained in the compact picker');
         if(Math.abs(panel.getBoundingClientRect().top-plus.getBoundingClientRect().bottom-5)>2)throw Error('The picker is not below the plus button');
         targetButton.click();
         if(LmProjectTabsHost.snapshot().active!=='base')throw Error('Opening a project hid the current editor before it was ready');
         let second;
         for(let i=0;i<400;i++){second=LmProjectTabsHost.snapshot().records.find(record=>record.frame);if(second&&!second.booting)break;await new Promise(r=>setTimeout(r,25));}
         if(!second||second.booting)throw Error('New project tab did not finish opening');
         parent.__testStage='live-tabs: verifying retained editor';
         const secondWindow=second.win;
         for(let i=0;i<200&&secondWindow.document.getElementById('editor')?.textContent!=='Target project tab text';i++)await new Promise(r=>setTimeout(r,25));
         if(secondWindow.document.getElementById('editor')?.textContent!=='Target project tab text')throw Error('New project tab loaded the wrong content');
         if(document.getElementById('editor')!==before||before.textContent!=='Saved before project tab switch')throw Error('Background editor was replaced');
         const start=performance.now();LmProjectTabsHost.activate('base');
         if(performance.now()-start>150||second.frame.hidden!==true)throw Error('Switching an open tab repeated project loading');
         LmProjectTabsHost.activate(second.id);
         if(second.win!==secondWindow||second.frame.hidden)throw Error('Returning to a tab reloaded its editor');
         const tabTargetHandle=await (await workspaceDirectoryHandle.getDirectoryHandle('Novels')).getDirectoryHandle('Guest story A');
         await LmProjectTabsHost.openLocal(window,{handle:tabTargetHandle});
         if(LmProjectTabsHost.snapshot().records.length!==2)throw Error('An already open native folder created a duplicate tab');
         secondWindow.document.getElementById('editor').textContent='Saved when closing a tab';
         const closePromise=LmProjectTabsHost.close(second.id);
         if(LmProjectTabsHost.snapshot().records.some(row=>row.id===second.id)||LmProjectTabsHost.snapshot().active!=='base')throw Error('Closing waited for saving before hiding the tab');
         await closePromise;
         if(LmProjectTabsHost.snapshot().records.length!==1||LmProjectTabsHost.snapshot().active!=='base')throw Error('Closing a tab did not restore its retained neighbour');
         if(await LmLocalFolderAdapter.create(tabTargetHandle).readText('Drafts/target.txt')!=='Saved when closing a tab')throw Error('Closing a tab lost its edits');
         await LmProjectTabPage.prepareClose();
         const external=await (await navigator.storage.getDirectory()).getDirectoryHandle('guest-external-recent-fixture');
         if(await LmLocalFolderAdapter.create(external).readText('Drafts/guest.txt')!=='Saved before project tab switch')throw Error('Background editor edit was not saved');
         parent.__testStage='live-tabs: cloud background sessions';
         const cloudConnection=await LmDatabaseProfiles.connect({id:'background-tab-test',name:'Background tab test',baseUrl:'http://127.0.0.1:'+new URLSearchParams(parent.location.search).get('apiPort'),token:'browser-synthetic-token'});
         const cloudTabs=[];
         for(const label of ['Cloud tab A','Cloud tab B']){
           const projectId=crypto.randomUUID(),documentId=crypto.randomUUID();
           await cloudConnection.adapter.createProject({id:projectId,title:label,type:'novel',language:'en'});
           await cloudConnection.adapter.apply(projectId,{protocolVersion:1,operationId:crypto.randomUUID(),operations:[{type:'document.create',id:documentId,title:'Draft',kind:'draft'},{type:'document.patch',id:documentId,baseRevision:0,deletedIds:[],upserts:LmParagraphModel.fromText(label+' text').map((p,i)=>({...p,orderKey:(i+1)*1024}))}]});
           const opened=await LmProjectTabsHost.openCloud(window,projectId,'novel',cloudConnection);
           for(let i=0;i<200&&!opened.win.LmDatabaseEditor?.active();i++)await new Promise(r=>setTimeout(r,25));
           if(opened.win.LmDatabaseEditor?.current()?.projectId!==projectId)throw Error('Cloud tab opened the wrong project');
           cloudTabs.push({opened,projectId,documentId});
         }
         const firstCloud=cloudTabs[0],secondCloud=cloudTabs[1];
         const held=await cloudConnection.adapter.projectSession(firstCloud.projectId,'acquire',{sessionId:crypto.randomUUID(),deviceName:'Other test device'});
         if(held.acquired)throw Error('Background cloud tab lost its project session');
         LmProjectTabsHost.activate(firstCloud.opened.id);
         if(firstCloud.opened.win.LmDatabaseEditor.current().projectId!==firstCloud.projectId)throw Error('Cloud tab switching replaced the project');
         firstCloud.opened.win.document.getElementById('editor').textContent='Cloud saved on tab close';
         firstCloud.opened.win.document.getElementById('editor').dispatchEvent(new firstCloud.opened.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:'Cloud saved on tab close'}));
         const closingState=firstCloud.opened.win.eval('({draft:isDraftActive(),text:getCleanEditorText(),documentId:activeEditorDocument()?.id})');
         closingState.samePage=firstCloud.opened.page===firstCloud.opened.win.LmProjectTabPage;
         await LmProjectTabsHost.close(firstCloud.opened.id);
         if(LmProjectTabsHost.snapshot().records.some(row=>row.id===firstCloud.opened.id))throw Error('Cloud tab did not close');
         let cloudSaved=false;
         for(let i=0;i<100&&!cloudSaved;i++){const body=await cloudConnection.adapter.readDocument(firstCloud.documentId);cloudSaved=body.paragraphs.some(p=>p.text==='Cloud saved on tab close');if(!cloudSaved)await new Promise(r=>setTimeout(r,25));}
         if(!cloudSaved)throw Error('Closing cloud tab: '+JSON.stringify({closingState,server:await cloudConnection.adapter.readDocument(firstCloud.documentId)}));
         const releasedSessionId=crypto.randomUUID();
         const released=await cloudConnection.adapter.projectSession(firstCloud.projectId,'acquire',{sessionId:releasedSessionId,deviceName:'After close'});
         if(!released.acquired)throw Error('Closing the cloud tab did not release its session');
         await cloudConnection.adapter.projectSession(firstCloud.projectId,'release',{sessionId:releasedSessionId});
         await LmProjectTabsHost.close(secondCloud.opened.id);
         LmProjectTabsHost.activate('base');
         if(before.textContent!=='Saved before project tab switch'||!hasLocalProjectSessionChoice())throw Error('Cloud tabs changed local state: '+JSON.stringify({text:before.textContent,local:hasLocalProjectSessionChoice(),raw:sessionStorage.getItem('lm_local_workspace_only'),handle:projectDirectoryHandle?.name}));
         parent.__testStage='batch promotion: native local files';
         const batchFolder=await (await navigator.storage.getDirectory()).getDirectoryHandle('batch-promotion-test',{create:true});
         const batchIo=LmLocalFolderAdapter.create(batchFolder);
         await batchIo.writeJson('Chapters_info.json',{title:'Batch promotion test',type:'novel',language:'en',parts:[{id:1,title:'Part 1',chapters:[]}],chapters:[]});
         await batchIo.writeJson('Story_Drafts.json',{drafts:[1,2,3].map(n=>({id:'batch-'+n,title:'Batch draft '+n,contentPath:'Drafts/batch-'+n+'.txt'}))});
         for(const n of [1,2,3])await batchIo.writeText('Drafts/batch-'+n+'.txt','Batch body '+n);
         const localBatchTab=await LmProjectTabsHost.openLocal(window,{handle:batchFolder});
         const localSafety=localBatchTab.win.LmNamingFileSafety,localRendering=localBatchTab.win.LmInitialRendering;
         let localBatchCommits=0,localBatchIndexes=0;
         localBatchTab.win.LmNamingFileSafety={...localSafety,commitPromotion:async(...args)=>{localBatchCommits++;return localSafety.commitPromotion(...args);}};
         localBatchTab.win.LmInitialRendering={...localRendering,syncNamingIndex:async(...args)=>{localBatchIndexes++;return localRendering.syncNamingIndex(...args);}};
         const batchManifestWriter=localBatchTab.win.writeProjectManifest;
         localBatchTab.win.writeProjectManifest=async()=>{throw Error('Synthetic batch manifest failure');};
         localBatchTab.win.eval('selectedDraftIndexes=new Set([0,1])');
         try{await localBatchTab.win.promoteSelectedDraftsToChapters('part');}
         finally{localBatchTab.win.writeProjectManifest=batchManifestWriter;}
         if(!localBatchTab.win.eval('chapters.length===0&&chapterDrafts.length===3'))throw Error('Partial batch failure did not restore the original in-memory drafts');
         if((await batchIo.readJson('Story_Drafts.json')).drafts.length!==3)throw Error('Partial batch failure did not restore draft metadata');
         for(const n of [1,2,3])if(await batchIo.readText('Drafts/batch-'+n+'.txt')!=='Batch body '+n)throw Error('Partial batch failure changed a source draft');
         const failedManifest=await batchIo.readJson('Chapters_info.json');
         if((failedManifest.chapters||[]).length||(failedManifest.parts||[]).some(part=>(part.chapters||[]).length))throw Error('Partial batch failure retained promoted chapter metadata');
         await localBatchTab.win.loadEditor();localBatchCommits=0;localBatchIndexes=0;
         localBatchTab.win.eval('selectedDraftIndexes=new Set([0,1])');
         await localBatchTab.win.promoteSelectedDraftsToChapters('part');
         if(!localBatchTab.win.eval('chapters.length===2&&chapterDrafts.length===1')||localBatchCommits!==1||localBatchIndexes!==1)throw Error('Local batch promotion repeated commit/index work or lost selected drafts');
         if(!localBatchTab.win.eval('chapters[0].title===\"Batch draft 1\"&&chapters[1].title===\"Batch draft 2\"&&!isDraftActive()&&!isChapterEditUnlocked'))throw Error('Local batch chapter order or locked review mode changed');
         localBatchTab.win.__batchPromotionPaths=localBatchTab.win.eval('chapters.map(chapter=>chapter.contentPath)');
         for(const [index,path] of localBatchTab.win.__batchPromotionPaths.entries())if(await batchIo.readText(path)!=='Batch body '+(index+1))throw Error('Local promoted text differs from the source');
         if((await batchIo.readJson('Story_Drafts.json')).drafts.length!==1)throw Error('Local batch draft manifest was not persisted');
         await LmProjectTabsHost.close(localBatchTab.id);
         parent.__testStage='fast merge: local copy and destructive merge';
         const mergeFolder=await (await navigator.storage.getDirectory()).getDirectoryHandle('fast-merge-fixture',{create:true});
         const mergeIo=LmLocalFolderAdapter.create(mergeFolder);
         await mergeIo.writeJson('Chapters_info.json',{title:'Fast merge fixture',type:'novel',language:'en',parts:[],chapters:[]});
         await mergeIo.writeJson('Story_Drafts.json',{drafts:[1,2,3].map(n=>({id:'merge-'+n,title:'Merge draft '+n,contentPath:'Drafts/merge-'+n+'.txt'}))});
         for(const n of [1,2,3])await mergeIo.writeText('Drafts/merge-'+n+'.txt','Merge body '+n);
         const mergeTab=await LmProjectTabsHost.openLocal(window,{handle:mergeFolder});
         const mergedSafety=mergeTab.win.LmNamingFileSafety;
         let mergeCommitCount=0;
         mergeTab.win.LmNamingFileSafety={...mergedSafety,commitPromotion:async(...args)=>{mergeCommitCount++;return mergedSafety.commitPromotion(...args);}};
         for(const copy of [true,false]){
           mergeTab.win.eval('selectedDraftIndexes=new Set(chapterDrafts.map((draft,index)=>draft.id===\"merge-1\"||draft.id===\"merge-2\"?index:-1).filter(index=>index>=0))');
           mergeTab.win.openDraftMergePanel();await mergeTab.win.confirmDraftMerge(copy);
           const path=mergeTab.win.eval('chapterDrafts[curDraft].contentPath');
           if(await mergeIo.readText(path)!==['Merge body 1','Merge body 2'].join(String.fromCharCode(10,10)))throw Error('Fast local merge changed source order or separators');
           const count=mergeTab.win.eval('chapterDrafts.length');if(count!==(copy?4:3))throw Error('Fast local merge changed Copy & Merge / Merge semantics');
           if(copy&&await mergeIo.readText('Drafts/merge-1.txt')!=='Merge body 1')throw Error('Copy & Merge lost its original source');
         }
         if(mergeCommitCount!==2)throw Error('Fast merge performed extra commits');
         const finalMergeMetadata=await mergeIo.readJson('Story_Drafts.json');
         if(finalMergeMetadata.drafts.length!==3)throw Error('Merged local metadata was not durable');
         await LmProjectTabsHost.close(mergeTab.id);
         parent.__testStage='batch promotion: cloud transaction';
         const batchCloudId=crypto.randomUUID(),batchCloudDrafts=[crypto.randomUUID(),crypto.randomUUID()];
         await cloudConnection.adapter.createProject({id:batchCloudId,title:'Cloud batch promotion',type:'novel',language:'en'});
         await cloudConnection.adapter.apply(batchCloudId,{protocolVersion:1,operationId:crypto.randomUUID(),operations:batchCloudDrafts.flatMap((id,index)=>[{type:'document.create',id,title:'Cloud batch '+index,kind:'draft'},{type:'document.patch',id,baseRevision:0,deletedIds:[],upserts:LmParagraphModel.fromText('Cloud batch body '+index).map((p,i)=>({...p,orderKey:(i+1)*1024}))}])});
         const cloudBatchTab=await LmProjectTabsHost.openCloud(window,batchCloudId,'novel',cloudConnection);
         cloudBatchTab.win.eval('selectedDraftIndexes=new Set([0,1])');
         await cloudBatchTab.win.promoteSelectedDraftsToChapters('part');
         if(!cloudBatchTab.win.eval('chapters.length===2&&chapterDrafts.length===0&&!isDraftActive()&&!isChapterEditUnlocked'))throw Error('Cloud batch promotion did not atomically create locked chapters');
         await cloudBatchTab.win.LmDatabaseEditor.sync();
         const cloudBatchManifest=await cloudConnection.adapter.manifest(batchCloudId);
         if(cloudBatchManifest.documents.filter(document=>document.kind==='chapter'&&!document.deleted).length!==2)throw Error('Cloud batch was not uploaded');
         await LmProjectTabsHost.close(cloudBatchTab.id);
         const tabs=document.getElementById('recentProjectTabs');
         if(getComputedStyle(tabs).scrollbarWidth!=='none'||tabs.getBoundingClientRect().width<=0)throw Error('Project tabs layout or hidden scrollbar is incorrect');
         parent.__databaseScreenshotRequested='database-editor';
         for(let i=0;i<50&&parent.__databaseScreenshotRequested;i++)await new Promise(r=>setTimeout(r,30));
       })()\`);
       results.push('PASS fast local Copy & Merge / Merge / ordered text and separators / durable metadata');
       results.push('PASS local batch draft promotion / partial-write rollback / safe retry / one durable commit / one naming index / native text / cloud atomic batch');
       results.push('PASS live project tabs / My Library picker / background editor retention / instant switch / deduplication / durable close');
       const desktopFrameWidth=frame.style.width;frame.style.width='390px';
       await frame.contentWindow.eval(\`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))\`);
       await frame.contentWindow.eval(\`(async()=>{
         const bar=document.getElementById('top-bar'),strip=document.querySelector('.project-tabs-strip');
         if(innerWidth!==390||getComputedStyle(strip).display!=='none')throw Error('Mobile still shows project tabs');
         if(LmProjectTabsHost.shouldIntercept(window))throw Error('Mobile project opening still uses the tab pipeline');
         if(bar.scrollWidth>bar.clientWidth+2)throw Error('The classic mobile toolbar overflows');
         parent.__databaseScreenshotRequested='database-editor';
         for(let i=0;i<50&&parent.__databaseScreenshotRequested;i++)await new Promise(r=>setTimeout(r,30));
       })()\`);
       frame.style.width=desktopFrameWidth;
       await frame.contentWindow.eval(\`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))\`);
       await frame.contentWindow.eval(\`(async()=>{
         const target=await (await workspaceDirectoryHandle.getDirectoryHandle('Novels')).getDirectoryHandle('Guest story A');
         const record=await LmProjectTabsHost.openLocal(window,{handle:target});
         await record.win.LmProjectTabPage.prepareClose();await LmProjectTabPage.prepareClose();
         const connection=await LmDatabaseProfiles.resume('background-tab-test'),projectId=crypto.randomUUID(),documentId=crypto.randomUUID();
         await connection.adapter.createProject({id:projectId,title:'Reload cloud tab',type:'novel',language:'en'});
         await connection.adapter.apply(projectId,{protocolVersion:1,operationId:crypto.randomUUID(),operations:[{type:'document.create',id:documentId,title:'Draft',kind:'draft'},{type:'document.patch',id:documentId,baseRevision:0,deletedIds:[],upserts:LmParagraphModel.fromText('Reload cloud content').map((p,i)=>({...p,orderKey:(i+1)*1024}))}]});
         const cloud=await LmProjectTabsHost.openCloud(window,projectId,'novel',connection);
         await cloud.win.LmProjectTabPage.prepareClose();
         parent.__testStage='live-tabs: reload session restore';
         parent.__testTabsBeforeReload=sessionStorage.getItem('lm_open_project_tabs_v2');
         setTimeout(()=>location.reload(),50);
       })()\`);
       await new Promise(r=>setTimeout(r,250));
       let tabsRestored=false;
       for(let i=0;i<600&&!tabsRestored;i++){
         try{tabsRestored=await frame.contentWindow.eval(\`(()=>{const state=window.LmProjectTabsHost?.snapshot();return state?.records.length===3&&state.active!=='base'&&state.records.every(record=>!record.booting)&&state.records.find(row=>row.id===state.active)?.win.document.getElementById('editor')?.textContent==='Reload cloud content';})()\`);}catch{}
         if(!tabsRestored)await new Promise(r=>setTimeout(r,30));
       }
       if(!tabsRestored)throw Error('Reload restore failed: '+JSON.stringify({before:window.__testTabsBeforeReload,after:frame.contentWindow.sessionStorage.getItem('lm_open_project_tabs_v2')}));
       await frame.contentWindow.eval(\`(async()=>{
         const state=LmProjectTabsHost.snapshot();const other=state.records.find(row=>row.id!=='base');
         if(state.records[0].id!=='base'||other.title!=='Guest story A')throw Error('Restored tab order or title changed');
         for(const row of [...state.records].filter(row=>row.id!=='base'))await LmProjectTabsHost.close(row.id);
       })()\`);
       results.push('PASS browser reload / ordered open tabs / active editor restoration');
       await frame.contentWindow.eval(\`(async()=>{
         const homeTab=await LmProjectTabsHost.openHome(window);
         if(!homeTab.home||LmProjectTabsHost.snapshot().records.length!==2)throw Error('Opening Home replaced the retained project');
         await LmProjectTabsHost.close(homeTab.id);
         await LmProjectTabsHost.close('base');
         const remaining=LmProjectTabsHost.snapshot().records;
         if(remaining.length!==1||!remaining[0].home||!remaining[0].win.document.querySelector('.project-tab-add'))throw Error('Closing the last project did not leave a usable new tab page');
       })()\`);
       results.push('PASS Home navigation retention / close final project / usable new-tab page');
       results.push('PASS background cloud project sessions / independent editors / durable cloud close / lease release');
       results.push('PASS mobile classic toolbar / tabs hidden / classic project opening / desktop tab return');
       results.push('PASS guest external startup / restored workspace / nested My Library projects / external editor Recent');
       results.push('PASS full-page linked startup / restored selected text and hybrid storage');
       results.push('PASS linked folder reconnect / review / local editor mode / save to local file and cloud');
       results.push('PASS Text Import trigger / raw draft / advanced chapter and remainder');
       results.push('PASS Cloud icon refresh / other-device title / selected text preservation');
       results.push('PASS Database merge panel / Copy & Merge / source preservation / atomic Merge');
       results.push('PASS Database dictionary bulk action / 1501-paragraph staged save / editor reopen');
       results.push('PASS on-demand chapter loading / no adjacent folder reads / offline unavailable guard / cached offline navigation');
       results.push('PASS Database UI connect / create / same editor / server save / offline edit / startup restore / keyboard Ctrl+S / reconnect');
       results.push('PASS single-paragraph chapter edit / Hindi vowel replacement / orphan mark rejection / virama deduplication / conjunct / IME input');
       results.push('PASS draft promotion / locked chapter / recovery autosave / review resume / atomic commit / discard / conflict recovery');
       results.push('PASS Naming/Facts UI add / description history / durable metadata queue / reopen / explicit delete tombstones');
       results.push('PASS dictionary metadata save / alias priority / reopen / explicit deletion');
       results.push('PASS title commit / metadata failure injection / cache-reset and project-close guard / durable retry');
     }
   }
   if(page==='news-article-editor.html'&&location.search.includes('apiPort=')){
     await frame.contentWindow.eval(\`(async()=>{
       const base='http://127.0.0.1:'+new URLSearchParams(parent.location.search).get('apiPort');
       const conn=await LmDatabaseProfiles.connect({name:'News browser fixture',baseUrl:base,token:'browser-synthetic-token'});
       const handle=await (await navigator.storage.getDirectory()).getDirectoryHandle('news-hybrid-test',{create:true});
       const io=LmLocalFolderAdapter.create(handle);
       await io.writeJson('Chapters_info.json',{title:'News migration test',type:'news',language:'hi'});
       await io.writeJson('NewsDesk_Articles.json',{articles:[{id:'fixture-news-article',headline:'Local headline',bodyHTML:'<p><b>News body</b></p>'}]});
       const sync=LmFolderSync.create(handle,conn);
       const result=await sync.sync({linkNew:true});
       let offline=false;
       const adapter=LmRemoteAdapter.create({baseUrl:base,token:'browser-synthetic-token',fetchImpl:(...args)=>offline?Promise.reject(Error('Offline fixture')):fetch(...args)});
       await LmNewsDatabaseEditor.open({...conn,adapter},result.projectId);
       if(document.getElementById('newsHeadline').value!=='Local headline')throw Error('News project did not open imported article');
       document.getElementById('newsHeadline').value='Server headline';
       await saveNewsArticle(true);
       offline=true;
       document.getElementById('newsHeadline').value='Offline news';
       await saveNewsArticle(true);
       if(!document.getElementById('newsSaveStatus').textContent.includes('Saved on device'))throw Error('News offline status lost durable-save result');
       offline=false;window.dispatchEvent(new Event('online'));
       let uploaded=false;
       for(let i=0;i<100&&!uploaded;i++){
         const current=await conn.adapter.manifest(result.projectId);
         uploaded=current.metadata.some(row=>row.kind==='news-article'&&row.payload.headline==='Offline news');
         if(!uploaded)await new Promise(r=>setTimeout(r,25));
       }
       if(!uploaded)throw Error('News did not retry after reconnect');
       await LmNewsDatabaseEditor.leave();
       setLocalProjectSession(false);
       const panel=LmLinkedReviewPanel;
       window.LmLinkedReviewPanel={...panel,open:(review,apply)=>apply({choices:Object.fromEntries(review.rows.map(row=>[row.key,'cloud']))})};
       await LmLinkedReview.synchronize(sync.reviewContext,{interactive:true});
       window.LmLinkedReviewPanel=panel;
       const rows=(await io.readJson('NewsDesk_Articles.json')).articles;
       if(rows[0].headline!=='Offline news'||!rows[0].bodyHTML.includes('<b>News body</b>'))throw Error('News edit did not sync to folder');
       await LmNewsDatabaseEditor.leave();
     })()\`);
     results.push('PASS News folder migration / same editor / durable offline save / reconnect retry / article download');
   }
   frame.remove();
 }
 document.getElementById('result').textContent=results.join('\\n')+'\\nBROWSER_PASS';
})().catch(e=>document.getElementById('result').textContent='BROWSER_FAIL '+JSON.stringify({name:e?.name,message:e?.message,stack:e?.stack,value:String(e)}));
</script>`);
console.log('Browser harness: tmp/storage-browser-test.html');
