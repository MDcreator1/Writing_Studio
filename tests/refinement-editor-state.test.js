const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createContext, runInContext } = require('node:vm');

const editorJs = 'assets/pages/story-novel-project-editor/js/';

function loadFunctions(file, start, end, globals) {
  const source = readFileSync(join(__dirname, '..', file), 'utf8');
  const from = source.indexOf('function ' + start + '(');
  const to = source.indexOf('\nfunction ', source.indexOf('function ' + end + '('));
  assert.ok(from >= 0 && to > from);
  const context = createContext(globals);
  runInContext(source.slice(from, to), context);
  return context;
}

test('numeric settings default invalid values and retain explicit zero', () => {
  const values = {};
  const context = loadFunctions('assets/shared/js/05a-editor-advanced-config.js',
    'lmEditorAdvancedNumber', 'lmEditorAdvancedNumber', {
      lmEditorStoredNumber: raw => typeof raw === 'number' || (typeof raw === 'string' && raw.trim())
        ? (Number.isFinite(Number(raw)) ? Number(raw) : undefined) : undefined,
      lmEditorAdvancedDefinition: () => ({ min: 0, max: 100, value: 20 }),
      lmEditorAdvancedStored: () => values
    });
  for (const value of [undefined, null, '', '  ', false, [], 'bad']) {
    values.padding = value;
    assert.equal(context.lmEditorAdvancedNumber('padding'), 20);
  }
  for (const value of [0, '0']) {
    values.padding = value;
    assert.equal(context.lmEditorAdvancedNumber('padding'), 0);
  }
  values.padding = '120';
  assert.equal(context.lmEditorAdvancedNumber('padding'), 100);
});

test('malformed project formatting falls back through valid legacy and browser values', () => {
  const context = loadFunctions('assets/shared/js/05a-editor-advanced-config.js',
    'lmEditorStoredNumber', 'lmEditorAdvancedNumber', {
      document: { documentElement: { style: { setProperty() {} } } },
      localStorage: { getItem: () => JSON.stringify({ globalFontSize: 18, globalParagraphGap: '2' }) },
      LM_EDITOR_ADVANCED_SETTINGS_KEY: 'settings',
      projectManifest: { globalTextFormatting: { globalFontSize: ' ', globalParagraphGap: false,
        globalLineSpacing: 'bad', lineHeight: '1.5', reviewModeMargin: 0, paragraphMargin: 12 } },
      LM_EDITOR_ADVANCED_SCHEMA: []
    });
  const stored = context.lmEditorAdvancedStored();
  assert.equal(stored.globalFontSize,18);
  assert.equal(stored.globalParagraphGap,2);
  assert.equal(stored.globalLineSpacing,1.5);
  assert.equal(stored.reviewModeMargin,0);
});

test('failed undo or redo retains the history cursor for a retry', () => {
  let editor = null;
  let persisted = 0;
  const context = loadFunctions(editorJs + '01b-history-auto-scroll.js',
    'restoreEditorHistorySnapshot', 'redoEditorHistory', {
      document: { getElementById: () => editor },
      performance: { now: () => 0 },
      activeVirtualEditorDocument: null,
      virtualEditorHistoryInputSuppressionUntil: 0,
      editorHistoryStack: [{ html: 'before' }, { html: 'after' }],
      editorHistoryIndex: 1,
      flushPendingEditorHistoryInput: () => true,
      persistEditorHistory: () => { persisted++; }
    });
  assert.equal(context.undoEditorHistory(), false);
  assert.equal(context.editorHistoryIndex, 1);
  context.editorHistoryIndex = 0;
  assert.equal(context.redoEditorHistory(), false);
  assert.equal(context.editorHistoryIndex, 0);
  assert.equal(persisted, 0);
  editor = {};
  context.restoreEditorHistorySnapshot = snapshot => Boolean(snapshot);
  assert.equal(context.redoEditorHistory(), true);
  assert.equal(context.undoEditorHistory(), true);
  assert.equal(context.editorHistoryIndex, 0);
  assert.equal(persisted, 2);
});

