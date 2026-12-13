const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06c-workspace-library-settings.js'),'utf8');
const code=source.slice(source.indexOf('function accountRecentKey('),source.indexOf('async function openSyncedDatabaseSetup('))+
  source.slice(source.indexOf('function accountHandleKey('),source.indexOf('async function readBrowserProjectHistoryEntries('));

function fixture(){
  const values=new Map();let calls=0;
  const account={profile:{instanceId:'server',userId:'admin',id:'profile'}};
  const other={profile:{instanceId:'server',userId:'writer',id:'profile'}};
  const element=()=>({children:[],classList:{add(){}},setAttribute(){},append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children=[];}});
  const scope={Date,JSON,console,isHomePage:()=>false,recentProjectStorageTagHtml:()=>'',homeRecentRequest:1,document:{createElement:element},
    localStorage:{getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)},
    text:()=>({noExistingStoriesFound:'No projects'}),escapeHtml:value=>value,recentProjectMetaText:()=>'',positionHomeRecentProjectsPanel(){},
    homeRecentProjectsEmptyHtml:()=>'<empty>',LmDatabasePanel:{homeConnection:()=>account,async homeProjects(){calls++;return [{id:'a',title:'Fresh title'},{id:'b',title:'Never opened'}];}}};
  scope.window=scope;vm.runInNewContext(code,scope);
  return {scope,account,other,values,element,calls:()=>calls};
}

test('recent projects belong to an account and server, independent of connection-profile IDs',()=>{
  const f=fixture();f.scope.rememberAccountRecentProject(f.account,{id:'a',source:'cloud',title:'Opened'});
  assert.equal(f.scope.readAccountRecentProjects(f.other).length,0);
  assert.equal(f.scope.readAccountRecentProjects({profile:{...f.account.profile,instanceId:'another'}}).length,0);
  assert.equal(f.scope.readAccountRecentProjects({profile:{...f.account.profile,id:'reconnected'}}).length,1);
  assert.equal(f.scope.readAccountRecentProjects(null).length,0);
});

test('corrupt pending Recent data is preserved and valid rows still sync',async()=>{
  const f=fixture(), key=f.scope.accountRecentKey(f.account);
  const calls=[];
  f.account.adapter={request:async (path,options)=>{if(options)calls.push(options.body);return {projects:[]};}};
  const valid={id:'keep',lastOpenedAt:'2026-12-11T00:00:00.000Z'};
  const raw=JSON.stringify([null,{id:'bad'},valid]);
  f.values.set(key+':pending',raw);
  await f.scope.synchronizeAccountRecentProjects(f.account);
  assert.equal(f.values.get(key+':pending:recovery'),raw);
  assert.deepEqual(calls.map(row=>row.id),['keep']);
  assert.deepEqual(JSON.parse(f.values.get(key+':pending')),[]);
  f.values.delete(key+':pending:recovery');
  f.values.set(key+':pending','{');
  await f.scope.synchronizeAccountRecentProjects(f.account);
  assert.equal(f.values.get(key+':pending:recovery'),'{');
});

test('history keeps seven most recently opened projects and combines linked cloud and folder identities',()=>{
  const f=fixture();
  for(let i=0;i<9;i++)f.scope.rememberAccountRecentProject(f.account,{id:String(i),source:'cloud',cloudId:String(i)});
  f.scope.rememberAccountRecentProject(f.account,{id:'folder',source:'local',cloudId:'8',linked:true});
  const rows=f.scope.readAccountRecentProjects(f.account);
  assert.equal(rows.length,7);assert.equal(rows[0].id,'folder');assert.equal(rows.filter(row=>row.cloudId==='8').length,1);
  f.scope.rememberAccountRecentProject(f.account,{id:'7',source:'cloud',cloudId:'7'});
  assert.equal(f.scope.readAccountRecentProjects(f.account)[0].id,'7');
});

