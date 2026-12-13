const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto').webcrypto;
const src=name=>fs.readFileSync(require.resolve('../assets/shared/js/'+name+'.js'),'utf8');
const library=src('06c-workspace-library-settings');
function fixture(){
  const ctx=vm.createContext({console,crypto,assertLibraryFolderClosed:async()=>{}});
  ctx.window=ctx;
  for(const name of ['06f-local-folder-adapter','06cb-project-health'])vm.runInContext(src(name),ctx);
  vm.runInContext(library.slice(library.indexOf('async function copyLibraryProjectVerified'),library.indexOf('async function rememberMovedLibraryProject')),ctx);
  function dir(name){
    const map=new Map();
    const get=(key,options,make)=>{
      if(!map.has(key)){
        if(!options?.create)throw Object.assign(Error(key),{name:'NotFoundError'});
        map.set(key,make());
      }
      return map.get(key);
    };
    return {name,kind:'directory',entries:()=>map.entries(),resolve:async()=>null,
      getDirectoryHandle:async(k,o)=>get(k,o,()=>dir(k)),
      getFileHandle:async(k,o)=>get(k,o,()=>{
        let data=new Blob();
        return {kind:'file',getFile:async()=>data,createWritable:async()=>({
          write:async value=>{data=new Blob([value]);},close:async()=>{}
        })};
      })};
  }
  const folder=dir('source'),parent=dir('target'),io=ctx.LmLocalFolderAdapter.create(folder);
  return {ctx,folder,parent,io,health:ctx.LmProjectHealth};
}
async function story(f,chapters=[]){
  await f.io.writeJson('Chapters_info.json',{title:'Novel',chapters});
  await f.io.writeJson('Story_Naming.json',{categories:[],entries:[]});
}
test('guest check recovers multiple missing files in an isolated verified copy and retains damaged originals',async()=>{
  const f=fixture();await story(f,[{id:1,contentPath:'Chapters/one.txt'}]);
  await f.io.writeText('.lekhak-sync/folder-link.json','private');
  await f.io.writeText('Story_Drafts.json','broken');
  await f.io.writeText('other.txt','keep');
  const result=await f.health.scan(f.folder);
  assert.equal(result.issues.length,2);
  const copy=await f.health.recover(f.folder,f.parent,new Map([['Chapters/one.txt','original text'],['Story_Drafts.json','{"drafts":[]}']]));
  assert.equal(copy.report.issues.length,0);
  const io=f.ctx.LmLocalFolderAdapter.create(copy.copy);
  assert.equal(await io.readText('Chapters/one.txt'),'original text');
  assert.equal(await io.readText('other.txt'),'keep');
  await assert.rejects(io.readText('.lekhak-sync/folder-link.json'),{name:'NotFoundError'});
  await assert.rejects(f.io.readText('Chapters/one.txt'),{name:'NotFoundError'});
  assert.equal(await f.io.readText('Story_Drafts.json'),'broken');
  const parent=f.ctx.LmLocalFolderAdapter.create(f.parent);
  assert.equal(await parent.readText(copy.name+'/Original metadata/Story_Drafts.json'),'broken');
});
test('duplicate IDs, unsafe paths, and corrupt metadata fail before normal editing',async()=>{
  const f=fixture();
  await story(f,[{id:42,contentPath:'a.txt'},{id:42,contentPath:'b.txt'},{id:3,contentPath:'../other.txt'}]);
  await assert.rejects(f.health.preflight(f.folder),/Duplicate chapter ID/);
  await assert.rejects(f.health.recover(f.folder,f.parent,new Map([['../other.txt','unsafe']])),/report changed/);
  await story(f);await f.io.writeText('Story_Naming.json','{');
  await assert.rejects(f.health.preflight(f.folder),/Story_Naming/);
});
test('project health never overwrites a file repaired since the scan',async()=>{
  const f=fixture();await story(f,[{contentPath:'a.txt'}]);
  assert.equal((await f.health.scan(f.folder)).issues.length,1);
  await f.io.writeText('a.txt','new edit');
  await assert.rejects(f.health.recover(f.folder,f.parent,new Map([['a.txt','old']])),/report changed/);
  assert.equal(await f.io.readText('a.txt'),'new edit');
});
test('missing original TXT or Markdown opens read-only without blocking the local file project',async()=>{
  const ctx={window:{LmLocalFileProject:{active:()=>true}},projectDirectoryHandle:{},
    getProjectFileHandle:async()=>{throw Error('Access required');}};
  vm.runInNewContext(library.slice(library.indexOf('async function loadDraftContent('),library.indexOf('async function loadChapterEditDraftContent(')),ctx);
  for(const title of ['a.md','b.txt']){
    const draft={title,contentPath:'LocalFileRefs/ref.txt'};
    assert.equal(await ctx.loadDraftContent(draft),true);
    assert.equal(draft._contentLoadState,'quarantined');
    assert.equal(draft.contentHandle,null);
  }
});
test('linked recovery never offers a changed cloud revision and guest scan never uses the account',async()=>{
  const f=fixture();await story(f,[{contentPath:'a.txt'}]);
  await f.io.writeJson('.lekhak-sync/folder-link.json',{account:['s','u'],projectId:'p',documents:{d:{path:'a.txt',remoteRevision:1}}});
  let calls=0;
  f.ctx.verifyLibraryCloudProject=async()=>{calls++;return {documents:[{id:'d',revision:2}]};};
  await f.health.scan(f.folder);assert.equal(calls,0);
  const {issues}=await f.health.scan(f.folder,{connection:{profile:{instanceId:'s',userId:'u'}}});
  assert.equal(calls,1);assert.ok(issues.some(i=>i.message.includes('Cloud version differs')));
  assert.ok(!issues.some(i=>i.cloud));
});
test('metadata backup preserves the original before a save',async()=>{
  const f=fixture();await story(f);
  const file=await f.io.getFileHandle('Chapters_info.json');
  await f.health.protect(f.folder,'Chapters_info.json',file);
  await f.io.writeText('Chapters_info.json','invalid');
  const issue=(await f.health.scan(f.folder)).issues[0];
  assert.equal(JSON.parse(issue.previous).title,'Novel');
});
