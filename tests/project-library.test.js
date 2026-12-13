'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');

const source = fs.readFileSync(require.resolve('../assets/shared/js/06c-workspace-library-settings.js'), 'utf8');
const library = source.slice(source.indexOf('const OPENED_PROJECT_HISTORY_KEY'), source.indexOf('async function createStoryFromInfoForm'));

function setup(overrides = {}) {
  const records=new Map();
  const context = vm.createContext({
    crypto: { randomUUID }, console, setTimeout, clearTimeout, URLSearchParams, window: {}, rememberAccountRecentProject() {}, document: {
      addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }
    },
    readStoredDirectoryHandle: async key => records.get(key),
    saveStoredDirectoryHandle: async (value,key) => { records.set(key,value); },
    readFileText: async file => JSON.stringify(file),
    PROJECT_MANIFEST_FILE: 'Chapters_info.json', NEWS_PROJECT_DATA_FILE: 'NewsDesk_Articles.json',
    isNewsProjectType: type => type === 'news',
    ...overrides
  });
  vm.runInContext(library, context);
  return context;
}

function folder(identity, name = 'Project') {
  return { identity, name, async queryPermission() { return 'granted'; }, async getFileHandle() { return {}; }, async isSameEntry(other) { return identity === other.identity; } };
}

test('local workspace choice persists and never resumes saved cloud accounts', async () => {
  const storage=new Map();
  const window={location:{search:''},sessionStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},
    LmDatabasePanel:{homeConnection:()=>null},LmDatabaseProfiles:{currentSession(){throw new Error('Must not resume saved cloud account');}}};
  const ctx=setup({window});
  ctx.setLocalProjectSession(true);
  assert.equal(ctx.isLocalOnlyProjectSession(),true);
  assert.equal(await ctx.projectLibraryConnection(),null);
  assert.equal(await ctx.projectLibraryConnection({includeCloudLibrary:true}),null);
  const reloaded=setup({window});
  assert.equal(reloaded.hasLocalProjectSessionChoice(),true);
  assert.equal(await reloaded.projectLibraryConnection(),null);
  window.location.search='?databaseProfile=profile&databaseProject=project';
  assert.equal(reloaded.isLocalOnlyProjectSession(),false);
  window.location.search='';
  reloaded.setLocalProjectSession(false);
  assert.equal(reloaded.isLocalOnlyProjectSession(),false);
});

test('external snapshot scans once per workspace, then a deleted folder is detected on click', async () => {
  let probes=0, deleted=false;
  const handle={...folder('ext'),queryPermission:async()=>{probes++;return 'granted';},
    getFileHandle:async()=>{if(deleted)throw Object.assign(new Error('Missing'),{name:'NotFoundError'});return {};}};
  const project={id:'ext',folderName:'Novel',title:'Novel',typeFolderName:'@external-ext',handle};
  const ctx=setup({workspaceDirectoryHandle:{}});
  ctx.readOpenedProjectHistory=async()=>[project];
  assert.equal((await ctx.prepareLocalExternalLibrary()).length,1);
  assert.equal(probes,1);
  deleted=true;
  assert.equal((await ctx.prepareLocalExternalLibrary()).length,1);
  assert.equal(probes,1);
  await assert.rejects(ctx.resolveRecentLibraryProject(project),error=>error.code==='saved_project_unavailable'&&/Path not exist/.test(error.message));
  assert.equal(probes,2);
  ctx.workspaceDirectoryHandle={};
  assert.equal((await ctx.prepareLocalExternalLibrary()).length,0);
  assert.equal(probes,3);
});

test('Recent validates on each refresh while external snapshot stays unchanged', async () => {
  let probes=0;
  const handle={...folder('ext'),queryPermission:async()=>{probes++;return 'granted';},async *values(){}};
  const ctx=setup();
  await ctx.finishProjectLibraryOpen({handle,typeFolderName:'@external-ext'},{title:'Novel'});
  await ctx.pruneMissingRecentProjects();
  await ctx.pruneMissingRecentProjects();
  assert.equal(probes,2);
});

