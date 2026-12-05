'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../assets/shared/js/06p-database-panel.js'), 'utf8');

test('Recent storage filters remain hidden for cloud accounts and guests', () => {
  const tabs = { hidden: true };
  const ctx = vm.createContext({
    root:{},
    isHomePage: () => true, workspaceDirectoryHandle: null, homeSynced: false,
    homeConnection: { profile: { name: 'Admin' } },
    document: { getElementById: id => id === 'homeRecentStorageTabs' ? tabs : null }
  });
  vm.runInContext(source.slice(source.indexOf('  function updateHomeStorage(){'), source.indexOf('  async function clearHomeFolder(){')), ctx);
  ctx.updateHomeStorage();
  assert.equal(tabs.hidden, true);
  ctx.homeConnection = null;
  ctx.updateHomeStorage();
  assert.equal(tabs.hidden, true);
});

test('folder restoration failure leaves the cloud account active and updates Home', async () => {
  const start = source.indexOf('    async restoreHomeCloud(){');
  const code = 'async function restoreHomeCloud' + source.slice(start + '    async restoreHomeCloud'.length, source.indexOf('    async disconnectLibraryLink(', start)).trim().replace(/,$/, '');
  const connection = { profile: { userId: 'admin' } };
  const messages = []; let updates = 0;
  const ctx = vm.createContext({
    root: { LmDatabaseProfiles: { currentSession: async () => connection } },
    homeConnection: null, updateHomeStorage: () => updates++,
    restoreCloudFolder: async () => { throw new Error('Permission denied'); },
    setHomeMenuStatus: message => messages.push(message)
  });
  vm.runInContext(code, ctx);
  await ctx.restoreHomeCloud();
  assert.equal(ctx.homeConnection, connection);
  assert.equal(updates, 2);
  assert.match(messages[0], /Permission denied/);
});
