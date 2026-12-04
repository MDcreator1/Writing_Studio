import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate} from '../src/db.js';
import {storage} from '../src/storage.js';
import {recentProjects} from '../src/recent-projects.js';

test('account recents persist, isolate owners, migrate local priority, and remove history without deleting projects',async()=>{
  const pg=new PGlite(),client={query:(sql,params)=>!params&&sql.includes(';')?pg.exec(sql):pg.query(sql,params)},database={withClient:fn=>fn(client)},owner=randomUUID(),other=randomUUID();
  try{
    await migrate(database);const service=storage(database),recent=recentProjects(database);
    const ids=[];
    for(let i=0;i<9;i++){
      const id=randomUUID();ids.push(id);
      await service.createProject(owner,{id,title:'Project '+i,type:'novel',language:'hi'});
      await recent.update(owner,{action:'open',id,linked:i===8});
    }
    assert.equal((await recent.list(owner)).projects.length,7);
    assert.equal((await recent.list(other)).projects.length,0);
    await assert.rejects(recent.update(other,{action:'open',id:ids[0]}),error=>error.status===404);
    await recent.update(owner,{action:'import',preferLocal:true,projects:[{id:ids[0],linked:true,lastOpenedAt:'2020-01-01T00:00:00Z'},{id:ids[1],lastOpenedAt:'2019-01-01T00:00:00Z'}]});
    const migrated=(await recentProjects(database).list(owner)).projects;
    assert.equal(migrated[0].id,ids[0]);assert.equal(migrated[1].id,ids[1]);assert.equal(migrated[0].linked,true);
    await recent.update(owner,{action:'open',id:ids[0]});
    assert.equal((await recent.list(owner)).projects[0].linked,true,'opening on another device retains the linked tag');
    await recent.update(owner,{action:'remove',id:ids[0]});
    assert.ok(!(await recent.list(owner)).projects.some(row=>row.id===ids[0]));
    assert.equal((await service.listProjects(owner,null,50)).length,9);
    await assert.rejects(recent.update(owner,{action:'import',projects:[{id:ids[0],lastOpenedAt:'2020-01-01T00:00:00Z'},{id:randomUUID(),lastOpenedAt:'2020-01-01T00:00:00Z'}]}));
    assert.ok(!(await recent.list(owner)).projects.some(row=>row.id===ids[0]),'a rejected import must roll back every change');
    await pg.query("UPDATE projects SET metadata='{\"deletedAt\":\"now\"}' WHERE id=$1",[ids[1]]);
    assert.ok(!(await recent.list(owner)).projects.some(row=>row.id===ids[1]));
    await assert.rejects(recent.update(owner,{action:'import',projects:[{id:ids[2],lastOpenedAt:'invalid'}]}));
  }finally{await pg.close();}
});
