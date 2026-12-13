const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const code=fs.readFileSync(require.resolve('../assets/shared/js/06za-local-file-project.js'),'utf8');
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
for(const fail of [false,true])test('local-file loading lasts through opening and cleans up on '+(fail?'failure':'success'),async()=>{
  const nodes=[];
  function node(){const classes=new Set();const n={children:[],className:'',inert:false,disabled:false,attrs:{},classList:{add:key=>classes.add(key),remove:key=>classes.delete(key),contains:key=>classes.has(key)},setAttribute(key,value){this.attrs[key]=value;},removeAttribute(key){delete this.attrs[key];},append(...children){this.children.push(...children);},remove(){this.removed=true;},querySelector(selector){if(selector==='.local-file-opening-step'&&this.className==='local-file-opening-overlay')return this.step||(this.step=node());return this.children.find(child=>!child.removed&&child.className.split(' ').includes(selector.slice(1)))||null;}};nodes.push(n);return n;}
  const elements=Object.fromEntries(['editor-wrap','editor','addChapterBtn','cur-chap','draftBox'].map(id=>[id,node()]));
  const document={getElementById:id=>elements[id],createElement:node,addEventListener(){},querySelector:selector=>nodes.find(n=>!n.removed&&n.className.split(' ').includes(selector.slice(1)))||null};
  const folder={},parent={getDirectoryHandle:async()=>folder},workspace={getDirectoryHandle:async()=>parent,resolve:async()=>null};
  const file={name:'notes.txt',isSameEntry:async()=>false};
  const records=new Map(),data={'Local_Files.json':{version:1,id:'project',files:[]},'Story_Drafts.json':{drafts:[]},'Chapters_info.json':{title:'Local File Project'}};
  let allowSave,finishOpen,openStarted=false;
  const source={showOpenFilePicker:async options=>{assert.ok(options.types[0].accept['text/markdown'].includes('.md'));assert.ok(options.types[0].accept['text/plain'].includes('.txt'));return [file];},LmProjectTabPage:{context:()=>({workspace}),prepareClose:()=>new Promise(resolve=>{allowSave=resolve;})},projectTypeFolderName:()=> 'Novels',createDefaultDraft:()=>({}),normalizeDraft:row=>row,
    LmProjectTabsHost:{shouldIntercept:()=>true,openLocalFile:()=>{openStarted=true;return new Promise((resolve,reject)=>{finishOpen=()=>{context.projectDirectoryHandle=null;fail?reject(new Error('Read failed')):resolve();};});}}};
  const io={json:async(_,name,fallback)=>structuredClone(data[name]||fallback),writeJSON:async(_,name,value)=>{data[name]=structuredClone(value);},permission:async()=>{},readText:async()=>({text:'original'}),lock:async(_,action)=>action(),record:async(key,value)=>{if(value!==undefined)records.set(key,value);return records.get(key);}};
  const root={LmLocalFiles:io,requestAnimationFrame:fn=>setImmediate(fn),sessionStorage:{setItem(){}}};
  const context=vm.createContext({window:root,document,projectDirectoryHandle:folder,crypto:webcrypto});
  vm.runInContext(code,context);await root.LmLocalFileProject.prepare(folder);
  const pending=root.LmLocalFileProject.pick(source);const result=fail?assert.rejects(pending,/Read failed/):pending;
  await settle();assert.ok(allowSave);assert.equal(elements.editor.inert,true);assert.equal(elements.addChapterBtn.disabled,true);
  assert.equal(elements['cur-chap'].classList.contains('local-file-opening-title'),true);
  assert.ok(document.querySelector('.local-file-opening-row'));assert.ok(document.querySelector('.local-file-opening-overlay'));
  allowSave();await settle();assert.equal(openStarted,true);assert.ok(document.querySelector('.local-file-opening-overlay'));
  finishOpen();await result;assert.equal(document.querySelector('.local-file-opening-overlay'),null);assert.equal(document.querySelector('.local-file-opening-row'),null);
  assert.equal(elements.editor.inert,false);assert.equal(elements.addChapterBtn.disabled,false);assert.equal(elements['cur-chap'].classList.contains('local-file-opening-title'),false);
});
