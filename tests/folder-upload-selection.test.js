'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../assets/shared/js/06p-database-panel.js'), 'utf8');

test('Home restores the signed-in account regardless of the local project storage choice', async () => {
  let local=true, resumed=0, restored=0, rendered=0;
  const body=source.match(/async restoreHomeCloud\(\)\{([\s\S]*?)\n    \},/)[1];
  const ctx=vm.createContext({homeConnection:null,root:{hasLocalProjectSessionChoice:()=>local,
    LmDatabaseProfiles:{currentSession:async()=>{resumed++;return {};}}},
    restoreCloudFolder:async()=>{restored++;},updateHomeStorage:()=>{rendered++;}});
  vm.runInContext('async function restore(){'+body+'}',ctx);
  await ctx.restore();
  assert.equal(resumed,1);assert.equal(restored,1);assert.equal(rendered,2);
  local=false;await ctx.restore();
  assert.equal(resumed,2);assert.equal(restored,2);assert.equal(rendered,4);
});
test('all projects start selected; upload label follows selection and Continue ignores it', async () => {
  const elements = []; let continued;
  const context = vm.createContext({
    candidates: [{ category: 'Stories', child: { name: 'One' } }, { category: 'Novels', child: { name: 'Two' } }],
    element(tag, text, attributes = {}) {
      const node = { tag, textContent: text, attributes, checked: false, append() {}, addEventListener(type, callback) { this[type] = callback; } };
      elements.push(node); return node;
    },
    projectChoices: { append() {} }, connection: {}, handle: {},
    action: async fn => fn(), continueWithoutFolderSync: async handle => { continued = handle; },
    dialog: { close() {} }, renderHomeRecentProjectsPanel: async () => {}
  });
  const start = source.indexOf('          const selectedConnection=connection;');
  const end = source.indexOf('          upload.onclick=', start);
  vm.runInContext(source.slice(start, end) + '\nupdateCount();globalThis.uploadControls={choices,upload,continueLocal};', context);
  const { choices, upload, continueLocal } = context.uploadControls;
  assert.ok(choices.every(item => item.checkbox.checked));
  assert.equal(upload.textContent, 'Upload All');
  choices[0].checkbox.checked = false; choices[0].checkbox.change();
  assert.equal(upload.textContent, 'Upload Selected Projects'); assert.equal(upload.disabled, false);
  choices[1].checkbox.checked = false; choices[1].checkbox.change();
  assert.equal(upload.disabled, true); assert.equal(continueLocal.disabled, undefined);
  continueLocal.onclick(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(continued, context.handle);
  assert.equal(elements.some(node => /^(De)?select All$/i.test(node.textContent)), false);
});
test('without sync drains running work, stops sync, remembers local mode and only opens local storage', async () => {
  const events = []; const preferences = new Map(); const account = { profile: { id: 'user' } };
  const context = vm.createContext({
    homeConnection: account, folderKey: profile => profile.id,
    folderSessions: new Map([['one', { task: Promise.resolve().then(() => events.push('settled')) }]]),
    stopFolderSync() { events.push('stop'); },
    localStorage: { setItem(key, value) { preferences.set(key, value); }, getItem: key => preferences.get(key),removeItem:key=>preferences.delete(key) },
    loadWorkspaceFolder: async () => events.push('load'),
    saveStoredDirectoryHandle: async () => events.push('remember'), updateHomeStorage: () => events.push('render')
  });
  const start = source.indexOf('  let homeSynced=false;');
  vm.runInContext(source.slice(start, source.indexOf('  function updateHomeStorage()', start)), context);
  await context.continueWithoutFolderSync({}, account);
  assert.ok(events.indexOf('stop') < events.indexOf('load'));
  assert.ok(events.indexOf('settled') < events.indexOf('load'));
  assert.equal(context.homeLocalOnly(), true);
  await assert.rejects(context.continueWithoutFolderSync({}, { profile: {} }), /account changed/);
});
