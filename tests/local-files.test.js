const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const code=fs.readFileSync(require.resolve('../assets/shared/js/06z-local-files-store.js'),'utf8');
function setup(extra={}){const context={TextEncoder,TextDecoder,Uint8Array,DataView,ArrayBuffer,crypto:webcrypto,window:{navigator:{}},...extra};vm.runInNewContext(code,context);return context.window.LmLocalFiles;}
function file(bytes){
  let content=new Uint8Array(bytes),writes=0,aborts=0;
  return {name:'कहानी.txt',get bytes(){return content;},get writes(){return writes;},get aborts(){return aborts;},
    async getFile(){return {size:content.length,arrayBuffer:async()=>content.slice().buffer};},
    replace(text){content=new TextEncoder().encode(text);},
    async createWritable(){let pending;return {write:async bytes=>{writes++;pending=new Uint8Array(bytes);},close:async()=>{content=pending;},abort:async()=>{aborts++;}};}};
}
test('Hindi text round trips without changing encoding, BOM or CRLF',async()=>{
  const api=setup();
  for(const encoding of ['utf-8','utf-16le','utf-16be'])for(const bom of [true,false]){
    if(encoding!=='utf-8'&&!bom)continue;
    const format={encoding,bom,newline:'\r\n'},bytes=api.encode('नमस्ते\nदूसरा पैराग्राफ 👑',format),handle=file(bytes);
    const read=await api.readText(handle);assert.equal(read.text,'नमस्ते\nदूसरा पैराग्राफ 👑');assert.equal(read.encoding,encoding);assert.equal(read.bom,bom);
    const result=await api.saveText(handle,read.text+'\nसमाप्त',read);
    assert.equal((await api.readText(handle)).text,result.text);assert.deepEqual(Array.from(handle.bytes),Array.from(api.encode(result.text,format)));
  }
});
test('external changes are never silently overwritten',async()=>{
  const api=setup(),handle=file(new TextEncoder().encode('original')),baseline=await api.readText(handle);
  handle.replace('changed in another app');
  await assert.rejects(api.saveText(handle,'my unsaved work',baseline),/changed outside/);
  assert.equal(handle.writes,0);assert.equal(new TextDecoder().decode(handle.bytes),'changed in another app');
});

test('expired activation requests editing permission only from the new Allow Editing click',async()=>{
  const panels=[];let fromClick=false,calls=0;
  const document={createElement:()=>({children:[],append(...nodes){this.children.push(...nodes);},addEventListener(){},showModal(){},close(){},remove(){},focus(){}}),body:{append(panel){panels.push(panel);}}};
  const api=setup({document,DOMException,window:{navigator:{userActivation:{isActive:false}}}});
  const pending=api.permission({name:'notes.txt',queryPermission:async()=> 'prompt',requestPermission(){calls++;assert.equal(fromClick,true);return Promise.resolve('granted');}});
  await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,0);assert.equal(panels.length,1);
  fromClick=true;await panels[0].children.find(node=>node.textContent==='Allow Editing').onclick();await pending;
  assert.equal(calls,1);
});

test('cancelling the permission panel does not request file access',async()=>{
  const panels=[];let calls=0;
  const document={createElement:()=>({children:[],append(...nodes){this.children.push(...nodes);},addEventListener(){},showModal(){},close(){},remove(){},focus(){}}),body:{append(panel){panels.push(panel);}}};
  const api=setup({document,DOMException,window:{navigator:{userActivation:{isActive:false}}}});
  const pending=api.permission({name:'notes.txt',queryPermission:async()=> 'prompt',requestPermission(){calls++;}});
  await new Promise(resolve=>setImmediate(resolve));
  const rejected=assert.rejects(pending,{name:'AbortError'});
  panels[0].children.find(node=>node.textContent==='Cancel').onclick();await rejected;assert.equal(calls,0);
});

test('unsupported binary, malformed UTF-8 and mixed line endings are rejected',()=>{
  const api=setup();assert.throws(()=>api.decode(new Uint8Array([0,1,2]).buffer),/binary/);
  assert.throws(()=>api.decode(new Uint8Array([255,255,255]).buffer),/encoding/);
  assert.throws(()=>api.decode(new TextEncoder().encode('a\r\nb\nc').buffer),/mixes line endings/);
});
test('a change after obtaining the writer aborts without writing',async()=>{
  const api=setup(),handle=file(new TextEncoder().encode('original')),baseline=await api.readText(handle),create=handle.createWritable;
  handle.createWritable=async()=>{const writer=await create();handle.replace('late external update');return writer;};
  await assert.rejects(api.saveText(handle,'mine',baseline),/changed while/);assert.equal(handle.writes,0);assert.equal(handle.aborts,1);
});

