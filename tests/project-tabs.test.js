const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06w-project-tab-host.js'),'utf8');
function setup(snapshot){
 const frames=[],events=[];let host,n=0;
 const page=()=>({handle:()=>null,context:()=>({}),setContext(){},refresh:async()=>{},suspend(){},prepareClose:async()=>{},dispose:async()=>{}});
 const values=new Map(snapshot?[['lm_open_project_tabs_v2',JSON.stringify(snapshot)]]:[]);
 const root={location:{pathname:'/home.html',search:'',href:'https://app.test/home.html',origin:'https://app.test'},sessionStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)},console,crypto:{randomUUID:()=>String(++n)},setTimeout,clearTimeout,Event:class{},dispatchEvent(){},
  document:{getElementById:()=>null,body:{append(frame){frames.push(frame);setTimeout(()=>frame.load(),0);}},createElement(){
   const frame={dataset:{},hidden:false,contentWindow:{Event:class{},dispatchEvent(){},location:{pathname:'/story-novel-project-editor.html'},LmProjectTabPage:page(),
    openProjectFromLibrary:async resolver=>events.push(['open',await resolver()]),LmDatabasePanel:{openHomeProject:async id=>events.push(['cloud',id])}},
    addEventListener(name,fn){if(name==='load')this.load=fn;},remove(){events.push(['remove']);}};return frame;}},
  LmProjectTabPage:page(),readProjectManifestFromDirectory:async handle=>({title:handle.name}),verifyProjectPermission:async()=>true,readAccountRecentProjects:()=>[]};
 const scope={window:{},console,URL};vm.runInNewContext(source,scope);host=scope.window.createProjectTabsHost(root);root.LmProjectTabsHost=host;
 host.register(root,root.LmProjectTabPage,()=>{});
 return {host,root,events,frames,page};
}
const handle=name=>({name,isSameEntry:async other=>name===other.name});

test('local file projects use the normal project editor and reuse their folder tab',async()=>{
 const f=setup(),folder=handle('Local File Project');
 await f.host.openLocalFile(f.root,{handle:folder,typeFolderName:'Novels',fileId:'file-one'});
 assert.equal(f.frames.length,1);assert.doesNotMatch(f.frames[0].src,/local-file-editor/);
 await f.host.openLocalFile(f.root,{handle:folder,typeFolderName:'Novels',fileId:'file-two'});assert.equal(f.frames.length,1);
 assert.equal(f.host.snapshot().records[0].page,f.root.LmProjectTabPage);
});

test('reload prioritizes the selected tab and falls back to Local File Project if its data is missing',async()=>{
 const f=setup({base:'/home.html',active:'missing',tabs:[{id:'base',title:'Home',url:'/home.html',home:true},{id:'other',title:'Other project',url:'/story-novel-project-editor.html?localProject=other'},{id:'files',title:'Local File Project',url:'/story-novel-project-editor.html?localProject=files'},{id:'missing',title:'Missing project',url:'/story-novel-project-editor.html?localProject=missing'}]});
 const create=f.root.document.createElement;
 f.root.document.createElement=()=>{const frame=create();frame.contentWindow.LmProjectTabPage.ready=async()=>{if(frame.src.includes('localProject=missing'))throw new Error('Project unavailable');};return frame;};
 await f.host.restore();const state=f.host.snapshot();
 assert.match(f.frames[0].src,/localProject=missing/);assert.match(f.frames[1].src,/localProject=files/);
 assert.equal(state.records.find(row=>row.id===state.active).title,'Local File Project');
 assert.equal(state.records.some(row=>row.title==='Missing project'),false);
});

test('failure to load the base editor still restores an available local-file tab',async()=>{
 const f=setup({base:'/home.html',active:'base',tabs:[{id:'base',title:'Unavailable base',url:'/home.html'},{id:'files',title:'Local File Project',url:'/story-novel-project-editor.html?localProject=files'}]});
 await f.host.restore({baseFailed:true});const state=f.host.snapshot();
 assert.equal(state.records.length,1);assert.equal(state.records[0].title,'Local File Project');assert.equal(state.active,state.records[0].id);
});

