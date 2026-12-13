'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../assets/shared/js/06p-database-panel.js'), 'utf8');

test('Guest startup skips saved accounts and signed-in startup restores only its own workspace', async () => {
  let local=true, resumed=0, restored=0, rendered=0;
  const body=source.match(/async restoreHomeCloud\(\)\{([\s\S]*?)\n    \},/)[1];
  const ctx=vm.createContext({homeConnection:null,root:{hasLocalProjectSessionChoice:()=>local,
    LmDatabaseProfiles:{currentSession:async()=>{resumed++;return {};}}},
    restoreCloudFolder:async()=>{restored++;},updateHomeStorage:()=>{rendered++;}});
  vm.runInContext('async function restore(){'+body+'}',ctx);
  await ctx.restore();
  assert.equal(resumed,0);assert.equal(restored,0);assert.equal(rendered,0);
  local=false;await ctx.restore();
  assert.equal(resumed,1);assert.equal(restored,1);assert.equal(rendered,2);
});
test('browsing an account folder stores a local preference without uploading or starting folder sync',async()=>{
  const saved=new Map(),account={profile:{id:'A'}},folder={name:'Books'};
  const context=vm.createContext({homeConnection:account,folderKey:p=>p.id,workspaceDirectoryHandle:null,
    localStorage:{removeItem(){}},root:{setLocalProjectSession:value=>assert.equal(value,false)},
    verifyProjectPermission:async()=>true,saveStoredDirectoryHandle:async(handle,key)=>saved.set(key,handle),updateHomeStorage(){}});
  const start = source.indexOf('  let homeSynced=false;');
  vm.runInContext(source.slice(start, source.indexOf('  function updateHomeStorage()', start)), context);
  await context.browseAccountFolder(folder,account);
  assert.equal(context.workspaceDirectoryHandle,folder);
  assert.equal(saved.get('A:without-sync:workspace'),folder);
  assert.equal(saved.size,1);
  assert.equal(context.homeLocalOnly(),false);
  await assert.rejects(context.browseAccountFolder(folder,{profile:{id:'B'}}),/account changed/);
  assert.doesNotMatch(source,/Upload All|workspace\/folder|activateSyncedWorkspace/);
});
