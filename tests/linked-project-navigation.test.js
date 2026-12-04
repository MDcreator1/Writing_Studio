const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06p-database-panel.js'),'utf8');
const code=source.slice(source.indexOf('  async function openHomeProject('),source.indexOf('  function open(prefill)'));

function fixture({permission=true,savedHandle=false,review=async()=>({}),link={projectId:'project',initializing:false}}={}){
  const events=[],handle={},connection={profile:{id:'admin'}};
  const engine={reviewContext:{handle},async readLink(){events.push('link');return link;},async close(){events.push('engine close');}};
  const root={setLocalProjectSession:()=>events.push('cloud mode'),
    LmFolderSync:{create:(actual,account)=>{assert.equal(actual,handle);assert.equal(account,connection);return engine;}},
    async openProjectFromLibrary(resolve,options){
      const project=await resolve();assert.equal(project.handle,handle);assert.equal(project.linkedOpen,true);
      assert.equal(project.linkedConnection,connection);assert.equal(options.throwErrors,true);
      events.push('review');const result=await review();
      if(result.requiresReview)throw Error('Review required');
      events.push('local editor');
    },
    LmWorkingStore:{async open(){events.push('store');return {close:()=>events.push('store close')};}},
    LmRemoteWorkspace:{create:()=>({})},
    LmDatabaseEditor:{active:()=>false,async prepareNavigation(){events.push('prepare');}}};
  root.LmDatabaseProfiles={resume:async()=>connection};
  const status={textContent:''};
  const ctx=vm.createContext({projectOpening:null,setTimeout,clearTimeout,document:{getElementById:()=>({open:true,querySelector:()=>status})},linkedFolderForOpen:async handle=>{if(!permission)throw Error('Local folder permission is required.');return handle;},root,homeConnection:connection,URLSearchParams,location:{href:''},localStorage:{removeItem(){}},localOnlyKey:()=> 'local',externalProjectScope:()=> '@external-project',folderKey:()=> 'saved',readStoredDirectoryHandle:async()=>savedHandle?handle:null});
  ctx.isHomePage=()=>false;
  ctx.projectLinkModes=async()=>[];
  ctx.readProjectManifestFromDirectory=async()=>({type:'novel'});
  ctx.saveStoredDirectoryHandle=async(actual,key)=>{assert.equal(actual,handle);assert.equal(key,'saved:project');events.push('remember handle');};
  vm.runInContext(code,ctx);
  return {ctx,events,handle,status};
}

test('linked project navigation waits for review before opening the local editor',async()=>{
  let approve;
  const f=fixture({review:()=>new Promise(resolve=>{approve=resolve;})});
  const opening=f.ctx.openHomeProject('project','novel',undefined,{linkedHandle:f.handle});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(f.events,['cloud mode','link','review']);
  assert.equal(f.ctx.location.href,'');
  approve({});await opening;
  assert.deepEqual(f.events,['cloud mode','link','review','local editor','engine close']);
  assert.equal(f.ctx.location.href,'');
});

test('cancelled, locked or changed linked folders cannot bypass review and navigate',async()=>{
  for(const options of [
    {review:async()=>{throw Error('Cancelled');}},
    {review:async()=>({requiresReview:true})},
    {link:{projectId:'different',initializing:false}}
  ]){
    const f=fixture(options);
    await assert.rejects(f.ctx.openHomeProject('project','novel',undefined,{linkedHandle:f.handle}));
    assert.equal(f.ctx.location.href,'');
    assert.ok(!f.events.includes('store'));
    assert.ok(f.events.includes('engine close'));
  }
});

test('cloud-only projects keep their existing navigation without requiring a folder',async()=>{
  const f=fixture();
  await f.ctx.openHomeProject('project','novel');
  assert.ok(!f.events.includes('review'));
  assert.match(f.ctx.location.href,/databaseProject=project/);
});


test('opening a cloud row also reviews a linked folder remembered on this device',async()=>{
  const f=fixture({savedHandle:true});
  await f.ctx.openHomeProject('project','novel');
  assert.ok(f.events.indexOf('review')<f.events.indexOf('local editor'));
  assert.equal(f.ctx.location.href,'');
});


