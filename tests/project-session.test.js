const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const crypto=require('node:crypto').webcrypto;
const source=fs.readFileSync(require.resolve('../assets/shared/js/06s-project-session.js'),'utf8');
function setup(){
  const calls=[],timers=new Map(),events={};let decision=false,holder=null,lost=false,dialogCount=0,offline=false;
  const adapter={async projectSession(project,action,body){
    calls.push({action,...body});
    if(offline)throw Object.assign(Error('Offline'),{status:0,code:'network'});
    if(action==='heartbeat'&&lost)throw Object.assign(Error('Ended'),{code:'project_session_lost'});
    if(action==='acquire'&&holder&&holder!==body.sessionId)return {acquired:false,owner:{deviceName:'Other device',ipAddress:'192.0.2.7'}};
    if(action==='acquire'||action==='takeover')holder=body.sessionId;
    if(action==='release')holder=null;
    return {acquired:action!=='release',sessionId:body.sessionId};
  }};
  const context={crypto,navigator:{platform:'Test'},setInterval(fn){const id=crypto.randomUUID();timers.set(id,fn);return id;},clearInterval:id=>timers.delete(id),
    location:{},requestAdvancedSettingsDecision:async options=>{assert.ok(options.message.includes('192.0.2.7'));return decision;},
    document:{getElementById:()=>null,createElement:()=>({append(){},addEventListener(){},showModal(){dialogCount++;}}),body:{append(){}},addEventListener(name,fn){events[name]=fn;}},addEventListener(name,fn){events[name]=fn;}};
  context.window=context;vm.runInNewContext(source,context);
  const connection={adapter,profile:{id:'profile'},capabilities:{features:['project-sessions']}};
  return {api:context.LmProjectSession,connection,calls,timers,events,setOffline:value=>offline=value,setDecision:value=>decision=value,setHolder:value=>holder=value,setLost:()=>lost=true,dialogs:()=>dialogCount};
}
test('concurrent opens share a lease and only the last release closes it',async()=>{
  const s=setup();const [a,b]=await Promise.all([s.api.acquire(s.connection,'project'),s.api.acquire(s.connection,'project')]);
  assert.equal(a.sessionId,b.sessionId);assert.equal(s.calls.filter(row=>row.action==='acquire').length,1);
  await a.release();assert.equal(s.calls.filter(row=>row.action==='release').length,0);
  await b.release();await b.release();assert.equal(s.calls.filter(row=>row.action==='release').length,1);assert.equal(s.timers.size,0);
});
test('borrowing a lost lease notifies the existing editor immediately and stops renewal', async () => {
  const s = setup();
  let notified = 0;
  await s.api.acquire(s.connection,'project',{onLost:()=>{ notified++; }});
  s.setLost();
  await assert.rejects(s.api.acquire(s.connection,'project'), {code:'project_session_lost'});
  assert.equal(notified,1);
  assert.equal(s.timers.size,0);
  assert.equal(s.dialogs(),1);
});
test('cancelling an occupied project never takes it over; explicit choice can take over',async()=>{
  const s=setup();s.setHolder('other');
  await assert.rejects(s.api.acquire(s.connection,'project',{interactive:true}),/192.0.2.7/);
  assert.equal(s.calls.some(row=>row.action==='takeover'),false);
  s.setDecision(true);const lease=await s.api.acquire(s.connection,'project',{interactive:true});
  assert.equal(s.calls.filter(row=>row.action==='takeover').length,1);await lease.release();
});
test('takeover stops every borrower and opens a blocking notice',async()=>{
  const s=setup();let stopped=0;
  await s.api.acquire(s.connection,'project',{onLost:()=>stopped++});await s.api.acquire(s.connection,'project',{onLost:()=>stopped++});
  s.setLost();await [...s.timers.values()][0]();assert.equal(stopped,2);assert.equal(s.timers.size,0);assert.equal(s.dialogs(),1);
});


test('offline close retains only this page session identity, allowing reconnect without taking over',async()=>{
  const s=setup();
  const first=await s.api.acquire(s.connection,'project');
  s.setOffline(true);await first.release();
  s.setOffline(false);
  const resumed=await s.api.acquire(s.connection,'project');
  assert.equal(resumed.sessionId,first.sessionId);
  assert.equal(s.calls.some(row=>row.action==='takeover'),false);
  await resumed.release();
  const reopened=await s.api.acquire(s.connection,'project');
  assert.notEqual(reopened.sessionId,first.sessionId);
  await reopened.release();
});

test('resuming a visible page renews the lease and a replacement connection owns future heartbeats',async()=>{
  const s=setup();
  const first=await s.api.acquire(s.connection,'project');
  let renewals=0;
  const replacement={...s.connection,adapter:{async projectSession(...args){renewals++;return s.connection.adapter.projectSession(...args);}}};
  const second=await s.api.acquire(replacement,'project');
  s.events.pageshow();
  for(let i=0;i<5;i++)await Promise.resolve();
  assert.equal(renewals,2);
  s.setOffline(true);
  await [...s.timers.values()][0]();
  assert.equal(s.dialogs(),0);
  s.setOffline(false);
  await first.release();await second.release();
});

test('a page retained in browser history keeps its lease until an actual close',async()=>{
  const s=setup();await s.api.acquire(s.connection,'project');
  s.events.pagehide({persisted:true});
  assert.equal(s.calls.some(row=>row.action==='release'),false);
  s.events.pagehide({persisted:false});
  for(let i=0;i<5;i++)await Promise.resolve();
  assert.equal(s.calls.filter(row=>row.action==='release').length,1);
});
