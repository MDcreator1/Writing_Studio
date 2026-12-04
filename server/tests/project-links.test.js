import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {migrate} from '../src/db.js';
import {storage} from '../src/storage.js';
import {projectLinks} from '../src/project-links.js';
import {recentProjects} from '../src/recent-projects.js';

test('cloud-only detachment is persistent, owner-scoped, and preserves the project',async()=>{
  const pg=new PGlite(),client={query:(sql,params)=>!params&&sql.includes(';')?pg.exec(sql):pg.query(sql,params)},db={withClient:fn=>fn(client)};
  try{
    await migrate(db);const owner=randomUUID(),other=randomUUID(),id=randomUUID(),service=storage(db),links=projectLinks(db);
    await service.createProject(owner,{id,title:'Linked project',language:'hi',type:'novel'});
    await recentProjects(db).update(owner,{action:'open',id,linked:true});
    await links.update(owner,{id,cloudOnly:false});
    assert.equal((await links.list(owner)).projects[0].cloudOnly,false);
    await links.update(owner,{id,cloudOnly:true});
    assert.equal((await projectLinks(db).list(owner)).projects[0].cloudOnly,true);
    await links.update(owner,{id,cloudOnly:false,registerOnly:true});
    assert.equal((await links.list(owner)).projects[0].cloudOnly,true,'an older browser cannot undo cloud-only mode by registering its saved folder');
    assert.equal((await recentProjects(db).list(owner)).projects[0].linked,false);
    await recentProjects(db).update(owner,{action:'open',id,linked:true});
    assert.equal((await recentProjects(db).list(owner)).projects[0].linked,false,'an older recent cache cannot restore the linked tag');
    assert.equal((await service.listProjects(owner,null,50))[0].id,id);
    assert.equal((await links.list(other)).projects.length,0);
    await assert.rejects(links.update(other,{id,cloudOnly:false}),error=>error.status===404);
    assert.equal((await links.list(owner)).projects[0].cloudOnly,true);
    await assert.rejects(links.update(owner,{id,cloudOnly:'yes'}));
  }finally{await pg.close();}
});
