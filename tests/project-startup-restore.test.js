const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06b-workspace-restore-autosave.js'),'utf8');
const restore=source.slice(source.indexOf('async function restoreLocalProject()'),source.indexOf('function clearActiveStoryState('));

function setup(){
  const project={name:'Selected project'};
  const events=[];
  const ctx=vm.createContext({
    supportsLocalProjectFolders:()=>true,
    readProjectHandle:async()=>project,
    readWorkspaceHandle:()=>new Promise(()=>{}),
    boundedProjectFolderRead:fn=>fn(),
    verifyProjectPermission:async()=>true,
    localStorage:{getItem:()=> '@external-project',setItem(){}},
    PROJECT_FOLDER_KEY:'project',PROJECT_TYPE_FOLDER_KEY:'type',WORKSPACE_FOLDER_KEY:'workspace',
    projectDirectoryHandle:null,workspaceDirectoryHandle:null,
    console:{warn(){}},
    loadLocalProject:async(handle)=>{assert.equal(handle,project);events.push('loaded');return true;},
    restoreProjectFromWorkspaceFolder:async()=>{events.push('fallback');return true;}
  });
  ctx.setActiveProjectFolder=handle=>{ctx.projectDirectoryHandle=handle;};
  vm.runInContext(restore,ctx);
  return {ctx,events,project};
}

test('an unresponsive workspace cannot delay restoration of the saved active project',async()=>{
  const f=setup();
  const result=await Promise.race([
    f.ctx.restoreLocalProject(),
    new Promise((_,reject)=>setTimeout(()=>reject(Error('Workspace blocked startup')),100))
  ]);
  assert.equal(result,true);
  assert.deepEqual(f.events,['loaded']);
  assert.equal(f.ctx.projectDirectoryHandle,f.project);
});

test('unavailable active-folder permission falls back to an available workspace without deleting the saved handle',async()=>{
  const f=setup(),workspace={name:'Workspace'};
  f.ctx.readWorkspaceHandle=async()=>workspace;
  f.ctx.verifyProjectPermission=async handle=>{
    if(handle===f.project)throw Error('Stale handle');
    return true;
  };
  f.ctx.deleteStoredDirectoryHandle=()=>{throw Error('Must preserve saved handle');};
  assert.equal(await f.ctx.restoreLocalProject(),true);
  assert.deepEqual(f.events,['fallback']);
  assert.equal(f.ctx.workspaceDirectoryHandle,workspace);
});

test('guest workspace context restores its library without replacing the selected external story',async()=>{
  const story={name:'External story'},workspace={name:'Guest library'};
  let reads=0;
  const ctx=vm.createContext({workspaceDirectoryHandle:null,projectDirectoryHandle:story,
    readWorkspaceHandle:async()=>{reads++;return workspace;},boundedProjectFolderRead:fn=>fn(),verifyProjectPermission:async()=>true,console});
  vm.runInContext(source.slice(source.indexOf('let guestWorkspaceRestoreTask='),source.indexOf('async function restoreLocalProject()')),ctx);
  await Promise.all([ctx.ensureGuestWorkspaceContext(),ctx.ensureGuestWorkspaceContext()]);
  assert.equal(reads,1);assert.equal(ctx.workspaceDirectoryHandle,workspace);assert.equal(ctx.projectDirectoryHandle,story);
  await ctx.ensureGuestWorkspaceContext();assert.equal(reads,1);
});

test('missing workspace permission keeps the active project intact and allows later retry',async()=>{
  const story={},workspace={};let allowed=false;
  const ctx=vm.createContext({workspaceDirectoryHandle:null,projectDirectoryHandle:story,
    readWorkspaceHandle:async()=>workspace,boundedProjectFolderRead:fn=>fn(),verifyProjectPermission:async()=>allowed,console});
  vm.runInContext(source.slice(source.indexOf('let guestWorkspaceRestoreTask='),source.indexOf('async function restoreLocalProject()')),ctx);
  assert.equal(await ctx.ensureGuestWorkspaceContext(),null);assert.equal(ctx.projectDirectoryHandle,story);
  allowed=true;assert.equal(await ctx.ensureGuestWorkspaceContext(),workspace);
});


