'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../assets/shared/js/06c-workspace-library-settings.js'), 'utf8');
function context() {
  const ctx = vm.createContext({ window:{}, document: { createElement: () => ({ setAttribute() {} }) } });
  vm.runInContext(source.slice(source.indexOf('async function verifyLibraryCloudProject('), source.indexOf('async function appendExternalProjects(')), ctx);
  return ctx;
}
test('sync identity is verified against the same account and available cloud data', async () => {
  const ctx = context();
  const handle = value => ({ async getDirectoryHandle() { return { async getFileHandle() { return { async getFile() { return { text: async () => JSON.stringify(value) }; } }; } }; } });
  const link = { version: 1, account: ['server-a', 'writer'], projectId: 'project-one' };
  const connection={profile:{instanceId:'server-a',userId:'writer'},adapter:{
    manifest:async id=>({project:{id},documents:[{id:'doc',revision:1,project_id:id}]}),
    readDocument:async id=>({documentId:id,revision:1,paragraphs:[{text:'Story'}]})
  }};
  const key = await ctx.libraryProjectSyncKey(handle(link),connection);
  assert.equal(key, '["server-a","writer"]:project-one');
  assert.equal(await ctx.libraryProjectSyncKey(handle({ ...link, account: ['server-b', 'writer'] }),connection), null);
  assert.equal(await ctx.libraryProjectSyncKey(handle(link)), null);
  await assert.rejects(ctx.libraryProjectSyncKey(handle({...link,documents:{missing:{}}}),connection), /missing or deleted/);
  assert.equal(await ctx.libraryProjectSyncKey(handle({ ...link, initializing: true })), null);
  const missing = { async getDirectoryHandle() { throw Object.assign(new Error('Missing'), { name: 'NotFoundError' }); } };
  assert.equal(await ctx.libraryProjectSyncKey(missing), null);
  const denied = { async getDirectoryHandle() { throw new Error('Permission denied'); } };
  await assert.rejects(ctx.libraryProjectSyncKey(denied), /Permission denied/);
});
test('groups keep cloud/synced first and only insert separators between nonempty groups', () => {
  const ctx = context();
  const target = { childNodes: [], append(...nodes) { this.childNodes.push(...nodes); } };
  ctx.appendLibraryProjectGroup(target, { childNodes: ['cloud', 'synced'] }, 'Cloud & Synced Projects');
  ctx.appendLibraryProjectGroup(target, { childNodes: ['local'] }, 'Local Projects');
  ctx.appendLibraryProjectGroup(target, { childNodes: ['external'] }, 'External Projects');
  assert.deepEqual(target.childNodes.map(node => typeof node === 'string' ? node : node.textContent),
    ['cloud', 'synced', 'Local Projects', 'local', 'External Projects', 'external']);
  const before = target.childNodes.length;
  ctx.appendLibraryProjectGroup(target, { childNodes: [] }, 'Nothing');
  assert.equal(target.childNodes.length, before);
});

test('cloud verification rejects deleted, reference-only, inaccessible and unreadable projects', async () => {
  const ctx = context();
  const profile = { instanceId: 'server', userId: 'writer' };
  const manifest = { project: { id: 'p' }, documents: [{ id: 'd', project_id: 'p', revision: 3 }] };
  const body = { documentId: 'd', revision: 3, paragraphs: [{ text: 'Saved story' }] };
  for (const invalid of [
    { project: { id: 'other' }, documents: [] },
    { project: { id: 'p', metadata: { deletedAt: 'yesterday' } }, documents: manifest.documents },
    { project: { id: 'p' }, documents: [] },
    { project: { id: 'p' }, documents: [{ ...manifest.documents[0], deleted: true }] },
    { project: { id: 'p' }, documents: [{ ...manifest.documents[0], project_id: 'other' }] }
  ]) {
    await assert.rejects(ctx.verifyLibraryCloudProject({ profile, adapter: { manifest: async () => invalid, readDocument: async () => body } }, 'p'));
  }
  for (const status of [404, 403, 0]) {
    await assert.rejects(ctx.verifyLibraryCloudProject({ profile, adapter: { manifest: async () => { throw Object.assign(new Error('Unavailable'), { status }); } } }, 'p'));
  }
  await assert.rejects(ctx.verifyLibraryCloudProject({ profile, adapter: { manifest: async () => manifest, readDocument: async () => { throw new Error('Missing body'); } } }, 'p'), /Missing body/);
  let reads = 0;
  const connection = { profile, adapter: { manifest: async () => manifest, readDocument: async () => { reads++; return body; } } };
  const cache = new Map();
  await ctx.verifyLibraryCloudProject(connection, 'p', cache);
  await ctx.verifyLibraryCloudProject(connection, 'p', cache);
  assert.equal(reads, 1, 'one library render reuses its completed validation');
  await ctx.verifyLibraryCloudProject(connection, 'p', new Map());
  assert.equal(reads, 2, 'opening the library again revalidates cloud data');
});

test('listing never removes a stale link without an explicit user action', async () => {
  for (const failure of ['project404', 'offline', 'forbidden', 'document404', 'otherAccount']) {
    const ctx = context(); const removed = []; const events = [];
    const link = { version: 1, account: ['server', 'writer'], projectId: 'p' };
    const raw = JSON.stringify(link);
    const directory = {
      async getFileHandle() { return { async getFile() { return { text: async () => raw }; } }; },
      async removeEntry(name) { removed.push(name); }
    };
    const handle = { async getDirectoryHandle() { return directory; } };
    ctx.window = { LmDatabasePanel: { async withFolderSyncPaused(id, action) { events.push('pause'); return action(); } } };
    const connection = { profile: { instanceId: 'server', userId: failure === 'otherAccount' ? 'other' : 'writer' }, adapter: {
      async manifest() {
        if (['project404', 'offline', 'forbidden'].includes(failure)) throw Object.assign(new Error('Unavailable'), { status: failure === 'project404' ? 404 : failure === 'forbidden' ? 403 : 0 });
        return { project: { id: 'p' }, documents: [{ id: 'd', revision: 1 }] };
      },
      async readDocument() { throw Object.assign(new Error('Missing document'), { status: 404 }); }
    } };
    if (failure === 'project404' || failure === 'otherAccount') assert.equal(await ctx.libraryProjectSyncKey(handle, connection), null);
    else await assert.rejects(ctx.libraryProjectSyncKey(handle, connection));
    assert.deepEqual(removed, []);
    assert.deepEqual(events, []);
  }
});