test('deferred history caret does not restore after switching A to B to A', () => {
  let focus = 0;
  const callbacks = [];
  const noop = () => {};
  const context = loadFunctions(editorJs + '01b-history-auto-scroll.js',
    'restoreEditorHistorySnapshot', 'restoreEditorHistorySnapshot', {
      document: { getElementById: () => ({ focus: () => { focus++; } }) },
      editorDocumentLoadSequence: 1,
      editorHistoryRestoreSequence: 0,
      activeVirtualEditorDocument: null,
      isApplyingEditorHistorySnapshot: false,
      isEditorPlainTextMode: () => false,
      normalizeEditorGapMarkers: noop,
      syncEditorPlaceholderState: noop,
      handleEditorContentInput: noop,
      updateFormattingButtons: noop,
      updateEditorScrollThumb: noop,
      positionEditorAutoScrollDepthMarker: noop,
      restoreEditorHistorySelection: () => true,
      requestAnimationFrame: callback => callbacks.push(callback)
    });
  assert.equal(context.restoreEditorHistorySnapshot({ html: 'A' }, { autoScroll: false }), true);
  assert.equal(focus, 1);
  context.editorDocumentLoadSequence += 2;
  callbacks[0]();
  assert.equal(focus, 1);
});

test('pending virtual selection restores only in its original load', async () => {
  let complete;
  let restores = 0;
  const state = {};
  const context = loadFunctions(editorJs + '01g-trash-drafts-virtualization.js',
    'expandVirtualEditorForSelection', 'expandVirtualEditorForSelection', {
      document: { getElementById: () => ({}) },
      activeVirtualEditorDocument: state,
      editorDocumentLoadSequence: 1,
      virtualEditorSelectionExpansionPromise: null,
      isExpandingVirtualEditorSelection: false,
      temporarilyMaterializeVirtualEditor: () => new Promise(resolve => { complete = resolve; }),
      restoreVirtualEditorGlobalSelection: () => { restores++; }
    });
  const stale = context.expandVirtualEditorForSelection({});
  context.activeVirtualEditorDocument = {};
  context.editorDocumentLoadSequence++;
  complete(true);
  assert.equal(await stale, false);
  assert.equal(restores, 0);
  const current = context.expandVirtualEditorForSelection({});
  complete(true);
  assert.equal(await current, true);
  assert.equal(restores, 1);
});

test('delayed materialization does not touch a reopened document with the same key', async () => {
  let bridgeComplete;
  let materializations = 0;
  const original = { key: 'A', dirty: true };
  const context = loadFunctions(editorJs + '01h-virtual-editor-pipeline.js',
    'temporarilyMaterializeVirtualEditor', 'temporarilyMaterializeVirtualEditor', {
      document: { getElementById: () => ({}) },
      activeVirtualEditorDocument: original,
      editorDocumentLoadSequence: 1,
      virtualEditorPendingPatchBatch: null,
      activeEditorHTMLBridgePromise: new Promise(resolve => { bridgeComplete = resolve; }),
      materializeActiveVirtualEditorDocument: () => { materializations++; },
      applyTemporaryVirtualEditorFullDOM: () => true
    });
  const pending = context.temporarilyMaterializeVirtualEditor('selection');
  context.activeVirtualEditorDocument = { key: 'A', dirty: true };
  context.editorDocumentLoadSequence += 2;
  bridgeComplete();
  assert.equal(await pending, false);
  assert.equal(original.temporaryMaterializationPromise, null);
  assert.equal(materializations, 0);
  assert.equal(await context.temporarilyMaterializeVirtualEditor('selection'), true);
  assert.equal(materializations, 1);
});

test('IME completion skips switched documents and superseded compositions', () => {
  let generation = 1;
  const frames = [];
  const completions = [];
  const handlers = {};
  const context = createContext({
    document: { createTreeWalker: () => ({ nextNode: () => false }) },
    NodeFilter: { SHOW_TEXT: 4 },
    window: { addEventListener() {}, getSelection: () => null },
    requestAnimationFrame: callback => frames.push(callback)
  });
  runInContext(readFileSync(join(__dirname, '..', editorJs, '00-hindi-unicode-input.js'), 'utf8'), context);
  context.window.LmHindiUnicodeEditing.initHindiUnicodeEditing({
    classList: { remove() {} },
    addEventListener: (name, callback) => { handlers[name] = callback; }
  }, {
    documentGeneration: () => generation,
    canEdit: () => true,
    onCompositionComplete: result => completions.push(result)
  });
  handlers.compositionstart();
  generation++;
  handlers.compositionend();
  frames.shift()();
  handlers.compositionstart();
  handlers.compositionend();
  handlers.compositionstart();
  frames.shift()();
  assert.equal(completions.length, 0);
  handlers.compositionend();
  frames.shift()();
  assert.equal(completions.length, 1);
  assert.equal(completions[0].isCurrent(), true);
  generation++;
  assert.equal(completions[0].isCurrent(), false);
});
