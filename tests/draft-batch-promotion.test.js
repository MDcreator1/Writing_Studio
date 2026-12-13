const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/pages/story-novel-project-editor/js/01i-draft-promote-smart-clipboard.js','utf8');
const code=source.slice(source.indexOf('async function performDraftToChapterPromotion('),source.indexOf('async function promoteActiveDraftToChapter('));
function fixture({fail='',duplicate=false,active=0}={}){
 const calls=[],disk=new Map([['Drafts/a.txt','A'],['Drafts/b.txt','B'],['Drafts/c.txt','C']]);
 const root={LmDraftProgress:{step:async()=>{}},LmInitialRendering:{ensureFullNamingData:async()=>calls.push('hydrate'),syncNamingIndex:async()=>calls.push('index')},
  LmNamingDeepScanSource:{repairDraftSourcesSeenInChapters:async options=>{calls.push('repair');assert.equal(options.triggerTexts.length,2);assert.equal(options.sourceTextByPath.size,2);return {updatedCount:1};}},
  LmNamingFileSafety:{commitPromotion:async(project,{documents,removePaths})=>{calls.push('commit');if(fail==='commit')throw Error('Disk failed');for(const item of documents)disk.set(item.path,item.text);for(const path of removePaths)disk.delete(path);}}};
 const s={window:root,console:{warn(){}},Date,Map,Set,projectDirectoryHandle:{},chapterDrafts:['A','B','C'].map((content,index)=>({id:index,title:duplicate&&index===2?'B':content,content,contentPath:'Drafts/'+String.fromCharCode(97+index)+'.txt'})),
 chapters:[],namingData:{entries:[]},projectManifest:{parts:[{id:'part'}]},curDraft:active,curChap:0,curPart:0,activeEditorMode:'draft',isChapterEditUnlocked:false,activeChapterEditKey:null,
 selectedDraftIndexes:new Set([1,2]),lastSelectedDraftIndex:2,chapterListOverflowMode:'collapsed',
 ensureChapters(){},ensureDraftContentLoaded:async index=>{calls.push('read-'+index);if(fail==='load'&&index===2)return false;return true;},
 flushEditorHTMLMemoryCommit:async()=>calls.push('flush'),syncActiveEditorDocumentFromEditor(){s.chapterDrafts[active].content='Latest '+s.chapterDrafts[active].title;},
 isDraftActive:()=>s.activeEditorMode==='draft',isChapterEditDraftActive:()=>false,writeCurrentDraftToLocalFile:async()=>{calls.push('save-active');if(fail==='active')throw Error('Save failed');disk.set(s.chapterDrafts[active].contentPath,s.chapterDrafts[active].content);},
 createNamingSource:draft=>({documentId:draft.id}),getCleanEditorHTML:()=> 'Latest '+s.chapterDrafts[active]?.title,getCleanEditorText:()=> 'Latest '+s.chapterDrafts[active]?.title,
 normalizeProjectManifest:v=>v,createProjectManifest:()=>({parts:[]}),latestPartIndex:()=>0,hasRawChaptersInPanel:()=>true,
 uniqueNameKey:v=>v.toLowerCase(),chapterDisplayTitle:c=>c.title,chapterFilePath:index=>'Chapters/'+index+'.txt',normalizeChapter:v=>v,normalizeDrafts:v=>v,
 editorHTMLToText:v=>v,countWordsFromText:v=>v.split(' ').length,wordCount:v=>v.split(' ').length,
 resolveDraftNamingEntriesForChapter(){},scanNamingUsesForDocument(){},
 text:()=>({newChapterPrefix:'Chapter',saveDraftAsChapter:'Promote',selectedDraftsPromoted:'Promoted {count}',duplicateChapterTitle:'Duplicate'}),
 showAppLoader(){},hideAppLoader:()=>calls.push('hide'),showMiniReminder:()=>{},showDuplicateReminder:()=>calls.push('duplicate'),
 captureNamingPromotionState:()=>({drafts:[...s.chapterDrafts],chapters:[...s.chapters]}),restoreNamingPromotionState:snapshot=>{s.chapterDrafts=snapshot.drafts;s.chapters=snapshot.chapters;calls.push('rollback');},
 writeNamingDataToProject:async()=>calls.push('naming-save'),persistProjectManifestSnapshot(){},saveToStorage(){},closeDraftActionsPanel(){},
 loadEditor:async()=>{calls.push('render');if(fail==='render')throw Error('Render failed');},renderChapters(){},renderActiveWorkspaceSidePanel(){},updateChapterStatus(){},syncDraftPromoteButton(){},rememberCurrentChapterSaved(){},setDraftBoxSaveIndicator(){}};
 vm.runInNewContext(code,s);return {s,calls,disk};
}
test('multiple local drafts commit once, repair once and render once, preserving order and an unselected edit',async()=>{
 const f=fixture();await f.s.performDraftBatchPromotion([2,1],'part');
 for(const phase of ['hydrate','commit','repair','index','render'])assert.equal(f.calls.filter(x=>x===phase).length,1,phase);
 assert.equal(f.disk.get('Drafts/a.txt'),'Latest A');assert.deepEqual(Array.from(f.s.chapters,c=>c.title),['B','C']);assert.deepEqual(Array.from(f.s.chapters,c=>c.chapterNo),[1,2]);assert.equal(f.s.chapterDrafts.length,1);assert.equal(f.s.curChap,1);assert.equal(f.s.selectedDraftIndexes.size,0);
});
test('batch promotion preserves the active selected draft text and supports raw chapters',async()=>{
 const f=fixture({active:1});await f.s.performDraftBatchPromotion([1,2],'raw');assert.equal(f.disk.get('Chapters/0.txt'),'Latest B');assert.ok(f.s.chapters.every(c=>c.partIndex===-1));
});
test('quarantined source text cannot be promoted or removed as an empty chapter',async()=>{
 const f=fixture();f.s.chapterDrafts[2]._contentLoadState='quarantined';
 await f.s.performDraftBatchPromotion([1,2]);
 assert.equal(f.calls.includes('commit'),false);assert.equal(f.s.chapterDrafts.length,3);
 assert.equal(f.disk.has('Drafts/c.txt'),true);
});
for(const fail of ['active','load','commit'])test('failure at '+fail+' preserves the selected source drafts and leaves no promoted files',async()=>{
 const f=fixture({fail});await f.s.performDraftBatchPromotion([1,2]);assert.equal(f.disk.has('Drafts/b.txt'),true);assert.equal(f.disk.has('Drafts/c.txt'),true);assert.equal(f.s.chapterDrafts.length,3);assert.equal(f.s.chapters.length,0);assert.equal(f.calls.at(-1),'hide');
});
test('duplicate batch titles are rejected before committing or changing chapters',async()=>{
 const f=fixture({duplicate:true});await f.s.performDraftBatchPromotion([1,2]);assert.ok(f.calls.includes('duplicate'));assert.ok(!f.calls.includes('commit'));assert.equal(f.s.chapters.length,0);
});
test('a render failure after commit retains the durable batch instead of rolling it back',async()=>{
 const f=fixture({fail:'render'});await f.s.performDraftBatchPromotion([1,2]);assert.equal(f.s.chapterDrafts.length,1);assert.ok(f.disk.has('Chapters/0.txt'));assert.ok(!f.calls.includes('rollback'));
});

