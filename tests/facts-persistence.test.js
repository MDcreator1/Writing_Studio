const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const read = path => readFileSync(require.resolve('../' + path), 'utf8');
const servicePath = 'assets/pages/story-novel-project-editor/js/00c-facts-panel-data.js';
const details = read('assets/pages/project-details/js/00c-details-facts-graphs.js');
const normalizers = read('assets/shared/js/04a-state-defaults-normalization.js');
function chunk(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert(a >= 0 && b > a);
  return source.slice(a, b);
}
const dedicated = 'Story_Facts.json';
const manifest = 'Chapters_info.json';
function open(disk, readFailure) {
  const context = vm.createContext({
    window: {}, chapters: [], projectDirectoryHandle: {}, storyFacts: [],
    FACTS_STORAGE_KEY: 'facts', PROJECT_MANIFEST_FILE: manifest,
    localStorage: { setItem() {} }, console: { warn() {} },
    async getProjectFileHandle(path, { create } = {}) {
      if (!disk.has(path) && !create) throw Object.assign(new Error('Missing'), { name: 'NotFoundError' });
      return path;
    },
    async readFileText(path) {
      if (path === dedicated && readFailure) throw readFailure;
      return disk.get(path);
    },
    async writeFileText(path, bytes) { disk.set(path, bytes); }
  });
  vm.runInContext(chunk(normalizers, 'function normalizeStoryFacts(', 'function chapterDisplayTitle('), context);
  vm.runInContext(read(servicePath), context);
  vm.runInContext(chunk(details, 'async function projectDetailsPersistFactPins(', 'function projectDetailsToggleFactPin('), context);
  const load = chunk(details, '  const storedFacts = projectDetailsStoredJson(FACTS_STORAGE_KEY, []);', '  const rawFactById');
  vm.runInContext(`async function reloadDetails(rawManifest) {
    const projectManifest = rawManifest;
    const projectDetailsStoredJson = () => [{ keyword: 'stale browser fact' }];
    ${load}
    return factSource;
  }`, context);
  return context;
}

test('details facts edit, pin and empty list survive fresh Details and editor loads', async () => {
  assert(read('project-details.html').includes(servicePath));
  const legacy = { facts: [{ id: 'legacy', keyword: 'Legacy' }] };
  const disk = new Map([[manifest, JSON.stringify(legacy)]]);
  const first = open(disk);
  assert.equal((await first.reloadDetails(legacy))[0].id, 'legacy');
  first.storyFacts = [{ id: 'fact', keyword: 'Edited', documentType: 'draft', draftKey: 'draft-1' }];
  await first.projectDetailsPersistFacts();
  assert.equal((await open(disk).reloadDetails(legacy))[0].keyword, 'Edited');
  first.storyFacts[0].pinned = true;
  await first.projectDetailsPersistFactPins();
  const pinned = (await open(disk).reloadDetails(legacy))[0];
  assert.equal(pinned.pinned, true);
  assert.equal(pinned.draftKey, 'draft-1');
  first.storyFacts = [];
  await first.projectDetailsPersistFacts();
  assert.equal((await open(disk).reloadDetails(legacy)).length, 0);
  assert.equal((await open(disk).window.LmFactsPanelData.ensureLegacyMigration()).length, 0);
  assert.equal(disk.get(manifest), JSON.stringify(legacy));
});

test('corrupt JSON, invalid payload and denied reads preserve original facts bytes', async () => {
  for (const [bytes, error] of [
    ['{broken', null], ['{"facts":{}}', null],
    ['{"facts":[]}', Object.assign(new Error('Denied'), { name: 'NotAllowedError' })]
  ]) {
    const legacy = { facts: [{ keyword: 'Legacy' }] };
    const disk = new Map([[dedicated, bytes], [manifest, JSON.stringify(legacy)]]);
    const context = open(disk, error);
    assert.equal((await context.reloadDetails(legacy)).length, 0);
    await assert.rejects(context.projectDetailsPersistFacts(), /original file was kept/);
    assert.equal(disk.get(dedicated), bytes);
  }
});
