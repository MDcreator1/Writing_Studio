import { authorize } from './storage.js';
import { check, uuid, text } from './validation.js';

// Called with the project row locked: takeover and writes share one fence.
export async function assertProjectSession(client, projectId, sessionId) {
  const row=(await client.query('SELECT session_id,expires_at FROM project_sessions WHERE project_id=$1',[projectId])).rows[0];
  if(!row)return;
  check(sessionId && row.session_id===sessionId && new Date(row.expires_at).getTime()>Date.now(),
    'This project session has ended. Reopen the project to continue.',423,'project_session_lost');
}

export function projectSessions(database) {
  return async function session(actor,projectId,action,body={},ip='') {
    uuid(projectId);
    return database.withClient(async client=>{
      await client.query('BEGIN');
      try {
        await client.query('SELECT id FROM projects WHERE id=$1 FOR UPDATE',[projectId]);
        await authorize(client,projectId,actor);
        const row=(await client.query('SELECT * FROM project_sessions WHERE project_id=$1',[projectId])).rows[0];
        const live=row && new Date(row.expires_at).getTime()>Date.now();
        const owner=live?{deviceName:row.device_name,ipAddress:row.ip_address,expiresAt:row.expires_at}:null;
        if(action==='status'){await client.query('COMMIT');return {open:Boolean(live),owner};}
        const sessionId=uuid(body.sessionId);
        if(action==='release'){
          // Keep the fence after close: a delayed request from an old device must
          // never become valid merely because the current owner closed the tab.
          await client.query('UPDATE project_sessions SET expires_at=to_timestamp(0) WHERE project_id=$1 AND session_id=$2 AND actor_id=$3',[projectId,sessionId,actor]);
        } else if(action==='heartbeat') {
          // Renew a suspended tab only while it still owns the fence. Release explicitly revokes renewal.
          check(row?.session_id===sessionId && row.actor_id===actor && new Date(row.expires_at).getTime()>0,'Project session ended.',423,'project_session_lost');
          await client.query("UPDATE project_sessions SET expires_at=now()+interval '90 seconds' WHERE project_id=$1",[projectId]);
        } else {
          check(action==='acquire'||action==='takeover','Unknown session action.');
          if(live && row.session_id!==sessionId && action!=='takeover'){
            await client.query('COMMIT');return {acquired:false,owner};
          }
          const deviceName=text(body.deviceName||'Browser',200);
          await client.query("INSERT INTO project_sessions(project_id,session_id,actor_id,device_name,ip_address,expires_at) VALUES($1,$2,$3,$4,$5,now()+interval '90 seconds') ON CONFLICT(project_id) DO UPDATE SET session_id=EXCLUDED.session_id,actor_id=EXCLUDED.actor_id,device_name=EXCLUDED.device_name,ip_address=EXCLUDED.ip_address,expires_at=EXCLUDED.expires_at",
            [projectId,sessionId,actor,deviceName,String(ip).slice(0,200)]);
        }
        await client.query('COMMIT');return {acquired:action!=='release',sessionId};
      }catch(error){await client.query('ROLLBACK');throw error;}
    });
  };
}
