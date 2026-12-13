const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06m-database-profiles.js'),'utf8');
function fixture(){
 let finish,created=0,disconnected=0;const ready=new Promise(resolve=>finish=resolve),profile={id:'p',name:'Test',baseUrl:'https://app.test',instanceId:'server',userId:'user'};
 const stored=new Map([['lm_database_profiles_v1',JSON.stringify([profile])]]),session=new Map([['lm_db_tab:'+JSON.stringify(['p',profile.baseUrl,'server','user']),'token']]);
 const storage=values=>({getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)});
 const root={location:{origin:profile.baseUrl},localStorage:storage(stored),sessionStorage:storage(session),LmParagraphModel:{newId:()=> 'p'},LmRemoteAdapter:{normalizeUrl:x=>x,create(){created++;return {connect:async()=>{await ready;return {capabilities:{instanceId:'server'},account:{userId:'user',role:'user'}};},disconnect(){disconnected++;}};}}};
 vm.runInNewContext(source,{window:root});return {api:root.LmDatabaseProfiles,finish,session,stored,profile,counts:()=>({created,disconnected})};
}
test('corrupt profile settings fall back and valid profiles survive malformed neighbors',async()=>{
 const f=fixture(), key='lm_database_profiles_v1';
 f.stored.set(key,'{');
 assert.equal(f.api.list().length,0);
 assert.equal(f.stored.get(key),'{');
 f.stored.set(key,JSON.stringify([null,{id:'p',baseUrl:42},f.profile,{...f.profile,userId:'other'}]));
 assert.equal(f.api.list().length,1);
 f.finish();
 assert.equal((await f.api.resume('p')).profile.userId,'user');
});
test('simultaneous editor and tab account restoration share one connection without disconnecting each other',async()=>{
 const f=fixture(),a=f.api.resume('p'),b=f.api.resume('p');f.finish();assert.equal(await a,await b);assert.deepEqual(f.counts(),{created:1,disconnected:0});
});
test('signing out during account restoration cannot revive the session',async()=>{
 const f=fixture(),pending=f.api.resume('p');f.api.disconnect('p');f.finish();await assert.rejects(pending,/disconnected/);assert.equal(f.session.size,0);assert.equal(f.api.connection('p'),null);
});
