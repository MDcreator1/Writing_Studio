const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06p-database-panel.js'),'utf8');
const code=source.slice(source.indexOf('  async function removeHomeWorkspaceLink('),source.indexOf('  let homeProfilePanel;'));
test('profile workspace removal clears the association while preserving cloud login and project links',async()=>{
  const events=[],values=new Map(),connection={profile:{id:'admin'},capabilities:{schemaVersion:11},adapter:{request:async(path,options)=>{assert.equal(path,'/workspace/folder');assert.equal(options.body.path,null);events.push('cloud');}}};
  const scope={homeConnection:connection,homeSynced:true,folderKey:()=> 'account',localOnlyKey:()=> 'local',folderSessions:new Map(),
    localStorage:{setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)},
    stopFolderSync:()=>events.push('stop'),deleteStoredDirectoryHandle:async key=>events.push(key),
    clearHomeFolder:async()=>events.push('clear workspace'),updateHomeStorage(){},root:{setLocalProjectSession:value=>assert.equal(value,false)}};
  vm.runInNewContext(code,scope);await scope.removeHomeWorkspaceLink();
  assert.equal(scope.homeConnection,connection);assert.equal(scope.homeSynced,false);
  assert.equal(values.get('account:workspace-detached'),'true');
  assert.deepEqual(events,['cloud','stop','account:workspace','local:workspace','clear workspace']);
});
test('a failed cloud unlink leaves the current workspace association intact',async()=>{
  const scope={homeConnection:{profile:{},capabilities:{schemaVersion:11},adapter:{request:async()=>{throw Error('Offline');}}},folderKey:()=> 'account',stopFolderSync(){throw Error('Must preserve sync');}};
  vm.runInNewContext(code,scope);await assert.rejects(scope.removeHomeWorkspaceLink(),/Offline/);
});
