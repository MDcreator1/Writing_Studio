const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06p-database-panel.js'),'utf8');
const code=source.slice(source.indexOf('  async function removeHomeWorkspaceLink('),source.indexOf('  let homeProfilePanel;'));
test('profile workspace removal clears the association while preserving cloud login and project links',async()=>{
  const events=[],values=new Map(),connection={profile:{id:'admin'},capabilities:{schemaVersion:11},adapter:{request:async(path,options)=>{assert.equal(path,'/workspace/folder');assert.equal(options.body.path,null);events.push('cloud');}}};
  const scope={homeConnection:connection,workspaceDirectoryHandle:{},folderKey:()=> 'account',localOnlyKey:()=> 'local',folderSessions:new Map(),
    localStorage:{setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)},
    stopFolderSync:()=>events.push('stop'),deleteStoredDirectoryHandle:async key=>events.push(key),
    clearHomeFolder:async()=>events.push('clear workspace'),updateHomeStorage(){},root:{setLocalProjectSession:value=>assert.equal(value,false)}};
  vm.runInNewContext(code,scope);await scope.removeHomeWorkspaceLink();
  assert.equal(scope.homeConnection,connection);assert.equal(scope.workspaceDirectoryHandle,null);
  assert.equal(values.get('account:workspace-detached'),'true');
  assert.deepEqual(events,['account:workspace','local:workspace']);
});
test('restoring an account folder never asks the server for a directory or starts background bulk sync',async()=>{
  const folder={},connection={profile:{id:'A'}};
  const ctx={homeConnection:connection,workspaceDirectoryHandle:null,isHomePage:()=>true,localStorage:{getItem:()=>null},
    folderKey:p=>p.id,localOnlyKey:p=>p.id+':without-sync',readStoredDirectoryHandle:async key=>key==='A:workspace'?folder:null,
    verifyProjectPermission:async()=>true,updateHomeStorage(){}};
  vm.runInNewContext(source.slice(source.indexOf('  async function accountWorkspace('),source.indexOf('  async function openHomeFolder(')),ctx);
  assert.equal(await ctx.restoreCloudFolder(connection),true);
  assert.equal(ctx.workspaceDirectoryHandle,folder);
  assert.equal(await ctx.restoreCloudFolder({profile:{id:'B'}}),false);
});
