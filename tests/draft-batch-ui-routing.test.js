const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
const editor=read('assets/shared/js/06o-database-editor.js');
test('cloud click gate permits real sidebar batch buttons and both destination confirmations',()=>{
 let click;
 vm.runInNewContext(editor.slice(editor.indexOf('  const allowed=new Set('),editor.indexOf("  document.addEventListener('beforeinput'")),{
  current:{},document:{addEventListener:(name,fn)=>{if(name==='click')click=fn;}},showMiniReminder:()=>assert.fail('Supported draft action was blocked')
 });
 for(const action of ['requestSidebarDraftPromote(this)','openDraftMergePanel(this)','confirmDraftMerge(true)','confirmDraftMerge(false)',"confirmSelectedDraftsPromoteDestination('part')","confirmSelectedDraftsPromoteDestination('raw')"]){
  const target={getAttribute:()=>action,closest:selector=>selector==='[onclick]'?target:null};
  click({target,preventDefault:()=>assert.fail(action),stopImmediatePropagation:()=>assert.fail(action)});
 }
});
const promotion=read('assets/pages/story-novel-project-editor/js/01i-draft-promote-smart-clipboard.js');
test('batch promotion captures document identities before the progress modal yields',async()=>{
 const calls=[],s={window:{LmDraftProgress:{run:async(title,count,execute)=>{
   assert.equal(count,2);s.selectedDraftIndexes.clear();s.chapterDrafts.reverse();await execute();
 }},LmDatabaseEditor:{active:()=>true,current:()=>({projectId:'p',profileId:'account'}),promoteDrafts:async indexes=>calls.push([...indexes])}},
 projectDirectoryHandle:null,chapterDrafts:[{id:'a'},{id:'b'},{id:'c'}],selectedDraftIndexes:new Set([0,2]),
 normalizeDraftSelection(){},ensureChapters(){},normalizeDrafts:v=>v,createNamingSource:draft=>({documentId:draft.id}),
 sourcesIdentifySameDocument:(a,b)=>a.documentId===b.documentId,closeDraftActionsPanel(){},showMiniReminder:message=>assert.fail(message)};
 vm.runInNewContext(promotion.slice(promotion.indexOf('async function promoteSelectedDraftsToChapters('),promotion.indexOf('async function confirmDraftPromoteDestination(')),s);
 await s.promoteSelectedDraftsToChapters('part');assert.deepEqual(calls,[[2,0]]);
});
test('interacting with operation progress cannot clear the selected sidebar batch',()=>{
 const source=read('assets/pages/story-novel-project-editor/js/01e-chapter-parts.js');let cleared=false;
 const s={window:{LmDraftProgress:{active:()=>true}},clearSidebarSelections:()=>{cleared=true;},shouldKeepSidebarSelectionForTarget:()=>false};
 vm.runInNewContext(source.slice(source.indexOf('function handleSidebarSelectionPointerDown('),source.indexOf('function recentChapterIndexesForScope(')),s);
 s.handleSidebarSelectionPointerDown({target:{}});assert.equal(cleared,false);
 s.window.LmDraftProgress.active=()=>false;s.handleSidebarSelectionPointerDown({target:{}});assert.equal(cleared,true);
});