test('a newly opened external project survives an in-flight startup scan', async () => {
  let finish;
  const ctx=setup({workspaceDirectoryHandle:{}});
  ctx.readOpenedProjectHistory=()=>new Promise(resolve=>{finish=resolve;});
  const loading=ctx.prepareLocalExternalLibrary();
  ctx.updateLocalExternalLibrary({id:'new',typeFolderName:'@external-new',handle:folder('new')});
  finish([]);
  assert.equal((await loading)[0].id,'new');
});

test('opening a workspace project during startup does not add it to external snapshot', async () => {
  let finish;
  const ctx=setup({workspaceDirectoryHandle:{}});
  ctx.readOpenedProjectHistory=()=>new Promise(resolve=>{finish=resolve;});
  const loading=ctx.prepareLocalExternalLibrary();
  ctx.updateLocalExternalLibrary({id:'internal',typeFolderName:'Novels',handle:folder('internal')});
  finish([]);
  assert.equal((await loading).length,0);
});

function recoveryDialog(ctx) {
  let panel;
  const node=()=>({children:[],setAttribute(){},append(...children){this.children.push(...children);},addEventListener(){},showModal(){},close(){this.closed=true;},remove(){}});
  ctx.document={createElement:node,body:{append(value){panel=value;}},getElementById(){return null;}};
  return ()=>panel;
}

test('missing-folder removal changes only registry data, and replacement keeps the project identity', async () => {
  const ctx=setup();
  const project={id:'ext',title:'Novel',folderName:'Old',typeFolderName:'@external-ext',handle:folder('old')};
  await ctx.finishProjectLibraryOpen(project,{title:'Novel'});
  const getPanel=recoveryDialog(ctx);
  ctx.showUnavailableLibraryProject(project,'Path not exist.');
  await getPanel().children[3].children.find(node=>node.textContent==='Remove from library').onclick();
  assert.equal((await ctx.readOpenedProjectHistory()).length,0);
  const fresh={name:'Moved novel'};
  let replacement;
  ctx.window={showDirectoryPicker:async()=>fresh};
  ctx.validateExternalProjectFiles=async handle=>assert.equal(handle,fresh);
  ctx.openProjectFromLibrary=async resolve=>{replacement=await resolve();};
  ctx.showUnavailableLibraryProject(project,'Path not exist.');
  getPanel().children[3].children.find(node=>node.textContent==='Choose replacement folder').onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(replacement.id,'ext');
  assert.equal(replacement.typeFolderName,'@external-ext');
  assert.equal(replacement.handle,fresh);
  assert.equal(replacement.folderName,'Moved novel');
});

function fileLibrary() {
  let payload;
  let writes = 0;
  const cache = new Map();
  const live = { ...folder('live'), getDirectoryHandle: async () => live };
  const root = { getDirectoryHandle: async () => live };
  const adapter = {
    async readJson() { if (!payload) throw Object.assign(new Error('Missing'), { name: 'NotFoundError' }); return structuredClone(payload); },
    async writeJson(path, value) { assert.equal(path, 'Local_Project_Library.json'); payload = structuredClone(value); writes++; }
  };
  const ctx = setup({ workspaceDirectoryHandle: root, splitProjectPath: path => path.split('/').filter(Boolean),
    window: { LmLocalFolderAdapter: { create: () => adapter } },
    readStoredDirectoryHandle: async key => cache.get(key), saveStoredDirectoryHandle: async (value, key) => cache.set(key, value) });
  return { ctx, cache, payload: () => payload, set: value => { payload = value; }, writes: () => writes };
}

test('a fresh guest workspace never imports the unrelated shared browser history',async()=>{
  const f=fileLibrary();
  f.cache.set('opened-project-history',[{id:'other',handle:folder('other'),folderName:'Other',typeFolderName:'Novels'}]);
  const rows=await f.ctx.readProjectHistoryEntries();
  assert.equal(rows.length,0);assert.equal(f.payload().projects.length,0);
  assert.equal(f.cache.get('opened-project-history')[0].id,'other');
});

