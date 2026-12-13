'use strict';

let textImportState = null;
const TEXT_IMPORT_ACTION_MINIMUM_WORDS = 250;
const TEXT_IMPORT_DROP_FILE_EXTENSIONS = new Set(['txt', 'text', 'md', 'markdown', 'docx']);
let textImportInternalDragActive = false;
let textImportDropDepth = 0;

function ensureTextImportModal() {
  let modal = document.getElementById('textImportModal');
  if (modal) return modal;
  modal = document.createElement('div');
  modal.id = 'textImportModal';
  modal.className = 'text-import-modal lm-id-textImportModal';
  modal.hidden = true;
  modal.addEventListener('click', event => {
    if (event.target === modal) closeTextImportPanel();
  });
  document.body.appendChild(modal);
  return modal;
}

function textImportWordCount(value = '') {
  return typeof countWordsFromText === 'function'
    ? countWordsFromText(String(value || ''))
    : String(value || '').trim().split(/\s+/).filter(Boolean).length;
}

function textImportActionMinimumWords() {
  const configured = typeof lmEditorAdvancedNumber === 'function'
    ? lmEditorAdvancedNumber('importActionMinimumWords', TEXT_IMPORT_ACTION_MINIMUM_WORDS)
    : TEXT_IMPORT_ACTION_MINIMUM_WORDS;
  return Math.max(1, Math.round(Number(configured) || TEXT_IMPORT_ACTION_MINIMUM_WORDS));
}

function textImportActionsAvailable(value = textImportState?.value) {
  return textImportWordCount(value) >= textImportActionMinimumWords();
}

function textImportDefaultTitle() {
  const fileTitle = String(textImportState?.fileName || '').replace(/\.(?:txt|text|md|docx|doc)$/i, '').trim();
  return fileTitle || `Imported ${text()?.draftPrefix || 'Draft'}`;
}

function textImportDroppedFileIsSupported(file) {
  const fileName = String(file?.name || '').trim();
  const extension = fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : '';
  if (TEXT_IMPORT_DROP_FILE_EXTENSIONS.has(extension)) return true;
  const mime = String(file?.type || '').toLowerCase();
  return !extension && (mime === 'text/plain' || mime === 'text/markdown');
}

function textImportDroppedText(dataTransfer) {
  const plainText = String(dataTransfer?.getData?.('text/plain') || '').replace(/\r\n?/g, '\n').trim();
  if (plainText) return plainText;
  const html = String(dataTransfer?.getData?.('text/html') || '');
  if (!html || typeof DOMParser !== 'function') return '';
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  return String(parsed.body?.innerText || parsed.body?.textContent || '').replace(/\r\n?/g, '\n').trim();
}

function openDroppedTextImportText(value) {
  const droppedText = String(value || '').replace(/\r\n?/g, '\n').trim();
  if (!droppedText) return false;
  textImportState = { mode: 'paste', value: droppedText, fileName: '', error: '', loading: false };
  renderTextImportPanel();
  requestAnimationFrame(() => document.getElementById('textImportPreview')?.focus());
  return true;
}

async function openDroppedTextImportFile(file) {
  if (!textImportDroppedFileIsSupported(file)) {
    if (typeof showMiniReminder === 'function') {
      showMiniReminder('Drop a .txt, .text, .md, .markdown or .docx file.');
    }
    return false;
  }
  textImportState = { mode: 'file', value: '', fileName: file.name || '', error: '', loading: false };
  renderTextImportPanel();
  await handleTextImportFile(file);
  return textImportState?.mode === 'file' && Boolean(textImportState.value.trim());
}

function textImportRawDraftTitle(index, state = textImportState, generatedTitle = '') {
  const fileTitle = state?.mode === 'file'
    ? String(state.fileName || '').replace(/\.(?:txt|text|md|docx|doc)$/i, '').trim()
    : '';
  if (fileTitle) return fileTitle;
  const fallbackTitle = String(generatedTitle || '').trim();
  if (fallbackTitle) return fallbackTitle;
  const draftPrefix = typeof text === 'function' ? (text()?.draftPrefix || 'Draft') : 'Draft';
  return `${draftPrefix} ${Number(index || 0) + 1}`;
}