test('Local File Project stores distinct references under Novels without chapter or draft text folders',async()=>{
  const records=new Map(),indexedDB={open(){
    const request={};setImmediate(()=>{request.result={close(){},transaction(){
      const tx={objectStore:()=>({get(key){const req={};setImmediate(()=>{req.result=records.get(key);req.onsuccess();tx.oncomplete();});return req;},put(value,key){const req={};setImmediate(()=>{records.set(key,value);req.result=key;req.onsuccess();tx.oncomplete();});return req;}})};return tx;
    }};request.onsuccess();});return request;
  }};
  const missing=()=>Object.assign(new Error('Missing'),{name:'NotFoundError'});
  function directory(name){const files=new Map(),dirs=new Map();return {name,files,dirs,queryPermission:async()=> 'granted',isSameEntry:async other=>other===workspace,
    resolve:async()=>null,getDirectoryHandle:async(name,options)=>{if(!dirs.has(name)){if(!options?.create)throw missing();dirs.set(name,directory(name));}return dirs.get(name);},
    getFileHandle:async(name,options)=>{if(!files.has(name)){if(!options?.create)throw missing();files.set(name,'');}return {getFile:async()=>({text:async()=>files.get(name)}),createWritable:async()=>({write:async text=>files.set(name,text),close:async()=>{},abort:async()=>{}})};}};}
  const workspace=directory('Workspace');workspace.files.set('Chapters_info.json','project must stay untouched');
  const api=setup({indexedDB});
  const first=file(new TextEncoder().encode('one')),second=file(new TextEncoder().encode('two'));
  for(const handle of [first,second]){handle.name='notes.txt';handle.queryPermission=async()=> 'granted';handle.isSameEntry=async other=>other===handle;}
  const values=new Map(),window={LmLocalFiles:api,sessionStorage:{setItem:(key,value)=>values.set(key,value),getItem:key=>values.get(key),removeItem:key=>values.delete(key)}};
  const context=vm.createContext({window,document:{addEventListener(){}},crypto:webcrypto,console});
  vm.runInContext(fs.readFileSync(require.resolve('../assets/shared/js/06za-local-file-project.js'),'utf8'),context);
  const mode=window.LmLocalFileProject;
  const source={projectTypeFolderName:()=> 'Novels',createProjectManifest:title=>({title,type:'novel',parts:[{}],chapters:[]}),normalizeNamingData:()=>({categories:[],entries:[]}),createDefaultDraft:()=>({}),normalizeDraft:row=>row};
  const a=await mode.createOrOpen(workspace,first,source),b=await mode.createOrOpen(workspace,second,source),again=await mode.createOrOpen(workspace,first,source);
  assert.notEqual(a.fileId,b.fileId);assert.equal(again.fileId,a.fileId);
  const folder=workspace.dirs.get('Novels').dirs.get('Local File Project');
  const index=JSON.parse(folder.files.get('Local_Files.json'));
  assert.equal(index.files.length,2);assert.equal(folder.dirs.size,0);
  assert.equal(JSON.parse(folder.files.get('Chapters_info.json')).title,'Local File Project');
  assert.equal(JSON.parse(folder.files.get('Story_Drafts.json')).drafts.length,2);
  assert.equal(workspace.files.get('Chapters_info.json'),'project must stay untouched');
  assert.equal(await api.record('project-folder'),undefined);
  context.projectDirectoryHandle=folder;
  await mode.prepare(folder);
  const proxy=await mode.resolveFile(index.files.find(row=>row.id===a.fileId).contentPath);
  assert.equal(await mode.readReference(proxy),'one');
  first.replace('external update');
  await assert.rejects(mode.readReference(proxy),/changed outside/);
  await assert.rejects(mode.writeReference(proxy,'unsaved editor text'),/changed outside/);
  assert.equal(await mode.readReference(proxy,{reload:true}),'external update');
  await mode.writeReference(proxy,'approved update');assert.equal(new TextDecoder().decode(first.bytes),'approved update');
  // A normal novel with this folder name must never be converted implicitly.
  folder.files.delete('Local_Files.json');
  const before=folder.files.get('Chapters_info.json');
  await assert.rejects(mode.createOrOpen(workspace,first,source),/regular project already uses/);
  assert.equal(folder.files.get('Chapters_info.json'),before);
});
