'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../assets/shared/js/06p-database-panel.js'), 'utf8');
const start = source.indexOf('    async disconnectLibraryLink(');
const code = 'async function disconnectLibraryLink' + source.slice(start + '    async disconnectLibraryLink'.length, source.indexOf('    async withFolderSyncPaused(', start)).trim().replace(/,$/, '');
test('explicit local unlink works for a previous account without deleting story data or another folder session', async () => {
  const raw = JSON.stringify({ account: ['old-server', 'old-writer'], projectId: 'shared-id' });
  const removed = []; const events = []; const preferences = new Map();
  const oldKey = 'lekhak-linked-folder:["old-server","old-writer"]:projects';
  preferences.set(oldKey, JSON.stringify(['selected-folder', 'other-copy']));
  const handle = { async isSameEntry(other) { return this === other; }, async getDirectoryHandle(name) {
    assert.equal(name, '.lekhak-sync');
    return { async getFileHandle() { return { async getFile() { return { text: async () => raw }; } }; },
      async removeEntry(name) { removed.push(name); } };
  } };
  const other = { async isSameEntry(entry) { return this === entry; } };
  const selected = { id: 'selected-folder', handle, task: Promise.resolve().then(() => events.push('saved')), retryAt: 7 };
  const untouched = { id: 'other-copy', handle: other, retryAt: 9 };
  const sessions = new Map([[selected.id, selected], [untouched.id, untouched]]);
  const context = vm.createContext({ folderSessions: sessions, folderSession: selected,
    deleteStoredDirectoryHandle:async id=>events.push('removed '+id),
    readStoredDirectoryHandle: async id => id === selected.id ? handle : other,
    localStorage: { getItem: key => preferences.get(key), setItem: (key, value) => preferences.set(key, value) } });
  vm.runInContext(code, context);
  await context.disconnectLibraryLink(handle, raw);
  assert.deepEqual(removed, ['folder-link.json']);
  assert.deepEqual(events, ['saved','removed selected-folder']);
  assert.equal(sessions.has(untouched.id), true); assert.equal(untouched.retryAt, 9);
  assert.equal(sessions.has(selected.id), false);
  assert.deepEqual(JSON.parse(preferences.get(oldKey)), ['other-copy']);
  await assert.rejects(context.disconnectLibraryLink(handle, raw + ' '), /link changed/i);
  assert.equal(removed.length, 1);
});
