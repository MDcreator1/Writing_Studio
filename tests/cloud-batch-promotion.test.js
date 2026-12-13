const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/shared/js/06n-remote-workspace.js','utf8');
function fixture({duplicate=false,existingChapter=false}={}){
 let writes=0;
 const docs=['one','two'].map((id,index)=>({metadata:{id,kind:'draft',title:duplicate?'Same':'Draft '+index,deleted:false,settings:{documentOrder:(index+1)*1024}},paragraphs:[{id:'p'+index,text:'Text '+index,orderKey:1024}],remoteRevision:1}));
 if(existingChapter)docs.push({metadata:{id:'old',kind:'chapter',title:'Existing chapter',deleted:false,settings:{documentOrder:8192}},paragraphs:[],remoteRevision:1});
 let saved={scopeId:'scope',projectId:'project',cacheVersion:0,manifest:{project:{id:'project'},parts:[{id:'part'}],documents:docs.map(doc=>doc.metadata),metadata:[]},documents:Object.fromEntries(docs.map(doc=>[doc.metadata.id,doc])),metadataRows:{'naming-entry:name':{kind:'naming-entry',id:'name',payload:{source:{documentId:'one',documentType:'draft'}}}},pendingBatches:[],conflictArchives:[]};
 const store={readRemoteProject:async()=>structuredClone(saved),writeRemoteProject:async(next)=>{writes++;saved=structuredClone({...next,cacheVersion:writes});}};
 const root={LmParagraphModel:{newId:()=> 'operation',fromText:()=>[{id:'p',text:''}]}};
 vm.runInNewContext(source,{window:root,structuredClone,TextEncoder,console});
 const api=root.LmRemoteWorkspace.create({connection:{scopeId:'scope',adapter:{}},store});return {api,get state(){return saved;},get writes(){return writes;}};
}
test('cloud promotion commits all selected drafts and Naming maintenance in one durable transaction',async()=>{
 const f=fixture();await f.api.promoteDrafts('project',['one','two'],{partId:'part'});
 assert.equal(f.writes,1);assert.equal(f.state.pendingBatches.length,1);assert.equal(f.state.pendingBatches[0].targets.length,2);assert.ok(Object.values(f.state.documents).every(doc=>doc.metadata.kind==='chapter'&&doc.metadata.part_id==='part'));assert.equal(f.state.metadataRows['naming-entry:name'].payload.source.documentType,'chapter');assert.equal(f.state.documents.one.paragraphs[0].text,'Text 0');
});
test('duplicate batch titles fail before any draft or metadata is changed',async()=>{
 const f=fixture({duplicate:true});await assert.rejects(f.api.promoteDrafts('project',['one','two']),/title already exists/);assert.equal(f.writes,0);assert.equal(f.state.pendingBatches.length,0);assert.ok(Object.values(f.state.documents).every(doc=>doc.metadata.kind==='draft'));
});
test('a missing selected draft cancels the whole cloud batch',async()=>{
 const f=fixture();await assert.rejects(f.api.promoteDrafts('project',['one','missing']),/active draft/);assert.equal(f.writes,0);assert.equal(f.state.documents.one.metadata.kind,'draft');
});
test('cloud promotion appends chapters after existing chapters in sidebar order, including reversed selection',async()=>{
 const f=fixture({existingChapter:true});await f.api.promoteDrafts('project',['two','one'],{partId:'part'});
 const order=Object.values(f.state.documents).sort((a,b)=>a.metadata.settings.documentOrder-b.metadata.settings.documentOrder).map(item=>item.metadata.id);
 assert.deepEqual(order,['old','one','two']);assert.equal(f.writes,1);
 assert.equal(f.state.metadataRows['naming-entry:name'].payload.source.documentIndex,1);
});