test('Naming source repair reuses freshly committed chapter text and reads only older sources',async()=>{
 const reads=[],project={},s={console,setTimeout,Map,projectDirectoryHandle:project,chapters:[{id:'old',contentPath:'old.txt'},{id:'new',contentPath:'new.txt'}],chapterDrafts:[],
  window:{LmInitialRendering:{sourceContentHash:async text=>'hash:'+text}},getProjectFileHandle:async path=>{reads.push(path);return {path};},readFileText:async handle=>handle.path==='old.txt'?'Old source':'WRONG',normalizeScanText:text=>text};
 const repairSource=fs.readFileSync('assets/pages/story-novel-project-editor/js/03aa-naming-deep-scan-source.js','utf8');
 vm.runInNewContext(repairSource,s);const result=await s.window.LmNamingDeepScanSource.buildTextIndex({includeDrafts:false,sourceTextByPath:new Map([['new.txt','Committed new chapter']])});
 assert.deepEqual(reads,['old.txt']);assert.equal(result.chapterTexts[1],'Committed new chapter');assert.equal(result.chapterContentHashes[1],'hash:Committed new chapter');
});

test('promotion rollback restores review/edit mode and sidebar expansion as well as documents',()=>{
 const f=fixture();Object.assign(f.s,{isChapterEditUnlocked:true,activeChapterEditKey:'recovery',expandedPartIndex:3,isRawChapterSectionExpanded:true,isPartsListCollapsedByRaw:true,isPartsListForceExpanded:false,chapterListOverflowMode:'normal',normalizeNamingData:v=>v});
 vm.runInNewContext(source.slice(source.indexOf('function captureNamingPromotionState('),source.indexOf('let namingPromotionBusy = false;')),f.s);
 const snapshot=f.s.captureNamingPromotionState();f.s.isChapterEditUnlocked=false;f.s.activeChapterEditKey=null;f.s.expandedPartIndex=0;f.s.isRawChapterSectionExpanded=false;f.s.chapterListOverflowMode='expanded';
 f.s.restoreNamingPromotionState(snapshot);assert.equal(f.s.isChapterEditUnlocked,true);assert.equal(f.s.activeChapterEditKey,'recovery');assert.equal(f.s.expandedPartIndex,3);assert.equal(f.s.isRawChapterSectionExpanded,true);assert.equal(f.s.chapterListOverflowMode,'normal');
});