test('signed-in linked project opens save account recents without writing a local project library',async()=>{
  const f=fileLibrary(),connection={profile:{instanceId:'s',userId:'u'}},handle=folder('linked');
  let remembered,migrations=0;
  f.ctx.recentProjectsConnection=async()=>connection;
  f.ctx.window.LmLinkedReview={bindingFor:()=>({mode:'hybrid',remoteProjectId:'cloud'})};
  f.ctx.migrateLinkedRecentHistory=async()=>{migrations++;};
  f.ctx.rememberAccountRecentProject=(actual,entry)=>{assert.equal(actual,connection);remembered=entry;};
  await f.ctx.finishProjectLibraryOpen({handle,typeFolderName:'@external-cloud'},{title:'Linked',type:'novel'});
  assert.equal(f.writes(),0);assert.equal(migrations,1);
  assert.equal(remembered.cloudId,'cloud');assert.equal(remembered.linked,true);
});

test('local JSON is authoritative and stores portable metadata without browser handles', async () => {
  const f = fileLibrary();
  await f.ctx.writeProjectHistoryEntries([{ id: 'one', handle: folder('one'), folderName: 'Novel', typeFolderName: 'Novels', title: 'From file' }]);
  assert.equal(f.payload().projects[0].relativePath, 'Novels/Novel');
  assert.equal('handle' in f.payload().projects[0], false);
  f.cache.set('opened-project-history', [{ id: 'unrelated', folderName: 'Browser only' }]);
  const rows = await f.ctx.readProjectHistoryEntries();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, 'From file');
  assert.equal(await f.ctx.savedProjectFolderAvailable(rows[0].handle), true);
});

test('external JSON entries survive loss of browser handles and become unavailable', async () => {
  const f = fileLibrary();
  await f.ctx.writeProjectHistoryEntries([{ id: 'ext', handle: folder('ext'), folderName: 'Novel', typeFolderName: '@external-ext' }]);
  f.cache.clear();
  const rows = await f.ctx.readProjectHistoryEntries();
  assert.equal(await f.ctx.savedProjectFolderAvailable(rows[0].handle), false);
  await f.ctx.pruneMissingRecentProjects();
  assert.equal(f.payload().projects[0].status, 'unavailable');
  assert.equal(f.payload().projects[0].relativePath, null);
});

test('invalid local JSON is preserved instead of replaced by browser history', async () => {
  const f = fileLibrary(); f.set({ version: 7, projects: [] });
  await assert.rejects(f.ctx.readProjectHistoryEntries(), /invalid/);
  assert.equal(f.writes(), 0);
});

test('hiding Recent preserves external registry; explicit library removal removes it', async () => {
  const f=fileLibrary();const handle=folder('ext');
  await f.ctx.finishProjectLibraryOpen({id:'ext',handle,typeFolderName:'@external-ext'},{title:'Novel'});
  await f.ctx.removeOpenedProjectFromRecent('ext');
  assert.equal(f.payload().projects.length,1);
  assert.equal(f.payload().projects[0].recentHidden,true);
  assert.equal((await f.ctx.pruneMissingRecentProjects()).length,0);
  await f.ctx.finishProjectLibraryOpen({id:'ext',handle,typeFolderName:'@external-ext'},{title:'Novel'});
  assert.equal(f.payload().projects[0].recentHidden,false);
  await f.ctx.removeOpenedProjectFromRecent('ext',{fromLibrary:true});
  assert.equal(f.payload().projects.length,0);
  assert.equal((await f.ctx.prepareLocalExternalLibrary()).length,0);
});

test('metadata reads never probe unrelated folder permissions', async () => {
  const f = fileLibrary(); let checks=0;
  const handle={...folder('ext'),queryPermission:async()=>{checks++;return 'granted';}};
  await f.ctx.writeProjectHistoryEntries([{id:'ext',handle,folderName:'Novel',typeFolderName:'@external-ext'}]);
  await f.ctx.readProjectHistoryEntries();
  await f.ctx.readProjectHistoryEntries();
  assert.equal(checks,0);
  await Promise.all([f.ctx.savedProjectFolderAvailable(handle),f.ctx.savedProjectFolderAvailable(handle)]);
  assert.equal(checks,1);
});

