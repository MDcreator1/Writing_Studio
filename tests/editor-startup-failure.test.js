const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const init=fs.readFileSync(require.resolve('../assets/pages/story-novel-project-editor/js/01d-editor-init-chapters.js'),'utf8');

test('missing linked files show project recovery instead of the workspace picker or stale cached story',async()=>{
  const failure=Object.assign(Error('Missing Trash/draft_01.txt'),{missingPath:'Trash/draft_01.txt',recoverMissingLocalFile:async()=>{}});
  const events=[],scope={loadFromStorage(){},showAppLoader(){},text:()=>({loadingProject:'Loading'}),
    localStorage:{getItem:()=> 'local'},PROJECT_MODE_KEY:'mode',console:{warn(){}},
    clearActiveStoryState:()=>events.push('clear'),hideAppLoader:()=>events.push('hide'),
    showEditorProjectLoadFailure:(message,error)=>{assert.equal(error,failure);events.push('recovery');},
    showProjectGate(){throw Error('Workspace picker must not appear in the editor');},
    hasActiveStory:()=>true,renderChapters(){throw Error('Cached previous story must not render');}};
  scope.window={LmDatabasePanel:{restoreLinkedProject:async()=>{throw failure;}},LmDatabaseEditor:{active:()=>false}};
  const prefix=init.slice(0,init.indexOf('  applyLanguage();'))+'\n}';
  vm.runInNewContext(prefix,scope);await scope.init();
  assert.deepEqual(events,['clear','hide','recovery']);
});

test('workspace gate requests in an editor never open the Home chooser',()=>{
  const source=fs.readFileSync(require.resolve('../assets/shared/js/06d-editor-paste-settings.js'),'utf8');
  const code=source.slice(source.indexOf('function showProjectGate('),source.indexOf('function showEditorProjectLoadFailure('));
  const calls=[],scope={isHomePage:()=>false,hideProjectGate:()=>calls.push('hide'),showEditorProjectLoadFailure:message=>calls.push(message),document:{getElementById(){throw Error('Must not access workspace gate');}}};
  vm.runInNewContext(code,scope);scope.showProjectGate('Load failed');
  assert.deepEqual(calls,['hide','Load failed']);
});
