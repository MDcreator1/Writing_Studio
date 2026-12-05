'use strict';

// Hidden frames retain their editor, undo history, selection and autosave timers.
window.createProjectTabsHost = function(root) {
  const records=[],subscribers=new Map(),closing=new Map();
  const storageKey='lm_open_project_tabs_v2';
  let saved;
  try{saved=JSON.parse(root.sessionStorage?.getItem(storageKey)||'null');}catch{}
  root.lmProjectTabsSkipBaseRestore=Boolean(saved?.base===root.location?.pathname+root.location?.search&&Array.isArray(saved.tabs)&&!saved.tabs.some(row=>row.id==='base'));
  let active=null,enabled=false,opening=null,restoring=false,restored=false;
  let openQueue=Promise.resolve();
  function queueOpen(action){const task=openQueue.catch(()=>{}).then(action);openQueue=task.catch(()=>{});return task;}
  const cloudIdentity=key=>{try{const value=JSON.parse(key);return JSON.stringify([value[0],value[1],value.at(-1)]);}catch{return null;}};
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
  function update(win,details){const record=recordFor(win);if(record&&!record.booting){Object.assign(record,details);emit();persist();}}
  async function findLocal(handle){
    for(const record of [...records,...closing.values()]){const other=record.handle||record.page?.handle();if(other&&await handle.isSameEntry(other))return record;}
  }
  async function create(source,details,launch,{url,background=false}={}){
    enabled=true;if(opening)throw new Error('Wait for the new project tab to finish opening.');
    const previous=active,frame=root.document.createElement('iframe');
    const record={...details,id:root.crypto.randomUUID(),frame,win:null,page:null,booting:true};
    frame.dataset.lmProjectTab=record.id;frame.className='project-tab-frame';frame.title=details.title||'Project editor';frame.allow='clipboard-read; clipboard-write';
    records.push(record);frame.hidden=true;frame.inert=true;frame.src=url||'home.html?projectTabBootstrap='+encodeURIComponent(record.id);
    const context=source.LmProjectTabPage.context();
    const boot=new Promise((resolve,reject)=>{
      let launched=false,timeout;
      const armTimeout=()=>{timeout=root.setTimeout(()=>reject(new Error('The editor did not load. Close this tab and try again.')),45000);};
      armTimeout();
      frame.addEventListener('load',async()=>{
        try{
          root.clearTimeout(timeout);
          record.win=frame.contentWindow;const page=record.win.LmProjectTabPage;
          if(!page)throw new Error('The project editor is unavailable. Refresh the app and try again.');record.page=page;
          if(!launched){launched=true;page.setContext(context);await launch(record.win);
            if(record.win.location.pathname.endsWith('/home.html')&&launch.projectExpected!==false){armTimeout();return;}}
          await page.ready?.();record.booting=false;await page.refresh();root.clearTimeout(timeout);resolve(record);
        }catch(error){root.clearTimeout(timeout);reject(error);}
      });
    });
    opening=boot;source.LmProjectTabPage.setOpening?.(true);source.document.getElementById('myFolderLibrary')?.close();
    root.document.body.append(frame);record.win=frame.contentWindow;emit();
    try{await boot;if(!background)activate(record.id);persist();return record;}
    catch(error){await record.page?.dispose().catch(()=>{});subscribers.delete(record.win);records.splice(records.indexOf(record),1);frame.remove();if(active===record.id)activate(previous);throw error;}
    finally{source.LmProjectTabPage.setOpening?.(false);opening=null;emit();}
  }
  async function openLocal(source,project){
    let existing=await findLocal(project.handle);
    if(!existing&&source.LmFolderSync&&[...records,...closing.values()].some(row=>row.cloudKey||row.page?.cloudKey?.())){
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
    if(!existing){
      const handle=options.linkedHandle||await source.readStoredDirectoryHandle?.('lekhak-linked-folder:'+JSON.stringify([connection.profile.instanceId,connection.profile.userId])+':'+id);
      if(handle)existing=await findLocal(handle);
    }
    if(existing?.closing){await existing.closeTask;return openCloud(source,id,type,connection,options);}
    if(existing)return focusExisting(source,existing);
    const recent=source.readAccountRecentProjects(connection).find(row=>(row.cloudId||row.id)===id);
    return create(source,{cloudKey:key,title:recent?.title||'Opening project…'},win=>win.LmDatabasePanel.openHomeProject(id,type,connection,{...options,projectTabBootstrap:true}));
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
          const url=new URL(entry.url,root.location.href);
          if(url.origin!==root.location.origin||!['home.html','story-novel-project-editor.html','news-article-editor.html'].includes(url.pathname.split('/').at(-1)))continue;
          if(entry.cloudKey){
            let identity;try{identity=JSON.parse(entry.cloudKey);}catch{continue;}
            const connection=await Promise.resolve(root.LmDatabaseProfiles?.resume(identity[2])).catch(()=>null);
            if(!connection||connection.profile.instanceId!==identity[0]||connection.profile.userId!==identity[1])continue;
          }
          let existing=entry.cloudKey?findCloud(entry.cloudKey):null;if(existing?.failed)existing=null;
          const localId=url.searchParams.get('localProject');
          if(!existing&&localId){
            const handle=await root.readStoredDirectoryHandle?.('local-library-handle:'+localId);
            if(handle)existing=await findLocal(handle);if(existing?.failed)existing=null;
          }
          if(existing){mapping.set(entry.id,existing.id);if(entry.id===saved.active){activate(existing.id);root.LmEditorStartup?.finishTabs();}continue;}
          try{const launch=async()=>{};launch.projectExpected=false;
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
  return Object.freeze({register,update,activate,close,openLocal:(...args)=>queueOpen(()=>openLocal(...args)),openCloud:(...args)=>queueOpen(()=>openCloud(...args)),openLocalFile:(...args)=>queueOpen(()=>openLocalFile(...args)),openHome,restore,
    shouldIntercept:win=>enabled&&!(win.innerWidth<=940)&&!recordFor(win)?.booting,enable(){enabled=true;},snapshot:()=>({records:[...records],active}),detach:win=>subscribers.delete(win)});
};