test('local external registry keeps more than seven projects with stable scope identities', async () => {
  const f=fileLibrary();
  for(let index=0;index<9;index++)await f.ctx.finishProjectLibraryOpen({handle:folder(index,'Novel '+index),typeFolderName:'@external-'+index},{title:'Novel '+index});
  const rows=await f.ctx.readProjectHistoryEntries();
  assert.equal(rows.length,9);
  assert.equal(rows[0].id,'8');
  assert.equal(rows[0].typeFolderName,'@external-8');
  assert.equal((await f.ctx.pruneMissingRecentProjects()).length,7);
  assert.equal(f.payload().projects.length,9);
});

test('recent workspace project resolves through the live workspace without accessing its old handle', async () => {
  const fresh = { name: 'Novel' };
  const ctx = setup({ workspaceDirectoryHandle: {},
    projectWorkspacePath: (name, type) => type + '/' + name,
    resolveWorkspaceStoryHandle: async path => { assert.equal(path, 'Novels/Novel'); return { handle: fresh, typeFolderName: 'Novels' }; }
  });
  const result = await ctx.resolveRecentLibraryProject({ id: 'one', folderName: 'Novel', typeFolderName: 'Novels',
    handle: { requestPermission() { throw new Error('Old handle'); } } });
  assert.equal(result.handle, fresh);
  assert.equal(result.id, 'one');
});

test('recent external project uses its saved handle without a picker and rejects unavailable handles', async () => {
  const selected = folder('one', 'External novel');
  const ctx = setup({ workspaceDirectoryHandle: {}, window: { showDirectoryPicker() { throw new Error('Picker must not open'); } } });
  const project = { id: 'one', folderName: 'External novel', typeFolderName: '@external-one', handle: selected };
  assert.equal((await ctx.resolveRecentLibraryProject(project)).handle, selected);
  selected.queryPermission = async () => 'prompt';
  await assert.rejects(ctx.resolveRecentLibraryProject(project), error => error.code === 'saved_project_unavailable');
});

test('guest external shortcut uses the saved handle and hides unusable entries without opening a picker', async () => {
  let picked = 0;
  const stale = { getFileHandle() { throw new Error('Stale handle read'); }, requestPermission() { throw new Error('Stale permission request'); } };
  const fresh = folder('one', 'External novel');
  const list = { children: [], append(node) { this.children.push(node); } };
  const ctx = setup({
    document: { addEventListener() {}, createElement: () => ({ append() {} }) },
    window: { showDirectoryPicker: async () => { picked++; return fresh; } },
    readOpenedProjectHistory: async () => [{ id: 'known', title: 'Novel', folderName: fresh.name, typeFolderName: '@external-known', handle: stale }],
    monitorProjectOpenStep: (_stage, action) => action(),
    validateExternalProjectFiles: async handle => assert.equal(handle, fresh),
    openProjectFromLibrary: resolve => resolve()
  });
  // Override declarations loaded by the fixture with read-only test doubles.
  ctx.readOpenedProjectHistory = async () => [
    { id: 'known', title: 'Novel', folderName: fresh.name, typeFolderName: '@external-known', handle: fresh },
    { id: 'stale', title: 'Unavailable', typeFolderName: '@external-stale', handle: stale },
    { id: 'missing', title: 'No handle', typeFolderName: '@external-missing' }
  ];
  ctx.monitorProjectOpenStep = (_stage, action) => action();
  ctx.validateExternalProjectFiles = async handle => assert.equal(handle, fresh);
  ctx.openProjectFromLibrary = resolve => resolve();
  await ctx.appendExternalProjects(list, null, { includeLocalHistory: true, grouped: true });
  const result = await list.children[0].onclick();
  assert.equal(picked, 0);
  assert.equal(list.children.length, 1);
  assert.equal(result.handle, fresh);
  assert.equal(result.typeFolderName, '@external-known');
});

