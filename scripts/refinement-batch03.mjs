import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash, webcrypto } from 'node:crypto';
import vm from 'node:vm';
const root = resolve(import.meta.dirname, '..');
const paths = ['06c-workspace-library-settings.js','06w-project-tab-host.js','06x-project-tabs.js','06s-project-session.js'];
const sources = {}, snapshot = [];
for (const name of paths) {
  const source = await readFile(resolve(root, 'assets/shared/js', name), 'utf8');
  sources[name] = source;
  snapshot.push({ path: 'assets/shared/js/' + name, sha256: createHash('sha256').update(source).digest('hex') });
}
const probes = [];
let failHeartbeat = false, lost = 0;
const timers = new Map(); let id = 0;
const win = { addEventListener() {} };
const context = vm.createContext({ window: win, document: { addEventListener() {}, hidden: false }, navigator: { platform: 'Fixture' }, crypto: webcrypto, console,
  setInterval: fn => { timers.set(++id, fn); return id; }, clearInterval: n => timers.delete(n) });
vm.runInContext(sources['06s-project-session.js'], context);
const connection = { profile: { instanceId: 'instance', userId: 'user', id: 'profile' }, capabilities: { features: ['project-sessions'] }, adapter: { async projectSession(project, action) {
  if (action === 'heartbeat' && failHeartbeat) throw Object.assign(Error('Lease lost'), { code: 'project_session_lost' });
  return { acquired: true };
} } };
const lease = await win.LmProjectSession.acquire(connection, 'project', { onLost: () => { lost++; } });
failHeartbeat = true;
let errorCode;
try { await win.LmProjectSession.acquire(connection, 'project'); } catch (error) { errorCode = error.code; }
probes.push({ name: 'borrow existing lease after heartbeat rejects', errorCode, originalListenerLostCalls: lost, retainedTimerCount: timers.size });
failHeartbeat = false; await lease.release();
const hostWindow = {};
vm.runInNewContext(sources['06w-project-tab-host.js'], { window: hostWindow, console, URL });
const location = { pathname: '/home.html', search: '', href: 'https://fixture/home.html' };
const hostRoot = { location, sessionStorage: { getItem: () => JSON.stringify({ base: '/home.html', tabs: {} }) }, addEventListener() {} };
const host = hostWindow.createProjectTabsHost(hostRoot);
try { host.register({ location, closed: false }, {}, () => {}); probes.push({ name: 'register malformed persisted tabs', threw: false }); }
catch (error) { probes.push({ name: 'register malformed persisted tabs', threw: true, message: error.message }); }
await writeFile(resolve(root, 'docs/refinement/BATCH_03_EVIDENCE.json'), JSON.stringify({ generatedAt: new Date().toISOString(), isolation: 'VM fixtures; no real folder, database, account or running app mutation', snapshot, probes }, null, 2) + '\n');
console.log(JSON.stringify(probes));
