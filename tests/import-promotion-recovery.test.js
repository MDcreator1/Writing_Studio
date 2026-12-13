const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const source = readFileSync(require.resolve('../assets/shared/js/06aa-naming-file-safety.js'), 'utf8');
const importJournal = 'Text_Import.transaction.json';
const promotionJournal = 'Story_Naming.promotion.json';
const body = 'Drafts/new.txt';
const original = 'Drafts/old.txt';
const metadata = 'Story_Drafts.json';
const files = [{ path: body, text: 'New text', mustBeNew: true }, { path: metadata, text: 'new index' }];

function fixture(inject = () => {}) {
  const disk = new Map([[metadata, 'old index'], [original, 'Old text']]);
  const missing = () => Object.assign(Error('Missing'), { name: 'NotFoundError' });
  function directory(prefix = '') {
    return {
      async getDirectoryHandle(name) { return directory(prefix + name + '/'); },
      async getFileHandle(name, { create } = {}) {
        const path = prefix + name;
        if (!disk.has(path)) {
          if (!create) throw missing();
          disk.set(path, '');
        }
        return {
          async getFile() { return { text: async () => disk.get(path) }; },
          async createWritable() {
            let next;
            return {
              async write(text) { inject('write', path, text); next = text; },
              async close() { disk.set(path, next); inject('close', path, next); },
              async abort() {}
            };
          }
        };
      },
      async removeEntry(name) {
        const path = prefix + name;
        inject('remove', path);
        if (!disk.delete(path)) throw missing();
      }
    };
  }
  const project = directory();
  const context = vm.createContext({
    window: {}, console: { warn() {} }, projectDirectoryHandle: project,
    PROJECT_NAMING_FILE: 'Story_Naming.json', PROJECT_DRAFTS_FILE: metadata, PROJECT_MANIFEST_FILE: 'Chapters_info.json',
    async writeDraftsDataToProject() { inject('write', metadata, 'new index'); disk.set(metadata, 'new index'); },
    async writeProjectManifest() {}, async writeCurrentProject() { return true; }
  });
  const boundary = source.indexOf('  function writeCurrentProject(');
  assert(boundary > 0);
  vm.runInContext(source.slice(0, boundary) +
    'window.api = { commitTextImport, commitPromotion, recoverPromotion }; })();', context);
  return { disk, project, context, api: context.window.api,
    promote: () => context.window.api.commitPromotion(project, { promotionId: 'fixture', documents: [files[0]], removePaths: [original] }) };
}

for (const mode of ['import', 'promotion']) {
  const journal = mode === 'import' ? importJournal : promotionJournal;
  for (const phase of ['prepare', 'body', 'metadata', 'marker']) {
    test(mode + ' failure at ' + phase + ' restores original and permits a clean retry', async () => {
      let failed = false;
      const f = fixture((action, path, text) => {
        const matches = phase === 'prepare' ? action === 'write' && path === journal :
          phase === 'body' ? action === 'write' && path === body :
          phase === 'metadata' ? action === 'write' && path === metadata :
          action === 'close' && path === journal && JSON.parse(text).phase === 'committed';
        if (matches && !failed) { failed = true; throw Error('Injected failure'); }
      });
      const run = () => mode === 'import' ? f.api.commitTextImport(f.project, { files }) : f.promote();
      await assert.rejects(run(), /Injected failure/);
      assert.equal(f.disk.get(metadata), 'old index');
      assert.equal(f.disk.get(original), 'Old text');
      assert.equal(f.disk.has(body), false);
      assert.equal(f.disk.has(journal), false);
      assert.equal((await run()).committed, true);
      assert.equal(f.disk.get(body), 'New text');
      assert.equal(f.disk.get(metadata), 'new index');
    });
  }
  test(mode + ' cleanup failure reports committed and reopen retries cleanup', async () => {
    let fail = true;
    const f = fixture((action, path) => {
      if (action === 'remove' && path === (mode === 'import' ? journal : original) && fail) throw Error('Cleanup failed');
    });
    const result = await (mode === 'import' ? f.api.commitTextImport(f.project, { files }) : f.promote());
    assert.equal(result.cleanupPending, true);
    assert.equal(JSON.parse(f.disk.get(journal)).phase, 'committed');
    fail = false;
    await f.api.recoverPromotion(f.project);
    assert.equal(f.disk.has(journal), false);
    assert.equal(f.disk.get(body), 'New text');
    assert.equal(f.disk.has(original), mode === 'import');
  });
}

test('ownership change after body write rolls back only the touched import file', async () => {
  let current = true;
  const f = fixture((action, path) => { if (action === 'close' && path === body) current = false; });
  await assert.rejects(f.api.commitTextImport(f.project, {
    files, checkpoint() { if (!current) throw Error('Owner changed'); }
  }), /Owner changed/);
  assert.equal(f.disk.has(body), false);
  assert.equal(f.disk.get(metadata), 'old index');
});

test('incomplete rollback exposes retry without recommitting', async () => {
  let fail = true;
  const f = fixture((action, path) => {
    if (fail && ((action === 'write' && path === metadata) || (action === 'remove' && path === body))) throw Error('I/O failure');
  });
  let retry;
  await assert.rejects(f.api.commitTextImport(f.project, { files }), error => {
    retry = error.retryRollback;
    return error.rollbackIncomplete && typeof retry === 'function';
  });
  fail = false;
  await retry();
  assert.equal(f.disk.has(body), false);
  assert.equal(f.disk.has(importJournal), false);
  assert.equal(f.disk.get(metadata), 'old index');
});

test('failed promotion journal initialization and cleanup can retry in the same page', async () => {
  let fail = true;
  const f = fixture((action, path) => {
    if (fail && path === promotionJournal && ['write', 'remove'].includes(action)) throw Error('Journal unavailable');
  });
  await assert.rejects(f.promote(), error => error.rollbackIncomplete);
  assert.equal(f.disk.get(promotionJournal), '');
  assert.equal(f.disk.get(metadata), 'old index');
  assert.equal(f.disk.has(body), false);
  fail = false;
  assert.equal((await f.promote()).committed, true);
  assert.equal(f.disk.has(promotionJournal), false);
});

test('raw import committed marker wins over a late owner change', async () => {
  let current = true;
  const f = fixture((action, path, text) => {
    if (action === 'close' && path === importJournal && JSON.parse(text).phase === 'committed') current = false;
  });
  const result = await f.api.commitTextImport(f.project, {
    files, rollbackOnLateCancel: false,
    checkpoint() { if (!current) throw Error('Owner changed'); }
  });
  assert.equal(result.committed, true);
  assert.equal(f.disk.get(body), 'New text');
  assert.equal(f.disk.get(metadata), 'new index');
});
test('promotion commits before refreshing derived caches and a cache failure cannot roll it back',async()=>{
 const f=fixture();
 f.context.writeDraftsDataToProject=async options=>{
   assert.equal(options.skipSnapshotSync,true);f.disk.set(metadata,'new index');
 };
 f.context.writeProjectManifest=async(_,options)=>{
   assert.equal(options.skipSnapshotSync,true);assert.equal(options.skipDerivedData,true);
 };
 f.context.window.LmInitialRendering={syncLeftPanelData:async()=>{
   assert.equal(JSON.parse(f.disk.get(promotionJournal)).phase,'committed');
   throw Error('Snapshot unavailable');
 }};
 assert.equal((await f.promote()).committed,true);
 assert.equal(f.disk.get(body),'New text');assert.equal(f.disk.get(metadata),'new index');
 assert.equal(f.disk.has(original),false);assert.equal(f.disk.has(promotionJournal),false);
});
