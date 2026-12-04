const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
test('scoped naming plans preserve default scope and select chapter indices without path changes',()=>{
 const values={};
 const context={window:{},document:{querySelector:()=>null},projectManifest:{parts:[{id:'one',title:'One'},{id:'two',title:'Two'}]},
 chapters:[{id:'a',partIndex:0,contentPath:'Chapters/a.txt'},{id:'b',partIndex:1,contentPath:'Chapters/b.txt'}],
 chapterDrafts:[{id:'draft'}],localStorage:{getItem:key=>values[key],setItem:(key,value)=>values[key]=value}};
 vm.createContext(context);
 vm.runInContext(fs.readFileSync('assets/pages/story-novel-project-editor/js/00fa-naming-scan-policy.js','utf8'),context);
 const policy=context.window.LmNamingScanPolicy;
 assert.equal(policy.plan().limited,false);
 policy.update('mode','recent');policy.update('recent',1);
 assert.deepEqual(Array.from(policy.plan().chapterIndices),[1]);
 assert.equal(policy.plan().limited,true);
 assert.equal(context.chapters[0].contentPath,'Chapters/a.txt');
 policy.update('names','orphan');
 assert.equal(policy.plan().names,'orphan');
 policy.update('mode','selected');
 assert.throws(()=>policy.plan(),/Select at least one part/);
 values.lm_naming_scan_policy_v1='{"parts":null,"recent":"bad","names":"invalid"}';
 assert.equal(policy.settings().recent,2);
 assert.equal(policy.settings().names,'all');
 assert.deepEqual(Array.from(policy.settings().parts),[]);
});
test('shared Unicode matcher counts aliases without overlap',()=>{
 const context={window:{}};vm.createContext(context);
 vm.runInContext(fs.readFileSync('assets/shared/js/04aa-naming-matcher.js','utf8'),context);
 const matcher=context.window.LmNamingMatcher;
 assert.equal(matcher.count({name:'वीर',similarNames:['वीर सम्राट']},'वीर सम्राट और वीर'),2);
 assert.equal(matcher.has({name:'राम'},'आराम'),false);
});
