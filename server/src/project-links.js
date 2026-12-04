import {check,uuid} from './validation.js';
export function projectLinks(database){
  return {
    async list(actor){return database.withClient(async client=>({projects:(await client.query(`SELECT l.project_id AS id,l.cloud_only AS "cloudOnly" FROM project_link_modes l
      JOIN projects p ON p.id=l.project_id JOIN workspaces w ON w.id=p.workspace_id
      WHERE l.owner_id=$1 AND w.owner_id=$1 AND NOT (p.metadata ? 'deletedAt') AND NOT p.admin_blocked`,[actor])).rows}));},
    async update(actor,body){
      uuid(body?.id);check(typeof body.cloudOnly==='boolean','cloudOnly must be a boolean.');
      check(body.registerOnly===undefined||typeof body.registerOnly==='boolean','Invalid link registration mode.');
      return database.withClient(async client=>{
        await client.query('BEGIN');
        try{
          const owned=await client.query("SELECT p.id FROM projects p JOIN workspaces w ON w.id=p.workspace_id WHERE p.id=$1 AND w.owner_id=$2 AND NOT (p.metadata ? 'deletedAt') AND NOT p.admin_blocked FOR UPDATE OF p",[body.id,actor]);
          check(owned.rows.length,'Project not found.',404,'not_found');
          await client.query(`INSERT INTO project_link_modes(project_id,owner_id,cloud_only) VALUES($1,$2,$3)
            ON CONFLICT(project_id) ${body.registerOnly?'DO NOTHING':'DO UPDATE SET cloud_only=$3,updated_at=now()'}`,[body.id,actor,body.cloudOnly]);
          const saved=(await client.query('SELECT cloud_only AS "cloudOnly" FROM project_link_modes WHERE project_id=$1',[body.id])).rows[0];
          await client.query('UPDATE account_recent_projects SET linked=$3 WHERE project_id=$1 AND owner_id=$2',[body.id,actor,!saved.cloudOnly]);
          await client.query('COMMIT');return {id:body.id,cloudOnly:saved.cloudOnly};
        }catch(error){await client.query('ROLLBACK');throw error;}
      });
    }
  };
}