function renderTextImportPanel() {
  const modal = ensureTextImportModal();
  const state = textImportState || { mode: '', value: '', fileName: '', error: '', loading: false };
  const hasMode = Boolean(state.mode);
  const words = textImportWordCount(state.value);
  const paragraphs = String(state.value || '').split(/\n+/).filter(value => value.trim()).length;
  const minimumWords = textImportActionMinimumWords();
  const actionsAvailable = hasMode && !state.loading && (state.retryRollback || words >= minimumWords);
  const isFileMode = state.mode === 'file';
  modal.innerHTML = `
    <section class="text-import-panel ${hasMode ? 'is-text-entry-view' : 'is-source-choice-view'}" role="dialog" aria-modal="true" aria-labelledby="textImportTitle">
      <header class="text-import-head">
        <div>
          <h2 id="textImportTitle">${hasMode ? (isFileMode ? 'Review imported file' : 'Review imported text') : 'Import your story'}</h2>
        </div>
        <button class="text-import-close" type="button" onclick="closeTextImportPanel()" aria-label="Close">${window.lmIcon('close', 'text-import-close-icon')}</button>
      </header>
      <div class="text-import-body">
        ${hasMode ? `<div class="text-import-workspace">
          <div class="text-import-entry-status ${actionsAvailable ? 'is-ready' : ''}" aria-live="polite">
            <span data-text-import-source-label>${isFileMode && state.fileName ? escapeHtml(state.fileName) : 'Story text'}</span>
            <span data-text-import-metrics>${words} words · ${paragraphs} paragraphs</span>
            <span data-text-import-threshold>${actionsAvailable ? 'Ready to import' : `${minimumWords - words} more words needed`}</span>
          </div>
          <div class="text-import-editor-shell">
            <textarea id="textImportPreview" class="text-import-preview" placeholder="Paste your story here" oninput="updateTextImportPreview(this.value)">${escapeHtml(state.value)}</textarea>
            <div class="text-import-editor-actions" data-text-import-actions ${actionsAvailable ? '' : 'hidden'}>
              <button type="button" onclick="runRawTextImport()">${state.retryRollback ? 'Retry recovery' : 'Raw Import'}</button>
              <button class="is-primary" type="button" onclick="runAdvancedTextImport()" ${state.retryRollback ? 'hidden' : ''}>Advanced Import</button>
            </div>
          </div>
          ${state.error ? `<p class="text-import-error">${escapeHtml(state.error)}</p>` : ''}
        </div>` : `<div class="text-import-options">
          <button class="text-import-option ${state.mode === 'paste' ? 'is-active' : ''}" type="button" onclick="selectTextImportMode('paste')">
            ${lmIcon('paste', 'text-import-option-icon')}
            <strong>Paste text</strong>
            <small>Paste or type content, then review it before importing.</small>
          </button>
          <button class="text-import-option ${state.mode === 'file' ? 'is-active' : ''}" type="button" onclick="selectTextImportMode('file')">
            ${lmIcon('import2', 'text-import-option-icon')}
            <strong>${state.loading ? 'Reading file…' : 'Import file'}</strong>
            <small>Choose a .txt, .md or .docx document from this device.</small>
          </button>
        </div>`}
      </div>
      <input id="textImportFileInput" type="file" accept=".txt,.text,.md,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onchange="handleTextImportFile(this.files?.[0])">
    </section>`;
  modal.hidden = false;
  document.body.classList.add('is-text-import-open');
}

function openTextImportPanel() {
  if (typeof hasActiveStory === 'function' && !hasActiveStory()) return;
  textImportState = { mode: '', value: '', fileName: '', error: '', loading: false };
  renderTextImportPanel();
}

function closeTextImportPanel() {
  const modal = document.getElementById('textImportModal');
  if (modal) modal.hidden = true;
  document.body.classList.remove('is-text-import-open');
  textImportState = null;
}

function selectTextImportMode(mode) {
  if (!textImportState) return;
  if (mode === 'file') {
    document.getElementById('textImportFileInput')?.click();
    return;
  }
  textImportState.mode = 'paste';
  textImportState.error = '';
  renderTextImportPanel();
  requestAnimationFrame(() => document.getElementById('textImportPreview')?.focus());
}

