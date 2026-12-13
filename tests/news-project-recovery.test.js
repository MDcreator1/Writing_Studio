const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function extract(path, first, last) {
  const source = readFileSync(require.resolve('../' + path), 'utf8');
  const start = source.indexOf(first), end = source.indexOf(last, start + first.length);
  assert(start >= 0 && end > start);
  return source.slice(start, end);
}
const missing = () => Object.assign(Error('Missing'), { name: 'NotFoundError' });

test('News folder write failure reports browser save and retries without cloud status', async () => {
  const folder = {}, handle = {}, messages = [];
  let bytes, browserCopy, fail = true;
  const state = { articles: [{ id: 'article', title: 'New headline' }] };
  const context = vm.createContext({
    projectDirectoryHandle: folder, workspaceDirectoryHandle: null,
    hasActiveNewsProjectDirectory: () => true, serializedState: () => state,
    newsWorkspaceFileHandle: async ({ create }) => {
      if (bytes === undefined && !create) throw missing();
      if (bytes === undefined) bytes = '';
      return handle;
    },
    newsFileText: async () => bytes,
    writeNewsFileText: async (_, payload) => { if (fail) throw Error('Disk write failed'); bytes = payload; },
    newsDeskState: { isSaving: false }, databaseNewsUnavailable: false, newsDatabase: null, newsSaveAgain: false,
    captureCurrentArticle() {}, writeLocalNewsState: () => { browserCopy = JSON.stringify(state); },
    setSaveState: (status, label) => messages.push([status, label]),
    newsSaveTargetLabel: () => 'Saved to project', renderArticleList() {}, syncNewsToolbarSummary() {},
    renderMetaStrip() {}, updateNewsStats() {}, console: { warn() {} }
  });
  const path = 'assets/pages/news-article-editor/js/00-news-editor.js';
  vm.runInContext(extract(path, '  async function readWorkspaceNewsState(', '  async function syncDatabaseNews(') +
    extract(path, '  async function saveNewsArticle(', '  async function selectNewsWorkspaceFolder('), context);
  await context.saveNewsArticle();
  assert.equal(browserCopy, JSON.stringify(state));
  assert.deepEqual(messages[0], ['error', 'Saved in browser • folder save failed. Retry Save.']);
  fail = false;
  await context.saveNewsArticle();
  assert.equal(JSON.parse(bytes).articles[0].title, 'New headline');
  assert.deepEqual(messages[1], ['saved', 'Saved to project']);
  bytes = '{corrupt';
  await assert.rejects(context.readWorkspaceNewsState());
  await context.saveNewsArticle();
  assert.equal(bytes, '{corrupt');
  assert.equal(messages[2][0], 'error');
});

for (const type of ['novel', 'news']) {
  test(type + ' creation retries the same folder and keeps external edits intact', async () => {
    const files = new Map(), writes = [];
    let created = 0, fail = true;
    const first = type === 'news' ? 'NewsDesk_Articles.json' : 'Drafts/draft.txt';
    const manifest = 'Chapters_info.json';
    function directory(prefix) {
      return {
        async getDirectoryHandle(name) { return directory(prefix + name + '/'); },
        async getFileHandle(name, { create } = {}) {
          const path = prefix + name;
          if (!files.has(path)) {
            if (!create) throw missing();
            files.set(path, '');
          }
          return path;
        }
      };
    }
    const folder = directory('');
    const context = vm.createContext({
      workspaceDirectoryHandle: {}, uniqueNameKey: value => value, sanitizeStoryFolderName: value => value,
      createUniqueStoryDirectory: async () => { created++; return folder; },
      readFileText: async path => files.get(path),
      writeFileText: async (path, value) => {
        if (path === manifest && fail) throw Error('Permission denied');
        files.set(path, value);
        writes.push(path);
      }
    });
    vm.runInContext(extract('assets/shared/js/06a-project-storage-foundation.js',
      'const pendingLocalProjectCreations', 'async function activateNewsProjectHandle('), context);
    const build = () => ({ files: [[first, 'Original seed'], [manifest, 'Manifest seed']] });
    const run = () => context.prepareLocalProjectCreation('New project', type, build);
    await assert.rejects(run(), /incomplete.*Retry Create/);
    assert.equal(created, 1);
    assert.equal(files.get(manifest), '');
    files.set(first, 'External change');
    await assert.rejects(run(), /Seed file changed and was kept/);
    assert.equal(files.get(first), 'External change');
    files.set(first, 'Original seed');
    fail = false;
    const result = await run();
    assert.equal(result.handle, folder);
    assert.equal(created, 1);
    assert.deepEqual(writes, [first, manifest]);
    assert.equal(files.get(manifest), 'Manifest seed');
    result.complete();
    assert.equal(context.pendingLocalProjectCreation('New project', type), undefined);
  });
}
