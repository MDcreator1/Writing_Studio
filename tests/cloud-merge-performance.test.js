const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('assets/shared/js/06n-remote-workspace.js','utf8');
function fixture(){
 const reads=[];let live=0,maxLive=0,n=0;
 const docs=[['first',0],['second',1],['unrelated',2]].map(([id,order])=>({metadata:{id,kind:'draft',title:id,deleted:false,settings:{documentOrder:order,custom:'keep'}},remoteRevision:1,remoteParagraphs:[]}));
 let state={scopeId:'scope',projectId:'project',cacheVersion:0,manifest:{project:{id:'project'},parts:[],documents:docs.map(item=>item.metadata)},documents:Object.fromEntries(docs.map(item=>[item.metadata.id,item])),metadataRows:{'naming-entry:one':{kind:'naming-entry',id:'one',payload:{source:{documentId:'first',documentType:'draft'}}}},pendingBatches:[],conflictArchives:[]};
 const store={readRemoteProject:async()=>structuredClone(state),writeRemoteProject:async(next,expected)=>{if(expected!==state.cacheVersion){const e=Error('retry');e.code='cache_conflict';throw e;}state=structuredClone({...next,cacheVersion:state.cacheVersion+1});}};
 const root={LmParagraphModel:{newId:()=> 'new-'+(++n),fromText:text=>[{id:'text-'+(++n),text,separator:''}],toText:paragraphs=>paragraphs.map(p=>p.text).join(''),validate(){}},LmEditorWorkingCopy:{reconcile:(_,text)=>({paragraphs:[{id:'merged-text',text,separator:''}]})}};
 vm.runInNewContext(code,{window:root,structuredClone,TextEncoder,console});
 const connection={scopeId:'scope',adapter:{readDocument:async id=>{reads.push(id);live++;maxLive=Math.max(live,maxLive);await new Promise(r=>setTimeout(r,3));live--;return {revision:1,paragraphs:[{id:'p-'+id,text:id+' body',separator:'',orderKey:1024}]};}}};
 return {api:root.LmRemoteWorkspace.create({connection,store}),reads,get state(){return state;},get maxLive(){return maxLive;}};
}
test('cloud copy-and-merge reads only selected text concurrently; dense ordering patches metadata without fetching other drafts',async()=>{
 const f=fixture(),id=await f.api.mergeDrafts('project',['first','second'],{copy:true});
 assert.deepEqual(f.reads.sort(),['first','second']);assert.equal(f.maxLive,2);assert.equal(f.state.documents.unrelated.paragraphs,undefined);
 assert.equal(f.state.documents[id].paragraphs[0].text,'first body\n\nsecond body');assert.equal(f.state.documents.first.metadata.deleted,false);
 const batch=f.state.pendingBatches.at(-1);assert.equal(batch.targets.filter(target=>target.settingsOnly).length,3);assert.equal(f.state.documents.unrelated.metadata.settings.custom,'keep');assert.equal(f.state.metadataRows['naming-entry:one'].payload.source.documentId,'first');
});
test('normal cloud merge preserves source order, removes only selected drafts and remaps Naming once',async()=>{
 const f=fixture(),id=await f.api.mergeDrafts('project',['second','first']);
 assert.equal(f.state.documents[id].paragraphs[0].text,'first body\n\nsecond body');assert.equal(f.state.documents.first.metadata.deleted,true);assert.equal(f.state.documents.second.metadata.deleted,true);assert.equal(f.state.documents.unrelated.metadata.deleted,false);assert.equal(f.state.metadataRows['naming-entry:one'].payload.source.documentId,id);assert.equal(f.state.pendingBatches.length,1);
});
