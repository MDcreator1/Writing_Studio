import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createApi } from '../server/src/http.js';

const root = resolve(import.meta.dirname, '..');
const inventory = JSON.parse(await readFile(resolve(root, 'docs/refinement/inventory.json'), 'utf8'));
const known = new Set(inventory.rows.map(row => row.path));
const pages = [];
for (const path of (await readdir(root)).filter(path => path.endsWith('.html')).sort()) {
  const source = await readFile(resolve(root, path), 'utf8');
  const scripts = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const external = scripts.map(m => /\bsrc=["']([^"']+)/i.exec(m[1])?.[1]).filter(Boolean);
  const styles = [...source.matchAll(/<link\b[^>]*href=["']([^"']+)/gi)].map(m => m[1]).filter(path => /\.css(?:\?|$)/.test(path));
  const missing = [...external, ...styles].filter(path => !/^(https?:|\/\/)/.test(path) && !known.has(path.split('?')[0]));
  const inlineChecks = scripts.filter(m => !/\bsrc=/.test(m[1]) && !/type=["']application\//.test(m[1])).map(m => {
    const result = spawnSync(process.execPath, ['--check', '--input-type=commonjs'], { input: m[2], encoding: 'utf8' });
    return { ok: result.status === 0, error: result.status === 0 ? undefined : result.stderr };
  });
  pages.push({ path, sha256: createHash('sha256').update(source).digest('hex'), external, styles, missing, duplicateScripts: external.filter((s, i) => external.indexOf(s) !== i), inlineChecks });
}
const sourceFiles = ['server/src/start.js', 'server/src/db.js', 'server/src/migrate.js', 'server/src/lan.js', 'server/src/http.js'];
const syntax = sourceFiles.map(path => ({ path, ok: spawnSync(process.execPath, ['--check', resolve(root, path)]).status === 0 }));
const server = createApi({ database: { withClient: async () => { throw new Error('Unexpected database access'); } }, tokens: new Map([['a'.repeat(64), randomUUID()]]), instanceId: randomUUID(), allowedOrigins: ['https://localhost:8443'] });
await new Promise((yes, no) => { server.once('error', no); server.listen(0, '127.0.0.1', yes); });
const results = [];
try {
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  for (const origin of ['https://localhost:8443', 'https://127.0.0.1:8443', null]) {
    const response = await fetch(base + '/capabilities', { headers: origin ? { Origin: origin } : {} });
    results.push({ case: `capabilities Origin=${origin}`, status: response.status, type: response.headers.get('content-type'), body: await response.json() });
  }
  const response = await fetch(base + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'null' });
  results.push({ case: 'login JSON null', status: response.status, body: await response.json() });
} finally { await new Promise(yes => server.close(yes)); }
await writeFile(resolve(root, 'docs/refinement/BATCH_01_EVIDENCE.json'), JSON.stringify({ generatedAt: new Date().toISOString(), pages, syntax, probes: results }, null, 2) + '\n');
console.log(JSON.stringify({ pages: pages.length, missing: pages.flatMap(p => p.missing), duplicateScripts: pages.flatMap(p => p.duplicateScripts), syntaxFailures: [...syntax, ...pages.flatMap(p => p.inlineChecks)].filter(c => !c.ok).length, probes: results.map(({ case: name, status }) => ({ name, status })) }));
