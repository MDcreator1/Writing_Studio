import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root=resolve(import.meta.dirname,'..'),sources={},snapshot=[];
for(const path of ['assets/shared/js/06c-workspace-library-settings.js','assets/shared/js/06b-workspace-restore-autosave.js','assets/pages/story-novel-project-editor/js/06-text-import.js','assets/pages/story-novel-project-editor/js/01i-draft-promote-smart-clipboard.js']){const text=await readFile(resolve(root,path),'utf8');sources[path.split('/').at(-1)]=text;snapshot.push({path,sha256:createHash('sha256').update(text).digest('hex')});}
function extract(name,start,end){const text=sources[name],a=text.indexOf(start),b=text.indexOf(end,a+start.length);assert(a>=0&&b>a);return text.slice(a,b);}
const probes=[];
// Directory objects never access the filesystem; recursive deletion is only recorded.
for(const samePage of [true,false]){
  const removals=[],messages=[];let hostReads=0;
  const source={name:'Target',isSameEntry:async other=>other===source,getDirectoryHandle:async()=>{throw Object.assign(Error('not linked'),{name:'NotFoundError'});}};
  const workspace={getDirectoryHandle:async()=>source,removeEntry:async(name,options)=>removals.push({name,...options})};
  const ctx=vm.createContext({window:{confirm:()=>true,LmProjectTabsHost:{snapshot(){hostReads++;return {records:[{handle:source}]};}}},localLibraryActionPending:false,workspaceDirectoryHandle:workspace,projectDirectoryHandle:samePage?source:null,splitProjectPath:value=>value.split('/'),showMiniReminder:value=>messages.push(value),pruneMissingRecentProjects:async()=>{},showMyFolderLibrary:async()=>{},document:{getElementById:()=>null}});
  vm.runInContext(extract('06c-workspace-library-settings.js','async function manageLocalLibraryProject(','async function readOpenedProjectHistory('),ctx);
  await ctx.manageLocalLibraryProject('Target','delete',{disabled:false});
  assert.equal(removals.length,samePage?0:1);
  probes.push({name:'folder deletion while target editor exists',editor:samePage?'same page':'sibling host record',removals,hostSnapshotReads:hostReads,messages});
}
// Actual raw creator + actual draft writer; pause body write then switch realm globals.
for(const switched of [false,true]){
  let release,started;const gate=new Promise(yes=>release=yes),entered=new Promise(yes=>started=yes),writes=[],metadata=[],indicators=[];
  const a={name:'A'},b={name:'B'};
  const ctx=vm.createContext({window:{},textImportState:{value:'Imported text A'},chapterDrafts:[],projectDirectoryHandle:a,normalizeDrafts:v=>v,normalizeDraft:v=>v,createDefaultDraft:()=>({id:'import-A'}),textImportRawDraftTitle:()=> 'Imported',textToEditorHTML:v=>v,nextDraftFilePath:()=> 'Drafts/import.txt',textImportWordCount:()=>3,saveToStorage(){},renderChapters(){},setDraftBoxSaveIndicator:v=>indicators.push(v),documentTextWriteIsSafe:()=>true,getProjectFileHandle:async path=>({folder:ctx.projectDirectoryHandle.name,path}),writeFileText:async(handle,text)=>{started();await gate;writes.push({folder:handle.folder,path:handle.path,text});},writeDraftsDataToProject:async()=>metadata.push({folder:ctx.projectDirectoryHandle.name,ids:ctx.chapterDrafts.map(d=>d.id)}),clearExplicitEditorDocumentEdit(){},console});
  vm.runInContext(extract('06b-workspace-restore-autosave.js','async function writeDraftToLocalFile(','function documentTextWriteIsSafe('),ctx);
  vm.runInContext(extract('06-text-import.js','async function createTextImportDraft()','async function runRawTextImport()'),ctx);
  const pending=ctx.createTextImportDraft();await entered;
  if(switched){ctx.projectDirectoryHandle=b;ctx.chapterDrafts=[{id:'existing-B'}];}
  release();const result=await pending;
  assert.equal(writes[0].folder,'A');assert.equal(metadata[0].folder,switched?'B':'A');
  probes.push({name:'delayed raw import body write',switched,returnedIndex:result,bodyWrites:writes,metadataWrites:metadata,finalIndicator:indicators.at(-1)});
}
// Actual save dispatcher; pause working-copy stage, then change active document.
for(const switched of [false,true]){
  let release,started;const gate=new Promise(yes=>release=yes),entered=new Promise(yes=>started=yes),staged=[],written=[];
  const drafts=[{id:'A',content:'unsaved A'},{id:'B',content:'B'}];
  const ctx=vm.createContext({window:{LmEditorWorkingCopy:{stageActive:async value=>{staged.push({id:value.document.id,text:value.text});started();await gate;}}},hasActiveStory:()=>true,isProjectDataLoading:false,isTrashDraftActive:()=>false,isDraftActive:()=>true,isChapterEditDraftActive:()=>false,isChapterEditUnlocked:false,curDraft:0,chapterDrafts:drafts,projectDirectoryHandle:{name:'fixture'},activeEditorDocument:()=>drafts[ctx.curDraft],getCleanEditorText:()=>drafts[ctx.curDraft].content,scanActiveEditorForNamingUses:()=>false,saveToStorage(){},writeCurrentDraftToLocalFile:async()=>written.push({id:drafts[ctx.curDraft].id,text:drafts[ctx.curDraft].content}),writeNamingDataToProject:async()=>{},activeSidePanel:'chapters'});
  vm.runInContext(extract('06b-workspace-restore-autosave.js','async function saveCurrentProject(','function stopTimedAutoSave('),ctx);
  const pending=ctx.saveCurrentProject();await entered;if(switched)ctx.curDraft=1;release();await pending;
  assert.equal(staged[0].id,'A');assert.equal(written[0].id,switched?'B':'A');
  probes.push({name:'save dispatcher target after pending working-copy stage',switched,staged,written});
}
await writeFile(resolve(root,'docs/refinement/BATCH_10_EVIDENCE.json'),JSON.stringify({generatedAt:new Date().toISOString(),isolation:'VM synthetic folders, fake I/O and controlled promises; no real folders/files/server/DB touched',snapshot,probes},null,2)+'\n');console.log(JSON.stringify({scenarios:probes.length,allAssertionsPassed:true}));
