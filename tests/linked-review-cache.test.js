const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06v-linked-review.js'),'utf8');
function fixture({failure=false}={}){
 let active=0,maximum=0,reads=0;const revisions=new Map(Array.from({length:12},(_,i)=>['doc-'+i,1]));
 const scope={structuredClone,TextEncoder,Uint8Array,LmParagraphModel:{toText:rows=>rows.map(row=>row.text).join('')}};
 scope.window=scope;vm.runInNewContext(source,scope);
 const context={handle:{},readLink:async()=>({projectId:'p',documents:{}}),
  inventory:async options=>{assert.equal(options.verifyText,true);return {manifest:{title:'Novel',type:'novel',parts:[]},documents:[]};},
  metadataGroup:()=>[],digest:async()=> 'fingerprint',folder:{readJson:async()=>{throw Object.assign(Error('Missing'),{name:'NotFoundError'});}},
  connection:{adapter:{manifest:async()=>({project:{id:'p',title:'Novel',type:'novel',revision:1},parts:[],metadata:[],documents:[...revisions].map(([id,revision])=>({id,revision,title:id,kind:'chapter',settings:{}}))}),
   readDocument:async(id,{revision})=>{reads++;active++;maximum=Math.max(maximum,active);try{
    await new Promise(resolve=>setTimeout(resolve,2));
    return {revision:failure&&id==='doc-0'?revision+1:revision,paragraphs:[{text:id}]};
   }finally{active--;}}
  }}
 };
 return {api:scope.LmLinkedReview,context,revisions,counts:()=>({active,maximum,reads})};
}
test('linked comparison reuses cloud bodies by revision and fetches only changed documents',async()=>{
 const f=fixture(),first=await f.api.capture(f.context);
 assert.equal(f.counts().reads,12);assert.ok(f.counts().maximum>1);assert.ok(f.counts().maximum<=4);
 const cache=Object.fromEntries([...first.bodies].map(([id,body])=>[id,{revision:1,body}]));
 await f.api.capture(f.context,{baseline:{cache}});assert.equal(f.counts().reads,12);
 f.revisions.set('doc-3',2);const changed=await f.api.capture(f.context,{baseline:{cache}});
 assert.equal(f.counts().reads,13);assert.equal(changed.bodies.get('doc-3').revision,2);
});
test('a changed cloud revision rejects comparison only after all concurrent reads settle',async()=>{
 const f=fixture({failure:true});await assert.rejects(f.api.capture(f.context),/Cloud document changed/);
 assert.equal(f.counts().active,0);
});
test('linked comparison rejects the wrong project and duplicate IDs before reading cloud text',async()=>{
 const f=fixture(),adapter=f.context.connection.adapter,data=await adapter.manifest();
 adapter.manifest=async()=>data;
 data.project.id='other';
 await assert.rejects(f.api.capture(f.context),/identity mismatch/);
 data.project.id='p';data.documents.push(data.documents[0]);
 await assert.rejects(f.api.capture(f.context),/identity mismatch/);
 assert.equal(f.counts().reads,0);
});
