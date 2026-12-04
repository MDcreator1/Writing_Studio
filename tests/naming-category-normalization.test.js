const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../assets/shared/js/04a-state-defaults-normalization.js'),'utf8');
const scope={defaultNamingCategories:()=>[{id:'characters',title:'Character Names'}],namingSourceReadView:entry=>entry};
vm.runInNewContext(source.slice(source.indexOf('function normalizeNamingV2Categories('),source.indexOf('function normalizeDocumentKey(')),scope);
const plain=value=>JSON.parse(JSON.stringify(value));

test('v2 removes repeated category IDs without changing names, sources or category order',()=>{
  const categories=[{id:'characters',title:'Character Names'},{id:'creatures',title:'Creatures / Beasts'},{id:'concepts',title:'Powers / Concepts'},{id:'events',title:'Events'}];
  const input={schemaVersion:2,categories:[...categories,...categories.slice(1)],entries:[{id:'name',name:'शक्ति',categoryId:'concepts',description:'Preserve text',source:{documentKey:'Drafts/1.txt'},descriptionHistory:[{description:'Earlier'}]}],hiddenByChapter:{chapter:['concepts']},custom:{keep:true}};
  const snapshot=structuredClone(input),result=plain(scope.normalizeNamingV2Data(input));
  assert.deepEqual(result.categories,categories);assert.deepEqual(result.entries,input.entries);
  assert.deepEqual(result.hiddenByChapter,input.hiddenByChapter);assert.deepEqual(result.custom,input.custom);
  assert.deepEqual(input,snapshot);assert.deepEqual(plain(scope.normalizeNamingV2Data(result)),result);
});
test('same titles with different IDs remain distinct and repeated IDs retain extension fields',()=>{
  const result=plain(scope.normalizeNamingV2Categories([{id:'first',title:'Powers',custom:'keep'},{id:'second',title:'Powers'},{id:'first',title:'Updated powers',info:'latest'}]));
  assert.deepEqual(result,[{id:'first',title:'Updated powers',custom:'keep',info:'latest'},{id:'second',title:'Powers'}]);
});
test('missing categories use defaults while intentionally empty categories stay empty',()=>{
  assert.equal(scope.normalizeNamingV2Categories(undefined)[0].id,'characters');
  assert.equal(scope.normalizeNamingV2Categories([]).length,0);
});
