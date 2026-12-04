'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(require.resolve('../assets/shared/js/06ca-library-transfers.js'), 'utf8');
const missing = () => Object.assign(new Error('Missing'), { name: 'NotFoundError' });
function fixture() {
  const panels = []; const calls = []; const listeners = new Set();
  function node(tag = 'div') {
    const children = []; const controls = new Map();
    return { tag, children, dataset: {}, className: '', open: false, isConnected: true,
      get firstChild() { return children[0]; },
      style: {}, setAttribute() {}, addEventListener() {}, focus() {}, prepend(child) { children.unshift(child); },
      append(...items) { children.push(...items); },
      insertBefore(child, before) { const index = children.indexOf(before); if (index < 0) children.push(child); else children.splice(index, 0, child); },
      showModal() { this.open = true; }, close() { this.open = false; }, remove() { this.removed = true; },
      querySelector(selector) {
        if (selector === '.story-library-row-actions') return this.actions || null;
        if (selector.startsWith('[data-library-action=')) return null;
        if (!controls.has(selector)) controls.set(selector, node('control'));
        return controls.get(selector);
      }
    };
  }
  const connection = { profile: { id: 'profile', instanceId: 'server', userId: 'writer' }, adapter: { manifest: async id => ({ project: { id, revision: 1 } }) } };
  const context = vm.createContext({
    console, Map, Error, JSON, String, projectDirectoryHandle: null,
    projectLibraryConnection: async () => connection, lmIcon: name => name,
    document: { activeElement: node(), body: { append() {} }, getElementById: () => null,
      createElement(tag) { const result = node(tag); if (tag === 'dialog') panels.push(result); return result; } },
    window: { addEventListener: name => listeners.add(name), removeEventListener: name => listeners.delete(name),
      LmDatabasePanel: { linkNewHomeProject: async () => { calls.push('upload'); return { projectId: 'p', conflicts: [] }; },
        deleteHomeProject: async () => calls.push('delete'), rememberLibraryFolder: async () => calls.push('remember') },
      LmFolderSync: { create: () => ({ restoreFromCloud: async () => calls.push('download') }) },
      showDirectoryPicker: async () => ({ getDirectoryHandle: async () => { throw new Error('Destination already exists'); } })
    },
    verifyLibraryCloudProject: async () => calls.push('verify'), validateExternalProjectFiles: async () => {}, rememberDownloadedLibraryProject: async () => {}
  });
  vm.runInContext(code, context);
  const handle = { async getDirectoryHandle() { throw missing(); }, async isSameEntry(other) { return this === other; } };
  const row = node(); row.actions = node();
  const click = button => button.onclick({ preventDefault() {}, stopPropagation() {} });
  return { context, api: context.window.LmLibraryTransfer, panels, calls, connection, handle, row, click, listeners };
}
test('upload eligibility blocks another account and unreadable links', async () => {
  const f = fixture();
  assert.equal(await f.api.canUpload(f.handle, f.connection), true);
  assert.equal(await f.api.canUpload(f.handle, null), false);
  const linked = account => ({ async getDirectoryHandle() { return { async getFileHandle() { return { async getFile() { return { text: async () => JSON.stringify({ version: 1, account }) }; } }; } }; } });
  assert.equal(await f.api.canUpload(linked(['server', 'other']), f.connection), false);
  assert.equal(await f.api.canUpload(linked(['server', 'writer']), f.connection), false);
  assert.equal(await f.api.canUpload({ async getDirectoryHandle() { throw new Error('Permission denied'); } }, f.connection), false);
});

test('guest library rows never add cloud upload or cloud-information buttons',async()=>{
  const f=fixture();
  await f.api.addCloudAction(f.row,f.handle,null,'Guest project');
  assert.equal(f.row.actions.children.length,0);
});

