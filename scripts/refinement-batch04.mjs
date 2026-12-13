import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const root = resolve(import.meta.dirname, '..');
const names = ['00-hindi-unicode-input.js','01a-editor-foundation-history.js','01b-history-auto-scroll.js','01d-editor-init-chapters.js','01g-trash-drafts-virtualization.js','01h-virtual-editor-pipeline.js','editor-html-bridge-worker.js','editor-processing-worker.js'];
const sources = {}, snapshot = [];
for (const name of names) {
  const path = 'assets/pages/story-novel-project-editor/js/' + name;
  const source = await readFile(resolve(root, path), 'utf8'); sources[name] = source;
  snapshot.push({ path, sha256: createHash('sha256').update(source).digest('hex') });
}
function slice(name, begin, end) {
  const text = sources[name], a = text.indexOf(begin), b = text.indexOf(end, a + begin.length);
  if (a < 0 || b < 0) throw Error('Source boundary changed');
  return text.slice(a, b);
}
const probes = [];
const node = { nodeValue: '\u0958 आगे' }; let caret;
const hindi = vm.createContext({ currentCollapsedTextOffset: () => 1, editorTextNodes: () => [node], editorLogicalText: () => node.nodeValue, setEditorCaretAtTextOffset: (_, value) => { caret = value; } });
vm.runInContext(slice('00-hindi-unicode-input.js', '  function normalizeHindiLogicalText(', '  function handleLogicalBeforeInput('), hindi);
hindi.normalizeEditorHindiTextNodes({});
probes.push({ name: 'NFC normalization caret after precomposed nukta letter', normalizedText: node.nodeValue, actualCaret: caret, expectedPrefixLength: '\u0958'.normalize('NFC').length });
const history = vm.createContext({ activeVirtualEditorDocument: null, performance: { now: () => 0 }, flushPendingEditorHistoryInput: () => true, editorHistoryStack: [{ html: 'old' }, { html: 'new' }], editorHistoryIndex: 1, restoreEditorHistorySnapshot: () => false, persistEditorHistory() {} });
vm.runInContext(slice('01b-history-auto-scroll.js', 'function undoEditorHistory()', 'function isEditorHistoryTextControl('), history);
probes.push({ name: 'undo restore returns false', result: history.undoEditorHistory(), indexAfter: history.editorHistoryIndex });
const messages = [], worker = { location: { search: '' }, postMessage: message => messages.push(message) };
vm.runInNewContext(sources['editor-html-bridge-worker.js'], { self: worker, URLSearchParams });
worker.onmessage({ data: { id: 1, type: 'load-virtual-document', payload: { documentKey: 'fixture', html: '<p>&#99999999;</p>' } } });
probes.push({ name: 'out-of-range HTML numeric entity', ok: messages[0].ok, error: messages[0].error?.message });
worker.onmessage({ data: { id: 2, type: 'load-virtual-document', payload: { documentKey: 'valid', paragraphs: ['हिन्दी', 'second'] } } });
worker.onmessage({ data: { id: 3, type: 'materialize-virtual-document', payload: { documentKey: 'valid' } } });
probes.push({ name: 'valid Hindi worker round trip', ok: messages.at(-1).ok, text: messages.at(-1).result?.text });
await writeFile(resolve(root, 'docs/refinement/BATCH_04_EVIDENCE.json'), JSON.stringify({ generatedAt: new Date().toISOString(), isolation: 'VM fixtures and fake DOM helpers; real browser/IME/files not touched', snapshot, probes }, null, 2) + '\n');
console.log(JSON.stringify(probes));
