const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06za-local-file-project.js'),'utf8');
test('word counts shimmer while loading and remain available after project reload',async()=>{
  const nodes=[];
  function node(){const classes=new Set();const n={children:[],dataset:{},className:'',textContent:'',isConnected:true,classList:{add(...keys){keys.forEach(key=>classes.add(key));},remove(...keys){keys.forEach(key=>classes.delete(key));},toggle(){},contains:key=>classes.has(key)},append(...items){this.children.push(...items);},prepend(item){this.children.unshift(item);},setAttribute(){},removeAttribute(){},querySelector(selector){return this.children.find(child=>child.className===selector.slice(1))||null;},set innerHTML(value){this.children=[];},remove(){this.removed=true;}};nodes.push(n);return n;}
  const ids=Object.fromEntries(['story-summary','addChapterBtn','draftBox'].map(id=>[id,node()]));
  const document={body:{dataset:{}},createElement:node,getElementById:id=>ids[id],addEventListener(){},querySelector:()=>null};
  const folder={},file={name:'notes.txt',queryPermission:async()=> 'granted'};
  const data={'Local_Files.json':{version:1,id:'project',files:[{id:'one',name:'notes.txt',path:'notes.txt',contentPath:'LocalFileRefs/one.txt'}]},'Story_Drafts.json':{drafts:[{id:'one',contentPath:'LocalFileRefs/one.txt'}]}};
  let finishRead,reads=0;
  const io={json:async(_,name)=>structuredClone(data[name]),record:async()=>({handle:file}),readText:()=>{reads++;return new Promise(resolve=>{finishRead=()=>resolve({text:'एक दो तीन',hash:'hash'});});},lock:async(_,fn)=>fn(),writeJSON:async(_,name,value)=>{data[name]=structuredClone(value);}};
  const context=vm.createContext({window:{LmLocalFiles:io},document,projectDirectoryHandle:folder,chapterDrafts:[{id:'one',title:'notes.txt',contentPath:'LocalFileRefs/one.txt'}],isDraftActive:()=>true,curDraft:0,lmIcon:()=>'',syncSidebarScrollThumbs(){}});
  vm.runInContext(source,context);const api=context.window.LmLocalFileProject;await api.prepare(folder);api.render();
  const count=nodes.find(n=>n.className==='cn');assert.equal(count.classList.contains('local-file-word-count-pending'),true);assert.equal(count.textContent,'');
  for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));finishRead();
  for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(count.textContent,'3 words');assert.equal(count.classList.contains('local-file-word-count-pending'),false);
  assert.equal(data['Local_Files.json'].files[0].wordCount,3);
  // A fresh project load has no in-memory draft word cache.
  context.chapterDrafts=[{id:'one',title:'notes.txt',contentPath:'LocalFileRefs/one.txt'}];
  await api.prepare(folder);api.render();
  const reloaded=nodes.filter(n=>n.className==='cn').at(-1);assert.equal(reloaded.textContent,'3 words');assert.equal(reads,1);
});
