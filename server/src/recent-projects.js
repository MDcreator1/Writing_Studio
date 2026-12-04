import {check,uuid} from './validation.js';

export function recentProjects(database){
  const select=`SELECT p.id,p.title,p.type,r.linked,r.opened_at AS "lastOpenedAt"
    FROM account_recent_projects r JOIN projects p ON p.id=r.project_id
    JOIN workspaces w ON w.id=p.workspace_id
    WHERE r.owner_id=$1 AND w.owner_id=$1 AND NOT (p.metadata ? 'deletedAt') AND NOT p.admin_blocked
    ORDER BY r.opened_at DESC,p.id LIMIT 7`;
  return {
    async list(actor){return database.withClient(async client=>({projects:(await client.query(select,[actor])).rows}));},
    async update(actor,body){
      check(body&&['open','import','remove'].includes(body.action),'Invalid recent-project action.');
      const rows=body.action==='import'?body.projects:[body];
      check(Array.isArray(rows)&&rows.length<=7,'At most seven recent projects are allowed.');
      for(const row of rows){
        uuid(row?.id);
        check(row.linked===undefined||typeof row.linked==='boolean','Invalid linked-project tag.');
        if(body.action==='import')check(typeof row.lastOpenedAt==='string'&&Number.isFinite(Date.parse(row.lastOpenedAt)),'Invalid recent-project timestamp.');
      }
      return database.withClient(async client=>{
        await client.query('BEGIN');
        try{
          await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['recent-projects:'+actor]);
          const importTime=Date.now();
          for(const [index,row] of rows.entries()){
            const owned=await client.query("SELECT p.id FROM projects p JOIN workspaces w ON w.id=p.workspace_id WHERE p.id=$1 AND w.owner_id=$2 AND NOT (p.metadata ? 'deletedAt') AND NOT p.admin_blocked",[row.id,actor]);
            check(owned.rows.length,'Project not found.',404,'not_found');
            if(body.action==='remove')await client.query('DELETE FROM account_recent_projects WHERE owner_id=$1 AND project_id=$2',[actor,row.id]);
            else {
              const mode=(await client.query('SELECT cloud_only FROM project_link_modes WHERE project_id=$1 AND owner_id=$2',[row.id,actor])).rows[0];
              const linked=mode?.cloud_only?false:row.linked;
              const opened=body.action==='import'?new Date(body.preferLocal===true?importTime-index:Math.min(Date.parse(row.lastOpenedAt),importTime)).toISOString():new Date().toISOString();
              await client.query(`INSERT INTO account_recent_projects(owner_id,project_id,linked,opened_at) VALUES($1,$2,$3,$4)
                ON CONFLICT(owner_id,project_id) DO UPDATE SET linked=CASE WHEN $5 THEN EXCLUDED.linked ELSE account_recent_projects.linked END,opened_at=EXCLUDED.opened_at`,[actor,row.id,!!linked,opened,typeof linked==='boolean']);
            }
          }
          await client.query('DELETE FROM account_recent_projects WHERE owner_id=$1 AND project_id NOT IN (SELECT project_id FROM account_recent_projects WHERE owner_id=$1 ORDER BY opened_at DESC,project_id LIMIT 7)',[actor]);
          const projects=(await client.query(select,[actor])).rows;
          await client.query('COMMIT');return {projects};
        }catch(error){await client.query('ROLLBACK');throw error;}
      });
    }
  };
}
