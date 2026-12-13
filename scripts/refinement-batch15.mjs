import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = path => readFile(new URL('../assets/' + path, import.meta.url), 'utf8');
const panel = { dataset: {}, scrollTo() {} };
const window = {};
vm.runInNewContext(await read('pages/home/js/overview/00-home-overview-utils.js'), {
  window, document: { getElementById: () => panel, querySelectorAll: () => [] }
});
window.registerHomeOverview('story', () => 'Story fixture');
assert.equal(window.selectHomeOverview('unknown'), true);
assert.equal(panel.innerHTML, 'Story fixture');
assert.equal(panel.dataset.homeOverview, 'unknown');

const source = await read('pages/news-article-editor/js/00-news-editor.js');
const start = source.indexOf('  async function saveNewsArticle(');
const end = source.indexOf('  async function selectNewsWorkspaceFolder(', start);
assert(start >= 0 && end > start);
const statuses = [];
const news = vm.createContext({
  databaseNewsUnavailable: false,
  newsDeskState: { isSaving: false },
  newsSaveAgain: false,
  newsDatabase: null,
  captureCurrentArticle() {},
  writeLocalNewsState() {},
  writeWorkspaceNewsState: async () => { throw new Error('Fixture folder write failure'); },
  setSaveState: (...args) => statuses.push(args),
  updateNewsStats() {},
  console: { warn() {} }
});
vm.runInContext(source.slice(start, end), news);
await news.saveNewsArticle();
assert.deepEqual(statuses, [['error', 'Saved on device • cloud sync pending']]);
console.log('2 isolated scenarios verified.');
