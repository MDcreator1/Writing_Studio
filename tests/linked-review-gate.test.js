const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06v-linked-review.js'),'utf8');
function gate(allow){
 let prompts=0;const handle={},folder={readJson:async()=>({projectId:'p',account:['server','owner'],documents:{}})};
 const context={navigator:{onLine:false},LmLocalFolderAdapter:{create:()=>folder},LmDatabaseProfiles:{list:()=>[]},LmLinkedReviewPanel:{offline:async()=>{prompts++;return allow;}}};
 context.window=context;vm.runInNewContext(source,context);return {context,api:context.LmLinkedReview,handle,prompts:()=>prompts};
}
test('cloud-linked opening without a local choice asks before offline fallback',async()=>{
 const g=gate(true);await g.api.beforeOpen(g.handle);assert.equal(g.prompts(),1);
 const result=await g.api.synchronize({handle:g.handle});assert.equal(result.requiresReview,true);
});
test('cancelling cloud-linked offline fallback prevents the editor from loading',async()=>{
 const g=gate(false);await assert.rejects(g.api.beforeOpen(g.handle),/cancelled/);assert.equal(g.prompts(),1);
});

test('a different signed-in account cannot resume the owner of an existing link',async()=>{
 const g=gate(false);
 let resumed=false;
 g.context.LmDatabaseProfiles.list=()=>{resumed=true;return [];};
 await g.api.beforeOpen(g.handle,{connection:{profile:{instanceId:'server',userId:'another'}}});
 assert.equal(g.api.isOffline(g.handle),true);
 assert.equal(resumed,false);
 assert.equal(g.prompts(),0);
});
test('explicit local session skips stale cloud links, account resumption and offline prompts',async()=>{
 const g=gate(false);
 g.context.isLocalOnlyProjectSession=()=>true;
 g.context.LmLocalFolderAdapter.create=()=>{throw new Error('Local mode must not inspect cloud link files');};
 g.context.projectLibraryConnection=()=>{throw new Error('Local mode must not resume cloud accounts');};
 await g.api.beforeOpen(g.handle);
 await g.api.beforeOpen({});
 assert.equal(g.prompts(),0);
 const result=await g.api.synchronize({handle:g.handle},{interactive:true});
 assert.equal(result.localOnly,true);
 assert.equal(result.pushed,0);
 assert.equal(result.pulled,0);
});
