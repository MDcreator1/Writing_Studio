import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const root = resolve(import.meta.dirname, '..');
const paths = ['04a-state-defaults-normalization.js','04b-editor-document-state.js','05a-editor-advanced-config.js','05aa-advanced-import-promote-settings.js','06a-project-storage-foundation.js','06b-workspace-restore-autosave.js','06f-local-folder-adapter.js','06j-editor-working-copy.js'];
const sources = {};
const snapshot = [];
for (const name of paths) {
  const path = 'assets/shared/js/' + name;
  const source = await readFile(resolve(root, path), 'utf8');
  sources[name] = source;
  snapshot.push({ path, sha256: createHash('sha256').update(source).digest('hex') });
}
function section(name, start, end) {
  const source = sources[name];
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  if (a < 0 || b < 0) throw Error('Source boundary changed');
  return source.slice(a, b);
}
const probes = [];
for (const error of [new SyntaxError('Malformed metadata'), Object.assign(Error('Permission denied'), { name: 'NotAllowedError' })]) {
  let writes = 0;
  const context = vm.createContext({ projectDirectoryHandle: {}, chapterDrafts: [], getProjectFileHandle: async () => { throw error; }, normalizeDrafts: value => value, writeDraftsDataToProject: async () => { writes++; }, localStorage: { setItem() {} }, DRAFTS_STORAGE_KEY: 'fixture', draftsForStorage: () => [] });
  vm.runInContext(section('06a-project-storage-foundation.js', 'async function readDraftsDataFromProject()', 'async function writeDraftsDataToProject('), context);
  await context.readDraftsDataFromProject();
  probes.push({ name: 'draft metadata read error', error: error.name, attemptedMetadataWrites: writes });
}
const advanced = vm.createContext({ localStorage: { getItem: () => '{"fixture":null}' }, LM_EDITOR_ADVANCED_SETTINGS_KEY: 'fixture' });
vm.runInContext(section('05a-editor-advanced-config.js', 'function lmEditorAdvancedStored()', 'document.documentElement.style.setProperty'), advanced);
vm.runInContext(section('05a-editor-advanced-config.js', 'function lmEditorAdvancedDefinition(', 'function lmEditorAdvancedBoolean('), advanced);
advanced.LM_EDITOR_ADVANCED_SCHEMA = [{ key: 'fixture', min: 0, max: 100, value: 20 }];
probes.push({ name: 'numeric setting null with fallback 20', result: advanced.lmEditorAdvancedNumber('fixture', 20) });
const idSource = section('05aa-advanced-import-promote-settings.js', '  function projectIdentity()', '  function conclusionKey(');
const identity = vm.createContext({ global: {}, localStorage: { getItem: () => 'Same title' } });
vm.runInContext(idSource, identity);
probes.push({ name: 'conclusion scope identity for same folder/title in different workspaces', result: identity.projectIdentity(), identityInputs: 'folder/title only; workspace/account ID absent' });
await writeFile(resolve(root, 'docs/refinement/BATCH_02_EVIDENCE.json'), JSON.stringify({ generatedAt: new Date().toISOString(), isolation: 'VM functions with fake storage; no user files, browser DB or server touched', snapshot, probes }, null, 2) + '\n');
console.log(JSON.stringify(probes));
