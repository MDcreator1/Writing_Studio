import {readFile, readdir, writeFile} from 'node:fs/promises';
import {resolve, extname, basename} from 'node:path';
import {createHash} from 'node:crypto';

const root = resolve(import.meta.dirname, '..');
const read = path => readFile(resolve(root, path), 'utf8');
const previous = JSON.parse(await read('docs/refinement/COVERAGE_INDEX.json'));
const baseline = JSON.parse(await read('docs/refinement/inventory.json'));
const prior = new Map(previous.rows.map(row => [row.path, row]));
const hashes = new Map(baseline.rows.map(row => [row.path, row.sha256]));
const paths = [];
async function walk(dir) {
  for (const entry of await readdir(resolve(root, dir), {withFileTypes:true})) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const path = dir + '/' + entry.name;
    if (entry.isDirectory()) await walk(path);
    else if (/\.(js|mjs|cjs|html|css|sql|json|yaml)$/.test(path)) paths.push(path);
  }
}
for (const folder of ['assets','server','scripts','tests']) await walk(folder);
paths.push(...(await readdir(root)).filter(path => path.endsWith('.html')));
paths.sort();
const reports = await Promise.all((await readdir(resolve(root,'docs/refinement')))
  .filter(name => /^BATCH_\d+_REVIEW_HI\.md$/.test(name) && !name.startsWith('BATCH_17'))
  .map(async name => ({name, text:await read('docs/refinement/'+name)})));
const groups = new Map(), counts = {};
const clean = value => value.replace(/\|/g,'\\|').replace(/\s+/g,' ').trim();
function system(path) {
  if (path.startsWith('tests/') || path.startsWith('server/tests/')) return 'Verification';
  if (path.includes('/migrations/')) return 'Database schema';
  if (path.startsWith('server/src/')) return 'Server API / persistence';
  if (path.startsWith('server/')) return 'Backend setup / verification';
  if (path.startsWith('scripts/')) return 'Developer tooling';
  if (path.includes('/pages/')) return path.split('/')[2];
  if (path.startsWith('assets/shared/css/')) return 'Shared UI / CSS';
  if (/04aa|naming/.test(path)) return 'Naming';
  if (/06[iklmnopqrstu-z]|06aa|storage|repository/.test(path)) return 'Storage / project / sync';
  if (/04|05[a-b]/.test(path)) return 'Editor state / settings';
  if (path.startsWith('assets/')) return 'Shared UI / editor';
  return 'Page entry';
}
for (const path of paths) {
  const source = await read(path);
  const ext = extname(path);
  const name = basename(path);
  const test = name.endsWith('.test.js');
  const topic = name.replace(/^\d+[a-z]*-/,'').replace(/\.(test\.)?[^.]+$/,'').replace(/-/g,' ');
  const titles = test ? [...source.matchAll(/\btest\(\s*['"]([^'"]+)['"]/g)].slice(0,2).map(m=>m[1]) : [];
  const symbols = /\.(js|mjs|cjs)$/.test(path) && !test ? [...source.matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].slice(0,3).map(m=>m[1]) : [];
  const role = clean((test ? 'Checks ' : ext === '.css' ? 'Styles ' : ext === '.html' ? 'HTML entry/template ' : ext === '.sql' ? 'Migration ' : 'Module/config ') + topic
    + (titles.length ? ' — '+titles.join(' / ') : symbols.length ? ' — '+symbols.join(', ') : ''));
  const links = reports.filter(report => report.text.includes(name));
  const state = prior.get(path)?.status;
  const coverage = test ? 'Test purpose mapped. Assertions and runtime coverage vary.' :
    state === 'source-reviewed' ? 'Full source recorded. Runtime gaps in reports.' :
    links.length ? 'Targeted evidence or reference. Remaining paths open.' :
    ext === '.css' || ext === '.html' ? 'Structural inventory. Visual and runtime checks open.' :
    'Catalogued. Semantic review open.';
  const group = system(path);
  counts[group] = (counts[group] || 0) + 1;
  if (!groups.has(group)) groups.set(group,[]);
  groups.get(group).push(`| [${name}](${path}) | ${role} | ${coverage} ${links.map(r=>`[${r.name.slice(6,8)}](docs/refinement/${r.name})`).join(' ')} |`);
}
const missing = [...hashes.keys()].filter(path => !paths.includes(path));
const changed = [];
for (const path of paths) if (hashes.has(path) && createHash('sha256').update(await read(path)).digest('hex') !== hashes.get(path)) changed.push(path);
const intro = `# लेखक मंच — PROJECT

लेखक मंच में Home/library, Story/Novel और Focus editors, NewsDesk, Project Details, Local File/Markdown और AI prototype हैं। Browser classic scripts और workers चलाता है। Folder JSON/TXT local projects के durable records हैं। IndexedDB में folder handles, pending edits और recovery भी रहते हैं। Database mode Node/PostgreSQL API का उपयोग करता है। Linked mode folder और cloud के बीच identity, revisions और review रखता है।

[Batch 17: verified commands, dependencies और test harness](docs/refinement/BATCH_17_REVIEW_HI.md) · [Review ledger](docs/refinement/WORK_LEDGER_HI.md)

नीचे हर फ़ाइल का system उसके section से मिलता है। भूमिका filename, source symbols या test names से निकाली गई है। Symbol examples की संख्या subsystem count नहीं है। Batch links में filename references भी शामिल हैं। पूरी source समीक्षा या verified system count का दर्जा केवल उपलब्ध evidence पर निर्भर है। Browser, native I/O और live PostgreSQL coverage अलग रहती है।`;
await writeFile(resolve(root,'PROJECT.md'),intro.trimEnd()+'\n\n## प्रति-फ़ाइल रजिस्टर\n\n'+
  `**${paths.length} फ़ाइलें।** मूल inventory की ${missing.length} फ़ाइलें गायब और ${changed.length} source hashes बदले मिले।\n\n`+
  [...groups].map(([name,rows])=>`### ${name} (${rows.length})\n\n| फ़ाइल | भूमिका और उदाहरण | बाकी coverage / batch |\n|---|---|---|\n${rows.join('\n')}\n`).join('\n'));
console.log(JSON.stringify({files:paths.length, groups:counts, missing, changed}));
