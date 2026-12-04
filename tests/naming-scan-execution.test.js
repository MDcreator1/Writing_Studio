const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');

function scanHarness({orphan=false,limited=false,readError=false,operation='full'}={}){
  const entries=[{id:'orphan',name:'राम',source:null},{id:'linked',name:'वीर',source:{documentKey:'old'}}];
  let saved, rebuilt, complete,reads=0;
  const done=new Promise(resolve=>complete=resolve);
  const context={
    window:{LmDatabaseEditor:{projectIdentity:()=>null,active:()=>false},
      LmNamingScanPolicy:{plan:()=>({names:orphan?'orphan':'all',limited,operation,chapterIndices:[0],draftIndices:[]})},
      LmInitialRendering:{ensureFullNamingData:async()=>({entries}),rebuildAllNamingDocumentStates:async options=>{rebuilt=options;}},
      LmNamingDeepScanSource:{buildTextIndex:async()=>{reads++;return {chapterTexts:['राम वीर'],draftTexts:[],readErrors:readError?[{}]:[]};}}},
    document:{getElementById:()=>null},projectDirectoryHandle:{},namingData:{entries},
    normalizeNamingData:value=>value,namingDuplicateTitleGroups:()=>[],
    namingDocumentRegistry:()=>[{index:0,documentType:'chapter',source:{documentKey:'new'}}],
    namingEntryUsesOrphanStyle:entry=>entry.source===null,namingEntrySearchNames:entry=>[entry.name],
    normalizeScanText:value=>value,escapeRegExp:value=>value,
    refreshNamingEntrySource:entry=>{entry.source={documentKey:'new'};},
    writeNamingDataToProject:async options=>{saved=options;},
    renderTags:()=>{},showMiniReminder:()=>{},showSmartCopyToast:()=>{},console,
    setTimeout:callback=>Promise.resolve().then(callback)
  };
  vm.createContext(context);
  const source=fs.readFileSync('assets/pages/story-novel-project-editor/js/03c-naming-deep-scan-facts.js','utf8');
  const start=source.indexOf('async function deepScanAllNamingEntries(');
  vm.runInContext(source.slice(start,source.indexOf('\nfunction namingEntryItemHtml',start)),context);
  return {context,entries,done,complete:()=>complete(),get saved(){return saved;},get rebuilt(){return rebuilt;},get reads(){return reads;}};
}
test('orphan-only limited scan repairs only orphans and freezes candidate IDs for snapshot matching',async()=>{
 const h=scanHarness({orphan:true,limited:true});
 h.context.deepScanAllNamingEntries(null,{onComplete:h.complete});
 await h.done;
 assert.equal(h.entries[0].source.documentKey,'new');
 assert.equal(h.entries[1].source.documentKey,'old');
 assert.deepEqual(Array.from(h.rebuilt.scanPlan.entryIds),['orphan']);
 assert.equal(h.saved.authoritativeData.entries.length,2);
 assert.equal(h.context.deepScanAllNamingEntries.running,false);
});
test('limited all-name scan preserves global sources and unreadable orphan scan cannot attach a source',async()=>{
 for(const options of [{limited:true},{orphan:true,readError:true}]){
   const h=scanHarness(options);
   h.context.deepScanAllNamingEntries(null,{onComplete:h.complete});
   await h.done;
   assert.equal(h.entries[0].source,null);
   assert.equal(h.entries[1].source.documentKey,'old');
 }
});
test('counts-only scan never repairs creation sources',async()=>{
 const h=scanHarness({operation:'counts'});
 h.context.deepScanAllNamingEntries(null,{onComplete:h.complete});
 await h.done;
 assert.equal(h.entries[0].source,null);
 assert.equal(h.entries[1].source.documentKey,'old');
});
