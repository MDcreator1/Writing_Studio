'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06r-linked-editor-status.js'),'utf8');
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
function fixture(sync=async()=>({conflicts:[],deferred:0}),cloud=false,localOnly=false){
  let now=20000,timer,icon,linkReads=0;
  const listeners={};
  const slot={classList:{add(){},remove(){}},prepend(node){icon=node;}};
  const editor={addEventListener(name,fn){listeners[name]=fn;}};
  const handle={async getDirectoryHandle(){linkReads++;return {getFileHandle:async()=>({})};},async *entries(){yield ['chapter.txt',{kind:'file',getFile:async()=>({size:10,lastModified:1})}];}};
  const cloudState={pending:false};
  const window={isLocalOnlyProjectSession:()=>localOnly,LmDatabaseEditor:{active:()=>cloud,current:()=>cloudState,label:()=>cloudState.pending?'Cloud pending':'Cloud saved'},LmFolderSync:{create:()=>({readLink:async()=>({projectId:'p'}),sync})},
    setTimeout(){return 1;},setInterval(fn){timer=fn;},addEventListener(name,fn){listeners[name]=fn;}};
  const ctx=vm.createContext({window,document:{getElementById:id=>id==='editor'?editor:slot,createElement:()=>({dataset:{},classList:{add(){},remove(){}},setAttribute(){},remove(){}})},
    clearTimeout(){},projectDirectoryHandle:handle,projectLibraryConnection:async()=>({}),lmIcon:name=>name,Date:{now:()=>now}});
  vm.runInContext(source,ctx);
  return {get icon(){return icon;},get linkReads(){return linkReads;},cloudState,listeners,tick:async()=>{now+=16000;timer();await settle();}};
}

test('cloud project uses the linked icon states without folder sync',async()=>{
  const f=fixture(async()=>{throw new Error('Cloud-only project must not use folder sync');},true);
  await settle();assert.equal(f.icon.dataset.state,'saved');
  f.listeners.input();assert.equal(f.icon.dataset.state,'typing');
  f.cloudState.pending=true;f.listeners['lm-local-save-status']({detail:'saved'});
  await f.tick();assert.equal(f.icon.dataset.state,'pending');
  f.cloudState.pending=false;f.listeners['lm-cloud-save-status']();
  assert.equal(f.icon.dataset.state,'saved');
});

test('local-only editor never probes link files or runs background cloud sync',async()=>{
  const f=fixture(async()=>{throw new Error('Local mode must not sync');},false,true);
  await settle();await f.tick();await f.tick();
  assert.equal(f.icon,undefined);
  assert.equal(f.linkReads,0);
});
test('linked status is green only after successful sync and red while changes wait',async()=>{
  const f=fixture();await settle();assert.equal(f.icon.dataset.state,'saved');
  f.listeners.input();assert.equal(f.icon.dataset.state,'typing');
  await f.tick();assert.equal(f.icon.dataset.state,'pending');
  f.listeners['lm-local-save-status']({detail:'saved'});
  await f.tick();assert.equal(f.icon.dataset.state,'saved');
});
test('an edit during an in-flight sync cannot be marked saved',async()=>{
  let finish;const f=fixture(()=>new Promise(resolve=>{finish=resolve;}));await settle();
  f.listeners.input();finish({conflicts:[],deferred:0});await settle();
  assert.equal(f.icon.dataset.state,'typing');
});
test('network errors and deferred cloud updates never show green',async()=>{
  const failed=fixture(async()=>{throw new Error('Offline');});await settle();
  assert.equal(failed.icon.dataset.state,'pending');assert.match(failed.icon.title,/Offline/);
  const deferred=fixture(async()=>({conflicts:[],deferred:1}));await settle();
  assert.equal(deferred.icon.dataset.state,'pending');
});


test('cloud session loss, offline mode and errors remain pending even with an empty queue',async()=>{
  const f=fixture(undefined,true);
  await settle();
  for(const key of ['offline','sessionLost','error']){
    f.cloudState[key]=key==='error'?{status:401}:true;
    f.listeners['lm-cloud-save-status']();
    assert.equal(f.icon.dataset.state,'pending');
    delete f.cloudState[key];
  }
});
