(() => {
  const leases=new Map();
  const pending=new Map();
  // Retain a failed offline release only for this page. New tabs get independent leases.
  const retainedIds=new Map();
  const sessionKey=(connection,projectId)=>JSON.stringify([connection.profile.instanceId||connection.profile.id,connection.profile.userId,projectId]);
  async function acquire(connection,projectId,options={}) {
    const key=sessionKey(connection,projectId);
    while(pending.has(key))await pending.get(key).catch(()=>{});
    const task=acquireLease(connection,projectId,options);pending.set(key,task);
    try{return await task;}finally{if(pending.get(key)===task)pending.delete(key);}
  }
  async function acquireLease(connection,projectId,{interactive=false,onLost=()=>{}}={}) {
    const key=sessionKey(connection,projectId);
    function borrow(record){
      const listener={onLost};record.listeners.add(listener);let released=false;
      return {sessionId:record.sessionId,async release(){
        if(released)return;released=true;record.listeners.delete(listener);
        if(!record.listeners.size)await record.release();
      }};
    }
    if(leases.has(key)){
      const record=leases.get(key);
      try {
        await connection.adapter.projectSession(projectId,'heartbeat',{sessionId:record.sessionId});
      } catch (error) {
        await record.handleLoss(error);
        throw error;
      }
      record.connection=connection;
      return borrow(record);
    }
    if(!connection.capabilities?.features?.includes('project-sessions'))throw new Error('Update the storage server before opening this project: project sessions are required.');
    const sessionId=retainedIds.get(key)||crypto.randomUUID();
    const deviceName=(navigator.userAgentData?.platform||navigator.platform||'Browser')+' · '+new Date().toLocaleString();
    const body={sessionId,deviceName};
    let result=await connection.adapter.projectSession(projectId,'acquire',body);
    if(!result.acquired){
      const message=`यह प्रोजेक्ट ${result.owner.deviceName} पर खुला है (IP: ${result.owner.ipAddress})। पुराने डिवाइस की unsynced edits वहाँ सुरक्षित रहेंगी।`;
      const take=interactive&&await (window.requestAdvancedSettingsDecision?window.requestAdvancedSettingsDecision({title:'Project already open',message,
        actions:[{value:false,label:'नहीं खोलें'},{value:true,label:'दूसरे डिवाइस से बंद करके यहाँ खोलें'}]}):chooseTakeover(message));
      if(!take)throw new Error(message);
      result=await connection.adapter.projectSession(projectId,'takeover',body);
    }
    retainedIds.set(key,sessionId);
    let stopped=false;
    async function handleLoss(error) {
      if (stopped || (error.code !== 'project_session_lost' && ![401,403,404].includes(error.status))) return;
      stopped=true;leases.delete(key);clearInterval(timer);
      retainedIds.delete(key);
      const outcomes=await Promise.allSettled([...lease.listeners].map(listener=>Promise.resolve().then(()=>listener.onLost(error))));
      for(const outcome of outcomes)if(outcome.status==='rejected')console.error('Session recovery capture failed',outcome.reason);
      showLost();
    }
    async function heartbeat(){
      if(stopped)return;
      try{await lease.connection.adapter.projectSession(projectId,'heartbeat',body);}
      catch(error){await handleLoss(error);}
    }
    let checking;
    function renew(){
      if(!checking)checking=heartbeat().finally(()=>{checking=null;});
      return checking;
    }
    const timer=setInterval(renew,15000);
    const lease={connection,renew,handleLoss,sessionId,listeners:new Set(),async release(){if(stopped)return;stopped=true;leases.delete(key);clearInterval(timer);try{
      await lease.connection.adapter.projectSession(projectId,'release',body);
      if(retainedIds.get(key)===sessionId)retainedIds.delete(key);
    }catch{};}};
    leases.set(key,lease);return borrow(lease);
  }
  function chooseTakeover(message){return new Promise(resolve=>{
    const dialog=document.createElement('dialog');dialog.className='project-gate-card project-session-dialog';
    const heading=document.createElement('h2');heading.textContent='Project already open';
    const detail=document.createElement('p');detail.textContent=message;dialog.append(heading,detail);
    const finish=value=>{dialog.close();dialog.remove();resolve(value);};
    for(const [label,value]of [['नहीं खोलें',false],['दूसरे डिवाइस से बंद करके यहाँ खोलें',true]]){
      const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=()=>finish(value);dialog.append(button);
    }
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish(false);});document.body.append(dialog);window.LmProjectTabsHost?.showOpeningPrompt?.(window,dialog);dialog.showModal();
  });}
  function showLost(){
    if(document.getElementById('projectSessionEnded'))return;
    const dialog=document.createElement('dialog');dialog.id='projectSessionEnded';dialog.className='project-gate-card project-session-dialog';
    const title=document.createElement('h2');title.textContent='यह प्रोजेक्ट दूसरे डिवाइस पर खुल गया है';
    const detail=document.createElement('p');detail.textContent='इस डिवाइस पर प्रोजेक्ट बंद कर दिया गया है। अभी तक sync नहीं हुए बदलाव इसी ब्राउज़र में सुरक्षित हैं।';
    const button=document.createElement('button');button.type='button';button.textContent='Home पर जाएँ';button.onclick=()=>{location.href='home.html';};
    dialog.append(title,detail,button);dialog.addEventListener('cancel',event=>event.preventDefault());document.body.append(dialog);dialog.showModal();
  }
  function resume(){for(const lease of leases.values())void lease.renew();}
  window.addEventListener('online',resume);
  window.addEventListener('pageshow',resume);
  document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)resume();});
  window.addEventListener('pagehide',event=>{if(event.persisted)return;for(const lease of leases.values())void lease.release();});
  window.LmProjectSession=Object.freeze({acquire,renewAll:resume,async releaseAll(){await Promise.all([...leases.values()].map(lease=>lease.release()));}});
})();