test('an unavailable cloud account does not prevent the local-file fallback from restoring',async()=>{
 const f=setup({base:'/home.html',active:'cloud',tabs:[{id:'base',title:'Home',url:'/home.html',home:true},{id:'cloud',title:'Cloud project',url:'/story-novel-project-editor.html?databaseProject=p',cloudKey:JSON.stringify(['server','user','profile','p'])},{id:'files',title:'Local File Project',url:'/story-novel-project-editor.html?localProject=files'}]});
 f.root.LmDatabaseProfiles={resume:async()=>{throw new Error('Offline');}};
 await f.host.restore();const state=f.host.snapshot();assert.equal(state.records.find(row=>row.id===state.active).title,'Local File Project');
});
test('tabs contain only open pages, and separate editors remain live when switching',async()=>{
 const f=setup(),original=f.root.LmProjectTabPage;
 assert.equal(f.host.snapshot().records.length,1);f.host.update(f.root,{title:'Original'});
 await f.host.openLocal(f.root,{handle:handle('Second')});const second=f.host.snapshot().active;
 assert.equal(f.host.snapshot().records.length,2);assert.equal(f.frames[0].hidden,false);
 f.host.activate('base');assert.equal(f.frames[0].hidden,true);assert.equal(f.host.snapshot().records[0].page,original);
 f.host.activate(second);assert.equal(f.frames[0].hidden,false);assert.equal(f.events.filter(e=>e[0]==='open').length,1);
});
test('opening the same native folder focuses its existing tab without reloading',async()=>{
 const f=setup();await f.host.openLocal(f.root,{handle:handle('Same')});f.host.activate('base');
 await f.host.openLocal(f.root,{handle:handle('Same')});assert.equal(f.frames.length,1);assert.equal(f.events.filter(e=>e[0]==='open').length,1);
});
test('a failed background save restores its live tab without disposing the editor',async()=>{
 const f=setup();let disposed=false;f.root.showMiniReminder=message=>f.events.push(['error',message]);
 f.root.LmProjectTabPage.prepareClose=async()=>{throw Error('Save failed');};f.root.LmProjectTabPage.dispose=async()=>{disposed=true;};
 await f.host.close('base');assert.ok(f.host.snapshot().records.some(row=>row.id==='base'));assert.equal(disposed,false);assert.match(f.events.find(row=>row[0]==='error')[1],/Save failed/);
});
test('closing a tab releases its editor and returns to the adjacent retained page',async()=>{
 const f=setup();await f.host.openLocal(f.root,{handle:handle('Other')});const record=f.host.snapshot().records[1];let disposed=false;
 record.page.dispose=async()=>{disposed=true;};await f.host.close(record.id);
 assert.equal(disposed,true);assert.equal(f.host.snapshot().active,'base');assert.equal(f.host.snapshot().records.length,1);
});
test('cloud deduplication includes account identity and retains separate project editors',async()=>{
 const f=setup(),connection={profile:{id:'one',instanceId:'server',userId:'user'}};
 await f.host.openCloud(f.root,'p','novel',connection);await f.host.openCloud(f.root,'p','novel',connection);
 assert.equal(f.frames.length,1);
 await f.host.openCloud(f.root,'p','novel',{profile:{...connection.profile,userId:'other'}});assert.equal(f.frames.length,2);
});
test('new tab routing activates only after the user opens the plus picker',()=>{
 const f=setup();assert.equal(f.host.shouldIntercept(f.root),false);f.host.enable();assert.equal(f.host.shouldIntercept(f.root),true);
});


