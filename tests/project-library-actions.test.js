'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const source = fs.readFileSync(require.resolve('../assets/shared/js/06c-workspace-library-settings.js'), 'utf8');
const code = source.slice(source.indexOf('const OPENED_PROJECT_HISTORY_KEY'), source.indexOf('async function readOpenedProjectHistory'));
const missing = () => Object.assign(new Error('Missing'), { name: 'NotFoundError' });
function setup(extra = {}) {
  const records=new Map([['opened-project-history',[{ id: 'one' }, { id: 'two' }]]]);
  const ctx = vm.createContext({ crypto: webcrypto, Uint8Array, console,
    readStoredDirectoryHandle: async key => records.get(key),
    saveStoredDirectoryHandle: async (value,key) => { records.set(key,value); },
    withProjectHistoryLock: fn => fn(), ...extra });
  vm.runInContext(code, ctx);
  return { ctx, history: () => records.get('opened-project-history-metadata-v2')?.projects||records.get('opened-project-history') };
}
test('move and delete stop at the tab guard before copying or removing a folder', async () => {
  for (const action of ['move', 'delete']) {
    const folder = {};
    const messages = [];
    let removed = false;
    const workspace = { getDirectoryHandle: async () => folder, removeEntry: async () => { removed = true; } };
    const f = setup({
      window: {
        showDirectoryPicker: async () => ({}),
        confirm: () => assert.fail('Guard must run before confirmation'),
        LmProjectTabsHost: { async assertFolderClosed(candidate) {
          assert.equal(candidate, folder);
          throw new Error('Close this project in all tabs');
        } }
      },
      projectDirectoryHandle: null, workspaceDirectoryHandle: workspace,
      splitProjectPath: path => path.split('/'), showMiniReminder: message => messages.push(message)
    });
    await f.ctx.manageLocalLibraryProject('Story', action, { disabled: false });
    assert.equal(removed, false);
    assert.deepEqual(messages, ['Close this project in all tabs']);
  }
});
test('removing a recent entry only changes history and persists the remaining entries', async () => {
  const f = setup();
  await f.ctx.removeOpenedProjectFromRecent('one');
  assert.deepEqual(Array.from(f.history(), item => item.id), ['two']);
  await f.ctx.removeOpenedProjectFromRecent('unknown');
  assert.equal(f.history().length, 1);
});
function file(text) {
  return { async getFile() { return new Blob([text]); } };
}
test('move copy verifies destination bytes and checks the source again', async () => {
  const f = setup(); let written;
  const sourceDir = { async *entries() { yield ['chapter.txt', { ...file('à¤•à¤¹à¤¾à¤¨à¥€'), kind: 'file' }]; } };
  const target = { async getFileHandle() { return { ...file('à¤•à¤¹à¤¾à¤¨à¥€'), async createWritable() { return { async write(value) { written = await value.text(); }, async close() {} }; } }; } };
  await f.ctx.copyLibraryProjectVerified(sourceDir, target);
  assert.equal(written, 'à¤•à¤¹à¤¾à¤¨à¥€');
  const corrupt = { async getFileHandle() { return { ...file('corrupt'), async createWritable() { return { async write() {}, async close() {} }; } }; } };
  await assert.rejects(f.ctx.copyLibraryProjectVerified(sourceDir, corrupt), /verification failed/);
  let reads = 0;
  const changing = { async *entries() { yield ['chapter.txt', { ...file(++reads === 1 ? 'old' : 'new'), kind: 'file' }]; } };
  const oldTarget = { async getFileHandle() { return { ...file('old'), async createWritable() { return { async write() {}, async close() {} }; } }; } };
  await assert.rejects(f.ctx.copyLibraryProjectVerified(changing, oldTarget), /changed while copying/);
});