test('folder permission errors stay visible inside the open library and a later retry can succeed',async()=>{
  const f=fixture({savedHandle:true,permission:false});
  await assert.rejects(f.ctx.openHomeProject('project','novel'),/permission/);
  assert.match(f.status.textContent,/permission/);
  assert.equal(f.ctx.location.href,'');
  f.ctx.linkedFolderForOpen=async handle=>handle;
  await f.ctx.openHomeProject('project','novel');
  assert.equal(f.ctx.location.href,'');
  assert.ok(f.events.includes('local editor'));
});

test('repeated project clicks share one review and navigation',async()=>{
  let approve;
  const f=fixture({savedHandle:true,review:()=>new Promise(resolve=>{approve=resolve;})});
  const first=f.ctx.openHomeProject('project','novel');
  await new Promise(resolve=>setImmediate(resolve));
  const second=f.ctx.openHomeProject('project','novel');
  approve({});
  await Promise.all([first,second]);
  assert.equal(f.events.filter(value=>value==='review').length,1);
  assert.equal(f.events.filter(value=>value==='local editor').length,1);
});


test('linked startup restores the exact saved project through its local folder',async()=>{
  const f=fixture({savedHandle:true});
  f.ctx.location.search='?linkedProfile=admin&linkedProject=project';
  assert.equal(await f.ctx.restoreLinkedProject(),true);
  assert.ok(f.events.includes('local editor'));
  assert.ok(!f.events.includes('store'));
  assert.equal(f.ctx.location.href,'');
});

test('linked startup reports missing folder or sign-in and cannot silently open cloud-only',async()=>{
  const f=fixture();
  f.ctx.location.search='?linkedProfile=admin&linkedProject=project';
  await assert.rejects(f.ctx.restoreLinkedProject(),/linked folder connection/);
  assert.ok(!f.events.includes('store'));
  f.ctx.root.LmDatabaseProfiles.resume=async()=>null;
  await assert.rejects(f.ctx.restoreLinkedProject(),/Sign in/);
});

test('ordinary cloud startup does not enter linked restoration',async()=>{
  const f=fixture();
  f.ctx.location.search='?databaseProfile=admin&databaseProject=project';
  assert.equal(await f.ctx.restoreLinkedProject(),false);
  assert.deepEqual(f.events,[]);
});

test('missing linked files preserve the account and provide explicit recovery or a cloud-copy route',async()=>{
  const failure=Object.assign(Error('Missing Trash/draft_01.txt'),{missingPath:'Trash/draft_01.txt'});
  const f=fixture({savedHandle:true,review:async()=>{throw failure;}});
  let recovered;
  const engine=f.ctx.root.LmFolderSync.create(f.handle,f.ctx.homeConnection);
  engine.recoverMissingFile=async path=>{recovered=path;};
  await assert.rejects(f.ctx.openHomeProject('project','novel'),error=>error===failure);
  assert.equal(f.ctx.location.href,'');assert.equal(f.ctx.homeConnection.profile.id,'admin');
  await failure.recoverMissingLocalFile();assert.equal(recovered,'Trash/draft_01.txt');
  await failure.openCloudCopy();assert.match(f.ctx.location.href,/databaseProfile=admin&databaseProject=project/);
});

test('a durable Cloud Only state bypasses stale local folder handles',async()=>{
  const f=fixture({savedHandle:true,permission:false});
  f.ctx.projectLinkModes=async()=>[{id:'project',cloudOnly:true}];
  await f.ctx.openHomeProject('project','novel',undefined,{linkedHandle:f.handle,requireLinked:true});
  assert.match(f.ctx.location.href,/databaseProject=project/);
  assert.ok(!f.events.includes('link'));assert.ok(!f.events.includes('review'));
});

