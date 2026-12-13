const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06q-folder-sync.js'),'utf8');

function fixture(){
  let reads=0,digests=0;
  const files=new Map();
  const manifest={type:'novel',parts:[{title:'Part',chapters:[]}]};
  for(let i=0;i<400;i++){
    const path='Main Story/'+i+'.txt';
    manifest.parts[0].chapters.push({title:'Chapter '+i,contentPath:path});
    files.set(path,{text:'Chapter text '.repeat(1700),modified:1});
  }
  const missing=()=>Object.assign(Error('Missing'),{name:'NotFoundError'});
  const folder={
    async readJson(path){if(path==='Chapters_info.json')return structuredClone(manifest);throw missing();},
    async readText(path){reads++;return files.get(path).text;},
    async getFileHandle(path){return {async getFile(){const value=files.get(path);return {size:value.text.length,lastModified:value.modified,async text(){reads++;return value.text;}};}};}
  };
  const context={TextEncoder,Uint8Array,Map,WeakMap,structuredClone,
    crypto:{randomUUID:()=>webcrypto.randomUUID(),subtle:{digest(...args){digests++;return webcrypto.subtle.digest(...args);}}},
    LmParagraphModel:{newId:()=>webcrypto.randomUUID()},
    LmLocalFolderAdapter:{create:()=>folder,pathParts:path=>path.split('/')},
    LmProjectData:{documentSettings:()=>({notes:[],editorSettings:{}})},
    chapterFilePath:i=>'Main Story/'+i+'.txt',draftFilePath:i=>'Drafts/'+i+'.txt',
    navigator:{locks:{request:async(name,options,action)=>action()}}
  };
  context.window=context;vm.runInNewContext(source,context);
  const engine=context.LmFolderSync.create({name:'Novel'},{profile:{id:'test'}});
  return {api:context.LmFolderSync,inventory:engine.reviewContext.inventory,files,manifest,
    counts:()=>({reads,digests}),context,folder};
}

test('400-chapter background comparisons reuse unchanged bodies and hashes, while strict review rereads every file',async()=>{
  const f=fixture(),textCache=new Map();
  const initial=await f.inventory({textCache});
  assert.equal(initial.documents.length,400);
  assert.deepEqual(f.counts(),{reads:400,digests:400});
  await f.inventory({textCache});
  assert.deepEqual(f.counts(),{reads:400,digests:400});
  f.files.get('Main Story/7.txt').text='Updated text';
  f.files.get('Main Story/7.txt').modified=2;
  const updated=await f.inventory({textCache});
  assert.equal(updated.documents[7].text,'Updated text');
  assert.notEqual(updated.documents[7].hash,initial.documents[7].hash);
  assert.deepEqual(f.counts(),{reads:401,digests:401});
  f.manifest.parts[0].chapters[8].title='Renamed';
  await f.inventory({textCache});
  assert.deepEqual(f.counts(),{reads:401,digests:402});
  await f.inventory();
  assert.deepEqual(f.counts(),{reads:801,digests:802});
});
test('strict opening reuses verified hashes but detects text edits with unchanged size and timestamp',async()=>{
 const f=fixture(),textCache=new Map();
 const initial=await f.inventory({textCache,verifyText:true});
 await f.inventory({textCache,verifyText:true});
 assert.deepEqual(f.counts(),{reads:800,digests:400});
 const file=f.files.get('Main Story/7.txt');file.text='X'+file.text.slice(1);
 const changed=await f.inventory({textCache,verifyText:true});
 assert.notEqual(changed.documents[7].hash,initial.documents[7].hash);
 assert.equal(changed.documents[7].text,file.text);
 assert.deepEqual(f.counts(),{reads:1200,digests:401});
});
test('parallel inventory drains all readers on permission failure and never exceeds eight file reads',async()=>{
 const f=fixture();f.manifest.parts[0].chapters=f.manifest.parts[0].chapters.slice(0,20);
 let active=0,maximum=0;
 f.folder.readText=async path=>{active++;maximum=Math.max(maximum,active);try{
  await new Promise(resolve=>setTimeout(resolve,2));
  if(path==='Main Story/0.txt')throw Error('Permission lost');return f.files.get(path).text;
 }finally{active--;}};
 await assert.rejects(f.inventory(),/Permission lost/);
 assert.equal(active,0);assert.ok(maximum>1);assert.ok(maximum<=8);
});

test('same-named folders get independent persistent locks, and reopening the same folder retains its lock',async()=>{
  const f=fixture(),records=new WeakMap();
  const adapter=handle=>({
    async readJson(){if(!records.has(handle))throw Object.assign(Error('Missing'),{name:'NotFoundError'});return records.get(handle);},
    async writeJson(path,value){records.set(handle,value);}
  });
  f.context.LmLocalFolderAdapter.create=adapter;
  const first={name:'Novel'},second={name:'Novel'};
  const key=await f.api.lockKey(first);
  assert.notEqual(await f.api.lockKey(second),key);
  const reopened={name:'Novel'};records.set(reopened,records.get(first));
  assert.equal(await f.api.lockKey(reopened),key);
});
