import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = name => readFile(new URL('../assets/pages/story-novel-project-editor/js/' + name, import.meta.url), 'utf8');
function extract(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert(a >= 0 && b > a);
  return source.slice(a, b);
}
const worker = { postMessage: value => messages.push(value) }, messages = [];
vm.runInNewContext(await read('editor-processing-worker.js'), { self: worker, URLSearchParams });
worker.onmessage({ data: { id: 1, payload: { html: '<p>&#99999999;</p>' } } });
worker.onmessage({ data: { id: 2, payload: { plainTextMode: true, rawText: 'रामः', names: [{ id: 'ram', name: 'राम' }] } } });
assert.equal(messages[0].ok, false);
assert.equal(messages[1].result.nameMatches[0].count, 1);

let finish, restored;
const selection = vm.createContext({
  activeVirtualEditorDocument: { key: 'A' },
  document: { getElementById: () => ({}) },
  virtualEditorSelectionExpansionPromise: null,
  isExpandingVirtualEditorSelection: false,
  temporarilyMaterializeVirtualEditor: () => new Promise(resolve => { finish = resolve; }),
  restoreVirtualEditorGlobalSelection: () => { restored = selection.activeVirtualEditorDocument.key; }
});
vm.runInContext(extract(await read('01g-trash-drafts-virtualization.js'), 'function expandVirtualEditorForSelection(', 'function waitForVirtualEditorFullDOM('), selection);
const pending = selection.expandVirtualEditorForSelection({ start: { paragraph: 0 } });
selection.activeVirtualEditorDocument = { key: 'B' };
finish(true);
await pending;
assert.equal(restored, 'B');

let cancelled = 0;
const scroll = vm.createContext({
  editorAutoScrollAnimationFrame: 42,
  cancelAnimationFrame: () => { cancelled++; }
});
vm.runInContext(extract(await read('01b-history-auto-scroll.js'), 'function setEditorAutoScrollTop(', 'function markEditorCaretAutoScroll('), scroll);
assert.equal(scroll.setEditorAutoScrollTop({ scrollTop: 50, scrollHeight: 200, clientHeight: 100 }, 50), false);
assert.equal(cancelled, 0);
console.log('4 assertions groups verified: worker entity, Hindi boundary, stale selection continuation, scroll no-op.');