test('storage route follows the opened folder and removes a previous project identity',()=>{
  const foundation=fs.readFileSync(require.resolve('../assets/shared/js/06a-project-storage-foundation.js'),'utf8');
  const code=foundation.slice(foundation.indexOf('function syncProjectStorageRoute('),foundation.indexOf('function setActiveProjectFolder('));
  let replaced;
  const window={location:{href:'https://localhost/story-novel-project-editor.html?linkedProject=old&linkedProfile=admin&view=compact'},
    history:{replaceState(state,title,url){replaced=url;}}};
  const ctx=vm.createContext({URL,window});vm.runInContext(code,ctx);
  ctx.syncProjectStorageRoute(null);
  assert.equal(replaced.searchParams.has('linkedProject'),false);
  assert.equal(replaced.searchParams.get('view'),'compact');
  ctx.syncProjectStorageRoute({mode:'hybrid',remoteProjectId:'new',profileId:'writer'});
  assert.equal(replaced.searchParams.get('linkedProject'),'new');
  assert.equal(replaced.searchParams.get('linkedProfile'),'writer');
  window.location.href='https://localhost/home.html';
  replaced=null;ctx.syncProjectStorageRoute(null);
  assert.equal(replaced,null);
});


test('closing a retained tab clears only its in-memory story and preserves other tabs browser cache',()=>{
 const removed=[],ctx={setActiveProjectFolder(){},setActiveProjectTypeFolderName(){},normalizeNamingData:()=>({}),selectedTrashDraftIndexes:new Set(),window:{},localStorage:{removeItem:key=>removed.push(key)}};
 for(const key of ['PROJECT_MANIFEST_KEY','DRAFTS_STORAGE_KEY','TRASH_DRAFTS_STORAGE_KEY','CHAPTER_EDIT_DRAFTS_STORAGE_KEY','NAMING_STORAGE_KEY','FACTS_STORAGE_KEY','PROJECT_FOLDER_KEY','PROJECT_TYPE_FOLDER_KEY'])ctx[key]=key;
 vm.runInNewContext(source.slice(source.indexOf('function clearActiveStoryState('),source.indexOf('async function loadWorkspaceFolder(')),ctx);
 ctx.clearActiveStoryState({preserveBrowserCache:true});assert.equal(removed.length,0);assert.equal(ctx.projectManifest,null);assert.deepEqual(Array.from(ctx.chapters),[]);
 ctx.clearActiveStoryState();assert.ok(removed.includes('PROJECT_MANIFEST_KEY'));
});
test('Signed-in Home skips guest folder restore and continues legacy import if upload fails', async () => {
  const source = fs.readFileSync(require.resolve('../assets/pages/home/js/00-home-page.js'),'utf8');
  const start = source.indexOf('async function initHome()');
  const end = source.indexOf("window.addEventListener('DOMContentLoaded', initHome)",start);
  const calls = [];
  const scope = vm.createContext({
    isDark:false, applyHomeDarkMode(){}, renderStoryTypeOptions(){}, syncHomeLabels(){},
    initCustomSelects(){}, hideProjectGate(){}, bindHomeEvents(){},
    restoreHomeWorkspaceHandle: async()=>{throw Error('Permission denied');},
    console:{warn(){}},
    window:{
      getStoredThemeMode:()=> 'light',
      LmDatabasePanel:{ homeConnection:()=>({}),async restoreHomeCloud(){calls.push('cloud');}, updateHomeStorage(){calls.push('storage');} },
      LmLibraryTransfer:{ async resumeUpload(){calls.push('upload');throw Error('Upload unavailable');} },
      LmLocalFileProject:{ async importLegacy(){calls.push('legacy');} }
    }
  });
  vm.runInContext(source.slice(start,end),scope);
  await scope.initHome();
  assert.deepEqual(calls,['cloud','upload','storage','legacy']);
});
