const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const load = path => readFileSync(require.resolve('../' + path), 'utf8');
const storage = load('assets/shared/js/06a-project-storage-foundation.js');
const save = load('assets/shared/js/06b-workspace-restore-autosave.js');
const raw = load('assets/pages/story-novel-project-editor/js/06-text-import.js');
function slice(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert(a >= 0 && b > a);
  return source.slice(a, b);
}
function fixture(pauseAt) {
  let entered, resume;
  const ready = new Promise(resolve => { entered = resolve; });
  const gate = new Promise(resolve => { resume = resolve; });
  const a = { name: 'A' }, b = { name: 'B' }, writes = [], status = [];
  const drafts = [{ id: 'original', contentPath: 'Drafts/original.txt' }];
  const state = { value: 'Imported text' };
  const pause = async point => { if (point === pauseAt) { entered(); await gate; } };
  const ctx = vm.createContext({
    window: { LmEditorWorkingCopy: { stageActive: async () => pause('stage') } },
    projectDirectoryHandle: a, editorDocumentLoadSequence: 1, chapterDrafts: drafts, curDraft: 0,
    textImportState: state, textImportActionsAvailable: () => true, renderTextImportPanel() {},
    closeTextImportPanel: () => status.push('closed'), switchDraft: () => status.push('navigated'),
    normalizeDrafts: v => v, normalizeDraft: v => v, createDefaultDraft: () => ({ id: 'import' }),
    textImportRawDraftTitle: () => 'Imported', textToEditorHTML: v => v,
    nextDraftFilePath: () => 'Drafts/import.txt', textImportWordCount: () => 2,
    saveToStorage() {}, renderChapters() {}, setDraftBoxSaveIndicator: value => status.push(value),
    documentTextWriteIsSafe: () => true, clearExplicitEditorDocumentEdit() {},
    getProjectFileHandle: async path => ({ folder: ctx.projectDirectoryHandle.name, path }),
    writeFileText: async (handle, text) => {
      if (handle.path.endsWith('.txt')) await pause('body');
      writes.push({ ...handle, text });
    },
    readFileText: async handle => writes.findLast(row => row.folder === handle.folder && row.path === handle.path)?.text,
    PROJECT_DRAFTS_FILE: 'Story_Drafts.json', DRAFTS_STORAGE_KEY: 'drafts',
    draftsForStorage: (_, drafts = ctx.chapterDrafts) => drafts, localStorage: { setItem() {} },
    isProjectDataLoading: false, hasActiveStory: () => true, isTrashDraftActive: () => false,
    isDraftActive: () => true, isChapterEditDraftActive: () => false,
    activeEditorDocument: () => ctx.chapterDrafts[ctx.curDraft],
    getCleanEditorText: () => ctx.projectDirectoryHandle.name + ' text',
    scanActiveEditorForNamingUses: () => false, writeNamingDataToProject: async () => {},
    activeSidePanel: 'chapters',
    isAutoSaveEnabled: true, isAutoSaveRunning: false, canEditActiveDocument: () => true,
    getCleanEditorHTML: () => 'new text', activeChapterEditDraft: () => null, lastSavedChapterHTML: 'old',
    setSaveButtonSaved() {}, setSaveStatusDot: value => status.push(value),
    text: () => ({ saving: 'saving', saved: 'saved' }), autoSaveRerunRequested: false,
    autoSaveTimer: null, autoSaveIntervalTimer: null, clearTimeout,
    rememberCurrentChapterSaved() {}, setDefaultSaveStatus() {}
  });
  ctx.window.LmNamingFileSafety = {
    async commitTextImport(project, { files, checkpoint }) {
      const offset = writes.length;
      try {
        for (const file of files) {
          checkpoint();
          await ctx.writeFileText({ folder: project.name, path: file.path }, file.text);
        }
        checkpoint();
        return { committed: true, cleanupPending: false };
      } catch (error) {
        writes.splice(offset);
        throw error;
      }
    }
  };
  for (const code of [
    slice(storage, 'let localProjectSaveGeneration', 'async function getProjectFileHandle('),
    slice(storage, 'async function writeDraftsDataToProject(', 'async function readTrashDraftsDataFromProject('),
    slice(save, 'async function writeDraftToLocalFile(', 'function documentTextWriteIsSafe('),
    slice(save, 'async function writeCurrentDraftToLocalFile(', 'async function writeChapterEditDraftToLocalFile('),
    slice(save, 'function captureEditorSaveOwner(', 'async function commitChapterEditDraftToChapter('),
    slice(raw, 'async function createTextImportDraft(', 'async function runAdvancedTextImport(')
  ]) vm.runInContext(code, ctx);
  return { ctx, ready, resume, writes, status, switchOwner(mode) {
    if (mode.startsWith('document')) {
      ctx.editorDocumentLoadSequence += mode === 'document-A-B-A' ? 2 : 1;
      ctx.chapterDrafts.push({ id: 'second', contentPath: 'Drafts/second.txt' });
      ctx.curDraft = mode === 'document-A-B-A' ? 0 : 1;
      return;
    }
    ctx.setActiveProjectFolder(b);
    if (mode === 'A-B-A') ctx.setActiveProjectFolder(a);
    ctx.chapterDrafts = [{ id: 'reopened', contentPath: 'Drafts/reopened.txt' }];
  } };
}

for (const mode of ['A-B', 'A-B-A', 'document', 'document-A-B-A']) {
  test('autosave after pending stage does not write or mark saved after ' + mode, async () => {
    const f = fixture('stage');
    const operation = f.ctx.runAutoSave();
    await f.ready;
    f.switchOwner(mode);
    f.resume();
    await operation;
    assert.deepEqual(f.writes, []);
    assert.deepEqual(f.status, ['busy']);
    assert.equal(f.ctx.isAutoSaveRunning, false);
  });
  test('raw import after pending body does not write metadata or navigate after ' + mode, async () => {
    const f = fixture('body');
    const operation = f.ctx.runRawTextImport();
    await f.ready;
    f.switchOwner(mode);
    f.resume();
    await operation;
    assert.deepEqual(f.writes, []);
    assert.deepEqual(f.status, ['busy']);
  });
  test('autosave after pending body leaves metadata and status alone after ' + mode, async () => {
    const f = fixture('body');
    const operation = f.ctx.runAutoSave();
    await f.ready;
    f.switchOwner(mode);
    f.resume();
    await operation;
    assert.deepEqual(f.writes, [{ folder: 'A', path: 'Drafts/original.txt', text: 'A text' }]);
    assert.deepEqual(f.status, ['busy']);
  });
}

test('unchanged raw import and autosave write matching body and metadata and show saved', async () => {
  const raw = fixture();
  await raw.ctx.runRawTextImport();
  assert.deepEqual(raw.writes.map(x => [x.folder, x.path]), [['A', 'Drafts/import.txt'], ['A', 'Story_Drafts.json']]);
  assert.deepEqual(raw.status, ['busy', 'saved', 'closed', 'navigated']);
  const save = fixture();
  await save.ctx.runAutoSave();
  assert.deepEqual(save.writes.map(x => [x.folder, x.path]), [['A', 'Drafts/original.txt'], ['A', 'Story_Drafts.json']]);
  assert.deepEqual(save.status, ['busy', 'saved']);
});
