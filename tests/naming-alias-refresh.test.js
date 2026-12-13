const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createContext, runInContext } = require('node:vm');

const details = 'assets/pages/project-details/js/';
const editor = 'assets/pages/story-novel-project-editor/js/';
const read = path => readFileSync(join(__dirname, '..', path), 'utf8');
function loadSection(context, path, start, next) {
  const source = read(path);
  const from = source.indexOf(start);
  const to = source.indexOf(next, from + start.length);
  assert.ok(from >= 0 && to > from);
  runInContext(source.slice(from, to), context);
}

function setup() {
  const context = createContext({
    window: {}, namingData: { entries: [] },
    projectDetailsCategoryMap: () => new Map(),
    projectDetailsDefinedInInfo: () => null,
    normalizeNamingEntryStatus: () => '',
    projectDetailsNameAttachedChapterIndex: () => 0,
    projectDetailsNameLatestTime: () => 0,
    projectDetailsCountDocumentTerm: (document, keyword) => keyword === 'fact' ? 7 : 0
  });
  runInContext(read('assets/shared/js/04aa-naming-matcher.js'), context);
  loadSection(context, 'assets/shared/js/04a-state-defaults-normalization.js',
    'function namingAliasIdentity', 'function applyNamingEntryEdit');
  loadSection(context, details + '00a-details-foundation-documents.js',
    'const projectDetailsDocumentNameCounts', 'function projectDetailsTermRanges');
  loadSection(context, details + '00b-details-document-names.js',
    'function projectDetailsNameViewModels', 'function projectDetailsNameLatestTime');
  loadSection(context, details + '00c-details-facts-graphs.js',
    'function projectDetailsGraphChapterRowsForEntity', 'function projectDetailsGraphLineSvg');
  loadSection(context, details + '00c-details-facts-graphs.js',
    'function projectDetailsGraphDocumentNameBars', 'function projectDetailsGraph');
  return context;
}

test('alias edits invalidate cached counts for Names and chapter graphs', () => {
  const context = setup();
  const entry = { id: 'name', name: 'Ravi Kumar', similarNames: ['Ravi'] };
  context.namingData.entries = [entry];
  const chapters = [{ id: 'first', text: 'Ravi Kumar met Ravi and RK.' }, { id: 'second', text: 'RK met RK.' }];
  const graph = () => Array.from(context.projectDetailsGraphChapterRowsForEntity(
    { kind: 'name', model: { entry } }, chapters), row => row.count);
  const total = () => context.projectDetailsNameViewModels(chapters)[0].totalMentions;
  assert.equal(total(), 2);
  assert.deepEqual(graph(), [2, 0]);
  entry.similarNames = ['RK'];
  assert.equal(total(), 4);
  assert.deepEqual(graph(), [2, 2]);
  context.projectDetailsDocumentStats = () => ({ attachedNames: [entry], detectedNames: [entry] });
  context.projectDetailsNameDocumentMatches = () => true;
  assert.equal(context.projectDetailsGraphDocumentNameBars(chapters[1])[0].count, 2);
  chapters[1].text = 'No named characters.';
  assert.deepEqual(graph(), [2, 0]);
  const otherProject = [{ id: 'first', text: 'RK' }];
  assert.equal(context.projectDetailsNameViewModels(otherProject)[0].totalMentions, 1);
  const factRows = context.projectDetailsGraphChapterRowsForEntity(
    { kind: 'fact', model: { fact: { keyword: 'fact' } } }, chapters);
  assert.equal(factRows[0].count, 7);
});

test('portable aliases deduplicate canonical spellings without changing display text', () => {
  const context = setup();
  loadSection(context, editor + '03f-naming-portable-transfer.js',
    'function namingPortableText', 'function namingPortableCategoryTitle');
  assert.deepEqual(Array.from(context.namingPortableAliases(['क़ाम', '  रवि  '], 'क़ाम')), ['रवि']);
  assert.deepEqual(Array.from(context.namingPortableAliases(['क़ाम'], 'रवि')), ['क़ाम']);
  assert.deepEqual(Array.from(context.normalizeNamingAliases(['क़ाम', 'रवि'], 'क़ाम')), ['रवि']);
  assert.equal(context.window.LmNamingMatcher.count({ name: 'क़ाम', similarNames: ['क़ाम'] }, 'क़ाम और क़ाम'), 2);
});

test('preview ranges preserve raw Unicode, whitespace and document order', () => {
  const { window } = setup();
  const matcher = window.LmNamingMatcher.create({ name: 'José', similarNames: ['Jo', 'क़ाम'] });
  const raw = 'Jo\nJose\u0301 and क़ाम, not क़ामदार.';
  assert.deepEqual(Array.from(matcher.ranges(raw), ({ start, end }) => raw.slice(start, end)),
    ['Jo', 'Jose\u0301', 'क़ाम']);
  assert.equal(matcher.count(raw), 3);
});

test('refresh reloads source and aliases before rendering Names and graphs', async () => {
  const context = setup();
  const entry = { id: 'name', name: 'Ravi', similarNames: [] };
  context.namingData.entries = [entry];
  assert.equal(context.projectDetailsNameViewModels([{ text: 'RK' }])[0].totalMentions, 0);
  const events = [];
  Object.assign(context, {
    document: { getElementById: () => null },
    projectDetailsLoadState: async () => {
      events.push('load');
      entry.similarNames = ['RK'];
      return { documents: [{ text: 'RK RK' }] };
    },
    projectDetailsRenderAll: async ({ documents }, section) => {
      events.push(section);
      assert.equal(context.projectDetailsNameViewModels(documents)[0].totalMentions, 2);
    },
    projectDetailsNotify: () => events.push('notice')
  });
  loadSection(context, details + '00d-details-tabs-browsers.js',
    'async function refreshProjectDetailsSection', 'function refreshProjectDetailsActiveSection');
  await context.refreshProjectDetailsSection('notes');
  await context.refreshProjectDetailsSection('changes');
  assert.deepEqual(events, ['load', 'notes', 'notice', 'load', 'changes', 'notice']);
});
