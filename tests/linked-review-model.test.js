const {test}=require('node:test');const assert=require('node:assert/strict');
require('../assets/shared/js/06u-linked-review-model.js');const m=globalThis.LmLinkedReviewModel;
const row=value=>({type:'document',category:'documents',title:'Chapter',value});
test('three-way review distinguishes local, cloud, deletions and conflicts',()=>{
 const base={version:1,local:{a:row('base'),b:row('base'),c:row('base'),d:row('base')},cloud:{a:row('base'),b:row('base'),c:row('base'),d:row('base')}};
 const local={a:row('local'),b:row('base'),c:row('local')},cloud={a:row('base'),b:row('cloud'),c:row('cloud'),d:row('base')};
 const p=m.plan(local,cloud,base);assert.equal(p.rows.length,4);assert.equal(p.conflicts,1);
 const resolved=m.resolve(local,cloud,p,{c:'local'});assert.equal(resolved.a.value,'local');assert.equal(resolved.b.value,'cloud');assert.equal(resolved.c.value,'local');assert.equal(resolved.d,undefined);
 assert.throws(()=>m.resolve(local,cloud,p,{}),/every conflict/);
});
test('safe paragraph and object merges preserve independent changes; overlapping edits remain explicit',()=>{
 assert.deepEqual(m.merge('a\nb\nc','A\nb\nc','a\nb\nC'),{ok:true,value:'A\nb\nC'});
 assert.equal(m.merge('a\nb','a\nLOCAL','a\nCLOUD').ok,false);
 assert.deepEqual(m.merge({a:1,b:1},{a:2,b:1},{a:1,b:2}),{ok:true,value:{a:2,b:2}});
 assert.equal(m.merge([1],[1,2],[1,3]).ok,false);
});
test('first-review history is marked unavailable and unsafe guesses never merge',()=>{
 const p=m.plan({a:row('local')},{a:row('cloud')},null);assert.equal(p.conflicts,1);assert.equal(p.rows[0].history,false);
});
test('settings reconstruction rejects prototype paths',()=>{
 assert.throws(()=>m.setPath({},['__proto__','x'],true),/Invalid settings/);assert.equal({}.x,undefined);
});