function updateTextImportPreview(value) {
  if (!textImportState) return;
  textImportState.value = String(value || '').replace(/\r\n?/g, '\n');
  textImportState.error = '';
  const workspace = document.querySelector('.text-import-workspace');
  const metrics = workspace?.querySelector('[data-text-import-metrics]');
  const thresholdStatus = workspace?.querySelector('[data-text-import-threshold]');
  const actions = document.querySelector('[data-text-import-actions]');
  const words = textImportWordCount(textImportState.value);
  const minimumWords = textImportActionMinimumWords();
  const actionsAvailable = words >= minimumWords;
  const paragraphs = textImportState.value.split(/\n+/).filter(item => item.trim()).length;
  if (metrics) metrics.textContent = `${words} words · ${paragraphs} paragraphs`;
  if (thresholdStatus) thresholdStatus.textContent = actionsAvailable ? 'Ready to import' : `${minimumWords - words} more words needed`;
  workspace?.querySelector('.text-import-entry-status')?.classList.toggle('is-ready', actionsAvailable);
  if (actions) actions.hidden = !actionsAvailable;
}

const TEXT_IMPORT_DOCX_LIMIT = 32 * 1024 * 1024;

function textImportFindZipEntry(bytes, targetName) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65558); offset -= 1) {
    if (view.getUint32(offset, true) !== 0x06054b50 ||
        offset + 22 + view.getUint16(offset + 20, true) !== bytes.length) continue;
    const invalid = () => new Error('This Word document has an invalid or incomplete ZIP structure.');
    const directoryOffset = view.getUint32(offset + 16, true);
    const directoryEnd = directoryOffset + view.getUint32(offset + 12, true);
    const entryCount = view.getUint16(offset + 10, true);
    if (directoryEnd > offset || view.getUint32(offset + 4, true) !== 0 ||
        entryCount === 65535 || view.getUint16(offset + 8, true) !== entryCount) throw invalid();
    let cursor = directoryOffset;
    for (let index = 0; index < entryCount; index += 1) {
      if (cursor + 46 > directoryEnd || view.getUint32(cursor, true) !== 0x02014b50) throw invalid();
      const method = view.getUint16(cursor + 10, true);
      const compressedSize = view.getUint32(cursor + 20, true);
      const nameLength = view.getUint16(cursor + 28, true);
      const extraLength = view.getUint16(cursor + 30, true);
      const commentLength = view.getUint16(cursor + 32, true);
      const localOffset = view.getUint32(cursor + 42, true);
      const next = cursor + 46 + nameLength + extraLength + commentLength;
      if (next > directoryEnd) throw invalid();
      const name = new TextDecoder().decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
      if (name === targetName) {
        const size = view.getUint32(cursor + 24, true);
        if (size > TEXT_IMPORT_DOCX_LIMIT) throw new Error('This Word document expands beyond the 32 MiB text limit.');
        if (view.getUint16(cursor + 8, true) & 1) throw new Error('Encrypted Word documents cannot be imported.');
        if (localOffset + 30 > directoryOffset || view.getUint32(localOffset, true) !== 0x04034b50 ||
            view.getUint16(localOffset + 8, true) !== method) throw invalid();
        const localNameLength = view.getUint16(localOffset + 26, true);
        const localExtraLength = view.getUint16(localOffset + 28, true);
        const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
        if (dataOffset + compressedSize > directoryOffset || (method === 0 && size !== compressedSize) ||
            new TextDecoder().decode(bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength)) !== name) throw invalid();
        return { method, size, data: bytes.subarray(dataOffset, dataOffset + compressedSize) };
      }
      cursor = next;
    }
    break;
  }
  return null;
}