test('account Recent renders opened projects only without listing every cloud project',async()=>{
  const f=fixture(),list=f.element(),count={};
  f.scope.rememberAccountRecentProject(f.account,{id:'a',source:'cloud',title:'Old title'});
  await f.scope.renderAccountRecentProjects(f.account,'all',list,count,1);
  assert.equal(list.children.length,1);assert.equal(list.children[0].children[0].children[0].children[0].textContent,'Old title');
  assert.equal(count.textContent,'1 project');assert.equal(f.calls(),0);
});

test('Recent has one combined list regardless of obsolete storage filter values',async()=>{
  const f=fixture();f.scope.rememberAccountRecentProject(f.account,{id:'folder',source:'local',title:'Local',linked:true});
  for(const filter of ['local','synced']){
    const list=f.element();await f.scope.renderAccountRecentProjects(f.account,filter,list,{},1);
    assert.equal(list.children.length,1);
  }
  assert.equal(f.calls(),0);
  const list=f.element();await f.scope.renderAccountRecentProjects(f.account,'cloud',list,{},1);
  assert.equal(list.children.length,1);
});

test('an account switch discards an older asynchronous render',async()=>{
  const f=fixture(),list=f.element();
  f.scope.rememberAccountRecentProject(f.account,{id:'a',source:'cloud'});
  f.scope.LmDatabasePanel.homeConnection=()=>f.other;
  await f.scope.renderAccountRecentProjects(f.account,'all',list,{},1);
  assert.equal(list.children.length,0);
});

test('account folder lookup reuses native directory identity and never matches a name or another account',async()=>{
  const f=fixture(),handles=new Map();
  const folder={name:'Same title',isSameEntry:async other=>other.identity==='selected'};
  f.scope.projectHistoryHandleKey=id=>'handle:'+id;f.scope.readStoredDirectoryHandle=async key=>handles.get(key);f.scope.boundedProjectFolderRead=action=>action();
  f.scope.rememberAccountRecentProject(f.account,{id:'one',source:'local',folderName:'Same title'});
  f.scope.rememberAccountRecentProject(f.account,{id:'two',source:'local',folderName:'Same title'});
  const key=id=>f.scope.accountHandleKey(f.account,id);
  handles.set(key('one'),{identity:'selected'});handles.set(key('two'),{identity:'other'});
  f.scope.rememberAccountRecentProject(f.other,{id:'one',source:'local',folderName:'Same title'});
  handles.set(f.scope.accountHandleKey(f.other,'one'),{identity:'other'});
  const rows=await f.scope.findAccountRecentFolders(f.account,folder);
  assert.equal(rows.length,1);assert.equal(rows[0].id,'one');
  assert.equal((await f.scope.findAccountRecentFolders(f.other,folder)).length,0);
  handles.set(key('two'),{identity:'selected'});
  assert.equal((await f.scope.findAccountRecentFolders(f.account,folder)).length,2);
});

test('recent tags identify storage and are excluded from My Library button markup',()=>{
  const scope={isHomePage:()=>true,lmIcon:name=>`<svg data-icon="${name}"></svg>`,escapeHtml:value=>value,recentProjectMetaText:()=> 'Novel'};
  vm.runInNewContext(source.slice(source.indexOf('function recentProjectButtonHtml('),source.indexOf('function showProjectListLoading(')),scope);
  const cloud={id:'cloud',title:'Cloud',source:'cloud',cloudId:'cloud'};
  assert.match(scope.recentProjectButtonHtml(cloud,'data-recent-project'),/recent-storage-tag/);
  assert.ok(!scope.recentProjectButtonHtml(cloud,'data-folder-library-project').includes('recent-storage-tag'));
  scope.isHomePage=()=>false;
  assert.ok(!scope.recentProjectButtonHtml(cloud,'data-recent-project').includes('recent-storage-tag'));
  const local=scope.recentProjectStorageTagHtml({source:'local'});
  assert.match(local,/homeProjectFolder/);assert.ok(!local.includes('cloud2'));
  const linked=scope.recentProjectStorageTagHtml({...cloud,linked:true});
  assert.match(linked,/cloud2/);assert.match(linked,/homeProjectFolder/);
});

