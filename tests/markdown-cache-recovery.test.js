const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function extract(path, first, last) {
  const source = readFileSync(require.resolve('../assets/shared/js/' + path), 'utf8');
  const start = source.indexOf(first), end = source.indexOf(last, start + first.length);
  assert(start >= 0 && end > start);
  return source.slice(start, end);
}

for (const retry of ['save', 'reopen']) {
  test('committed Markdown survives acknowledgement failure and retries on ' + retry, async () => {
    const old = { text: 'old', hash: 'old hash' };
    let disk = old, record, writes = 0, fail = true;
    const messages = [], proxy = {}, ref = { handle: {}, baseline: old, markdown: true, queue: Promise.resolve() };
    const context = vm.createContext({
      references: new Map([[proxy, ref]]), pendingSourceWrites: 0,
      root: { showMiniReminder: message => messages.push(message) }, console: { warn() {} },
      io: {
        lock: (_, action) => action(),
        readText: async () => disk,
        saveText: async (_, text) => { writes++; return disk = { text, hash: 'new hash' }; },
        record: async (_, value) => {
          if (value === undefined) return record;
          if (!value.pending && fail) throw Error('IndexedDB acknowledgement failed');
          record = value;
        }
      }
    });
    vm.runInContext(extract('06za-local-file-project.js', '  async function acknowledgeMarkdownSave(', '  const countText='), context);
    await context.writeReference(proxy, '# saved');
    assert.equal(disk.text, '# saved');
    assert.equal(record.pending, true);
    assert.match(messages[0], /file saved.*cleanup is pending/i);
    fail = false;
    if (retry === 'save') await context.writeReference(proxy, '# saved');
    else {
      ref.baseline = null;
      ref.pendingAcknowledgement = null;
      assert.equal(await context.readReference(proxy), '# saved');
    }
    assert.equal(writes, 1);
    assert.equal(record.pending, false);
    assert.equal(record.savedHash, 'new hash');
  });
}

for (const action of ['runResetActiveProjectBrowserCache', 'runResetWordEditingBrowserCache']) {
  test(action + ' reports disk failure, preserves cache keys, and succeeds on retry', async () => {
    const messages = [], removed = [], loaded = [];
    let failed = true, checks = 0, deletes = 0;
    const folder = {};
    const context = vm.createContext({
      window: {
        indexedDB: {},
        LmEditorWorkingCopy: { assertCacheResetSafe: async () => { checks++; } },
        lmAdvancedWordEditing: { loadDictionaryPayload: value => loaded.push(value) }
      },
      projectDirectoryHandle: folder, captureEditorSaveOwner: () => () => true, assertEditorSaveOwner: () => {},
      requestAdvancedSettingsDecision: async () => true,
      notifyAdvancedSettings: (message, tone) => messages.push({ message, tone }),
      localStorage: { length: 1, key: () => 'lm_story_facts', removeItem: key => removed.push(key) },
      deleteAdvancedSettingsIndexedDB: async () => { deletes++; },
      readWordEditingDataFromProject: async (handle, options) => {
        assert.equal(handle, folder);
        assert.equal(options.strict, true);
        if (failed && action.includes('WordEditing')) throw Error('Access denied');
        return { rules: ['fixture'] };
      },
      readDraftsDataFromProject: async () => { if (failed) throw Error('Access denied'); },
      readNamingDataFromProject: async () => {},
      console: { error() {} }
    });
    vm.runInContext(extract('05a-editor-advanced-config.js', 'window.runResetActiveProjectBrowserCache =', 'window.runResetAllStudioBrowserCaches ='), context);
    await context.window[action]();
    assert.deepEqual(messages.map(row => row.tone), ['error']);
    assert.match(messages[0].message, /retry.*Access denied/);
    assert.deepEqual(removed, []);
    assert.deepEqual(loaded, []);
    assert.equal(deletes, 0);
    failed = false;
    await context.window[action]();
    assert.deepEqual(messages.map(row => row.tone), ['error', 'success']);
    assert.equal(loaded.length, 1);
    assert.equal(removed.length, 1);
    if (action.includes('ActiveProject')) assert.equal(checks, 4);
    else assert.equal(deletes, 1);
  });
}

test('global cache reset excludes the databases that hold Markdown recovery and working edits', async () => {
  const context = vm.createContext({
    window: { indexedDB: { databases: async () => [
      { name: 'lekhak-manch-project' }, { name: 'lekhak-sync-working-v1' }, { name: 'lm-naming-cache' }
    ] } }
  });
  vm.runInContext(extract('05a-editor-advanced-config.js', 'function isProtectedStudioDatabase(', 'window.runResetActiveProjectBrowserCache ='), context);
  assert.deepEqual(Array.from(await context.studioIndexedDBNames()), ['lm-advanced-word-editing', 'lm-naming-cache']);
  await assert.rejects(context.deleteAdvancedSettingsIndexedDB('lekhak-manch-project'), /recovery data/);
});
