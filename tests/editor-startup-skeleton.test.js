const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06ab-editor-startup-skeleton.js'),'utf8');
function setup(saved,hidden=false){
 const make=()=>({children:[],classes:new Set(),attrs:{},classList:{add(){},remove(){}},setAttribute(key,value){this.attrs[key]=value;},removeAttribute(key){delete this.attrs[key];},append(child){this.children.push(child);},remove(){this.removed=true;}});
 const targets=Object.fromEntries(['chapter-panel','editor-info-panel','editor-wrap','note-panel'].map(id=>[id,make()]));
 const document={hidden:false,documentElement:{dataset:{editorStartup:'loading'}},getElementById:id=>targets[id],createElement:make};
 let frames=0;const root={frameElement:hidden?{hidden:true,dataset:{lmProjectTab:'child'}}:null,setTimeout,clearTimeout,requestAnimationFrame(fn){frames++;setImmediate(fn);}};
 const storage={getItem:()=>saved?JSON.stringify(saved):null};
 vm.runInNewContext(source,{window:root,document,sessionStorage:storage,location:{pathname:'/story-novel-project-editor.html',search:''}});
 return {api:root.LmEditorStartup,root,targets,document,get frames(){return frames;}};
}
test('startup skeletons use chapter, naming category and name-box structures and reveal independently',()=>{
 const f=setup();assert.match(f.targets['chapter-panel'].children[0].innerHTML,/startup-chapter-row/);
 assert.match(f.targets['note-panel'].children[0].innerHTML,/startup-category/);assert.match(f.targets['note-panel'].children[0].innerHTML,/startup-name/);
 f.api.ready('sidebar');assert.equal(f.targets['chapter-panel'].children[0].removed,true);
 assert.equal(f.targets['note-panel'].children[0].removed,undefined);
 f.api.complete();assert.equal(f.document.documentElement.dataset.editorStartup,undefined);
});
test('a saved child tab keeps placeholders until the selected ready tab is shown',()=>{
 const f=setup({base:'/story-novel-project-editor.html',active:'files',tabs:[{id:'files',title:'Local File Project'}]});
 f.api.ready('sidebar');f.api.complete();assert.equal(f.targets['chapter-panel'].children[0].removed,undefined);
 f.api.finishTabs();assert.equal(f.targets['chapter-panel'].children[0].removed,true);assert.equal(f.document.documentElement.dataset.editorStartup,undefined);
});
test('hidden editor frames complete startup without waiting for a paint they cannot receive',async()=>{
 const f=setup(null,true);await f.api.afterPaint();assert.equal(f.frames,0);
 const visible=setup();await visible.api.afterPaint();assert.equal(visible.frames,2);
});
test('startup still finishes when a visible frame becomes hidden between paints',async()=>{
 const f=setup();f.root.requestAnimationFrame=()=>{};
 await f.api.afterPaint();
});