test('cloud recents load on another device and retain linked tags without local folder paths',async()=>{
  const first=fixture(),remote=new Map(),requests=[];
  const adapter={async request(path,options={}){
    requests.push(options.body);
    if(options.body?.action==='import')for(const item of options.body.projects)remote.set(item.id,{...item,title:'Synced title',type:'novel'});
    if(options.body?.action==='open')remote.set(options.body.id,{id:options.body.id,title:'Synced title',type:'novel',linked:options.body.linked,lastOpenedAt:new Date().toISOString()});
    return {projects:[...remote.values()]};
  }};
  first.account.adapter=adapter;
  first.scope.rememberAccountRecentProject(first.account,{id:'folder',cloudId:'cloud',source:'local',linked:true,title:'Local title',folderName:'Private folder'});
  await first.scope.synchronizeAccountRecentProjects(first.account);
  const second=fixture();second.account.adapter=adapter;
  const rows=await second.scope.synchronizeAccountRecentProjects(second.account);
  assert.equal(rows[0].source,'cloud');assert.equal(rows[0].linked,true);assert.equal(rows[0].title,'Synced title');
  assert.ok(!JSON.stringify(requests).includes('Private folder'));
  assert.equal(first.scope.readAccountRecentProjects(first.account)[0].source,'local');
});

test('offline recent opens remain queued and retry when the cloud responds',async()=>{
  const f=fixture();let offline=true;
  f.account.adapter={async request(path,options={}){
    if(offline)throw Error('Offline');
    return {projects:[{id:'cloud',title:'Saved',type:'novel',lastOpenedAt:new Date().toISOString()}]};
  }};
  f.scope.rememberAccountRecentProject(f.account,{id:'cloud',source:'cloud',title:'Saved'});
  await assert.rejects(f.scope.synchronizeAccountRecentProjects(f.account),/Offline/);
  const key=f.scope.accountRecentKey(f.account);
  assert.equal(JSON.parse(f.values.get(key+':pending')).length,1);
  offline=false;await f.scope.synchronizeAccountRecentProjects(f.account);
  assert.equal(JSON.parse(f.values.get(key+':pending')).length,0);
});

test('existing linked local history is imported once with local priority and is never written back',async()=>{
  const f=fixture(),root={name:'Library'},linkedFolder={},requests=[];
  f.account.adapter={async request(path,options={}){if(options.body)requests.push(options.body);return {projects:[]};}};
  f.values.set(f.scope.accountRecentKey(f.account)+':cloud-migrated','true');
  f.scope.LmFolderSync={lockKey:async()=> 'library-id',create:()=>({readLink:async()=>({projectId:'cloud',account:['server','admin']})})};
  f.scope.LmLocalFolderAdapter={create:()=>({readJson:async()=>({version:1,projects:[{id:'entry',typeFolderName:'@external-entry',folderName:'Private',lastOpenedAt:'2020-01-01T00:00:00Z'}]}),writeJson(){throw Error('Must not rewrite local history');}})};
  f.scope.projectHistoryHandleKey=id=>'handle:'+id;
  f.scope.readStoredDirectoryHandle=async()=>linkedFolder;
  f.scope.boundedProjectFolderRead=action=>action();
  f.scope.EXTERNAL_PROJECT_SCOPE='@external-';
  await f.scope.migrateLinkedRecentHistory(f.account,root);
  await f.scope.migrateLinkedRecentHistory(f.account,root);
  assert.equal(requests.filter(body=>body.preferLocal===true).length,1);
  assert.equal(requests.find(body=>body.preferLocal===true).projects[0].id,'cloud');
});
