const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('assets/pages/story-novel-project-editor/js/01f-drafts-management.js','utf8');
const code=source.slice(source.indexOf('function markPartDetailsEdited()'),source.indexOf('function openDraftActionsPanel('));
function fixture(empty=false){
 const values={},sections={partTitleSummary:{editing:false},partSynopsisSummary:{editing:false}},input={value:'Title',dataset:{originalValue:'Title'}},summary={value:'Summary',dataset:{originalValue:'Summary'}};
 for(const section of Object.values(sections))section.classList={contains:()=>section.editing};
 const remove={hidden:false},save={hidden:true,closest:()=>actions},actions={hidden:false,offsetHeight:36,querySelectorAll:()=>[remove,save]},panel={offsetHeight:400,classList:{contains:name=>name==='is-roomier'||empty&&name==='has-empty-synopsis'},style:{setProperty:(key,value)=>{values[key]=value;panel.offsetHeight=parseFloat(value);}}};
 const nodes={partDetailsSaveBtn:save,partDetailsPanel:panel,partDetailsTitleInp:input,partDetailsSynopsisInp:summary,...sections};
 const s={document:{getElementById:id=>nodes[id],querySelectorAll:()=>[remove]},getComputedStyle:node=>node===panel?{rowGap:'8px'}:{marginTop:'0',marginBottom:'0'}};
 vm.runInNewContext(code,s);return {s,sections,input,actions,panel,values,save};
}
for(const field of ['partTitleSummary','partSynopsisSummary'])test(field+' editing removes the hidden action row and its reserved height',()=>{
 const f=fixture();f.sections[field].editing=true;f.s.markPartDetailsEdited();assert.equal(f.actions.hidden,true);assert.equal(f.panel.offsetHeight,356);
 f.s.markPartDetailsEdited();assert.equal(f.panel.offsetHeight,356,'repeated edits do not shrink the panel again');
 f.input.value='Updated title';f.s.markPartDetailsEdited();assert.equal(f.save.hidden,false);assert.equal(f.actions.hidden,false);assert.equal(f.panel.offsetHeight,400,'save actions recover their space');
});
test('empty synopsis retains its automatic compact height when actions hide',()=>{
 const f=fixture(true);f.sections.partTitleSummary.editing=true;f.s.markPartDetailsEdited();assert.equal(f.actions.hidden,true);assert.equal(Object.keys(f.values).length,0);
});