test('choosing Cloud Only in the permission panel opens the cloud project instead of retrying the folder',async()=>{
  const f=fixture({savedHandle:true});
  f.ctx.linkedFolderForOpen=async()=>null;
  await f.ctx.openHomeProject('project','novel');
  assert.match(f.ctx.location.href,/databaseProject=project/);
  assert.ok(!f.events.includes('review'));assert.ok(f.events.includes('prepare'));
});

test('opening status and cancellation stay inside the clicked project row',async()=>{
  const f=fixture({permission:false,savedHandle:true}),button={},reports=[];
  f.ctx.root.setLibraryProjectOpenStatus=(message,options)=>{reports.push({message,...options});return true;};
  await assert.rejects(f.ctx.openHomeProject('project','novel',undefined,{triggerButton:button}),/permission/);
  assert.equal(f.status.textContent,'');
  assert.ok(reports.length>1);
  assert.ok(reports.every(report=>report.button===button));
  assert.equal(reports.at(-1).busy,false);
});

test('row status reuses its live message and stops the spinner after cancellation',()=>{
  const librarySource=fs.readFileSync(require.resolve('../assets/shared/js/06c-workspace-library-settings.js'),'utf8');
  const fn=librarySource.slice(librarySource.indexOf('function setLibraryProjectOpenStatus('),librarySource.indexOf('async function monitorProjectOpenStep('));
  const makeNode=()=>({attrs:{},setAttribute(key,value){this.attrs[key]=value;}});
  const button={children:[],attrs:{},classes:new Set(),querySelector(){return this.children[0];},append(node){this.children.push(node);},setAttribute(key,value){this.attrs[key]=value;}};
  button.classList={toggle(name,on){if(on)button.classes.add(name);else button.classes.delete(name);}};
  const alert={textContent:'Old alert'},panel={open:true,openingProjectButton:button,contains:node=>node===button,querySelector:()=>alert};
  const ctx=vm.createContext({document:{getElementById:()=>panel,createElement:makeNode}});vm.runInContext(fn,ctx);
  assert.equal(ctx.setLibraryProjectOpenStatus('Checking folder…'),true);
  assert.equal(button.attrs['aria-busy'],'true');
  ctx.setLibraryProjectOpenStatus('Project opening cancelled.',{busy:false});
  assert.equal(button.children.length,1);assert.equal(button.children[0].textContent,'Project opening cancelled.');
  assert.equal(button.attrs['aria-busy'],'false');assert.equal(button.classes.has('is-project-opening'),false);
  assert.equal(alert.textContent,'');
});

test('Home navigates without scanning and the destination editor reviews exactly once',async()=>{
  const f=fixture({savedHandle:true});f.ctx.isHomePage=()=>true;
  await f.ctx.openHomeProject('project','novel');
  assert.match(f.ctx.location.href,/story-novel-project-editor.html\?linkedProfile=admin&linkedProject=project/);
  assert.ok(f.events.includes('remember handle'));
  assert.ok(!f.events.includes('review'));
  assert.ok(!f.events.includes('store'));
  f.ctx.isHomePage=()=>false;
  f.ctx.location.search='?linkedProfile=admin&linkedProject=project';
  await f.ctx.restoreLinkedProject();
  assert.equal(f.events.filter(event=>event==='review').length,1);
  // A later reload still performs its own fresh review.
  await f.ctx.restoreLinkedProject();
  assert.equal(f.events.filter(event=>event==='review').length,2);
});

test('Home sends linked news projects to their editor and stops on handle persistence failure',async()=>{
  const f=fixture({savedHandle:true});f.ctx.isHomePage=()=>true;
  f.ctx.readProjectManifestFromDirectory=async()=>({type:'news'});
  await f.ctx.openHomeProject('project',null);
  assert.match(f.ctx.location.href,/^news-article-editor.html\?linkedProfile=/);
  f.ctx.location.href='';
  f.ctx.saveStoredDirectoryHandle=async()=>{throw Error('Cannot remember folder');};
  await assert.rejects(f.ctx.openHomeProject('project',null),/Cannot remember folder/);
  assert.equal(f.ctx.location.href,'');
  assert.ok(!f.events.includes('review'));
});
