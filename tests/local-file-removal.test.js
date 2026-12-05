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
