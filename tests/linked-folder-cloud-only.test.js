const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06p-database-panel.js'),'utf8');

test('Cloud Only persists before removing browser links and works without folder permission',async()=>{
  const events=[],values=new Map([['folder:projects','["folder:p","folder:other"]']]);
  const connection={capabilities:{schemaVersion:11},profile:{instanceId:'server',userId:'owner'},adapter:{async request(path,options){assert.equal(options.body.cloudOnly,true);events.push('cloud flag');}}};
  const scope={console,folderKey:()=> 'folder',folderSessions:new Map(),folderSession:null,
    boundedProjectFolderRead:fn=>fn(),deleteStoredDirectoryHandle:async key=>events.push(key),
    localStorage:{getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)},
    root:{rememberAccountRecentProject:(account,entry)=>{assert.equal(entry.linked,false);events.push('recent');}}};
  vm.runInNewContext(source.slice(source.indexOf('  async function projectLinkModes('),source.indexOf('  function stopFolderSync(')),scope);
  await scope.makeProjectCloudOnly('p',connection,{queryPermission:async()=> 'denied',getDirectoryHandle(){throw Error('No permission');}});
  assert.equal(events[0],'cloud flag');assert.ok(events.includes('folder:p'));
  assert.deepEqual(JSON.parse(values.get('folder:projects')),['folder:other']);
});

test('failed cloud detachment preserves browser links and resumes the paused sync session',async()=>{
  const session={retryAt:0},sessions=new Map([['folder:p',session]]);
  const scope={folderKey:()=> 'folder',folderSessions:sessions,folderSession:session,
    deleteStoredDirectoryHandle(){throw Error('Must not remove handles');}};
  vm.runInNewContext(source.slice(source.indexOf('  async function projectLinkModes('),source.indexOf('  function stopFolderSync(')),scope);
  await assert.rejects(scope.makeProjectCloudOnly('p',{capabilities:{schemaVersion:11},profile:{},adapter:{request:async()=>{throw Error('Offline');}}},{}),/Offline/);
  assert.equal(session.retryAt,0);assert.equal(sessions.get('folder:p'),session);
});

test('folder permission panel uses a close icon and resolves Cloud Only without selecting a folder',async()=>{
  let panel,detached=false;
  const element=(tag,text,attrs={})=>({tag,textContent:text,attrs,children:[],events:{},remove(){},append(...nodes){this.children.push(...nodes);},addEventListener(name,fn){this.events[name]=fn;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();}});
  const scope={element,boundedProjectFolderRead:fn=>fn(),root:{lmIcon:()=>'<svg></svg>'},
    makeProjectCloudOnly:async()=>{detached=true;},document:{body:{append(node){panel=node;}}}};
  vm.runInNewContext(source.slice(source.indexOf('  async function linkedFolderForOpen('),source.indexOf('  let projectOpening=')),scope);
  const opening=scope.linkedFolderForOpen({queryPermission:async()=> 'prompt'},'p',{});
  await new Promise(resolve=>setImmediate(resolve));
  const close=panel.children[0].children[1],actions=panel.children.at(-1).children;
  assert.equal(close.attrs['aria-label'],'Close folder access');
  assert.ok(actions.every(node=>node.textContent!=='Cancel'));
  await actions.find(node=>node.textContent==='Make Cloud Only').onclick();
  assert.equal(await opening,null);assert.equal(detached,true);
});