test('a blocked history lock times out without running a mutation unlocked', async () => {
  let updated = false;
  const ctx = setup({ AbortController, setTimeout: fn => setTimeout(fn, 1),
    navigator: { locks: { request: (_name, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('Lock wait cancelled'), { name: 'AbortError' })));
    }) } }
  });
  await assert.rejects(ctx.withProjectHistoryLock(() => { updated = true; }), /Lock wait cancelled/);
  assert.equal(updated, false);
});

test('known external scope replaces its old handle without calling isSameEntry', async () => {
  const ctx = setup();
  const old = folder('old');
  await ctx.finishProjectLibraryOpen({ handle: old, typeFolderName: '@external-known' }, { title: 'Project' });
  const fresh = { name: 'Project', isSameEntry() { throw new Error('Must not compare stale handles'); } };
  await ctx.finishProjectLibraryOpen({ handle: fresh, typeFolderName: '@external-known' }, { title: 'Project' });
  const history = await ctx.readOpenedProjectHistory();
  assert.equal(history.length, 1);
  assert.equal(history[0].handle, fresh);
});

test('a stalled remembered-folder comparison does not prevent opening a newly selected folder', async () => {
  const ctx = setup({ setTimeout: fn => setTimeout(fn, 1) });
  const selected = { isSameEntry: () => new Promise(() => {}) };
  assert.equal(await ctx.findOpenedProject(selected, [{ handle: {} }]), null);
});

test('recent cleanup retains a folder whose read never responds', async () => {
  const ctx = setup({ setTimeout: fn => setTimeout(fn, 1) });
  const handle = { values: () => ({ [Symbol.asyncIterator]() { return this; }, next: () => new Promise(() => {}) }) };
  assert.equal(await ctx.recentProjectFolderExists({ handle }), true);
});

test('recent cleanup persists removals and keeps empty, inaccessible and temporarily unavailable folders', async () => {
  const ctx = setup();
  for (const [id, error] of [[1, 'NotFoundError'], [2, null], [3, 'NotAllowedError'], [4, 'NotReadableError']]) {
    const handle = folder(id);
    handle.values = async function* () {
      if (error) throw Object.assign(new Error(error), { name: error });
    };
    await ctx.finishProjectLibraryOpen({ handle, typeFolderName: 'Novels' }, { title: handle.name });
  }
  assert.deepEqual(Array.from(await ctx.pruneMissingRecentProjects(), entry => entry.handle.identity), [4, 3, 2]);
  assert.deepEqual(Array.from(await ctx.readOpenedProjectHistory(), entry => entry.handle.identity), [4, 3, 2]);
});

test('history caps at seven opens and deduplicates by folder identity, including same-name external folders', async () => {
  const ctx = setup();
  const add = (handle, typeFolderName) => ctx.finishProjectLibraryOpen({ handle, typeFolderName }, { title: handle.name, type: 'novel' });
  for (let i = 0; i < 8; i++) await add(folder(i), i % 2 ? 'Novels' : '@external-' + i);
  const entries = await ctx.readOpenedProjectHistory();
  assert.deepEqual(Array.from(entries, entry => entry.handle.identity), [7, 6, 5, 4, 3, 2, 1]);
  const existingId = entries.find(entry => entry.handle.identity === 2).id;
  await add(folder(2), '@external-2');
  const reordered = await ctx.readOpenedProjectHistory();
  assert.equal(reordered[0].id, existingId);
  assert.equal(reordered[0].typeFolderName, '@external-2');
  assert.equal(reordered.length, 7);
});

