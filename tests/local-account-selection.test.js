const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const panel=fs.readFileSync(require.resolve('../assets/shared/js/06p-database-panel.js'),'utf8');
const code=panel.slice(panel.indexOf('  async function restoreSelectedLocalProject('),panel.indexOf('  function open(prefill)'));
function fixture(){
  const handle={name:'Chosen project'},connection={profile:{id:'admin'}},events=[];
  const scope={URLSearchParams,location:{search:'?localProject=chosen&localProfile=admin'},
    root:{sessionStorage:{getItem:()=>JSON.stringify({typeFolderName:'@external-chosen'})},LmDatabaseProfiles:{resume:async id=>{assert.equal(id,'admin');return connection;}}},
    readStoredDirectoryHandle:async key=>{assert.equal(key,'local-library-handle:chosen');return handle;},
    verifyProjectPermission:async()=>true,externalProjectScope:()=> '@external-chosen',
    readProjectManifestFromDirectory:async()=>({title:'Chosen',type:'novel'}),
    loadLocalProject:async(actual,save,options)=>{assert.equal(actual,handle);assert.equal(options.localOnly,true);events.push('chosen');return true;},
    finishProjectLibraryOpen:async(project)=>{assert.equal(project.accountConnection,connection);assert.equal(project.id,'chosen');events.push('account recent');}};
  vm.runInNewContext(code,scope);return {scope,events};
}
test('explicit local route restores its own folder and account recent rather than the shared previous project',async()=>{
  const f=fixture();assert.equal(await f.scope.restoreSelectedLocalProject(),true);assert.deepEqual(f.events,['chosen','account recent']);
});
test('missing selected folder or login never falls back to another local project or guest account',async()=>{
  const f=fixture();f.scope.readStoredDirectoryHandle=async()=>null;
  await assert.rejects(f.scope.restoreSelectedLocalProject(),/selected local folder/);
  f.scope.root.LmDatabaseProfiles.resume=async()=>null;
  await assert.rejects(f.scope.restoreSelectedLocalProject(),/Sign in/);
  assert.deepEqual(f.events,[]);
});
test('unselected startup does not enter the local-selection route',async()=>{
  const f=fixture();f.scope.location.search='?databaseProject=other';assert.equal(await f.scope.restoreSelectedLocalProject(),false);
});
