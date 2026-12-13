const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const source = readFileSync(require.resolve('../assets/shared/js/06a-project-storage-foundation.js'), 'utf8');
const metadata = 'Story_Drafts.json';
const body = 'Drafts/first.txt';
const draft = { id: 'first', contentPath: body };
const failure = name => Object.assign(Error(name), { name });

function fixture(bytes, { lookupError, readError } = {}) {
  const disk = new Map([[body, 'पहला draft\r\n']]);
  if (bytes !== undefined) disk.set(metadata, bytes);
  const writes = [], cacheWrites = [];
  const context = vm.createContext({
    projectDirectoryHandle: {}, chapterDrafts: [{ id: 'stale' }],
    PROJECT_DRAFTS_FILE: metadata, DRAFTS_STORAGE_KEY: 'drafts', window: {},
    localStorage: { setItem: (...entry) => cacheWrites.push(entry) },
    normalizeDrafts: value => value,
    draftsForStorage: () => context.chapterDrafts,
    async getProjectFileHandle(path, { create } = {}) {
      if (!create && lookupError) throw lookupError;
      if (!create && !disk.has(path)) throw failure('NotFoundError');
      return path;
    },
    async readFileText(path) {
      if (readError) throw readError;
      return disk.get(path);
    },
    async writeFileText(path, content) {
      writes.push(path);
      disk.set(path, content);
    }
  });
  const start = source.indexOf('async function readDraftsDataFromProject(');
  const end = source.indexOf('async function readTrashDraftsDataFromProject(', start);
  assert(start >= 0 && end > start);
  vm.runInContext(source.slice(start, end), context);
  return { context, disk, writes, cacheWrites };
}

const valid = JSON.stringify({ drafts: [draft] });
for (const [label, bytes, errors] of [
  ['corrupt JSON', '{broken', {}],
  ['invalid payload', '{"drafts":{}}', {}],
  ['permission denied during lookup', valid, { lookupError: failure('NotAllowedError') }],
  ['permission denied during read', valid, { readError: failure('NotAllowedError') }],
  ['transient read failure', valid, { readError: failure('NotReadableError') }],
  ['NotFound after successful lookup', valid, { readError: failure('NotFoundError') }]
]) {
  test(label + ' keeps metadata, draft TXT and memory untouched', async () => {
    const f = fixture(bytes, errors);
    await assert.rejects(f.context.readDraftsDataFromProject());
    assert.equal(f.disk.get(metadata), bytes);
    assert.equal(f.disk.get(body), 'पहला draft\r\n');
    assert.deepEqual(f.writes, []);
    assert.deepEqual(f.cacheWrites, []);
    assert.equal(f.context.chapterDrafts[0].id, 'stale');
  });
}

test('missing metadata initializes empty without copying stale drafts or touching TXT', async () => {
  const f = fixture();
  await f.context.readDraftsDataFromProject();
  assert.deepEqual(JSON.parse(f.disk.get(metadata)), { drafts: [] });
  assert.deepEqual(f.writes, [metadata]);
  assert.equal(f.disk.get(body), 'पहला draft\r\n');
});

test('both valid metadata formats load without writes', async () => {
  for (const bytes of [valid, JSON.stringify([draft]), '{"drafts":[]}']) {
    const f = fixture(bytes);
    await f.context.readDraftsDataFromProject();
    assert.deepEqual(JSON.parse(f.cacheWrites[0][1]), bytes.includes('first') ? [draft] : []);
    assert.deepEqual(f.writes, []);
  }
});
