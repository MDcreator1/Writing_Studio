import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { migrate } from '../src/db.js';
import { createApi, tokenDigest } from '../src/http.js';
const require=createRequire(import.meta.url);
for(const file of ['06h-paragraph-model','06j-editor-working-copy','06l-remote-adapter','06n-remote-workspace'])require('../../assets/shared/js/'+file+'.js');

test('linked folder round-trips settings, trash and temporary chapter drafts', async()=>{
  const db=new PGlite();let queue=Promise.resolve();
  const database={withClient(action){const task=queue.then(()=>action({query:(sql,params)=>!params&&sql.includes(';')?db.exec(sql):db.query(sql,params)}));queue=task.catch(()=>{});return task;}};
  await migrate(database);const actor=randomUUID(),token='folder-test-only',instanceId=randomUUID();
  const server=createApi({database,instanceId,tokens:new Map([[tokenDigest(token),actor]])});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const adapter=LmRemoteAdapter.create({baseUrl:'http://127.0.0.1:'+server.address().port,token});
  const {capabilities}=await adapter.connect();
  const files=new Map();const missing=()=>Object.assign(Error('Missing'),{name:'NotFoundError'});
  const folder={async readJson(path){if(!files.has(path))throw missing();return JSON.parse(files.get(path));},
    async writeJson(path,value){files.set(path,JSON.stringify(value));},
    async readText(path){if(!files.has(path))throw missing();return files.get(path);},
    async writeText(path,value){files.set(path,value);}};
  globalThis.normalizeNamingData=value=>({categories:[],entries:[],...value});globalThis.normalizeStoryFacts=value=>value;globalThis.trashDraftFilePath=index=>"Trash/"+index+".txt";globalThis.chapterEditDraftFilePath=index=>"Edited_Chapter/"+index+".txt";globalThis.window=globalThis;globalThis.chapterFilePath=index=>"Main Story/"+index+".txt";globalThis.draftFilePath=index=>"Drafts/"+index+".txt";
  globalThis.LmLocalFolderAdapter={create:()=>folder,pathParts:path=>path.split('/')};
  globalThis.LmProjectData={documentSettings:item=>({formatting:{},editorSettings:item.editorSettings||{},notes:item.notes||[]})};
  globalThis.LmProjectSession={async acquire(connection,id){const sessionId=randomUUID();const result=await adapter.projectSession(id,'acquire',{sessionId,deviceName:'Test'});assert.equal(result.acquired,true);return {release:()=>adapter.projectSession(id,'release',{sessionId})};}};
  Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(name,options,action)=>action({})}});
  require('../../assets/shared/js/06q-folder-sync.js');
  const connection={adapter,capabilities,profile:{id:'test',instanceId,userId:actor}};
  const handle={name:'Complete test'};
  const row=(id,title,contentPath)=>({id,title,contentPath,editorSettings:{autoScrollEnabled:true},notes:[{text:'Keep this note'}]});
  await folder.writeJson('Chapters_info.json',{title:'Complete',type:'novel',language:'hi',chapters:[row('c','Chapter','Main Story/c.txt')],parts:[]});
  await folder.writeJson('Story_Drafts.json',{drafts:[row('d1','Draft 1','Drafts/d1.txt'),row('d2','Draft 2','Drafts/d2.txt')]});
  await folder.writeJson('Trash/Trash_Drafts.json',{drafts:[{...row('t','Deleted','Trash/t.txt'),deletedAt:'2026-11-21T00:00:00Z'}]});
  await folder.writeJson('Temp_Chapter_Draft.json',{drafts:[{...row('r','Edit','Edited_Chapter/r.txt'),chapterIndex:0,chapterKey:'Main Story/c.txt'}]});
  await folder.writeJson('Project_Editor_Settings.json',{preferences:{version:1,values:{lm_editor_advanced_settings_v1:'{"mobileFontSizeCompression":2}'},clipboard:{gaps:3}}});
  for(const path of ['Main Story/c.txt','Drafts/d1.txt','Drafts/d2.txt','Trash/t.txt','Edited_Chapter/r.txt'])files.set(path,'Text '+path);
  try{
    const sync=LmFolderSync.create(handle,connection);
    const first=await sync.sync({linkNew:true});assert.deepEqual(first.conflicts,[]);assert.equal(first.pushed,5);
    let manifest=await adapter.manifest(first.projectId);assert.equal(manifest.documents.length,5);
    assert.equal(manifest.metadata.find(row=>row.payload.id==='editor-advanced').payload.preferences.clipboard.gaps,3);
    const recovery=manifest.documents.find(row=>row.kind==='recovery');assert.equal(recovery.settings.sourceDocumentId,manifest.documents.find(row=>row.kind==='chapter').id);
    const unchanged=await sync.sync();assert.deepEqual(unchanged.conflicts,[]);assert.equal(unchanged.pushed,0);
    const draft=manifest.documents.find(row=>row.kind==='draft');
    await adapter.projectSession(first.projectId,'acquire',{sessionId:randomUUID(),deviceName:'Database'});
    await adapter.updateDocument(first.projectId,draft.id,draft.revision,{kind:'trash',settings:{...draft.settings,deletedAt:'2026-11-21T01:00:00Z'}});
    // Close the database editor before the folder next syncs.
    const session=(await db.query('SELECT session_id FROM project_sessions WHERE project_id=$1',[first.projectId])).rows[0];
    await adapter.projectSession(first.projectId,'release',{sessionId:session.session_id});
    const pulled=await sync.sync();assert.deepEqual(pulled.conflicts,[]);assert.equal(pulled.pulled,1);
    const trash=await folder.readJson('Trash/Trash_Drafts.json');assert.ok(trash.drafts.some(row=>row.id===draft.id));
    trash.drafts=trash.drafts.filter(row=>row.id!==draft.id);await folder.writeJson('Trash/Trash_Drafts.json',trash);
    const purged=await sync.sync();assert.deepEqual(purged.conflicts,[]);
    manifest=await adapter.manifest(first.projectId);assert.equal(manifest.documents.find(row=>row.id===draft.id).deleted,true);
    const sessionId=randomUUID();await adapter.projectSession(first.projectId,'acquire',{sessionId,deviceName:'API check'});
    const note={id:randomUUID(),kind:'note',payload:{id:'note',text:'Original'}};
    let receipt=await adapter.putMetadata(first.projectId,note);
    receipt=await adapter.putMetadata(first.projectId,{...note,baseRevision:receipt.revision,payload:{id:'note',text:'Edited'}});
    receipt=await adapter.deleteMetadata(first.projectId,{...note,baseRevision:receipt.revision});
    assert.equal((await adapter.manifest(first.projectId)).metadata.find(row=>row.id===note.id).deleted,true);
    await adapter.putMetadata(first.projectId,{...note,baseRevision:receipt.revision});
    await adapter.restoreDocument(first.projectId,draft.id,manifest.documents.find(row=>row.id===draft.id).revision);
    const restoredDoc=(await adapter.manifest(first.projectId)).documents.find(row=>row.id===draft.id);assert.equal(restoredDoc.deleted,false);
    await adapter.deleteDocument(first.projectId,draft.id,restoredDoc.revision);
    await adapter.projectSession(first.projectId,'release',{sessionId});
    files.clear();await sync.restoreFromCloud(first.projectId);
    const restored=await folder.readJson('Temp_Chapter_Draft.json');assert.equal(restored.drafts.length,1);assert.equal(restored.drafts[0].chapterKey,'Main Story/Sync-'+recovery.settings.sourceDocumentId+'.txt');
    const afterDownload=await sync.sync();assert.deepEqual(afterDownload.conflicts,[]);assert.equal(afterDownload.pushed,0);
    require('../../assets/shared/js/06u-linked-review-model.js');require('../../assets/shared/js/06v-linked-review.js');
    globalThis.LmLinkedReviewPanel={open:async(review,commit)=>commit({choices:Object.fromEntries(review.rows.map(row=>[row.key,'cloud']))})};
    const initialReview=await sync.sync();
    if(initialReview.requiresReview)await LmLinkedReview.synchronize(sync.reviewContext,{interactive:true});
    assert.equal((await sync.sync()).deferred,0);
    const seedState=await LmLinkedReview.capture(sync.reviewContext);assert.equal(await LmLinkedReview.seed(sync.reviewContext),true,JSON.stringify(LmLinkedReviewModel.plan(seedState.entities,seedState.cloudEntities,null).rows.map(row=>({key:row.key,local:row.local?.value,cloud:row.cloud?.value}))));
    const link=await sync.readLink();manifest=await adapter.manifest(first.projectId);
    const chapter=manifest.documents.find(row=>row.kind==='chapter'&&!row.deleted);
    const remainingDraft=manifest.documents.find(row=>row.kind==='draft'&&!row.deleted);
    const chapterPath=link.documents[chapter.id].path,draftPath=link.documents[remainingDraft.id].path;
    files.set(chapterPath,'Laptop changed this chapter');files.set(draftPath,'Offline draft edit');
    const mobileSession=randomUUID();await adapter.projectSession(first.projectId,'acquire',{sessionId:mobileSession,deviceName:'Mobile'});
    const chapterBody=await adapter.readDocument(chapter.id);
    await adapter.updateDocument(first.projectId,chapter.id,chapter.revision,{upserts:[{...chapterBody.paragraphs[0],text:'Mobile changed this chapter'}]});
    const fact={id:randomUUID(),kind:'fact',payload:{id:'mobile-fact',description:'Added on mobile'}};await adapter.putMetadata(first.projectId,fact);
    manifest=await adapter.manifest(first.projectId);const advanced=manifest.metadata.find(row=>row.payload.id==='editor-advanced');
    await adapter.putMetadata(first.projectId,{...advanced,baseRevision:advanced.revision,payload:{...advanced.payload,preferences:{...advanced.payload.preferences,clipboard:{gaps:4}}}});
    await adapter.projectSession(first.projectId,'release',{sessionId:mobileSession});
    const beforeReview=(await adapter.manifest(first.projectId)).project.revision;
    const paused=await sync.sync();assert.equal(paused.requiresReview,true);assert.equal(files.get(chapterPath),'Laptop changed this chapter');
    assert.equal((await adapter.manifest(first.projectId)).project.revision,beforeReview);
    let shown;
    LmLinkedReviewPanel.open=async(review,commit)=>{shown=review;return commit({choices:{['document:'+chapter.id]:'local'}});};
    await LmLinkedReview.synchronize(sync.reviewContext,{interactive:true});
    assert.ok(shown.rows.some(row=>row.conflict&&row.key==='document:'+chapter.id));assert.ok(shown.rows.some(row=>row.category==='naming'));assert.ok(shown.rows.some(row=>row.category==='settings'));
    assert.equal((await adapter.manifest(first.projectId)).project.revision,beforeReview+1);
    assert.equal(LmParagraphModel.toText((await adapter.readDocument(chapter.id)).paragraphs),'Laptop changed this chapter');
    assert.equal(LmParagraphModel.toText((await adapter.readDocument(remainingDraft.id)).paragraphs),'Offline draft edit');
    assert.equal((await folder.readJson('Project_Editor_Settings.json')).preferences.clipboard.gaps,4);
    assert.ok((await folder.readJson('Story_Facts.json')).facts.some(row=>row.id==='mobile-fact'));
    assert.equal((await sync.sync()).deferred,0);
    // An interrupted request must resume exactly the confirmed operation.
    files.set(draftPath,'Queued before a network failure');
    const networkError=()=>Object.assign(Error('Simulated network interruption'),{code:'network',status:0});
    const failContext={...sync.reviewContext,connection:{...connection,adapter:{...adapter,apply:async()=>{throw networkError();}}}};
    const beforeFailure=(await adapter.manifest(first.projectId)).project.revision;
    await assert.rejects(LmLinkedReview.synchronize(failContext),error=>error.reviewPending===true);
    assert.equal((await adapter.manifest(first.projectId)).project.revision,beforeFailure);
    await sync.sync();assert.equal(LmParagraphModel.toText((await adapter.readDocument(remainingDraft.id)).paragraphs),'Queued before a network failure');
    // A lost commit response uses its receipt, rather than applying twice.
    files.set(draftPath,'Committed but response lost');
    const lostContext={...sync.reviewContext,connection:{...connection,adapter:{...adapter,apply:async(...args)=>{await adapter.apply(...args);throw networkError();}}}};
    await assert.rejects(LmLinkedReview.synchronize(lostContext),error=>error.reviewPending===true);
    const committed=(await adapter.manifest(first.projectId)).project.revision;
    await sync.sync();assert.equal((await adapter.manifest(first.projectId)).project.revision,committed);
    // New edits made during a failed save cannot be marked as synchronized.
    files.set(draftPath,'Old queued text');await assert.rejects(LmLinkedReview.synchronize(failContext));
    files.set(draftPath,'Newer offline text');await sync.sync();
    assert.equal(LmParagraphModel.toText((await adapter.readDocument(remainingDraft.id)).paragraphs),'Newer offline text');
    // Do not change an active editor's project files during a background upload.
    Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(name,options,action)=>action(name==='lekhak-folder-sync'?null:{})}});
    files.set(draftPath,'Saved while local editor is open');const beforeFiles=new Map(files);
    await sync.sync();assert.equal(LmParagraphModel.toText((await adapter.readDocument(remainingDraft.id)).paragraphs),'Saved while local editor is open');
    for(const [path,text]of beforeFiles)if(!path.startsWith('.lekhak-sync/'))assert.equal(files.get(path),text);
    Object.defineProperty(navigator,'locks',{configurable:true,value:{request:async(name,options,action)=>action({})}});
    // Final confirmation must reject a newer cloud revision and preserve local files.
    const leaseId=randomUUID();await adapter.projectSession(first.projectId,'acquire',{sessionId:leaseId,deviceName:'Mobile'});
    let fresh=(await adapter.manifest(first.projectId)).documents.find(row=>row.id===remainingDraft.id);
    await adapter.updateDocument(first.projectId,fresh.id,fresh.revision,{title:'Changed on mobile'});
    await adapter.projectSession(first.projectId,'release',{sessionId:leaseId});
    LmLinkedReviewPanel.open=async(review,commit)=>{
      const latest=(await adapter.manifest(first.projectId)).documents.find(row=>row.id===remainingDraft.id);
      await adapter.updateDocument(first.projectId,latest.id,latest.revision,{title:'Changed again during review'});
      return commit({choices:{}});
    };
    await assert.rejects(LmLinkedReview.synchronize(sync.reviewContext,{interactive:true}),/changed during review/);
    assert.equal(files.get(draftPath),'Saved while local editor is open');
    const history=files.get('.lekhak-sync/review-baseline.json');assert.equal(await LmLinkedReview.seed(sync.reviewContext),false);assert.equal(files.get('.lekhak-sync/review-baseline.json'),history);
    // Category/item decisions can discard cloud settings and newly added records.
    const selectionSession=randomUUID();await adapter.projectSession(first.projectId,'acquire',{sessionId:selectionSession,deviceName:'Mobile'});
    const removeFact={id:randomUUID(),kind:'fact',payload:{id:'remove-fact',description:'Discard this cloud addition'}};
    const removeRule={id:randomUUID(),kind:'dictionary-rule',payload:{id:'remove-rule',find:'before',replace:'after'}};
    await adapter.putMetadata(first.projectId,removeFact);await adapter.putMetadata(first.projectId,removeRule);
    const setting=(await adapter.manifest(first.projectId)).metadata.find(row=>row.payload.id==='editor-advanced');
    await adapter.putMetadata(first.projectId,{...setting,baseRevision:setting.revision,payload:{...setting.payload,preferences:{...setting.payload.preferences,clipboard:{gaps:5}}}});
    await adapter.projectSession(first.projectId,'release',{sessionId:selectionSession});
    LmLinkedReviewPanel.open=async(review,commit)=>commit({choices:Object.fromEntries(review.rows.filter(row=>row.category==='settings').map(row=>[row.key,'local']).concat([[JSON.stringify(['metadata','fact','remove-fact']),'delete']]))});
    await LmLinkedReview.synchronize(sync.reviewContext,{interactive:true});
    const selected=(await adapter.manifest(first.projectId)).metadata;
    assert.equal(selected.find(row=>row.id===removeFact.id).deleted,true);assert.equal(selected.find(row=>row.id===removeRule.id).deleted,true);
    assert.equal(selected.find(row=>row.payload.id==='editor-advanced').payload.preferences.clipboard.gaps,4);
    // A local write failure resumes the already-approved import without losing its backup.
    const diskSession=randomUUID();await adapter.projectSession(first.projectId,'acquire',{sessionId:diskSession,deviceName:'Mobile'});
    await adapter.putMetadata(first.projectId,{id:randomUUID(),kind:'fact',payload:{id:'disk-recovery-fact',description:'Recover after local write failure'}});
    await adapter.projectSession(first.projectId,'release',{sessionId:diskSession});
    const originalWrite=folder.writeText;let diskFailed=false;
    folder.writeText=async(path,value)=>{if(path==='Story_Facts.json'&&!diskFailed){diskFailed=true;throw Error('Simulated local write failure');}return originalWrite(path,value);};
    LmLinkedReviewPanel.open=async(review,commit)=>commit({choices:{}});
    await assert.rejects(LmLinkedReview.synchronize(sync.reviewContext,{interactive:true}),error=>error.reviewPending===true);
    folder.writeText=originalWrite;await sync.sync();
    assert.ok((await folder.readJson('Story_Facts.json')).facts.some(row=>row.id==='disk-recovery-fact'));
    // Keep local can restore a cloud-deleted document using its exact paragraph identities.
    const deletionSession=randomUUID();await adapter.projectSession(first.projectId,'acquire',{sessionId:deletionSession,deviceName:'Mobile'});
    const deleted=(await adapter.manifest(first.projectId)).documents.find(row=>row.id===remainingDraft.id);
    await adapter.deleteDocument(first.projectId,remainingDraft.id,deleted.revision);
    await assert.rejects(adapter.readDocument(remainingDraft.id),error=>error.status===410);
    assert.equal(LmParagraphModel.toText((await adapter.readDocument(remainingDraft.id,{includeDeleted:true})).paragraphs),'Saved while local editor is open');
    await adapter.projectSession(first.projectId,'release',{sessionId:deletionSession});
    files.set(draftPath,'Local version restored after cloud deletion');
    LmLinkedReviewPanel.open=async(review,commit)=>commit({choices:{['document:'+remainingDraft.id]:'local'}});
    await LmLinkedReview.synchronize(sync.reviewContext,{interactive:true});
    assert.equal(LmParagraphModel.toText((await adapter.readDocument(remainingDraft.id)).paragraphs),'Local version restored after cloud deletion');
    assert.equal((await sync.sync()).deferred,0);
    // Retention protects recent/unknown backups and compacts only completed journals.
    const archivePrefix='.lekhak-sync/review-backups/';
    const oldNames=Array.from({length:15},()=>randomUUID()+'.json');
    const recentName=randomUUID()+'.json';
    const oldTime=Date.now()-40*86400000;
    for(const name of oldNames)files.set(archivePrefix+name,JSON.stringify({createdAt:new Date(oldTime).toISOString()}));
    files.set(archivePrefix+recentName,JSON.stringify({createdAt:new Date().toISOString()}));
    files.set(archivePrefix+'manual-copy.json','{}');
    folder.getDirectoryHandle=async path=>{
      assert.equal(path,'.lekhak-sync/review-backups');
      return {
        async *entries(){
          for(const [path,value]of files)if(path.startsWith(archivePrefix)){
            yield [path.slice(archivePrefix.length),{kind:'file',async getFile(){return {lastModified:Date.parse(JSON.parse(value).createdAt)||oldTime};}}];
          }
        },
        async removeEntry(name){files.delete(archivePrefix+name);}
      };
    };
    files.set(draftPath,'Retention verification edit');
    await sync.sync();
    assert.ok(oldNames.filter(name=>files.has(archivePrefix+name)).length<=10);
    assert.ok(files.has(archivePrefix+recentName));
    assert.ok(files.has(archivePrefix+'manual-copy.json'));
    const completed=await folder.readJson('.lekhak-sync/review-pending.json');
    assert.equal(completed.phase,'complete');
    assert.equal(completed.writes,undefined);
    globalThis.isLocalOnlyProjectSession=()=>true;
    try{
      assert.equal((await sync.sync()).localOnly,true);
      const linkedOpen=await LmLinkedReview.synchronize(sync.reviewContext,{interactive:true,linkedOpen:true});
      assert.equal(linkedOpen.deferred,0);
      assert.equal(linkedOpen.localOnly,undefined);
    }finally{delete globalThis.isLocalOnlyProjectSession;}





  }finally{await new Promise(resolve=>server.close(resolve));await db.close();delete globalThis.window;}
});