test('external validation rejects missing manifests, malformed parts and missing referenced chapter files', async () => {
  const ctx = setup();
  const missing = () => { throw Object.assign(new Error('Missing file'), { name: 'NotFoundError' }); };
  await assert.rejects(ctx.validateExternalProjectFiles({ getFileHandle: missing }), /missing valid/);
  for (const manifest of [
    { title: 'Unrelated folder' },
    { title: 'Broken novel', parts: [{ chapters: [null] }] },
    { title: 'Missing chapter', chapters: [{ content_path: 'chapter.txt' }] }
  ]) {
    await assert.rejects(ctx.validateExternalProjectFiles({
      getFileHandle: async name => name === 'Chapters_info.json' ? manifest : missing()
    }), /missing valid/);
  }
  await ctx.validateExternalProjectFiles({ getFileHandle: async () => ({ title: 'New story', type: 'story', parts: [], chapters: [] }) });
});
test('external validation recovers an interrupted promotion before checking chapter paths',async()=>{
 let recovered=false;
 const ctx=setup({window:{LmNamingFileSafety:{recoverPromotion:async()=>{recovered=true;}}}});
 await ctx.validateExternalProjectFiles({getFileHandle:async()=>{
   assert.equal(recovered,true);
   return {title:'Recovered project',type:'novel',parts:[],chapters:[]};
 }});
});
test('external validation preserves recovery errors instead of misreporting an invalid folder',async()=>{
 const ctx=setup({window:{LmNamingFileSafety:{recoverPromotion:async()=>{throw Error('Recovery needs folder access');}}}});
 await assert.rejects(ctx.validateExternalProjectFiles({}),/Recovery needs folder access/);
});

test('selecting a project inside the workspace through the external picker is rejected', async () => {
  const handle = folder(1);
  const ctx = setup({
    supportsLocalProjectFolders: () => true,
    window: { showDirectoryPicker: async () => handle },
    workspaceDirectoryHandle: { resolve: async () => ['Novels', handle.name] }
  });
  ctx.openProjectFromLibrary = resolve => resolve();
  await assert.rejects(ctx.pickExternalWorkspaceProject(), /outside your workspace/);
});

test('creation seeds a blank first draft and independent naming before switching the editor', async () => {
  const creation = source.slice(source.indexOf('async function createStoryFromInfoForm'), source.indexOf('const editorDocumentContentLoadPromises'));
  const files = new Map();
  const directories = prefix => ({
    async getDirectoryHandle(name) { return directories(prefix + name + '/'); },
    async getFileHandle(name, {create} = {}) {
      const path = prefix + name;
      if (!files.has(path) && !create) throw Object.assign(Error('Missing'), {name:'NotFoundError'});
      return path;
    }
  });
  const old = { name: 'Old novel' };
  const target = { name: 'New novel', ...directories('') };
  const events = [];
  const ctx = vm.createContext({
    projectDirectoryHandle: old, workspaceDirectoryHandle: {},
    document: { getElementById: id => id === 'saveBtn' ? null : { value: id === 'storyTitleInp' ? target.name : id === 'storyTypeInp' ? 'novel' : '' } },
    text: () => ({ defaultChapterTitle: 'Chapter 1' }),
    isSupportedStoryProjectType: () => true, projectTypeFolderName: () => 'Novels',
    workspaceStoryTitleExists: async () => false, isNewsProjectType: () => false,
    createProjectManifest: title => ({ title, chapters: [], parts: [] }),
    projectManifestForStorage: value => value, normalizeProjectManifest: value => value,
    createDefaultDraft: () => ({ contentPath: 'Drafts/draft_01.txt', content: '' }),
    normalizeNamingData: () => ({ entries: [] }), createUniqueStoryDirectory: async () => target,
    uniqueNameKey: value => value, sanitizeStoryFolderName: value => value,
    PROJECT_CHAPTER_EDIT_DRAFTS_DIR: 'Chapter edits', PROJECT_TRASH_DIR: 'Trash',
    PROJECT_TRASH_DRAFTS_FILE: 'Trash/Trash_Drafts.json', PROJECT_DRAFTS_FILE: 'Story_Drafts.json',
    PROJECT_NAMING_FILE: 'Story_Naming.json', PROJECT_MANIFEST_FILE: 'Chapters_info.json',
    writeFileText: async (file, data) => {
      assert.equal(ctx.projectDirectoryHandle, old);
      files.set(file, data);
    },
    readFileText: async file => files.get(file),
    loadLocalProject: async (handle, store, options) => {
      assert.equal(handle, target);
      assert.equal(store, true);
      assert.equal(options.freshProject, true);
      assert.deepEqual(JSON.parse(files.get('Story_Naming.json')).entries, []);
      assert.equal(JSON.parse(files.get('Story_Drafts.json')).drafts[0].title, 'Chapter 1');
      assert.equal(files.get('Drafts/draft_01.txt'), '');
      ctx.projectManifest = JSON.parse(files.get('Chapters_info.json'));
      events.push('load');
      return true;
    },
    finishProjectLibraryOpen() {}, closeStoryInfoModal: () => events.push('close'),
    hideProjectGate() {}, isHomePage: () => false,
    refreshProjectUI: () => events.push('render'), setSaveStatusDot() {}
  });
  const foundation = fs.readFileSync(require.resolve('../assets/shared/js/06a-project-storage-foundation.js'),'utf8');
  vm.runInContext(foundation.slice(foundation.indexOf('const pendingLocalProjectCreations'), foundation.indexOf('async function activateNewsProjectHandle')) + creation, ctx);
  await ctx.createStoryFromInfoForm();
  assert.deepEqual(events, ['load', 'close', 'render']);
});