test('Move uses the chosen destination and updates the path before removing the original',async()=>{
  for(const failure of [null,'copy','history']){
    const events=[],moved={},sourceDir={isSameEntry:async other=>other===sourceDir,resolve:async()=>null,getDirectoryHandle:async()=>{throw missing();}};
    const parent={getDirectoryHandle:async()=>sourceDir,removeEntry:async(name,options)=>{assert.equal(name,'Story');assert.equal(options.recursive,true);events.push('removed');}};
    const workspace={resolve:async()=>null,getDirectoryHandle:async()=>parent};
    const destination={name:'Chosen destination',getDirectoryHandle:async(name,options)=>{assert.equal(name,'Story');if(!options?.create)throw missing();return moved;}};
    const f=setup({workspaceDirectoryHandle:workspace,projectDirectoryHandle:null,splitProjectPath:value=>value.split('/'),
      window:{showDirectoryPicker:async()=>destination,confirm:()=>true},showMiniReminder(){},document:{getElementById:()=>null},showMyFolderLibrary:async()=>{},pruneMissingRecentProjects:async()=>{}});
    f.ctx.copyLibraryProjectVerified=async(from,to)=>{assert.equal(from,sourceDir);assert.equal(to,moved);if(failure==='copy')throw Error('Copy failed');events.push('copied');};
    f.ctx.rememberMovedLibraryProject=async(from,to,name)=>{assert.equal(from,sourceDir);assert.equal(to,moved);assert.equal(name,'Story');if(failure==='history')throw Error('History failed');events.push('path updated');};
    await f.ctx.manageLocalLibraryProject('Novels/Story','move',{disabled:false});
    assert.deepEqual(events,failure==='copy'?[]:failure==='history'?['copied']:['copied','path updated','removed']);
  }
});

test('moved guest project retains its recent ID and saves the new external folder handle',async()=>{
  const f=setup(),sourceDir={},moved={},previous={id:'existing',title:'Story',folderName:'Story',typeFolderName:'Novels',lastOpenedAt:'2026-01-01T00:00:00Z'};
  let stored,options;
  f.ctx.readProjectHistoryEntries=async()=>[previous];f.ctx.findOpenedProject=async handle=>{assert.equal(handle,sourceDir);return previous;};
  f.ctx.readProjectManifestFromDirectory=async()=>({title:'Story title',type:'novel'});
  f.ctx.writeProjectHistoryEntries=async(rows,settings)=>{stored=rows;options=settings;};
  await f.ctx.rememberMovedLibraryProject(sourceDir,moved,'Story');
  assert.equal(stored.length,1);assert.equal(stored[0].id,'existing');assert.equal(stored[0].handle,moved);
  assert.equal(stored[0].typeFolderName,'@external-existing');assert.equal(stored[0].lastOpenedAt,previous.lastOpenedAt);
  assert.equal(options.refreshHandleId,'existing');
});
test('active and linked projects cannot be deleted; cancellation never deletes files', async () => {
  for (const mode of ['active', 'linked', 'cancel', 'delete']) {
    let deleted = 0; const messages = [];
    const project = {
      async isSameEntry(other) { return this === other; },
      async getDirectoryHandle() { if (mode === 'linked') return { async getFileHandle() { return {}; } }; throw missing(); }
    };
    const workspace = { async getDirectoryHandle() { return project; }, async removeEntry() { deleted++; } };
    const f = setup({ workspaceDirectoryHandle: workspace, projectDirectoryHandle: mode === 'active' ? project : null,
      splitProjectPath: value => value.split('/'), window: { confirm: () => mode !== 'cancel' },
      showMiniReminder: message => messages.push(message), pruneMissingRecentProjects: async () => {},
      document: { getElementById: () => null }, showMyFolderLibrary: async () => {} });
    const button = { disabled: false };
    await f.ctx.manageLocalLibraryProject('Novel', 'delete', button);
    assert.equal(deleted, mode === 'delete' ? 1 : 0, mode);
    assert.equal(button.disabled, false);
  }
});
