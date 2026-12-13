import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, relative, dirname, extname, posix } from 'node:path';

// Read-only source scan. Never read environment files, credentials or user data.
const root = resolve(import.meta.dirname, '..');
const extensions = new Set(['.js', '.mjs', '.cjs', '.css', '.html', '.sql']);
const files = [];
async function walk(folder) {
  for (const entry of await readdir(resolve(root, folder), { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const path = posix.join(folder, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (extensions.has(extname(path))) files.push(path);
  }
}
for (const folder of ['assets', 'server/src', 'server/migrations', 'server/tests', 'server/scripts', 'scripts', 'tests']) await walk(folder);
for (const entry of await readdir(root)) if (extname(entry) === '.html') files.push(entry);
files.sort();
const rows = [];
for (const path of files) {
  const source = await readFile(resolve(root, path), 'utf8');
  const functions = [...source.matchAll(/\b(?:async\s+)?function\s+([\w$]+)\s*\(/g)].map(m => m[1]);
  const refs = [...source.matchAll(/(?:src|href)=["']([^"']+)["']|(?:from\s*|import\s*\(|new\s+(?:Worker|URL)\s*\()["']([^"']+)["']/g)].map(m => m[1] || m[2]);
  const direct = refs.filter(ref => !/^(?:https?:|data:|#)/.test(ref)).map(ref => {
    const target = ref.split(/[?#]/)[0];
    return target.startsWith('/') ? target.slice(1) : relative(root, resolve(root, dirname(path), target)).replaceAll('\\', '/');
  }).filter(ref => files.includes(ref));
  const role = path.includes('/tests/') || path.startsWith('tests/') ? 'परीक्षण / harness'
    : path.includes('/migrations/') ? 'डेटाबेस schema migration'
    : path.startsWith('scripts/') || path.includes('/scripts/') ? 'डेवलपर utility'
    : path.startsWith('server/src/') ? 'सर्वर सेवा'
    : path.endsWith('.html') ? 'पेज / HTML shell'
    : path.endsWith('.css') ? 'दृश्य शैली / responsive नियम' : 'ब्राउज़र व्यवहार';
  rows.push({ path, role, lines: source.split('\n').length, bytes: Buffer.byteLength(source), sha256: createHash('sha256').update(source).digest('hex'), functions, direct: [...new Set(direct)] });
}
const inbound = path => rows.filter(row => row.direct.includes(path)).map(row => row.path);
const duplicates = rows.filter((row, index) => rows.findIndex(other => other.sha256 === row.sha256) !== index);
const symbols = new Map();
for (const row of rows.filter(row => row.path.startsWith('assets/') && /\.js$/.test(row.path))) {
  for (const name of new Set(row.functions)) symbols.set(name, [...(symbols.get(name) || []), row.path]);
}
const repeated = [...symbols].filter(([, paths]) => paths.length > 1);
const out = resolve(root, 'docs/refinement');
await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'inventory.json'), JSON.stringify({ generatedAt: new Date().toISOString(), scope: 'First-party HTML, CSS, JS, SQL; excludes dependencies, secrets and data', rows: rows.map(row => ({ ...row, inbound: inbound(row.path) })), repeatedFunctionNames: repeated, exactDuplicateFiles: duplicates.map(row => row.path) }, null, 2) + '\n');
const md = ['# परियोजना फ़ाइल रजिस्टर — स्वचालित आधार', '', 'यह प्रारंभिक संरचनात्मक स्कैन है। भूमिका path से अनुमानित है; function count सिस्टमों की संख्या नहीं है। प्रत्येक फ़ाइल के वास्तविक काम, सिस्टमों की संख्या और व्यवहार का सत्यापन अगली गहरी समीक्षा में करना है। कोई संदर्भ न मिलना unused होने का प्रमाण नहीं है: globals, inline handlers, dynamic loading और CSS selectors अलग जाँचें।', '', `कुल कोड फ़ाइलें: **${rows.length}**।`, '', '| फ़ाइल | श्रेणी | पंक्तियाँ | नामित functions | सीधे संदर्भ देने वाली फ़ाइलें | समीक्षा |', '|---|---|---:|---:|---:|---|', ...rows.map(row => `| \`${row.path}\` | ${row.role} | ${row.lines} | ${row.functions.length} | ${inbound(row.path).length} | लंबित |`), '', '## एक ही नाम वाले functions — समीक्षा संकेत', '', 'अलग lexical scope में एक ही नाम सामान्य हो सकता है। यह सूची duplicate implementation या bug का प्रमाण नहीं है।', '', ...repeated.map(([name, paths]) => `- \`${name}\`: ${paths.map(path => `\`${path}\``).join(', ')}`), '', '## हूबहू समान फ़ाइलें', '', ...(duplicates.length ? duplicates.map(row => `- \`${row.path}\``) : ['कोई नहीं।']), ''];
await writeFile(resolve(out, 'FILE_REGISTER_HI.md'), md.join('\n'));
console.log(JSON.stringify({ files: rows.length, lines: rows.reduce((n, row) => n + row.lines, 0), repeatedFunctionNames: repeated.length, exactDuplicateFiles: duplicates.length }));
