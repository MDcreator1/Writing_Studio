import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = (page, name) => readFile(new URL('../assets/pages/' + page + '/js/' + name, import.meta.url), 'utf8');
const editor = 'story-novel-project-editor';
const files = new Map([['Story_Facts.json', '{broken'], ['manifest', '{"facts":[{"keyword":"old"}]}']]);
const context = vm.createContext({
  window: {}, storyFacts: [], console: { warn() {} }, projectDirectoryHandle: {}, PROJECT_MANIFEST_FILE: 'manifest',
  FACTS_STORAGE_KEY: 'facts', localStorage: { setItem() {} }, normalizeStoryFacts: value => value || [],
  getProjectFileHandle: async path => path, readFileText: async path => files.get(path),
  writeFileText: async (path, value) => files.set(path, value)
});
vm.runInContext(await read(editor, '00c-facts-panel-data.js'), context);
await context.window.LmFactsPanelData.ensureLegacyMigration();
assert.equal(JSON.parse(files.get('Story_Facts.json')).facts[0].keyword, 'old');
await context.window.LmFactsPanelData.writeProjectData([]);
await context.window.LmFactsPanelData.ensureLegacyMigration();
assert.deepEqual(JSON.parse(files.get('Story_Facts.json')).facts, []);

const transfer = await read(editor, '03f-naming-portable-transfer.js');
const boundary = transfer.indexOf('function namingPortableCategoryTitle(');
assert(boundary > 0);
const aliases = vm.runInNewContext(transfer.slice(0, boundary) + "\nnamingPortableAliases(['क़ाम'], 'क़ाम')");
assert.equal(aliases.length, 1);

const repair = vm.createContext({ window: {}, projectDirectoryHandle: {}, chapters: [{ id: 1, contentPath: 'chapter.txt' }] });
vm.runInContext(await read(editor, '03aa-naming-deep-scan-source.js'), repair);
const entry = { source: { documentType: 'draft' } };
const result = await repair.window.LmNamingDeepScanSource.repairDraftSourcesSeenInChapters({
  entries: [entry], sourceIndex: { chapterTexts: [''], readErrors: [{ documentType: 'chapter' }] }
});
assert.equal(result.incomplete, true);
assert.equal(entry.source.documentType, 'draft');
console.log('4 isolated scenarios verified.');