async function textImportInflateRaw(bytes, expectedSize) {
  if (typeof DecompressionStream !== 'function') throw new Error('This browser cannot open compressed Word files.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const result = new Uint8Array(expectedSize);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > result.length) throw new Error('This Word document exceeds its declared text size.');
      result.set(value, offset);
      offset += value.length;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (offset !== expectedSize) throw new Error('This Word document contains incomplete text.');
  return result;
}

async function textImportReadDocx(file) {
  if (file.size > TEXT_IMPORT_DOCX_LIMIT) throw new Error('Choose a Word document smaller than 32 MiB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const entry = textImportFindZipEntry(bytes, 'word/document.xml');
  if (!entry) throw new Error('This Word document does not contain readable document text.');
  const xmlBytes = entry.method === 0 ? entry.data : entry.method === 8 ? await textImportInflateRaw(entry.data, entry.size) : null;
  if (!xmlBytes) throw new Error('This Word document uses an unsupported compression format.');
  const xml = new DOMParser().parseFromString(new TextDecoder('utf-8').decode(xmlBytes), 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('This Word document contains invalid XML.');
  const paragraphs = Array.from(xml.getElementsByTagNameNS('*', 'p')).map(paragraph => {
    let value = '';
    paragraph.querySelectorAll('*').forEach(node => {
      let owner = node.parentElement;
      while (owner && owner.localName !== 'p') owner = owner.parentElement;
      if (owner !== paragraph) return;
      if (node.localName === 't') value += node.textContent || '';
      else if (node.localName === 'tab') value += '\t';
      else if (node.localName === 'br' || node.localName === 'cr') value += '\n';
    });
    return value.trimEnd();
  });
  return paragraphs.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function handleTextImportFile(file) {
  if (!file || !textImportState) return;
  if (textImportState.loading) return;
  const importState = textImportState;
  const isCurrent = captureEditorSaveOwner();
  importState.loading = true;
  try {
    const extension = String(file.name || '').split('.').pop().toLowerCase();
    if (extension === 'doc') throw new Error('Old .doc files are not supported yet. Save it as .docx or .txt and try again.');
    const importedValue = extension === 'docx' ? await textImportReadDocx(file) : await file.text();
    if (!importedValue.trim()) throw new Error('No readable text was found in this file.');
    if (textImportState !== importState || !isCurrent()) return;
    importState.mode = 'file';
    importState.value = importedValue.replace(/\r\n?/g, '\n');
    importState.fileName = file.name || '';
    importState.error = '';
  } catch (error) {
    if (textImportState !== importState || !isCurrent()) return;
    if (typeof showMiniReminder === 'function') {
      showMiniReminder(error?.message || 'The selected file could not be read.');
    } else {
      console.warn('Text import file rejected:', error);
    }
  } finally {
    importState.loading = false;
    if (textImportState === importState && isCurrent() && importState.mode === 'file') {
      renderTextImportPanel();
      requestAnimationFrame(() => document.getElementById('textImportPreview')?.focus());
    }
  }
}

async function createTextImportDraft(isCurrent = captureEditorSaveOwner()) {
  if (!textImportState?.value.trim()) return -1;
  const assertCurrent = () => assertEditorSaveOwner(isCurrent);
  if (window.LmDatabaseEditor?.active()) {
    const index = chapterDrafts.length;
    const title = textImportRawDraftTitle(index, textImportState, createDefaultDraft(index).title);
    const text = textImportState.value.replace(/\r\n?/g, '\n').trimEnd();
    const id = await window.LmDatabaseEditor.importTextDocuments([{ kind: 'draft', title, text }]);
    assertCurrent();
    return chapterDrafts.findIndex(draft => draft.id === id);
  }
  const project = projectDirectoryHandle;
  const currentDrafts = normalizeDrafts(chapterDrafts);
  const index = currentDrafts.length;
  const sourceText = textImportState.value.replace(/\r\n?/g, '\n').trimEnd();
  const generatedDraft = createDefaultDraft(index);
  const draft = normalizeDraft({
    ...generatedDraft,
    title: textImportRawDraftTitle(index, textImportState, generatedDraft.title),
    content: textToEditorHTML(sourceText),
    contentPath: nextDraftFilePath(),
    _wordCount: textImportWordCount(sourceText),
    wordCount: textImportWordCount(sourceText)
  }, index);
  const nextDrafts = [...currentDrafts, draft];
  setDraftBoxSaveIndicator('busy');
  let commit;
  if (project) {
    try {
      commit = await window.LmNamingFileSafety.commitTextImport(project, {
        files: [
          { path: draft.contentPath, text: sourceText, mustBeNew: true },
          {
            path: PROJECT_DRAFTS_FILE,
            text: JSON.stringify({ drafts: draftsForStorage(false, nextDrafts) }, null, 2),
            validatePrevious(bytes) {
              const stored = JSON.parse(bytes);
              if (!Array.isArray(Array.isArray(stored) ? stored : stored?.drafts)) {
                throw new Error('Invalid draft metadata format.');
              }
            }
          }
        ],
        checkpoint: assertCurrent,
        rollbackOnLateCancel: false
      });
      if (!isCurrent()) return -1;
    } catch (error) {
      if (!isCurrent()) throw error;
      setDraftBoxSaveIndicator('idle');
      throw error;
    }
  }
  chapterDrafts = nextDrafts;
  try {
    saveToStorage(false);
    renderChapters();
    setDraftBoxSaveIndicator('saved');
  } catch (error) {
    if (!commit?.committed) throw error;
    console.warn('Imported draft saved, but editor refresh failed:', error);
    showMiniReminder('Draft saved. Reopen the project to refresh the editor.');
    return -1;
  }
  if (commit?.cleanupPending) showMiniReminder('Draft saved. Journal cleanup will retry when the project opens.');
  return index;
}

async function runRawTextImport() {
  if (!textImportState || textImportState.loading || (!textImportState.retryRollback && !textImportActionsAvailable())) return;
  const importState = textImportState;
  const isCurrent = captureEditorSaveOwner();
  const ownsImport = () => textImportState === importState && isCurrent();
  try {
    textImportState.loading = true;
    renderTextImportPanel();
    if (importState.retryRollback) {
      await importState.retryRollback();
      importState.retryRollback = null;
      importState.error = 'Recovery finished. Start the import again.';
      return;
    }
    const index = await createTextImportDraft(ownsImport);
    if (index < 0 || !ownsImport()) return;
    closeTextImportPanel();
    await switchDraft(index);
  } catch (error) {
    if (ownsImport()) {
      if (error.retryRollback) importState.retryRollback = error.retryRollback;
      textImportState.error = error?.message || 'The imported draft could not be saved.';
      renderTextImportPanel();
    }
  } finally {
    importState.loading = false;
    if (ownsImport()) renderTextImportPanel();
  }
}

async function runAdvancedTextImport() {
  if (textImportState?.loading || !textImportActionsAvailable()) return;
  const sourceText = textImportState.value.replace(/\r\n?/g, '\n').trimEnd();
  const sourceTitle = textImportDefaultTitle();
  closeTextImportPanel();
  openAdvancedTextImportPanel(sourceText, sourceTitle);
}

function textImportHasExternalDropPayload(event) {
  if (textImportInternalDragActive) return false;
  const openImportPanel = document.querySelector('#textImportModal:not([hidden]) .text-import-panel');
  if (openImportPanel && !openImportPanel.classList.contains('is-source-choice-view')) return false;
  const types = Array.from(event.dataTransfer?.types || []);
  return types.includes('Files') || types.includes('text/plain') || types.includes('text/html');
}

function clearTextImportDropTarget() {
  textImportDropDepth = 0;
  document.body?.classList.remove('is-text-import-drop-target');
}

document.addEventListener('dragstart', () => {
  textImportInternalDragActive = true;
  clearTextImportDropTarget();
});

document.addEventListener('dragend', () => {
  textImportInternalDragActive = false;
  clearTextImportDropTarget();
});

document.addEventListener('dragenter', event => {
  if (!textImportHasExternalDropPayload(event)) return;
  event.preventDefault();
  textImportDropDepth += 1;
  document.body?.classList.add('is-text-import-drop-target');
});

document.addEventListener('dragover', event => {
  if (!textImportHasExternalDropPayload(event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  document.body?.classList.add('is-text-import-drop-target');
});

document.addEventListener('dragleave', event => {
  if (!document.body?.classList.contains('is-text-import-drop-target')) return;
  textImportDropDepth = Math.max(0, textImportDropDepth - 1);
  if (!textImportDropDepth) clearTextImportDropTarget();
});

document.addEventListener('drop', event => {
  if (!textImportHasExternalDropPayload(event)) return;
  event.preventDefault();
  const dataTransfer = event.dataTransfer;
  const droppedFiles = Array.from(dataTransfer?.files || []);
  clearTextImportDropTarget();
  if (droppedFiles.length) {
    void openDroppedTextImportFile(droppedFiles[0]);
    return;
  }
  const droppedText = textImportDroppedText(dataTransfer);
  if (droppedText) openDroppedTextImportText(droppedText);
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && textImportState) closeTextImportPanel();
});
