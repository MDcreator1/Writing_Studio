const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06za-local-file-project.js'),'utf8');
const settle=async()=>{for(let i=0;i<10;i++)await new Promise(resolve=>setImmediate(resolve));};
function fixture(count,current){
 const nodes=[];function node(){const classes=new Set();const n={children:[],dataset:{},style:{},className:'',inert:false,disabled:false,classList:{add(...keys){keys.forEach(key=>classes.add(key));},remove(){},toggle(){},contains:key=>classes.has(key)},append(...children){this.children.push(...children);},prepend(child){this.children.unshift(child);},setAttribute(){},removeAttribute(){},querySelector:selector=>n.children.find(child=>child.className===selector.slice(1))||null,set innerHTML(value){this.children=[];},getBoundingClientRect:()=>({right:200,top:100,width:200,height:130}),showPopover(){},remove(){}};nodes.push(n);return n;}
 const ids=Object.fromEntries(['story-summary','addChapterBtn','draftBox','editor'].map(id=>[id,node()]));
 const document={body:{dataset:{},append(){}},createElement:node,getElementById:id=>ids[id],addEventListener(){}};
 const drafts=Array.from({length:count},(_,i)=>({id:String(i),title:'file '+i,contentPath:'LocalFileRefs/'+i+'.txt',_wordCount:1,_contentLoadState:'loaded'})),folder={},events=[];
 const data={'Local_Files.json':{version:1,id:'project',files:drafts.map(d=>({...d}))},'Story_Drafts.json':{drafts:structuredClone(drafts)}};
 let finishWrite;
 const io={json:async(_,name)=>structuredClone(data[name]),lock:async(_,fn)=>fn(),writeJSON:async(_,name,value)=>{data[name]=structuredClone(value);}};
 const root={LmLocalFiles:io,requestAnimationFrame:fn=>setImmediate(fn)};
 const context=vm.createContext({window:root,document,projectDirectoryHandle:folder,chapterDrafts:drafts,curDraft:current,activeEditorMode:'draft',autoSaveTimer:null,clearTimeout,
  isDraftActive:()=>true,activeEditorDocument:()=>context.chapterDrafts[context.curDraft],lmIcon:()=>'',syncSidebarScrollThumbs(){},
  saveCurrentProject:async()=>events.push('save'),ensureDraftContentLoaded:async index=>{events.push('read:'+context.chapterDrafts[index].id);return true;},stopTimedAutoSave(){},
  loadEditor:()=>events.push('open:'+context.chapterDrafts[context.curDraft].id),updateChapterStatus(){},resetEditorHistoryForActiveDocument(){},
  writeDraftsDataToProject:async()=>{events.push('write');await new Promise(resolve=>{finishWrite=resolve;});data['Story_Drafts.json']={drafts:structuredClone(context.chapterDrafts)};},
  renderChapters(){},innerWidth:1200,innerHeight:800});
 vm.runInContext(source,context);
 return {context,api:root.LmLocalFileProject,folder,nodes,ids,data,events,finish:()=>finishWrite()};
}
for(const [current,remove,next] of [[1,1,'0'],[0,0,'1'],[2,0,'2']])test('remove '+remove+' from history keeps editor on '+next,async()=>{
 const f=fixture(3,current);await f.api.prepare(f.folder);
 const pending=f.api.removeReference(f.context.chapterDrafts[remove]);await settle();
 assert.ok(f.nodes.some(node=>node.classList.contains('local-file-row-removing')));
 assert.equal(f.context.activeEditorDocument().id,next);
 assert.equal(f.data['Story_Drafts.json'].drafts.length,3);
 f.finish();await pending;
 assert.equal(f.context.chapterDrafts.length,2);assert.equal(f.context.activeEditorDocument().id,next);
 assert.equal(f.data['Local_Files.json'].files.find(row=>row.id===String(remove)).hidden,true);
 assert.equal(f.ids.editor.inert,false);assert.equal(f.ids.addChapterBtn.disabled,false);
});
test('the final file has no remove action and cannot be removed',async()=>{
 const f=fixture(1,0);await f.api.prepare(f.folder);f.api.render();
 const dots=f.nodes.find(node=>node.className==='chapter-menu-btn');dots.onclick({stopPropagation(){}});
 assert.equal(f.nodes.some(node=>node.textContent==='Remove from History'),false);
 await f.api.removeReference(f.context.chapterDrafts[0]);assert.equal(f.context.chapterDrafts.length,1);assert.deepEqual(f.events,[]);
});
test('local Shift selection follows draft anchors without switching the active file',async()=>{
 const f=fixture(6,1),state=await f.api.prepare(f.folder);f.api.render();
 const click=(index,keys={})=>{
   const row=f.ids.draftBox.children.find(n=>n.dataset.editorDocumentIndex===String(index));
   row.onclick({...keys,stopPropagation(){},preventDefault(){}});
   return [...state.selected];
 };
 assert.deepEqual(click(4,{shiftKey:true}),['1','2','3','4']);
 assert.deepEqual(click(2,{shiftKey:true}),['2','3','4']);
 assert.deepEqual(click(3,{ctrlKey:true}),['2','4']);
 assert.deepEqual(click(1),[]);
 assert.deepEqual(click(0,{shiftKey:true}),['0','1']);
 assert.equal(f.context.curDraft,1);
 assert.ok(!f.nodes.some(n=>n.type==='checkbox'));
});
test('bulk removal skips selected neighbours and only hides history entries',async()=>{
 const f=fixture(5,2);await f.api.prepare(f.folder);
 const pending=f.api.removeReference(f.context.chapterDrafts.slice(1,4));await settle();
 assert.equal(f.context.activeEditorDocument().id,'0');
 f.finish();await pending;
 assert.deepEqual(f.data['Story_Drafts.json'].drafts.map(row=>row.id),['0','4']);
 assert.deepEqual(f.data['Local_Files.json'].files.filter(file=>file.hidden).map(file=>file.id),['1','2','3']);
 assert.ok(!f.events.includes('save'));
});
test('header blocks mixed types and merges Markdown source in list order into a separate file',async()=>{
 const f=fixture(3,0),root=f.context.window,io=root.LmLocalFiles,files=f.data['Local_Files.json'].files;
 const outputs=[],messages=[];
 files.forEach((file,i)=>file.name=['a.md','b.markdown','c.txt'][i]);
 const sources=files.map(file=>({text:'# '+file.name,queryPermission:async()=>'granted'}));
 io.record=async(key,value)=>value||(key.startsWith('local-file-project:')?{handle:sources[Number(key.split(':').pop())]}:null);
 io.readText=async h=>({text:h.text,hash:h.text});
 io.saveText=async(h,text)=>{assert.ok(!sources.includes(h));h.text=text;outputs.push(text);};
 f.folder.getDirectoryHandle=async()=>({getFileHandle:async(name,options)=>{
   if(!options?.create)throw Object.assign(Error(),{name:'NotFoundError'});
   return {name,text:''};
 }});
 Object.assign(root,{requestAdvancedSettingsDecision:async()=>true,createDefaultDraft:()=>({}),normalizeDraft:d=>d,showMiniReminder:m=>messages.push(m)});
 Object.assign(f.context,{TextEncoder,crypto:require('node:crypto')});
 const state=await f.api.prepare(f.folder);
 const mergeButton=()=>f.nodes.findLast(n=>n.className.includes('draft-title-merge-btn'));
 state.selected.add('2');state.selected.add('0');f.api.render();
 assert.equal(mergeButton().disabled,true);
 state.selected.clear();state.selected.add('1');state.selected.add('0');f.api.render();
 assert.equal(mergeButton().disabled,false);
 await mergeButton().onclick({stopPropagation(){}});
 assert.deepEqual(outputs,['# a.md\n\n# b.markdown'],messages.join(' '));
 assert.equal(f.data['Story_Drafts.json'].drafts.length,4);
 assert.equal(f.data['Local_Files.json'].files[3].mergedLocal,true);
 assert.equal(state.selected.size,0);
});
