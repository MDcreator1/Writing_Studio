const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06za-local-file-project.js'),'utf8');
async function fixture(){
  const files=['notes.txt','story.md'].map((name,id)=>({id:String(id),name,external:true,contentPath:'LocalFileRefs/'+id+'.txt'}));
  const drafts=files.map(file=>({...file,title:file.name,_wordCount:10,content:'stale',_contentLoadState:'loaded'}));
  const records=new Map(),folder={},messages=[];
  const selected=files.map(({name})=>({name,queryPermission:async()=>'granted',isSameEntry:async other=>other===selected.find(item=>item.name===name)}));
  const io={
    json:async(_,name)=>name==='Local_Files.json'?{version:1,id:'p',files}:{drafts},
    record:async(k,v)=>v===undefined?records.get(k):records.set(k,v),
    permission:async()=>{},readText:async h=>({text:'from '+h.name,hash:h.name})
  };
  const node=()=>({dataset:{},append(){},prepend(){},querySelector(){},setAttribute(){},className:''});
  const nodes=[],document={body:node(),getElementById:node,addEventListener(){},createElement(){const n=node();nodes.push(n);return n;}};
  const window={LmLocalFiles:io,sessionStorage:{getItem:()=>null},showOpenFilePicker:async()=>selected,
    confirm:()=>true,showMiniReminder:m=>messages.push(m)};
  let api,painted;
  const context={window,document,chapterDrafts:drafts,projectDirectoryHandle:folder,curDraft:0,activeEditorMode:'draft',
    isDraftActive:()=>true,activeEditorDocument:()=>drafts[0],lmIcon:()=>'',syncSidebarScrollThumbs(){},
    async ensureActiveDocumentContentLoaded(){
      const row=drafts[0];row.contentHandle=await api.resolveFile(row.contentPath);
      row.content=await api.readReference(row.contentHandle);row._contentLoadState='loaded';
    },loadEditor(){painted=drafts[0].content;}};
  vm.runInNewContext(source,context);api=window.LmLocalFileProject;
  await api.prepare(folder);await api.requestedSelection();api.render();
  await new Promise(resolve=>setImmediate(resolve));
  const click=()=>nodes.find(n=>n.textContent==='Reconnect Files').onclick({stopPropagation(){}});
  return {api,nodes,window,drafts,records,selected,click,messages,painted:()=>painted};
}
test('missing external references show reconnect and restore TXT and Markdown without writing originals',async()=>{
  const f=await fixture();
  assert.equal(f.drafts[0].content,'');
  assert.equal(f.nodes.filter(n=>n.textContent==='Reconnect file').length,2);
  f.drafts[0]._contentLoadState='quarantined';
  await f.click();
  assert.equal(f.painted(),'from notes.txt');
  assert.equal(f.records.size,2);
  assert.equal(await f.api.readReference(await f.api.resolveFile(f.drafts[1].contentPath)),'from story.md');
});
test('cancel, wrong original and interrupted Markdown conflict preserve all existing references',async()=>{
  const f=await fixture();f.window.confirm=()=>false;
  await f.click();assert.equal(f.records.size,0);
  f.window.confirm=()=>true;
  const key='local-file-project:p:1',old={handle:{}};
  f.records.set(key,old);await f.click();
  assert.match(f.messages.pop(),/Different file/);assert.equal(f.records.get(key),old);assert.equal(f.records.size,1);
  f.records.clear();f.records.set('local-markdown-recovery:p:1',{pending:true,baselineHash:'old',text:'unsaved'});
  await f.click();assert.match(f.messages.pop(),/interrupted/);assert.equal(f.records.size,1);
  assert.equal(f.painted(),undefined);
});