test('closing removes the tab and focuses its previous neighbour before the save completes',async()=>{
 const f=setup();await f.host.openLocal(f.root,{handle:handle('Second')});const record=f.host.snapshot().records[1];
 let finish;record.win.LmProjectTabPage.prepareClose=()=>new Promise(resolve=>finish=resolve);
 const task=f.host.close(record.id);
 assert.equal(f.host.snapshot().records.length,1);assert.equal(f.host.snapshot().active,'base');assert.equal(record.frame.hidden,true);
 finish();await task;assert.ok(f.events.some(row=>row[0]==='remove'));
});
test('a new editor loads behind the current project and activates only once ready',async()=>{
 const f=setup();let finish;
 const original=f.root.document.createElement;
 f.root.document.createElement=()=>{const frame=original();frame.contentWindow.LmProjectTabPage.ready=()=>new Promise(resolve=>finish=resolve);return frame;};
 const opening=f.host.openLocal(f.root,{handle:handle('Loading')});
 await new Promise(resolve=>setTimeout(resolve,10));assert.equal(f.host.snapshot().active,'base');assert.equal(f.frames[0].hidden,true);
 finish();await opening;assert.notEqual(f.host.snapshot().active,'base');assert.equal(f.frames[0].hidden,false);
});
test('the session snapshot stores ordered open routes and active tab without project contents',async()=>{
 const f=setup();await f.host.restore();f.host.update(f.root,{title:'First',url:'/home.html',home:true});
 await f.host.openLocal(f.root,{handle:handle('Second')});const record=f.host.snapshot().records[1];
 f.host.update(record.win,{title:'Second',url:'/story-novel-project-editor.html?localProject=second'});
 const stored=JSON.parse(f.root.sessionStorage.getItem('lm_open_project_tabs_v2'));
 assert.equal(stored.tabs.length,2);assert.equal(stored.active,record.id);assert.equal(stored.tabs[1].url,'/story-novel-project-editor.html?localProject=second');assert.equal('handle' in stored.tabs[1],false);
});

test('mobile uses the classic project opening pipeline while tablet and laptop retain tabs',()=>{
 const f=setup();f.host.enable();
 for(const width of [390,768,940]){f.root.innerWidth=width;assert.equal(f.host.shouldIntercept(f.root),false);}
 for(const width of [941,1024,1420,1920]){f.root.innerWidth=width;assert.equal(f.host.shouldIntercept(f.root),true);}
});

test('simultaneous opens of the same native path share a single tab',async()=>{
 const f=setup();const results=await Promise.all([f.host.openLocal(f.root,{handle:handle('Same path')}),f.host.openLocal(f.root,{handle:handle('Same path')})]);
 assert.equal(f.frames.length,1);assert.equal(results[0],results[1]);assert.equal(f.host.snapshot().active,results[0].id);
});
test('the same cloud project under a second profile alias focuses the existing tab',async()=>{
 const f=setup();const connection={profile:{id:'first',instanceId:'server',userId:'user'}};
 const first=await f.host.openCloud(f.root,'project','novel',connection);
 const second=await f.host.openCloud(f.root,'project','novel',{profile:{...connection.profile,id:'alias'}});
 assert.equal(f.frames.length,1);assert.equal(first,second);
});
test('opening a cloud link whose native folder is already open focuses that folder tab',async()=>{
 const f=setup(),folder=handle('Linked folder');const local=await f.host.openLocal(f.root,{handle:folder});
 const cloud=await f.host.openCloud(f.root,'project','novel',{profile:{id:'p',instanceId:'server',userId:'user'}},{linkedHandle:handle('Linked folder')});
 assert.equal(f.frames.length,1);assert.equal(cloud,local);
});

test('opening a linked folder for an existing cloud tab reuses the cloud project identity',async()=>{
 const f=setup(),connection={profile:{id:'p',instanceId:'server',userId:'user'}};
 const cloud=await f.host.openCloud(f.root,'project','novel',connection);
 f.root.LmFolderSync={create:()=>({readLink:async()=>({account:['server','user'],projectId:'project'}),close:async()=>{}})};
 f.root.recentProjectsConnection=async()=>connection;
 const local=await f.host.openLocal(f.root,{handle:handle('Linked native path')});
 assert.equal(f.frames.length,1);assert.equal(local,cloud);
});

test('reload merges saved tab aliases that resolve to the same native folder',async()=>{
 const f=setup({base:'/home.html',active:'alias',tabs:[{id:'base',title:'Home',url:'/home.html'},{id:'original',title:'Project',url:'/story-novel-project-editor.html?localProject=one'},{id:'alias',title:'Project alias',url:'/story-novel-project-editor.html?localProject=two'}]});
 const folder=handle('One native folder');f.root.readStoredDirectoryHandle=async()=>folder;
 const create=f.root.document.createElement;f.root.document.createElement=()=>{const frame=create();frame.contentWindow.LmProjectTabPage.handle=()=>folder;return frame;};
 await f.host.restore();const state=f.host.snapshot();assert.equal(f.frames.length,1);assert.equal(state.records.length,2);assert.equal(state.active,state.records[1].id);
});