test('signed-in cloud library remains accessible when local folder sync is disabled',async()=>{
  const connection={role:'admin',profile:{id:'admin'}};
  const window={location:{search:''},sessionStorage:{getItem:()=> 'false'},
    LmDatabasePanel:{homeConnection:()=>connection,homeLocalOnly:()=>true}};
  const ctx=setup({window});
  assert.equal(ctx.isLocalOnlyProjectSession(),true);
  assert.equal(await ctx.projectLibraryConnection(),null);
  assert.equal(await ctx.projectLibraryConnection({includeCloudLibrary:true}),connection);
});


test('history metadata survives stale native handles without serializing the legacy array again',async()=>{
  const oldHandle=folder('stale'),freshHandle=folder('fresh');
  const legacy=[{id:'old',handle:oldHandle,folderName:'Old',typeFolderName:'@external-old'}];
  const cache=new Map([['opened-project-history',legacy]]);
  const writes=[];
  const ctx=setup({
    readStoredDirectoryHandle:async key=>cache.get(key),
    saveStoredDirectoryHandle:async(value,key)=>{
      writes.push(key);
      if(key==='opened-project-history'||value===oldHandle)throw Error('Failed to write blobs (Error)');
      cache.set(key,value);
    }
  });
  const entries=[{id:'fresh',handle:freshHandle,folderName:'Fresh',typeFolderName:'@external-fresh'},...legacy];
  await ctx.writeProjectHistoryEntries(entries,{refreshHandleId:'fresh'});
  assert.equal(cache.get('opened-project-history'),legacy);
  const metadata=cache.get('opened-project-history-metadata-v2');
  assert.equal(metadata.version,2);
  assert.ok(metadata.projects.every(entry=>!('handle' in entry)));
  assert.deepEqual(writes,['local-library-handle:fresh','opened-project-history-metadata-v2']);
  const reopened=await ctx.readProjectHistoryEntries();
  assert.equal(reopened[0].handle,freshHandle);
  assert.equal(reopened[1].handle,oldHandle);
  await ctx.removeOpenedProjectFromRecent('old');
  assert.deepEqual(Array.from(await ctx.readProjectHistoryEntries(),entry=>entry.id),['fresh']);
});

test('failed individual handle caching retains project metadata and a fresh reconnect replaces it',async()=>{
  const handle=folder('fresh'),cache=new Map();
  let fail=true;
  const ctx=setup({
    console:{warn(){}},
    readStoredDirectoryHandle:async key=>cache.get(key),
    saveStoredDirectoryHandle:async(value,key)=>{
      if(key==='local-library-handle:fresh'&&fail)throw Error('Failed to write blobs (Error)');
      cache.set(key,value);
    }
  });
  const entry={id:'fresh',handle,folderName:'Fresh',typeFolderName:'@external-fresh'};
  await ctx.writeProjectHistoryEntries([entry],{refreshHandleId:'fresh'});
  assert.equal((await ctx.readProjectHistoryEntries())[0].handle,null);
  assert.equal((await ctx.readProjectHistoryEntries())[0].folderName,'Fresh');
  fail=false;
  await ctx.writeProjectHistoryEntries([entry],{refreshHandleId:'fresh'});
  assert.equal((await ctx.readProjectHistoryEntries())[0].handle,handle);
});
