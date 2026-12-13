const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

function harness() {
  const nodes = new Map();
  const element = () => ({
    textContent: '', disabled: false, listeners: {},
    setAttribute() {}, removeAttribute(name) { delete this[name]; },
    addEventListener(name, callback) { this.listeners[name] = callback; },
    focus() {}, close() { this.open = false; }, remove() { this.removed = true; },
    showModal() { this.open = true; this.modal = true; },
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector, element());
      return nodes.get(selector);
    }
  });
  const dialog = element();
  const project = {};
  const context = {
    window: { addEventListener() {}, removeEventListener() {} },
    document: { activeElement: null, visibilityState: 'hidden',
      createElement(tag) { assert.equal(tag, 'dialog'); return dialog; },
      body: { appendChild() {} } },
    projectDirectoryHandle: project, setTimeout, Date
  };
  let source = readFileSync('assets/pages/story-novel-project-editor/js/05b-text-import-progress.js', 'utf8');
  source = source.replace('window.LmTextImportProgress = Object.freeze({ apply,',
    'window.LmTextImportProgress = Object.freeze({ openProgress, apply,');
  runInNewContext(source, context);
  return { context, dialog, nodes, operation: context.window.LmTextImportProgress.openProgress('chapters', 2, true) };
}

test('advanced promotion opens a modal and keeps cancellation active until commit', async () => {
  const { operation, dialog, nodes } = harness();
  assert.equal(dialog.modal, true);
  await operation.checkpoint();
  operation.update('Writing chapter', 50, 1);
  assert.equal(nodes.get('.text-import-progress-count span').textContent, '1 of 2 chapters promoted');
  nodes.get('button').listeners.click();
  assert.equal(operation.rollingBack, true);
  await assert.rejects(operation.checkpoint(), { name: 'AbortError' });
  operation.close();
  assert.equal(dialog.removed, true);
});

test('project changes are checked even between throttled yields; committed work cannot be cancelled', async () => {
  const { operation, context, nodes } = harness();
  await operation.checkpoint();
  context.projectDirectoryHandle = {};
  await assert.rejects(operation.checkpoint(), /Project changed/);
  operation.commit();
  nodes.get('button').listeners.click();
  assert.equal(operation.cancelled, false);
  assert.equal(nodes.get('button').disabled, true);
  operation.close();
});
