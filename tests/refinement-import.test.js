const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { deflateRawSync } = require('node:zlib');

const base = 'assets/pages/story-novel-project-editor/js/';
const source = readFileSync(base + '06-text-import.js', 'utf8');
const context = { TextDecoder, Uint8Array, Blob, DecompressionStream };
runInNewContext(source.slice(source.indexOf('const TEXT_IMPORT_DOCX_LIMIT'), source.indexOf('async function handleTextImportFile')), context);

test('DOCX rejects malformed local offsets and bounds actual inflation', async () => {
  const name = Buffer.from('word/document.xml');
  const payload = deflateRawSync('Word text');
  const central = 30 + name.length + payload.length;
  const end = central + 46 + name.length;
  const zip = Buffer.alloc(end + 22);
  zip.writeUInt32LE(0x04034b50, 0);
  zip.writeUInt16LE(8, 8);
  zip.writeUInt16LE(name.length, 26);
  name.copy(zip, 30);
  payload.copy(zip, 30 + name.length);
  zip.writeUInt32LE(0x02014b50, central);
  zip.writeUInt16LE(8, central + 10);
  zip.writeUInt32LE(payload.length, central + 20);
  zip.writeUInt32LE(9, central + 24);
  zip.writeUInt16LE(name.length, central + 28);
  name.copy(zip, central + 46);
  zip.writeUInt32LE(0x06054b50, end);
  zip.writeUInt16LE(1, end + 8);
  zip.writeUInt16LE(1, end + 10);
  zip.writeUInt32LE(end - central, end + 12);
  zip.writeUInt32LE(central, end + 16);
  const entry = context.textImportFindZipEntry(zip, name.toString());
  assert.equal(Buffer.from(await context.textImportInflateRaw(entry.data, entry.size)).toString(), 'Word text');
  await assert.rejects(context.textImportInflateRaw(entry.data, 3), /declared text size/);
  zip.writeUInt32LE(zip.length, central + 42);
  assert.throws(() => context.textImportFindZipEntry(zip, name.toString()), /invalid or incomplete ZIP/);
});

test('automatic split keeps punctuation and remainder in source order', () => {
  const scope = { advancedPromoteNormalizedText: text => text.trim(),
    advancedPromoteWordCount: text => [...text.matchAll(/\p{L}+/gu)].length,
    ADVANCED_IMPORT_SMART_LOOK_AHEAD: 4 };
  runInNewContext(readFileSync(base + '05a-advanced-import-splitting.js', 'utf8'), scope);
  const result = scope.advancedImportAutoSplit('one two, three four; five', 2, true);
  assert.deepEqual(Array.from(result.parts), ['one two,', 'three four;']);
  assert.equal(result.remainderText, 'five');
});

test('processing worker decodes valid entities and replaces invalid code points', () => {
  const worker = readFileSync(base + 'editor-processing-worker.js', 'utf8');
  const scope = {};
  runInNewContext(worker.slice(worker.indexOf('function decodeEntities'), worker.indexOf('function escapeHTML')), scope);
  assert.equal(scope.decodeEntities('&#x1F600; &#1114112; &#xD800; &#0; &amp; &other;'),
    '😀 � � � & &other;');
});
