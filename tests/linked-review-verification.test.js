const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/shared/js/06v-linked-review.js'),'utf8');

function fixture({fail=false}={}){
  const scope={};scope.window=scope;vm.runInNewContext(source,scope);
  let active=0,maximum=0,completed=0,writes=0;
  const journal={version:1,projectId:'p',phase:'cloud-committed',writes:{},observed:{}};
  for(let i=0;i<40;i++)journal.observed['chapter-'+i]={before:'original',after:'original'};
  const context={readLink:async()=>({projectId:'p'}),digest:async text=>text,folder:{
    readJson:async()=>journal,
    async readText(path){
      active++;maximum=Math.max(maximum,active);
      try{
        await new Promise(resolve=>setTimeout(resolve,2));
        if(fail&&path==='chapter-0')throw new Error('Permission lost');
        return path==='chapter-39'?'new edit':'original';
      }finally{active--;completed++;}
    },
    async writeJson(){assert.equal(active,0,'all checks must finish before writing recovery state');writes++;}
  }};
  return {api:scope.LmLinkedReview,context,counts:()=>({active,maximum,completed,writes})};
}

test('recovery checks all files with bounded overlap and preserves a newly edited chapter',async()=>{
  const f=fixture();assert.equal((await f.api.recover(f.context)).stale,true);
  const counts=f.counts();assert.ok(counts.maximum>1);assert.ok(counts.maximum<=8);
  assert.equal(counts.completed,40);assert.equal(counts.writes,1);
});

test('verification drains in-flight reads and makes no writes after a read error',async()=>{
  const f=fixture({fail:true});await assert.rejects(f.api.recover(f.context),/Permission lost/);
  assert.equal(f.counts().active,0);assert.equal(f.counts().writes,0);
});
