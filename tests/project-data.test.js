const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06t-project-data.js'),'utf8');
function setup(){
 const values=new Map([['lm_editor_advanced_settings_v1','{"mobileFontSizeCompression":3}'],['account-token','private']]);let saved;
 const storage={get length(){return values.size;},key:index=>[...values.keys()][index],getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const context={localStorage:storage,isCopySettingsEnabled:true,copyParaMode:'gap',copyParagraphGaps:3,isPasteSettingsEnabled:true,
 smartPasteLineSpacing:1.8,smartPasteParagraphGap:1,smartPasteFontSize:14,smartPasteAutoApply:false,
 projectDirectoryHandle:{name:'Test'},projectManifest:{autoScroll:{enabled:true},smartPaste:{enabled:true}},
 setTimeout,clearTimeout,LmLocalFolderAdapter:{create:()=>({writeJson:async(path,data)=>{saved=structuredClone(data);},readJson:async()=>saved})}};
 context.window=context;vm.runInNewContext(source,context);return {context,values,api:context.LmProjectData,saved:()=>saved};
}
test('portable preferences include editor settings and clipboard values, excluding credentials',()=>{
 const s=setup(),snapshot=s.api.preferences();assert.ok(snapshot.values.lm_editor_advanced_settings_v1);assert.equal(snapshot.values['account-token'],undefined);assert.equal(snapshot.clipboard.gaps,3);
 s.context.copyParagraphGaps=0;s.api.restorePreferences(snapshot);assert.equal(s.context.copyParagraphGaps,3);assert.equal(s.values.get('account-token'),'private');
 const settings=s.api.documentSettings({notes:[{text:'A'}],editorSettings:{findMode:'safe'}});assert.equal(settings.notes[0].text,'A');assert.equal(settings.richContent,undefined);
});
test('folder settings survive reopening, including project-level templates',async()=>{
 const s=setup();await s.api.writeFolder();assert.equal(s.saved().preferences.clipboard.gaps,3);
 s.context.copyParagraphGaps=0;s.context.projectManifest={};await s.api.loadFolder(s.context.projectDirectoryHandle);
 assert.equal(s.context.copyParagraphGaps,3);assert.equal(s.context.projectManifest.autoScroll.enabled,true);
});