for (const choice of ['Cloud only', 'Local only', 'Both']) test('linked delete: ' + choice + ' changes only the chosen storage', async () => {
  const f = fixture();
  const journal = {
    getFileHandle: async () => ({ getFile: async () => ({ text: async () => JSON.stringify({ account: ['server','writer'], projectId:'p' }) }) }),
    removeEntry: async () => f.calls.push('unlink')
  };
  f.handle.getDirectoryHandle = async () => journal;
  f.context.workspaceDirectoryHandle = {
    resolve: async () => ['Story'], getDirectoryHandle: async () => f.handle,
    removeEntry: async () => f.calls.push('local-delete')
  };
  f.context.pruneMissingRecentProjects = async () => {};
  f.context.window.LmDatabasePanel.withFolderSyncPaused = async (id, action) => action();
  await f.api.addCloudAction(f.row, f.handle, f.connection, 'Story', true);
  assert.equal(f.row.actions.children.length, 1);
  assert.equal(f.row.actions.children[0].dataset.libraryTransfer, 'delete');
  f.click(f.row.actions.children[0]);
  const panel=f.panels[0], controls=panel.children[2];
  assert.deepEqual(controls.children.map(button=>button.textContent), ['Cloud only','Local only','Both']);
  assert.equal(panel.children[3].className, 'library-transfer-close');
  await controls.children.find(button=>button.textContent===choice).onclick();
  assert.equal(f.calls.includes('delete'), choice!=='Local only');
  assert.equal(f.calls.includes('local-delete'), choice!=='Cloud only');
  assert.equal(f.calls.includes('unlink'), choice==='Cloud only');
});
test('upload requires confirmation and keeps progress open until verification completes', async () => {
  const f = fixture(); let finish;
  f.context.verifyLibraryCloudProject = () => new Promise(resolve => { finish = resolve; });
  f.api.addUpload(f.row, f.handle, f.connection, 'Story');
  f.click(f.row.actions.children[0]);
  assert.deepEqual(f.calls, []);
  const panel = f.panels[0];
  const pending = panel.querySelector('[data-confirm]').onclick();
  while (!finish) await new Promise(resolve => setImmediate(resolve));
  assert.equal(panel.open, true); assert.equal(panel.querySelector('[data-cancel]').disabled, true);
  finish(); await pending;
  assert.equal(panel.removed, true); assert.equal(f.listeners.size, 0);
});
test('cloud rows have download and delete; cancelled confirmation performs no transfer', () => {
  const f = fixture(); f.api.addDownload(f.row, { id: 'p', title: 'Story' }, f.connection);
  const actions = f.row.children[0];
  assert.deepEqual(actions.children.map(button => button.dataset.libraryTransfer), ['download', 'delete']);
  f.click(actions.children[0]); f.panels[0].querySelector('[data-cancel]').onclick();
  assert.equal(f.panels[0].removed, true); assert.deepEqual(f.calls, []);
});
test('failed download keeps error visible and does not overwrite an existing destination', async () => {
  const f = fixture(); f.api.addDownload(f.row, { id: 'p', title: 'Story' }, f.connection);
  f.click(f.row.children[0].children[0]);
  const panel = f.panels[0]; await panel.querySelector('[data-confirm]').onclick();
  assert.equal(panel.open, true); assert.equal(f.calls.includes('download'), false);
  assert.match(panel.querySelector('[role="status"]').textContent, /Destination already exists/);
  assert.equal(f.listeners.size, 0);
});

test('cloud information never invents an old link date or queries another account', async () => {
  const f = fixture();
  let verified = 0;
  f.context.verifyLibraryCloudProject = async () => { verified++; };
  const linked = account => ({ async getDirectoryHandle() { return { async getFileHandle() { return { async getFile() { return { text: async () => JSON.stringify({ version: 1, account, projectId: 'p', initializing: false }) }; } }; } }; } });
  const other = await f.api.cloudInfo(linked(['server', 'other']), f.connection);
  assert.match(other, /Account ID: other/);
  assert.match(other, /Linked on: Not recorded/);
  assert.match(other, /Not verified/);
  assert.equal(verified, 0);
  const own = await f.api.cloudInfo(linked(['server', 'writer']), f.connection);
  assert.match(own, /Project and document data are available/);
  assert.match(own, /equality has not been checked/);
  assert.equal(verified, 1);
  const unlinked = await f.api.cloudInfo(f.handle, null);
  assert.match(unlinked, /Not linked/);
});

test('explicit unlink rechecks missing project, pauses sync and only removes the link file', async () => {
  for (const mode of ['missing', 'available', 'offline', 'wrong-account', 'changed']) {
    const f = fixture(); const removed = []; const events = [];
    const original = JSON.stringify({ account: ['server', 'writer'], projectId: 'p' });
    const handle = { async getDirectoryHandle() { return {
      async getFileHandle() { return { async getFile() { return { text: async () => mode === 'changed' ? original + ' ' : original }; } }; },
      async removeEntry(name) { removed.push(name); }
    }; } };
    f.context.window.LmDatabasePanel.withFolderSyncPaused = async (id, action) => { events.push('paused'); return action(); };
    f.context.verifyLibraryCloudProject = async () => {
      if (mode === 'missing') throw Object.assign(new Error('Deleted'), { libraryProjectMissing: true });
      if (mode === 'offline') throw new Error('Network unavailable');
    };
    const connection = mode === 'wrong-account' ? { profile: { instanceId: 'server', userId: 'other' } } : f.connection;
    if (mode === 'missing') await f.api.removeMissingCloudLink(handle, connection, original);
    else await assert.rejects(f.api.removeMissingCloudLink(handle, connection, original));
    assert.deepEqual(removed, mode === 'missing' ? ['folder-link.json'] : []);
    if (mode === 'missing') assert.deepEqual(events, ['paused']);
  }
});

test('remove-link availability requires project-level deletion, not a missing document', async () => {
  const f = fixture();
  const original = JSON.stringify({ account: ['server', 'writer'], projectId: 'p' });
  const handle = { async getDirectoryHandle() { return { async getFileHandle() { return { async getFile() { return { text: async () => original }; } }; } }; } };
  const state = {};
  f.context.verifyLibraryCloudProject = async () => { throw Object.assign(new Error('Missing document'), { status: 404 }); };
  await f.api.cloudInfo(handle, f.connection, state);
  assert.equal(state.confirmedMissing, false);
  f.context.verifyLibraryCloudProject = async () => { throw Object.assign(new Error('Deleted project'), { libraryProjectMissing: true }); };
  await f.api.cloudInfo(handle, f.connection, state);
  assert.equal(state.confirmedMissing, true);
  assert.equal(state.original, original);
});
