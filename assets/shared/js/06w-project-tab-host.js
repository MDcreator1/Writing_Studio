'use strict';

// Hidden frames retain their editor, undo history, selection and autosave timers.
window.createProjectTabsHost = function(root) {
  const records=[],subscribers=new Map(),closing=new Map();
  const storageKey='lm_open_project_tabs_v2';
  const cloudParts = key => {
    try {
      const parts = JSON.parse(key);
      return Array.isArray(parts) && parts.length === 4 &&
        parts.every(part => typeof part === 'string' && part.trim()) ? parts : null;
    } catch { return null; }
  };
  function savedTabState(value) {
    if (value?.base !== root.location?.pathname + root.location?.search || !Array.isArray(value.tabs)) return null;
    const tabs = new Map();
    for (const row of value.tabs) {
      if (!row || typeof row.id !== 'string' || !row.id.trim() || tabs.has(row.id)) continue;
      if (row.id !== 'base') {
        if (typeof row.url !== 'string' || !row.url.trim()) continue;
        try {
          const url = new URL(row.url, root.location.href);
          if (url.origin !== root.location.origin || url.username || url.password ||
            !['home.html','story-novel-project-editor.html','news-article-editor.html'].includes(url.pathname.split('/').at(-1))) continue;
          if(root.hasLocalProjectSessionChoice?.()&&(row.cloudKey||['localProfile','linkedProfile','linkedProject','databaseProject','databaseProfile'].some(key=>url.searchParams.has(key))))continue;
          const cloudProject = url.searchParams.get('databaseProject');
          const cloudProfile = url.searchParams.get('databaseProfile');
          if (cloudProject || cloudProfile) {
            const identity = cloudParts(row.cloudKey);
            if (!identity || (cloudProject && cloudProject !== identity[3]) ||
              (cloudProfile && cloudProfile !== identity[2])) continue;
          }
        } catch { continue; }
        if (row.cloudKey != null && !cloudParts(row.cloudKey)) continue;
      }
      tabs.set(row.id, { ...row, title: typeof row.title === 'string' ? row.title : 'Project' });
    }
    return tabs.size ? { base: value.base, tabs: [...tabs.values()], active: tabs.has(value.active) ? value.active : null } : null;
  }
  let saved;
  try{saved=savedTabState(JSON.parse(root.sessionStorage?.getItem(storageKey)||'null'));}catch{}
  root.lmProjectTabsSkipBaseRestore=Boolean(saved&&!saved.tabs.some(row=>row.id==='base'));
  let active=null,enabled=false,opening=null,restoring=false,restored=false;
  let openQueue=Promise.resolve();
  function queueOpen(action){const task=openQueue.catch(()=>{}).then(action);openQueue=task.catch(()=>{});return task;}
  const cloudIdentity=key=>{const value=cloudParts(key);return value?JSON.stringify([value[0],value[1],value[3]]):null;};
  const findCloud=key=>[...records,...closing.values()].find(record=>cloudIdentity(record.page?.cloudKey?.()||record.cloudKey)===cloudIdentity(key));
  function focusExisting(source,record){activate(record.id);source.document.getElementById('myFolderLibrary')?.close();return record;}
  function persist(){
    if(restoring||!restored)return;
    try{root.sessionStorage?.setItem(storageKey,JSON.stringify({base:root.location.pathname+root.location.search,active,
      tabs:records.filter(record=>!record.booting&&!record.failed).map(record=>({id:record.id,title:record.title,url:record.url,home:record.home,cloudKey:record.cloudKey}))}));}catch(error){console.warn('Could not remember open tabs',error);}
  }
  const recordFor=win=>records.find(record=>record.win===win);
  const emit=()=>{for(const [win,render] of subscribers){try{render(records,active);}catch(error){console.warn('Project tab render failed',error);if(win.closed)subscribers.delete(win);}}};
  function activate(id){
    const target=records.find(record=>record.id===id);if(!target||target.closing||target.booting||target.failed)return;
    if(active!==id)records.find(record=>record.id===active)?.page?.suspend();
    active=id;
    for(const record of records)if(record.frame){record.frame.hidden=record!==target;record.frame.inert=record!==target;}
    const wrapper=root.document.getElementById('projectTabBasePage');
    if(wrapper){wrapper.inert=Boolean(target.frame);wrapper.setAttribute('aria-hidden',String(Boolean(target.frame)));}
    emit();persist();target.win?.dispatchEvent(new target.win.Event('lm-project-tab-activated'));
  }
  function register(win,page,render){
    let record=recordFor(win);
    if(!record){
      const home=win.location?.pathname?.endsWith('/home.html');
      const previous=saved?.base===root.location.pathname+root.location.search?saved.tabs?.find(row=>row.id==='base'):null;
      record={id:'base',win,title:previous?.title||(home?'New tab':'Loading project…'),page,booting:false,restoring:!home};records.push(record);active=record.id;
    }
    record.page=page;subscribers.set(win,render);emit();return record;
  }
  function update(win,details){const record=recordFor(win);if(record&&!record.booting){Object.assign(record,details);if(details.home===false)enabled=true;emit();persist();}}
  const sameFolder = (handle, other) => root.boundedProjectFolderRead(() => handle.isSameEntry(other));
  async function findLocal(handle){
    for(const record of [...records,...closing.values()]){const other=record.handle||record.page?.handle();if(other&&await sameFolder(handle,other))return record;}
  }
  const pendingFolders = new Set();
  function queueFolderOpen(handle, action) {
    const pending = { handle };
    pendingFolders.add(pending);
    return queueOpen(action).finally(() => pendingFolders.delete(pending));
  }
  async function assertFolderClosed(handle) {
    for (const { handle: pending } of pendingFolders) {
      if (!pending || await sameFolder(handle,pending)) throw new Error('Wait for the project tab to finish opening before moving or deleting its folder.');
    }
    for (const record of [...records, ...closing.values()]) {
      const current = record.win?.LmProjectTabPage?.handle?.() || record.page?.handle?.();
      for (const candidate of new Set([record.handle, current])) {
        if (candidate && await sameFolder(handle,candidate)) throw new Error('Close this project in all tabs before moving or deleting its folder.');
      }
      if (!record.home && !record.failed && (record.booting || record.restoring) && !record.handle && !current) {
        throw new Error('Wait for the project tab to finish opening before moving or deleting a folder.');
      }
    }
  }
  async function create(source,details,launch,{url,background=false}={}){
    enabled=true;if(opening)throw new Error('Wait for the new project tab to finish opening.');
    const previous=active,frame=root.document.createElement('iframe');
    const record={...details,id:root.crypto.randomUUID(),frame,win:null,page:null,booting:true};
    frame.dataset.lmProjectTab=record.id;frame.className='project-tab-frame';frame.title=details.title||'Project editor';frame.allow='clipboard-read; clipboard-write';
    records.push(record);frame.hidden=true;frame.inert=true;frame.src=url||'home.html?projectTabBootstrap='+encodeURIComponent(record.id);
    const context=source.LmProjectTabPage.context();
    let stage='Loading the project page';
    const report=value=>{stage=value;source.LmProjectTabPage.setOpening?.(true,value+'…');};record.reportOpening=report;
    const boot=new Promise((resolve,reject)=>{
      let launched=false,timeout,completed=false;
      const armTimeout=()=>{timeout=root.setTimeout(()=>{completed=true;reject(new Error('The editor did not load: '+stage+'. Close this tab and try again.'));},45000);};
      const prompts=new Set();
      record.showOpeningPrompt=dialog=>{
        if(completed||prompts.has(dialog))return;
        prompts.add(dialog);root.clearTimeout(timeout);
        frame.hidden=false;frame.inert=false;frame.classList.add('project-tab-prompt-frame');
        record.win.document.body.classList.add('project-tab-prompt-only');
        dialog.addEventListener('close',()=>{
          prompts.delete(dialog);if(prompts.size)return;
          frame.classList.remove('project-tab-prompt-frame');record.win.document.body.classList.remove('project-tab-prompt-only');
          if(record.booting){frame.hidden=true;frame.inert=true;}
          if(!completed)armTimeout();
        },{once:true});
      };
      armTimeout();
      frame.addEventListener('load',async()=>{
        if(completed)return;
        try{
          record.win=frame.contentWindow;const page=record.win.LmProjectTabPage;
          if(!page)throw new Error('The project editor is unavailable. Refresh the app and try again.');record.page=page;
          if(!launched){launched=true;page.setContext(context);report('Opening the selected project');await launch(record.win);
            if(record.win.location.pathname.endsWith('/home.html')&&launch.projectExpected!==false)return;}
          // Navigation replaces the page realm. Do not finish boot against the
          // old Home page API retained by the first load callback.
          const currentPage=record.win.LmProjectTabPage;
          if(currentPage!==page)return;
          report('Waiting for the editor to become ready');await currentPage.ready?.();
          if(completed||record.win.LmProjectTabPage!==currentPage)return;
          record.page=currentPage;record.booting=false;report('Updating the project tab');await currentPage.refresh();
          completed=true;root.clearTimeout(timeout);resolve(record);
        }catch(error){completed=true;root.clearTimeout(timeout);reject(error);}
      });
    });
    opening=boot;source.LmProjectTabPage.setOpening?.(true);source.document.getElementById('myFolderLibrary')?.close();
    root.document.body.append(frame);record.win=frame.contentWindow;emit();
    try{await boot;if(!background)activate(record.id);persist();return record;}
    catch(error){void Promise.resolve(record.page?.dispose()).catch(()=>{});subscribers.delete(record.win);const index=records.indexOf(record);if(index>=0)records.splice(index,1);frame.remove();if(active===record.id)activate(previous);throw error;}
    finally{frame.classList.remove('project-tab-prompt-frame');record.win?.document?.body?.classList.remove('project-tab-prompt-only');source.LmProjectTabPage.setOpening?.(false);opening=null;emit();}
  }
  async function openLocal(source,project){
    if(source.isLocalOnlyProjectSession?.())project={...project,localOnly:true,askCloudUpload:false};
    let existing=await findLocal(project.handle);
    if(!existing&&!project.localOnly&&source.LmFolderSync&&[...records,...closing.values()].some(row=>row.cloudKey||row.page?.cloudKey?.())){
      const connection=project.accountConnection||project.linkedConnection||await source.recentProjectsConnection?.();
      if(connection){
        const engine=source.LmFolderSync.create(project.handle,connection);
        try{
          const link=await engine.readLink();
          if(link&&!link.initializing&&JSON.stringify(link.account)===JSON.stringify([connection.profile.instanceId,connection.profile.userId]))
            existing=findCloud(JSON.stringify([connection.profile.instanceId,connection.profile.userId,connection.profile.id,link.projectId]));
        }catch(error){console.warn('Tab folder-link identity unavailable:',error.message);}
        finally{await engine.close();}
      }
    }
    if(existing?.closing){await existing.closeTask;return openLocal(source,project);}
    if(existing)return focusExisting(source,existing);
    if(!await source.verifyProjectPermission(project.handle,true))throw new Error('Allow folder access before opening this project.');
    const manifest=await source.readProjectManifestFromDirectory(project.handle);
    if(project.typeFolderName===undefined){
      const workspace=source.LmProjectTabPage.context().workspace;
      const relative=await workspace?.resolve(project.handle);
      project={...project,typeFolderName:relative?.length?relative.slice(0,-1).join('/'):source.externalProjectScope?.(project)||''};
    }
    return create(source,{handle:project.handle,title:manifest.title||project.handle.name},win=>win.openProjectFromLibrary(async()=>({...project,projectTabBootstrap:true}),{throwErrors:true}));
  }
  async function openCloud(source,id,type,connection,options={}){
    if(!connection)throw new Error('Connect to the database first.');
    const key=JSON.stringify([connection.profile.instanceId,connection.profile.userId,connection.profile.id,id]);
    let existing=findCloud(key);
    let linkedHandle;
    if(!existing){
      linkedHandle=options.linkedHandle||await source.readStoredDirectoryHandle?.('lekhak-linked-folder:'+JSON.stringify([connection.profile.instanceId,connection.profile.userId])+':'+id);
      if(linkedHandle)existing=await findLocal(linkedHandle);
    }
    if(existing?.closing){await existing.closeTask;return openCloud(source,id,type,connection,options);}
    if(existing)return focusExisting(source,existing);
    const recent=source.readAccountRecentProjects(connection).find(row=>(row.cloudId||row.id)===id);
    return create(source,{cloudKey:key,handle:linkedHandle,title:recent?.title||'Opening project…'},win=>win.LmDatabasePanel.openHomeProject(id,type,connection,{...options,projectTabBootstrap:true}));
  }
  async function openHome(source){
    const existing=records.find(record=>record.home);
    if(existing){activate(existing.id);return existing;}
    const launch=async()=>{};launch.projectExpected=false;
    return create(source,{title:'New tab',home:true},launch);
  }
  async function openLocalFile(source,project){
    const record=await openLocal(source,project);
    await record?.win?.LmLocalFileProject?.refreshFromDisk(project.fileId);
    return record;
  }
  async function close(id){
    const record=records.find(item=>item.id===id);if(!record||record.booting||record.closing)return;
    record.closing=true;let fallback;
    const index=records.indexOf(record);records.splice(index,1);closing.set(id,record);
    record.frame&&(record.frame.hidden=true);record.page?.suspend();
    if(active===id){
      const neighbour=records[Math.max(0,index-1)]||records[0];
      if(neighbour)activate(neighbour.id);
      else {active=null;fallback=openHome(root);fallback.catch(error=>root.showMiniReminder?.(error.message));}
    }
    emit();persist();
    record.closeTask=(async()=>{try{
      // Navigation replaces the frame's realm. Always use its current page,
      // even if the previous Home load callback is still finishing.
      const page=record.win.LmProjectTabPage||record.page;
      await page.prepareClose();await page.dispose();
      subscribers.delete(record.win);record.frame?.remove();
    }catch(error){
      // A failed save keeps the original live editor available for recovery.
      records.splice(Math.min(index,records.length),0,record);
      const visible=records.find(row=>row.id===active)?.win||root;
      visible.showMiniReminder?.('Tab could not finish saving. It has been restored: '+error.message);
    }finally{closing.delete(id);record.closing=false;emit();persist();}})();
    await record.closeTask;await fallback;
  }
  async function closeAll(){
    if(opening)throw new Error('Wait for the project to finish opening before logging out.');
    await Promise.all([...closing.values()].map(record=>record.closeTask));
    const projects=records.filter(record=>!record.home);
    // Save every editor before removing any frame or changing account state.
    for(const record of projects)await (record.win.LmProjectTabPage||record.page).prepareClose();
    for(const record of projects){
      await (record.win.LmProjectTabPage||record.page).dispose();
      subscribers.delete(record.win);record.frame?.remove();
      records.splice(records.indexOf(record),1);
    }
    enabled=false;saved=null;root.lmProjectTabsSkipBaseRestore=false;
    active=null;
    const home=records.find(record=>record.home);
    if(home)activate(home.id);
    emit();persist();
    // Do not restore another account's editors on a subsequent reload.
    root.sessionStorage?.removeItem?.(storageKey);
  }
  async function restore({baseFailed=false}={}){
    if(restoring||restored)return;
    restoring=true;
    const mapping=new Map([['base','base']]);
    const usable=record=>record&&!record.booting&&!record.failed;
    const localFiles=record=>record.title==='Local File Project'||Boolean(record.win?.LmLocalFileProject?.active?.());
    const baseRecord=records.find(record=>record.id==='base');
    if(baseRecord&&(baseFailed||root.lmProjectTabsSkipBaseRestore)){baseRecord.failed=true;baseRecord.title=baseFailed?'Project unavailable':'Loading saved project…';}
    try{
      if(saved?.base===root.location.pathname+root.location.search&&Array.isArray(saved.tabs)){
        const base=saved.tabs.find(row=>row.id==='base');
        if(!base&&baseRecord)baseRecord.title='Loading saved project…';
        const priority=entry=>entry.id===saved.active?0:entry.title==='Local File Project'?1:2;
        const entries=[...saved.tabs].sort((a,b)=>priority(a)-priority(b));
        for(const entry of entries){
          if(entry.id==='base'||!entry.url)continue;
          try {
            const url=new URL(entry.url,root.location.href);
            if(entry.cloudKey){
              const identity=cloudParts(entry.cloudKey);
              const connection=await root.recentProjectsConnection?.()||await root.LmDatabaseProfiles?.currentSession?.();
              if(connection?.profile.id!==identity[2])continue;
              if(!connection||connection.profile.instanceId!==identity[0]||connection.profile.userId!==identity[1])continue;
            }
            let existing=entry.cloudKey?findCloud(entry.cloudKey):null;if(existing?.failed)existing=null;
            const localId=url.searchParams.get('localProject');
            if(!existing&&localId){
              const profileId=url.searchParams.get('localProfile');
              const account=profileId?(await root.recentProjectsConnection?.()||await root.LmDatabaseProfiles?.currentSession?.()):null;
              if(profileId&&profileId!==account?.profile.id)continue;
              const handle=account?await root.readAccountHandle(account,localId):await root.readStoredDirectoryHandle?.('local-library-handle:'+localId);
              if(handle)existing=await findLocal(handle);if(existing?.failed)existing=null;
            }
            if(existing){mapping.set(entry.id,existing.id);if(entry.id===saved.active){activate(existing.id);root.LmEditorStartup?.finishTabs();}continue;}
            const launch=async()=>{};launch.projectExpected=false;
              const record=await create(root,{title:entry.title,home:entry.home,cloudKey:entry.cloudKey},launch,{url:url.pathname+url.search,background:true});mapping.set(entry.id,record.id);
              if(entry.id===saved.active||(!usable(records.find(row=>row.id===mapping.get(saved.active)))&&localFiles(record))){activate(record.id);root.LmEditorStartup?.finishTabs();}
          }catch(error){root.showMiniReminder?.('Could not restore '+entry.title+': '+error.message);}
        }
        if((root.lmProjectTabsSkipBaseRestore||baseFailed)&&records.some(row=>row.frame&&usable(row))){
          const index=records.findIndex(row=>row.id==='base');
          if(index>=0){subscribers.delete(records[index].win);records.splice(index,1);}
        }
        const order=new Map(saved.tabs.map((entry,index)=>[mapping.get(entry.id),index]));records.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity));
        enabled=records.length>1;
        const selected=records.find(row=>row.id===mapping.get(saved.active)&&usable(row));
        const fallback=records.find(row=>usable(row)&&localFiles(row))||records.find(row=>usable(row)&&!row.home)||records.find(usable);
        activate((selected||fallback)?.id);
        if(!selected&&!fallback&&root.lmProjectTabsSkipBaseRestore)root.showEditorProjectLoadFailure?.('The saved projects could not be opened. Return Home and choose a project again.');
      }
    }finally{restoring=false;restored=true;root.LmEditorStartup?.finishTabs();persist();emit();}
  }
  root.addEventListener?.('beforeunload',event=>{if(closing.size||opening){event.preventDefault();event.returnValue='';}});
  return Object.freeze({register,update,activate,close,closeAll,assertFolderClosed,showOpeningPrompt(win,dialog){recordFor(win)?.showOpeningPrompt?.(dialog);},reportOpening(win,stage){const record=recordFor(win);if(record?.booting)record.reportOpening?.(stage);},openLocal:(source,project)=>queueFolderOpen(project.handle,()=>openLocal(source,project)),openCloud:(...args)=>queueFolderOpen(args[4]?.linkedHandle,()=>openCloud(...args)),openLocalFile:(source,project)=>queueFolderOpen(project.handle,()=>openLocalFile(source,project)),openHome,restore,
    shouldIntercept:win=>enabled&&!(win.innerWidth<=940)&&!recordFor(win)?.booting,enable(){enabled=true;},snapshot:()=>({records:[...records],active}),detach:win=>subscribers.delete(win)});
};
