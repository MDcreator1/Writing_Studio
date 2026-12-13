'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../assets/shared/js/06a-project-storage-foundation.js'), 'utf8');
const code = source.slice(source.indexOf('function openProjectDB()'), source.indexOf('async function saveStoredDirectoryHandle'));
function setup() {
  const request = {};
  let timeout;
  const ctx = vm.createContext({
    indexedDB: { open: () => request }, PROJECT_DB_NAME: 'test', PROJECT_DB_STORE: 'handles', PROJECT_HANDLE_KEY: 'active',
    setTimeout: fn => { timeout = fn; return 1; }, clearTimeout() {}
  });
  vm.runInContext(code, ctx);
  return { ctx, request, expire: () => timeout() };
}
test('blocked handle database rejects instead of waiting forever and closes a late connection', async () => {
  const f = setup(); let closed = 0;
  const pending = f.ctx.openProjectDB();
  f.request.onblocked();
  await assert.rejects(pending, /blocked by another tab/);
  f.request.result = { close() { closed++; } };
  f.request.onsuccess();
  assert.equal(closed, 1);
});
test('unresponsive database open reports a timeout', async () => {
  const f = setup(); const pending = f.ctx.openProjectDB();
  f.expire();
  await assert.rejects(pending, /did not respond/);
});
test('aborted handle reads reject and close the connection', async () => {
  const f = setup(); let closed = 0;
  const transaction = { objectStore: () => ({ get: () => ({}) }) };
  const pending = f.ctx.readStoredDirectoryHandle();
  f.request.result = { transaction: () => transaction, close() { closed++; } };
  f.request.onsuccess();
  await Promise.resolve();
  transaction.onabort();
  await assert.rejects(pending, /Could not read saved project folders/);
  assert.equal(closed, 1);
});


test('a synchronous handle clone failure closes the database and leaves the original error visible',async()=>{
  const write=source.slice(source.indexOf('async function saveStoredDirectoryHandle'),source.indexOf('async function deleteStoredDirectoryHandle'));
  const error=Object.assign(Error('Failed to write blobs (Error)'),{name:'UnknownError'});
  let closed=0;
  const db={transaction:()=>({objectStore:()=>({put(){throw error;}})}),close(){closed++;}};
  const ctx=vm.createContext({openProjectDB:async()=>db,PROJECT_DB_STORE:'handles',PROJECT_HANDLE_KEY:'active',setTimeout,clearTimeout});
  vm.runInContext(write,ctx);
  await assert.rejects(ctx.saveStoredDirectoryHandle({}),value=>value===error);
  assert.equal(closed,1);
});

test('aborted and stalled handle deletion settle without affecting another handle', async () => {
  const remove = source.slice(source.indexOf('async function deleteStoredDirectoryHandle'),source.indexOf('async function readProjectHandle'));
  for (const event of ['abort','timeout']) {
    let closed = 0, aborted = 0, expire;
    const keys = [];
    const transaction = { objectStore: () => ({ delete: key => keys.push(key) }),
      abort() { aborted++; this.onabort(); } };
    const ctx = vm.createContext({ openProjectDB: async () => ({ transaction: () => transaction, close() { closed++; } }),
      PROJECT_DB_STORE:'handles', PROJECT_HANDLE_KEY:'active', setTimeout: callback => { expire = callback; }, clearTimeout() {} });
    vm.runInContext(remove, ctx);
    const pending = ctx.deleteStoredDirectoryHandle('target');
    await new Promise(resolve => setImmediate(resolve));
    if (event === 'abort') transaction.onabort();
    else expire();
    await assert.rejects(pending, event === 'abort' ? /was aborted/ : /timed out/);
    transaction.oncomplete();
    assert.deepEqual(keys,['target']);
    assert.equal(closed,1);
    assert.equal(aborted,event === 'timeout' ? 1 : 0);
  }
});

test('restore checks folder permission silently and only prompts on user action', async () => {
  const permission = source.slice(source.indexOf('async function verifyProjectPermission'), source.indexOf('function splitProjectPath'));
  const ctx = vm.createContext({ boundedProjectFolderRead: action => action() });
  vm.runInContext(permission,ctx);
  let prompts=0;
  const handle={ queryPermission:async()=> 'denied', requestPermission:async()=>{prompts++;return 'granted';} };
  assert.equal(await ctx.verifyProjectPermission(handle),false);
  assert.equal(prompts,0);
  assert.equal(await ctx.verifyProjectPermission(handle,true),true);
  ctx.boundedProjectFolderRead=async()=>{throw Error('Folder is not responding');};
  await assert.rejects(ctx.verifyProjectPermission(handle,true),/not responding/);
  assert.equal(prompts,1);
});
