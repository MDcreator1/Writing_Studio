import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = name => readFile(new URL('../assets/shared/js/' + name, import.meta.url), 'utf8');
const source = await read('05a-editor-advanced-config.js');
const start = source.indexOf('window.runResetActiveProjectBrowserCache =');
const end = source.indexOf('window.runResetWordEditingBrowserCache =', start);
assert(start >= 0 && end > start);
const messages = [];
let failRead;
const reset = vm.createContext({
  window: {}, localStorage: { length: 0 },
  requestAdvancedSettingsDecision: async () => true,
  notifyAdvancedSettings: (...message) => messages.push(message),
  readDraftsDataFromProject: () => new Promise((_, reject) => { failRead = reject; })
});
vm.runInContext(source.slice(start, end), reset);
await reset.window.runResetActiveProjectBrowserCache();
assert.equal(messages[0][1], 'success');
failRead(new Error('Fixture disk read failed'));
await Promise.resolve();
assert.equal(messages.length, 1);

let resolveRead;
const original = { autoScroll: { speed: 1 } };
const replacement = { autoScroll: { speed: 2 } };
const data = vm.createContext({
  window: { LmLocalFolderAdapter: { create: () => ({
    readJson: () => new Promise(resolve => { resolveRead = resolve; })
  }) } },
  projectManifest: original
});
vm.runInContext(await read('06t-project-data.js'), data);
const pending = data.window.LmProjectData.loadFolder({});
data.projectManifest = replacement;
resolveRead({ autoScroll: { speed: 3 } });
await pending;
assert.equal(original.autoScroll.speed, 1);
assert.equal(replacement.autoScroll.speed, 3);
console.log('2 isolated scenarios verified.');
