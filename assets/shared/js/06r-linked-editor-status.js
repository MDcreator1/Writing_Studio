'use strict';

(function linkedEditorStatus(root) {
  let handle=null, icon=null, busy=false, generation=0, lastInput=0, lastRun=0;
  let localPending=false;
  let hideTimer=null;
  let cloudProject=false;
  const slot=document.getElementById('editor-save-indicators');
  if(!slot)return;
  function render(state,message){
    if(!icon)return;
    clearTimeout(hideTimer);
    icon.classList.remove('is-settled');
    icon.dataset.state=state;
    icon.innerHTML=lmIcon(state==='saved'?'cloudDatabase':'cloud2');
    icon.title=message;icon.setAttribute('aria-label',message);
    if(state==='saved'){
      const savedIcon=icon;
      const delay=typeof lmEditorAdvancedNumber==='function'?lmEditorAdvancedNumber('savedStatusDuration',2500):2500;
      hideTimer=root.setTimeout(()=>{if(icon===savedIcon)icon.classList.add('is-settled');},delay);
    }
  }
  async function sync(){
    if(root.isLocalOnlyProjectSession?.())return;
    if(!handle||busy||Date.now()-lastInput<1200)return;
    const captured=handle, version=generation;
    busy=true;lastRun=Date.now();
    render('pending','Cloud: checking and uploading saved local changes…');
    try{
      const connection=await projectLibraryConnection();
      if(!connection)throw new Error('Connect to the linked cloud account to sync.');
      const engine=root.LmFolderSync.create(captured,connection);
      const link=await engine.readLink();
      if(!link||link.initializing)throw new Error('Complete the first cloud upload from Home.');
      const result=await engine.sync();
      if(handle!==captured)return;
      if(result.requiresReview)render('pending','Cloud: review changes from Home before reopening this local project.');
      else if(result.conflicts?.length)render('pending','Cloud: sync conflict. Local files are preserved.');
      else if(result.deferred)render('pending','Cloud: updates are waiting. Close the editor to download them.');
      else if(version!==generation||localPending)render(Date.now()-lastInput<1200?'typing':'pending','Cloud: newer local changes are waiting to sync.');
      else render('saved','Cloud: saved local files are synchronized.');
    }catch(error){if(handle===captured)render('pending','Cloud: '+error.message);}
    finally{busy=false;}
  }
  function dirty(typing=false){
    if(!handle)return;
    generation++;localPending=true;
    if(typing){lastInput=Date.now();render('typing','Cloud: editing; changes are waiting to sync.');}
    else render('pending','Cloud: local changes are waiting to sync.');
  }
  async function watch(){
    if(root.isLocalOnlyProjectSession?.()||(!root.LmDatabaseEditor?.active()&&root.LmLinkedReview?.isOffline?.(projectDirectoryHandle))){
      clearTimeout(hideTimer);icon?.remove();icon=null;handle=null;cloudProject=false;localPending=false;
      slot.classList.remove('has-linked-cloud');
      return;
    }
    if(root.LmDatabaseEditor?.active()){
      if(!cloudProject){
        cloudProject=true;handle=null;generation++;localPending=false;
        icon?.remove();
        icon=document.createElement('span');icon.className='linked-editor-cloud';icon.setAttribute('role','status');icon.setAttribute('aria-live','polite');
        icon.setAttribute('role','button');icon.setAttribute('tabindex','0');
        icon.onclick=()=>void root.LmDatabaseEditor.openSyncStatus();
        icon.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();icon.onclick();}};
        slot.prepend(icon);slot.classList.add('has-linked-cloud');
      }
      const status=root.LmDatabaseEditor.current?.();
      const pending=status?.pending||status?.offline||status?.sessionLost||status?.error||root.LmDatabaseEditor.metadataUnsaved?.();
      const state=Date.now()-lastInput<1200?'typing':localPending||pending?'pending':'saved';
      const message=root.LmDatabaseEditor.label?.()||'Cloud project';
      if(icon.dataset.state!==state||icon.title!==message)render(state,message);
      return;
    }
    if(cloudProject){cloudProject=false;clearTimeout(hideTimer);icon?.remove();icon=null;slot.classList.remove('has-linked-cloud');}
    const active=projectDirectoryHandle;
    if(active!==handle){
      handle=active;generation++;localPending=false;lastRun=0;
      icon?.remove();icon=null;slot.classList.remove('has-linked-cloud');
      if(!active)return;
      try{
        await (await active.getDirectoryHandle('.lekhak-sync')).getFileHandle('folder-link.json');
        if(handle!==active)return;
        icon=document.createElement('span');icon.className='linked-editor-cloud';icon.setAttribute('role','status');icon.setAttribute('aria-live','polite');
        slot.prepend(icon);slot.classList.add('has-linked-cloud');render('pending','Cloud: checking saved changes…');
      }catch(error){if(handle===active)handle=null;return;}
    }
    if(icon&&Date.now()-lastRun>=15000)await sync();
    else if(icon?.dataset.state==='typing'&&Date.now()-lastInput>=1200)render('pending','Cloud: local changes are waiting to sync.');
  }
  document.getElementById('editor')?.addEventListener('input',()=>{
    if(root.LmDatabaseEditor?.active()){lastInput=Date.now();localPending=true;void watch();}
    else dirty(true);
  });
  root.addEventListener('lm-local-save-status',event=>{
    if(root.LmDatabaseEditor?.active()){
      localPending=event.detail==='dirty'||event.detail==='busy';
      void watch();return;
    }
    if(event.detail==='dirty'||event.detail==='busy')dirty(Date.now()-lastInput<1200);
    else if(event.detail==='saved'){localPending=false;lastRun=0;void watch();}
  });
  root.addEventListener('lm-cloud-save-status',()=>void watch());
  root.addEventListener('online',()=>{lastRun=0;void watch();});
  root.setInterval(()=>void watch(),1500);
  void watch();
})(window);
