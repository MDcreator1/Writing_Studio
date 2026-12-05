'use strict';

(function initializeDatabasePanel(root) {
  let dialog=null;
  let folderSession=null;
  let folderTimer=null;
  const folderSessions=new Map();
  const rateLimitMessage='The server request limit was reached. Try again in one minute.';
  const folderKey=profile=>'lekhak-linked-folder:'+JSON.stringify([profile.instanceId,profile.userId]);
  async function projectLinkModes(connection){
    if(!(connection?.capabilities?.schemaVersion>=11))return [];
    return (await connection.adapter.request('/workspace/project-links')).projects;
  }
  async function assertProjectFolderLinked(connection,id){
    if(!(connection?.capabilities?.schemaVersion>=11))return;
    const mode=(await projectLinkModes(connection)).find(row=>row.id===id);
    if(mode?.cloudOnly)throw Object.assign(new Error('This project is Cloud Only. Its local folder is no longer linked.'),{code:'link_disabled'});
    if(!mode){
      const saved=await connection.adapter.request('/workspace/project-links',{method:'POST',body:{id,cloudOnly:false,registerOnly:true}});
      if(saved.cloudOnly)throw Object.assign(new Error('This project is Cloud Only. Its local folder is no longer linked.'),{code:'link_disabled'});
    }
  }
  async function makeProjectCloudOnly(id,connection,handle){
    if(!(connection?.capabilities?.schemaVersion>=11))throw new Error('Update the storage server before changing this project to Cloud Only.');
    const key=folderKey(connection.profile),savedKey=key+':'+id;
    const session=folderSessions.get(savedKey);
    if(session)session.retryAt=Infinity;
    try{
      await session?.task;
      // This durable cloud flag also stops synchronization from old local link files.
      await connection.adapter.request('/workspace/project-links',{method:'POST',body:{id,cloudOnly:true}});
      if(handle)try{
        if(await boundedProjectFolderRead(()=>handle.queryPermission({mode:'readwrite'}))==='granted'){
          const directory=await handle.getDirectoryHandle('.lekhak-sync');
          const link=JSON.parse(await (await (await directory.getFileHandle('folder-link.json')).getFile()).text());
          if(link.projectId===id&&JSON.stringify(link.account)===JSON.stringify([connection.profile.instanceId,connection.profile.userId]))await directory.removeEntry('folder-link.json');
        }
      }catch(error){console.warn('Cloud-only mode is saved; local link cleanup deferred:',error.message);}
      folderSessions.delete(savedKey);if(folderSession===session)folderSession=[...folderSessions.values()].at(-1)||null;
      await deleteStoredDirectoryHandle(savedKey);
      await deleteStoredDirectoryHandle('external-project:'+JSON.stringify([connection.profile.instanceId,connection.profile.userId])+':'+id);
      localStorage.setItem(key+':projects',JSON.stringify(JSON.parse(localStorage.getItem(key+':projects')||'[]').filter(value=>value!==savedKey)));
      root.rememberAccountRecentProject?.(connection,{id,cloudId:id,source:'cloud',linked:false});
    }catch(error){if(session&&folderSessions.has(savedKey))session.retryAt=0;throw error;}
  }
  function stopFolderSync(){
    clearInterval(folderTimer);
    folderTimer=null;
    folderSession=null;
    for(const session of folderSessions.values())void Promise.resolve(session.task).catch(()=>{}).then(()=>session.engine?.close?.());
    folderSessions.clear();
  }
  async function runFolderSync(session, options){
    if(session.task){
      if(!options)return session.task;
      await session.task.catch(()=>{});
      if(!folderSessions.has(session.id))throw new Error('Folder connection बदल गया।');
    }
    session.task=(async()=>{
      try{
        session.result=await session.engine.sync({ ...options, onProgress:message=>session.progress?.(message) });
        session.error='';
        session.missingPath=null;
        return session.result;
      }catch(error){
        if(error.status===429)session.retryAt=Date.now()+60000;
        session.missingPath=error.missingPath||null;
        session.error=error.status===429?rateLimitMessage:error.message;
        throw error;
      }
      finally{session.task=null;session.render?.();}
    })();
    return session.task;
  }
  const style=document.createElement('style');
  style.textContent='[data-database-disabled]{opacity:.45!important;cursor:not-allowed!important}';
  document.head.append(style);
  style.textContent+='body[data-database-editor] #ai-panel,body[data-database-editor] #aiBtn{display:none!important}';
  function element(tag,text,attributes={}){
    const node=document.createElement(tag);if(text)node.textContent=text;
    for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
    return node;
  }
  function createAppPanel(label){
    const previous=document.activeElement;
    const panel=element('section','',{role:'region','aria-label':label,tabindex:'-1'});
    panel.classList.add('lm-app-panel');
    panel.open=true;
    panel.close=()=>{
      if(!panel.open)return;
      panel.open=false;
      panel.remove();
      queueMicrotask(()=>panel.dispatchEvent(new Event('close')));
      if(previous?.isConnected)previous.focus({preventScroll:true});
    };
    panel.addEventListener('keydown',event=>{
      if(event.key!=='Escape')return;
      event.preventDefault();
      event.stopPropagation();
      if(panel.dispatchEvent(new Event('cancel',{cancelable:true})))panel.close();
    });
    return panel;
  }
  root.LmAppPanel=Object.freeze({create:createAppPanel});
  let homeConnection=null;
  let homeSynced=false;
  const localOnlyKey=profile=>folderKey(profile)+':without-sync';
  function homeLocalOnly(){
    return Boolean(homeConnection && localStorage.getItem(localOnlyKey(homeConnection.profile))==='true');
  }
  async function continueWithoutFolderSync(handle, connection){
    if(connection!==homeConnection)throw new Error('The account changed. Choose the folder again.');
    const running=[...folderSessions.values()].map(session=>session.task).filter(Boolean);
    stopFolderSync();
    await Promise.allSettled(running);
    if(connection!==homeConnection)throw new Error('The account changed. Choose the folder again.');
    localStorage.setItem(localOnlyKey(connection.profile),'true');
    homeSynced=false;
    await loadWorkspaceFolder(handle);
    await saveStoredDirectoryHandle(handle,localOnlyKey(connection.profile)+':workspace');
    localStorage.removeItem(folderKey(connection.profile)+':workspace-detached');
    updateHomeStorage();
  }
  function updateHomeStorage(){
    root.requestProjectTabsRefresh?.();
    if(!isHomePage())return;
    const library=document.getElementById('storyLibraryBtn');
    if(library)library.hidden=!(workspaceDirectoryHandle||homeConnection);
    const active=Boolean(workspaceDirectoryHandle||homeConnection);
    const profile=document.getElementById('homeProfileButton');
    if(profile){
      profile.textContent=active?(homeConnection?.profile.name?.[0]||'G').toUpperCase():'Login';
      profile.classList.toggle('is-profile',active);
      profile.setAttribute('aria-label',active?'Open profile':'Login');
    }
    const folder=document.getElementById('projectBtn');
    if(folder){
      folder.hidden=!active;
      const label=homeConnection?(homeSynced?'Change synced folder':'Link local folder'):'Open workspace folder';
      folder.title=label;folder.setAttribute('aria-label',label);
    }
    const tabs=document.getElementById('homeRecentStorageTabs');
    if(tabs)tabs.hidden=true;
  }
  async function clearHomeFolder(){
    workspaceDirectoryHandle=null;
    clearActiveStoryState();
    await deleteStoredDirectoryHandle(WORKSPACE_HANDLE_KEY);
    await deleteStoredDirectoryHandle(PROJECT_HANDLE_KEY);
    localStorage.removeItem(WORKSPACE_FOLDER_KEY);
    localStorage.removeItem(PROJECT_MODE_KEY);
    updateHomeStorage();
  }
  async function disconnectHome(){
    setHomeMenuStatus();
    const active=homeConnection;
    const running=[...folderSessions.values()].map(session=>session.task).filter(Boolean);
    stopFolderSync();
    await Promise.allSettled(running);
    if(active?.role)await active.adapter.request('/logout',{method:'POST'}).catch(()=>{});
    if(active)root.LmDatabaseProfiles.disconnect(active.profile.id);
    homeConnection=null;
    homeSynced=false;
    root.setLocalProjectSession?.(true);
    await clearHomeFolder();
    closeStoryLibraryPanel();
    closeHomeRecentProjectsPanel();
    closeStoryInfoModal();
  }

  async function homeProjects(){
    if(!homeConnection)return [];
    const rows=[];
    let after;
    do {
      const page=await homeConnection.adapter.listProjects(after);
      rows.push(...page.projects);
      after=page.projects.length===50?page.projects.at(-1).id:null;
    }while(after);
    return rows;
  }
  async function linkedFolderForOpen(handle,projectId,connection){
    try{
      if(await boundedProjectFolderRead(()=>handle.queryPermission({mode:'readwrite'}))==='granted')return handle;
    }catch{/* A stale browser handle needs a fresh user gesture or a replacement folder. */}
    return new Promise((resolve,reject)=>{
      const panel=element('dialog','',{class:'project-gate-card linked-folder-access-card','data-database-ui':'true','aria-label':'Reconnect linked folder'});
      const head=element('header','',{class:'linked-folder-access-head'});
      const close=element('button','',{type:'button',class:'linked-folder-access-close','aria-label':'Close folder access'});
      close.innerHTML=typeof root.lmIcon==='function'?root.lmIcon('close'):'×';
      head.append(element('h2','Reconnect linked folder'),close);panel.append(head);
      panel.append(element('p','Allow access to the saved local folder, or select it again to compare local and cloud changes.'));
      const status=element('p','',{role:'alert'});
      const actions=element('div','',{class:'linked-folder-access-actions'});
      const allow=element('button','Allow Folder Access',{type:'button'});
      const choose=element('button','Reconnect Folder',{type:'button'});
      const cloudOnly=element('button','Make Cloud Only',{type:'button',class:'linked-folder-cloud-only'});
      let finished=false;
      let busy=false;
      const setBusy=value=>{busy=value;for(const button of [close,allow,choose,cloudOnly])button.disabled=value;};
      close.onclick=()=>{if(!busy)panel.close();};
      panel.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
      const accept=async candidate=>{
        const engine=root.LmFolderSync.create(candidate,connection);
        try{
          const link=await boundedProjectFolderRead(()=>engine.readLink());
          if(!link||link.initializing||link.projectId!==projectId||JSON.stringify(link.account)!==JSON.stringify([connection.profile.instanceId,connection.profile.userId]))
            throw new Error('Choose the original linked project folder containing its .lekhak-sync link.');
          await root.LmDatabasePanel.rememberLibraryFolder(candidate,projectId,connection);
          finished=true;panel.close();resolve(candidate);
        }finally{await engine.close();}
      };
      allow.onclick=async()=>{
        setBusy(true);status.textContent='Waiting for folder access…';
        try{
          // Start the browser prompt directly from this button's user gesture.
          const request=handle.requestPermission({mode:'readwrite'});
          if(await boundedProjectFolderRead(()=>request)!=='granted')throw new Error('Folder access was not granted. Select Reconnect Folder to choose it again.');
          await accept(handle);
        }catch(error){status.textContent=error.message;}
        finally{setBusy(false);}
      };
      choose.onclick=async()=>{
        setBusy(true);status.textContent='';
        try{
          const candidate=await root.showDirectoryPicker({mode:'readwrite'});
          await accept(candidate);
        }catch(error){if(error.name!=='AbortError')status.textContent=error.message;}
        finally{setBusy(false);}
      };
      cloudOnly.onclick=async()=>{
        setBusy(true);status.textContent='Removing the folder link…';
        try{await makeProjectCloudOnly(projectId,connection,handle);finished=true;panel.close();resolve(null);}
        catch(error){status.textContent=error.message;}
        finally{setBusy(false);}
      };
      actions.append(allow,choose,cloudOnly);panel.append(status,actions);
      panel.addEventListener('close',()=>{
        panel.remove();
        if(!finished)reject(Object.assign(new Error('Project opening cancelled.'),{code:'review_cancelled'}));
      },{once:true});
      document.body.append(panel);panel.showModal();
    });
  }
  let projectOpening=null;
  async function openHomeProject(id,type,connection=homeConnection,options={}){
    if(!options.projectTabBootstrap&&!options.libraryContinuation&&root.LmProjectTabsHost?.shouldIntercept(root)){
      return root.LmProjectTabsHost.openCloud(root,id,type,connection,options);
    }
    if(projectOpening)return projectOpening;
    const library=document.getElementById('myFolderLibrary');
    const status=library?.open?library.querySelector('[role="alert"]'):null;
    const triggerButton=options.triggerButton||library?.openingProjectButton;
    const report=(message,busy=true)=>{
      if(root.setLibraryProjectOpenStatus?.(message,{busy,button:triggerButton}))return;
      if(status)status.textContent=message;
    };
    const step=async(message,action,{bounded=false}={})=>{
      report(message);
      let timeout;
      try{if(!bounded)return await action();
        return await Promise.race([action(),new Promise((_,reject)=>{
        timeout=setTimeout(()=>reject(new Error(message+' is taking too long. Reopen My Library and try again.')),20000);
      })]);}
      finally{clearTimeout(timeout);}
    };
    const task=(async()=>{
      try{
        if(!connection)throw new Error('Connect to the database first.');
        root.setLocalProjectSession?.(false);
        if(root.LmDatabaseEditor?.active())await step('Saving the current project',()=>root.LmDatabaseEditor.prepareLeave());
        let linkedHandle=options.linkedHandle;
        const linkMode=(await projectLinkModes(connection)).find(row=>row.id===id);
        if(linkMode?.cloudOnly)linkedHandle=null;
        if(!linkedHandle&&!linkMode?.cloudOnly)linkedHandle=await step('Checking this device’s linked folder',()=>readStoredDirectoryHandle(folderKey(connection.profile)+':'+id),{bounded:true});
        if(options.requireLinked&&!linkedHandle&&!linkMode?.cloudOnly)throw new Error('The linked folder connection is unavailable on this device. Reconnect it from My Library.');
        if(linkedHandle)linkedHandle=await step('Checking local folder permission',()=>linkedFolderForOpen(linkedHandle,id,connection));
        if(linkedHandle){
          const engine=root.LmFolderSync.create(linkedHandle,connection);
          try{
            const link=await step('Reading the local project link',()=>engine.readLink(),{bounded:true});
            if(!link||link.initializing||link.projectId!==id)throw new Error('The local folder link changed. Reopen My Library.');
            localStorage.removeItem(localOnlyKey(connection.profile));
            report('Opening the linked local and cloud project…');
            if(isHomePage()){
              // Review once in the destination editor, where its lease and result stay active.
              const manifest=await step('Reading project type',()=>readProjectManifestFromDirectory(linkedHandle),{bounded:true});
              await saveStoredDirectoryHandle(linkedHandle,folderKey(connection.profile)+':'+id);
              location.href=(manifest.type==='news'?'news-article-editor.html':'story-novel-project-editor.html')+'?'+
                new URLSearchParams({linkedProfile:connection.profile.id,linkedProject:id});
              return;
            }
            let typeFolderName=options.typeFolderName;
            if(typeFolderName===undefined&&typeof workspaceDirectoryHandle!=='undefined'&&workspaceDirectoryHandle){
              const relative=await boundedProjectFolderRead(()=>workspaceDirectoryHandle.resolve(linkedHandle));
              if(relative)typeFolderName=relative.slice(0,-1).join('/');
            }
            try{
              return await root.openProjectFromLibrary(async()=>({
                handle:linkedHandle,typeFolderName:typeFolderName??externalProjectScope({id}),
                linkedOpen:true,linkedConnection:connection
              }),{throwErrors:true,continuation:!!options.libraryContinuation});
            }catch(error){
              error.openCloudCopy=async()=>{
                const projectType=type||(await connection.adapter.manifest(id)).project.type;
                location.href=(projectType==='news'?'news-article-editor.html':'story-novel-project-editor.html')+'?'+
                  new URLSearchParams({databaseProfile:connection.profile.id,databaseProject:id});
              };
              if(error.missingPath){
                const path=error.missingPath;
                error.recoverMissingLocalFile=async()=>{
                  const recovery=root.LmFolderSync.create(linkedHandle,connection);
                  try{await recovery.recoverMissingFile(path);}finally{await recovery.close();}
                };
              }
              throw error;
            }
          }finally{await engine.close();}
        }
        const store=await step('Opening saved project data',()=>root.LmWorkingStore.open());
        try{
          if(!type)type=(await connection.adapter.manifest(id)).project.type;
          const workspace=root.LmRemoteWorkspace.create({connection,store});
          await step('Loading the selected document',()=>type==='news'
            ?workspace.openProject(id,{refresh:true,lazy:true})
            :root.LmDatabaseEditor.prepareNavigation(workspace,connection.profile.id,id));
          report('Opening the editor…');
          location.href=(type==='news'?'news-article-editor.html':'story-novel-project-editor.html')+'?'+
            new URLSearchParams({databaseProfile:connection.profile.id,databaseProject:id});
        }finally{store.close();}
      }catch(error){
        report(error.message,false);
        throw error;
      }
    })();
    projectOpening=task;
    try{return await task;}finally{if(projectOpening===task)projectOpening=null;}
  }
  async function restoreLinkedProject(){
    const query=new URLSearchParams(location.search);
    if(!query.has('linkedProject'))return false;
    const id=query.get('linkedProject'),profileId=query.get('linkedProfile');
    const connection=await root.LmDatabaseProfiles.resume(profileId);
    if(!connection)throw new Error('Sign in to the linked cloud account from Home, then reopen this project.');
    await openHomeProject(id,null,connection,{requireLinked:true});
    return true;
  }
  async function restoreSelectedLocalProject(){
    const query=new URLSearchParams(location.search);
    const id=query.get('localProject');
    if(!id)return false;
    const profileId=query.get('localProfile');
    const connection=profileId?await root.LmDatabaseProfiles.resume(profileId):null;
    if(profileId&&!connection)throw new Error('Sign in to the project account from Home, then reopen this local project.');
    const handle=await readStoredDirectoryHandle('local-library-handle:'+id);
    if(!handle)throw new Error('The selected local folder is unavailable. Reconnect this project from Home.');
    if(!await verifyProjectPermission(handle,false))throw new Error('Folder access is required. Reopen this project from Home to allow access.');
    const selection=JSON.parse(root.sessionStorage.getItem('lm_local_project_selection:'+id)||'null');
    const typeFolderName=selection?.typeFolderName||externalProjectScope({id});
    const manifest=await readProjectManifestFromDirectory(handle);
    if(!connection&&typeof ensureGuestWorkspaceContext==='function')await ensureGuestWorkspaceContext();
    if(manifest.type==='news'){
      if(typeof root.loadNewsProjectHandle==='function')await root.loadNewsProjectHandle(handle,{typeFolderName,storeHandle:true,localOnly:true});
      else await activateNewsProjectHandle(handle,typeFolderName,manifest,{localOnly:true});
    }
    else if(!await loadLocalProject(handle,true,{typeFolderName,localOnly:true}))throw new Error('The selected local project could not be loaded.');
    await finishProjectLibraryOpen({id,handle,typeFolderName,accountConnection:connection,localOnly:true},manifest);
    return true;
  }
  function open(prefill){
    if(dialog?.open){dialog.focus();return;}
    dialog=createAppPanel('Storage & Database');
    dialog.dataset.databaseUi='true';
    dialog.append(element('h2','Storage & Database'));
    dialog.append(element('p','Connect using an API URL and session key. The connection stays active between Home and the editor in this tab. Disconnect clears the key from this tab.'));
    const select=element('select','',{'aria-label':'Connection profile'});
    select.append(element('option','New connection',{value:''}));
    for(const profile of root.LmDatabaseProfiles.list())select.append(element('option',profile.name,{value:profile.id}));
    if(!prefill?.authenticated)dialog.append(select);
    const input=(label,type='text')=>{
      const wrapper=element('label',label);wrapper.style.cssText='display:block;margin:12px 0';
      const field=element('input','',{type,'aria-label':label,autocomplete:'off'});field.style.cssText='display:block;width:100%;box-sizing:border-box;padding:8px;margin-top:4px';wrapper.append(field);dialog.append(wrapper);return field;
    };
    const name=input('Connection name'),url=input('API server URL'),token=input('Session token','password');
    if(prefill?.baseUrl){name.value=prefill.name||'';url.value=prefill.baseUrl;}
    const status=element('p','',{role:'status','aria-live':'polite'});dialog.append(status);
    const projects=element('div','',{'aria-label':'Database projects'});
    const history=element('div','',{'aria-label':'Saved connections'});
    const folderPanel=element('div','',{'aria-label':'Folder sync'});
    dialog.append(history,folderPanel);
    let connection=null,store=null,workspace=null,busy=false;
    let folderRenderKey='',pendingFolderHandle=null;
    async function action(operation){
      if(busy)return;busy=true;status.textContent='Working…';
      const controls=[...dialog.querySelectorAll('button,input,select')].map(node=>[node,node.disabled]);controls.forEach(([node])=>{node.disabled=true;});
      try{await operation();}catch(error){status.textContent=error.status===429?rateLimitMessage:error.message;if(dialog?.classList.contains('folder-upload-panel'))showMiniReminder(status.textContent);}finally{busy=false;controls.forEach(([node,disabled])=>{node.disabled=disabled;});}
    }
    const button=(text,operation)=>{
      const node=element('button',text,{type:'button'});node.style.cssText='margin:4px;padding:7px 12px';
      node.addEventListener('click',()=>void action(operation));dialog.append(node);return node;
    };
    function clearSelection(){
      connection=null;workspace=null;store?.close();store=null;projects.replaceChildren();
    }
    function renderHistory(){
      const profiles=root.LmDatabaseProfiles.list();
      const selected=select.value;
      select.replaceChildren(element('option','New connection',{value:''}));
      history.replaceChildren();
      for(const profile of profiles){
        select.append(element('option',profile.name,{value:profile.id}));
        const row=element('div');
        row.append(element('span',profile.name+' '));
        const remove=element('button','×',{type:'button','aria-label':'Remove '+profile.name,title:'Remove '+profile.name});
        remove.onclick=()=>void action(()=>removeHistory([profile.id]));
        row.append(remove);history.append(row);
      }
      select.value=profiles.some(profile=>profile.id===selected)?selected:'';
      if(profiles.length){
        const clear=element('button','Remove All Connections',{type:'button'});
        clear.onclick=()=>{if(root.confirm('Remove all saved connections?'))void action(()=>removeHistory(profiles.map(profile=>profile.id)));};
        history.append(clear);
      }
    }
    async function removeHistory(ids){
      await root.LmDatabaseProfiles.remove(ids);
      if(ids.includes(folderSession?.connection.profile.id))stopFolderSync();
      if(ids.includes(homeConnection?.profile.id)){homeConnection=null;homeSynced=false;updateHomeStorage();}
      if(ids.includes(select.value)){
        clearSelection();select.value='';name.value='';url.value='';token.value='';
      }
      renderHistory();renderFolder();
      status.textContent='Connection history updated.';
    }
    function renderFolder(){
      if(!dialog?.isConnected)return;
      const session=folderSession;
      const result=session?.result;
      const key=JSON.stringify([session?.handle.name,session?.error,result?.pushed,result?.pulled,result?.deferred,
        result?.conflicts.map(item=>[item.id,item.reason,item.localHash,item.remoteHash])]);
      if(key===folderRenderKey)return;
      folderRenderKey=key;
      folderPanel.replaceChildren();
      if(!session)return;
      folderPanel.append(element('p',session.handle.name+' · '+(session.error || (result?.requiresReview?'Review local and cloud changes before opening this linked project.':
        (result ? result.pushed+' uploaded, '+result.pulled+' downloaded, '+result.conflicts.length+' conflicts'+
          (result.deferred ? ' · '+result.deferred+' changes will download when the local editor is closed' : '') : 'Sync is ready')))));
      if(session.missingPath){
        const recover=element('button','Restore missing file from Cloud',{type:'button'});
        recover.onclick=async()=>{
          recover.disabled=true;
          try{
            await session.engine.recoverMissingFile(session.missingPath);
            await runFolderSync(session);
          }catch(error){status.textContent=error.message;recover.disabled=false;}
        };
        folderPanel.append(recover);
      }
      for(const conflict of result?.conflicts || []){
        const details=element('details');
        details.append(element('summary',conflict.title+' · '+conflict.reason));
        if(conflict.canChoose){
          for(const [side,label,content] of [['folder','Keep Folder Version',conflict.localText],['server','Keep Database Version',conflict.remoteText]]){
            const preview=element('pre',content);
            preview.style.cssText='white-space:pre-wrap;max-height:12rem;overflow:auto';
            const choose=element('button',label,{type:'button'});
            choose.onclick=()=>void action(async()=>{
              await runFolderSync(session,{resolutions:{[conflict.id]:{
                side,localHash:conflict.localHash,remoteHash:conflict.remoteHash
              }}});
              status.textContent='Folder sync checked.';
            });
            details.append(preview,choose);
          }
        }
        folderPanel.append(details);
      }
    }
    function startFolderSync(handle,id=folderKey(connection.profile)){
      const session={id,handle,connection,engine:root.LmFolderSync.create(handle,connection),render:renderFolder,
        progress:message=>{if(busy && status.isConnected)status.textContent=message;}};
      folderSessions.set(id,session);
      folderSession=session;
      if(!folderTimer)folderTimer=setInterval(async()=>{
        if([...folderSessions.values()].some(item=>item.task))return;
        for(const item of folderSessions.values()){
          if(Date.now()>=(item.retryAt||0))await runFolderSync(item).catch(()=>{});
        }
      },15000);
      return session;
    }
    select.addEventListener('change',()=>{
      const profile=root.LmDatabaseProfiles.list().find(item=>item.id===select.value);
      name.value=profile?.name||'';url.value=profile?.baseUrl||'';token.value='';
      clearSelection();
    });
    async function openProject(projectId,type){
      if(document.getElementById('editor') && hasActiveStory())await saveCurrentProject();
      if(type!=='news')await root.LmNewsDatabaseEditor?.leave();
      if(type==='news'){
        if(root.LmNewsDatabaseEditor){
          await root.LmNewsDatabaseEditor.open(connection,projectId);
          dialog.close();
        }else{
          await workspace.openProject(projectId,{refresh:true,lazy:true});
          root.location.href='news-article-editor.html?'+new URLSearchParams({databaseProfile:connection.profile.id,databaseProject:projectId});
        }
        return;
      }
      if(document.getElementById('editor')){
        await root.LmDatabaseEditor.open(connection,projectId);
        dialog.close();
      }else{
        await root.LmDatabaseEditor.prepareNavigation(workspace,connection.profile.id,projectId);
        const query=new URLSearchParams({databaseProfile:connection.profile.id,databaseProject:projectId});
        root.location.href='story-novel-project-editor.html?'+query;
      }
    }
    async function list(after=''){
      if(isHomePage()){status.textContent='Connected. Open Recent Projects → Cloud.';return;}
      const result=await connection.adapter.listProjects(after);
      if(!after){
        projects.replaceChildren();
        for(const [type,title] of [['novel','Novels'],['story','Stories'],['news','News Articles']]){
          const section=element('section','',{'data-project-type':type});
          section.append(element('h3',title));
          projects.append(section);
        }
      }
      for(const project of result.projects){
        const row=element('div');row.style.cssText='padding:8px 0;border-bottom:1px solid var(--border,#ddd)';
        row.append(element('span',project.title+' '));
        const choose=element('button','Open project',{type:'button'});
        choose.disabled=project.type==='news' && !connection.capabilities?.features?.includes('owner-workspace');
        choose.addEventListener('click',()=>void action(()=>openProject(project.id,project.type)));
        row.append(choose);
        projects.querySelector('[data-project-type="'+project.type+'"]')?.append(row);
      }
      if(result.projects.length===50){const more=element('button','More Projects',{type:'button'});more.onclick=()=>{more.remove();void action(()=>list(result.projects.at(-1).id));};projects.append(more);}
      status.textContent=result.projects.length?'Choose a project.':'No projects were found for this connection.';
    }
    button('Connect / Test',async()=>{
      connection=await root.LmDatabaseProfiles.connect({id:select.value||undefined,name:name.value,baseUrl:url.value,token:token.value});
      root.setLocalProjectSession?.(false);
      const localBefore=isHomePage()?workspaceDirectoryHandle:null;
      if(isHomePage()){
        homeConnection=connection;
        homeSynced=false;
      }
      if(folderSession && folderSession.connection!==connection){stopFolderSync();renderFolder();}
      token.value='';store?.close();store=await root.LmWorkingStore.open();workspace=root.LmRemoteWorkspace.create({connection,store});
      renderHistory();select.value=connection.profile.id;await list();
      if(isHomePage() && root.LmFolderSync){
        const key=folderKey(connection.profile);
        const ids=JSON.parse(localStorage.getItem(key+':projects')||'[]');
        const savedRoot=await readStoredDirectoryHandle(key+':workspace');
        const handles=[];
        for(const id of ids.length?ids:[key]){
          const saved=await readStoredDirectoryHandle(id);
          if(saved)handles.push({id,saved});
        }
        if(savedRoot||handles.length){
          await clearHomeFolder();
          pendingLinkedWorkspace=savedRoot;
          pendingLinkedFolders=handles;
          await resumeLinkedFolders(false);
        }else if(localBefore){
          if(root.confirm('Sync the open local workspace with the database? Cancel closes the folder.')){
            pendingWorkspace=localBefore;
            await chooseProjectFolder(localBefore);
          }else await clearHomeFolder();
        }else{
          offerFolderSync.hidden=false;
        }
        updateHomeStorage();

      }
    });
    let pendingWorkspace=null,pendingLinkedWorkspace=null,pendingLinkedFolders=[];
    let offerFolderSync,allowLinkedFolders,acceptPickedFolder;
    async function resumeLinkedFolders(request){
      const canAccess=async handle=>verifyProjectPermission(handle,request);
      const handles=[];
      if(pendingLinkedWorkspace&&!await canAccess(pendingLinkedWorkspace)){
        allowLinkedFolders.hidden=false;return;
      }
      for(const item of pendingLinkedFolders){
        if(!await canAccess(item.saved)){allowLinkedFolders.hidden=false;return;}
        handles.push(item);
      }
      if(pendingLinkedWorkspace)await loadWorkspaceFolder(pendingLinkedWorkspace);
      for(const {id,saved} of handles)startFolderSync(saved,id);
      homeSynced=true;
      allowLinkedFolders.hidden=true;
      updateHomeStorage();
    }
    if(isHomePage() && root.LmFolderSync){
      offerFolderSync=element('p','Choose a local folder to sync with this account, or continue working in the cloud.');
      offerFolderSync.hidden=true;
      dialog.append(offerFolderSync);
      allowLinkedFolders=button('Allow Synced Folders',async()=>resumeLinkedFolders(true));
      allowLinkedFolders.hidden=true;
      const projectChoices=element('div','',{class:'folder-upload-choices','aria-label':'Projects in selected folder'});
      folderPanel.after(projectChoices);
      async function chooseProjectFolder(handle){
        projectChoices.replaceChildren();
        try{
          await handle.getFileHandle('Chapters_info.json');
        }catch(error){
          if(error.name!=='NotFoundError')throw error;
          const candidates=[];
          for await(const child of handle.values()){
            if(child.kind!=='directory')continue;
            try{
              await child.getFileHandle('Chapters_info.json');
              candidates.push({category:'Local',child});
            }catch(error){if(error.name!=='NotFoundError')throw error;}
          }
          for(const category of ['Novels','Stories','News Articles']){
            let directory;
            try{directory=await handle.getDirectoryHandle(category);}
            catch(error){if(error.name==='NotFoundError')continue;throw error;}
            for await(const child of directory.values()){
              if(child.kind!=='directory')continue;
              try{await child.getFileHandle('Chapters_info.json');}
              catch(error){if(error.name==='NotFoundError')continue;throw error;}
              candidates.push({category,child});
            }
          }
          pendingWorkspace=handle;
          if(!candidates.length){
            await activateSyncedWorkspace(handle);
            status.textContent='Empty workspace connected. Choose storage when creating a new project.';
            return;
          }
          const selectedConnection=connection;
          const choices=candidates.map(({category,child})=>{
            const label=element('label');
            const checkbox=element('input','',{type:'checkbox',role:'switch','aria-label':'Upload '+child.name});
            checkbox.checked=true;
            const copy=element('span','',{class:'folder-upload-project-copy'});
            copy.append(element('span',category,{class:'folder-upload-project-type'}),element('strong',child.name));
            const toggle=element('span','',{class:'folder-upload-switch','aria-hidden':'true'});
            label.append(copy,checkbox,toggle);
            projectChoices.append(label);
            return {checkbox,child};
          });
          const continueLocal=element('button','Continue Without Sync',{type:'button'});
          const upload=element('button','Upload Selected Projects',{type:'button'});
          function updateCount(){
            const selected=choices.filter(({checkbox})=>checkbox.checked).length;
            upload.disabled=!selected;
            upload.textContent=selected===choices.length?'Upload All':'Upload Selected Projects';
          }
          continueLocal.onclick=()=>void action(async()=>{
            if(connection!==selectedConnection)throw new Error('The connection changed. Choose the folder again.');
            await continueWithoutFolderSync(handle,selectedConnection);
            dialog.close();
            await renderHomeRecentProjectsPanel('local');
          });
          choices.forEach(({checkbox})=>checkbox.addEventListener('change',updateCount));
          upload.onclick=()=>void action(async()=>{
            if(connection!==selectedConnection)throw new Error('The connection changed. Choose the folder again.');
            const selected=choices.filter(({checkbox})=>checkbox.checked);
            if(!root.confirm(selected.length+' projects will be linked and uploaded to this account. Continue?'))return;
            const failures=[];
            let completed=0;
            for(const {child} of selected){
              status.textContent=(completed+failures.length+1)+' / '+selected.length+' · '+child.name;
              try{
                const result=await linkFolder(child,{confirmed:true,refresh:false});
                if(result.conflicts.length)failures.push(child.name+' — sync conflict');
                else completed++;
              }catch(error){failures.push(child.name+' — '+error.message);if(error.status===429)break;}
            }
            await list();
            status.textContent=completed+' / '+selected.length+' projects linked. '+failures.join(' · ');
          });
          const actions=element('div','',{class:'folder-upload-actions'});
          upload.classList.add('lm-app-panel-primary');
          actions.append(upload,continueLocal);
          projectChoices.append(actions);
          updateCount();
          status.textContent='Choose which projects to upload from this workspace.';
          return;
        }
        await linkFolder(handle);
      }
      async function activateSyncedWorkspace(handle){
        localStorage.removeItem(localOnlyKey(connection.profile));
        root.setLocalProjectSession?.(false);
        await loadWorkspaceFolder(handle);
        root.setLocalProjectSession?.(false);
        await saveStoredDirectoryHandle(handle,folderKey(connection.profile)+':workspace');
        localStorage.removeItem(folderKey(connection.profile)+':workspace-detached');
        if(connection.capabilities?.schemaVersion>=6)
          await connection.adapter.request('/workspace/folder',{method:'POST',body:{path:handle.name}});
        homeSynced=true;
        updateHomeStorage();
      }
      async function linkFolder(handle,{confirmed=false,refresh=true}={}){
        const engine=root.LmFolderSync.create(handle,connection);
        const existing=await engine.readLink();
        const preview=await engine.preview();
        const names=preview.documents.map(item=>item.title+' — '+item.path);
        if(!confirmed&&!root.confirm((existing?'Enable sync for this folder?':'Upload the first copy of this folder to the database?')+
          '\n\n'+connection.profile.name+' · '+(preview.manifest.title||handle.name)+' · '+names.length+' documents\n'+names.slice(0,20).join('\n')+
          (names.length>20?'\n…':'')))return;
        const key=folderKey(connection.profile);
        if(prefill?.folder && pendingWorkspace && workspaceDirectoryHandle && workspaceDirectoryHandle!==pendingWorkspace){
          const running=[...folderSessions.values()].map(session=>session.task).filter(Boolean);
          stopFolderSync();
          await Promise.allSettled(running);
          localStorage.removeItem(key+':projects');
        }
        localStorage.removeItem(localOnlyKey(connection.profile));
        const initial=startFolderSync(handle);
        const result=await runFolderSync(initial,{linkNew:true});
        const id=key+':'+result.projectId;
        await saveStoredDirectoryHandle(handle,id);
        const ids=JSON.parse(localStorage.getItem(key+':projects')||'[]');
        localStorage.setItem(key+':projects',JSON.stringify([...new Set([...ids,id])]));
        folderSessions.delete(initial.id);
        initial.id=id;
        folderSessions.set(id,initial);
        if(pendingWorkspace&&(!homeSynced||workspaceDirectoryHandle!==pendingWorkspace))await activateSyncedWorkspace(pendingWorkspace);
        else{homeSynced=true;updateHomeStorage();}
        if(refresh)await list();
        status.textContent=result.conflicts.length?'Review the sync conflicts.':'Folder connected. Sync runs automatically while Home is open.';
        return result;
      }
      const allowFolder=button('Allow Folder Editing',async()=>{
        const handle=pendingFolderHandle;
        if(!connection||!handle)throw new Error('Choose a project folder first.');
        if(await handle.requestPermission({mode:'readwrite'})!=='granted')throw new Error('Folder editing permission was not granted.');
        pendingFolderHandle=null;allowFolder.hidden=true;
        await chooseProjectFolder(handle);
      });
      allowFolder.hidden=true;
      acceptPickedFolder=async handle=>{
        if(!connection)throw new Error('Connect to the database first.');
        if(homeSynced&&!prefill?.folder)throw new Error('Use the Home folder button to change the synced workspace.');
        if(!root.showDirectoryPicker)throw new Error('Use Chrome or Edge on a computer for folder sync.');
        pendingFolderHandle=null;allowFolder.hidden=true;
        if(!(await verifyProjectPermission(handle,false))){
          pendingFolderHandle=handle;allowFolder.hidden=false;
          status.textContent='Allow folder editing to continue.';return;
        }
        await chooseProjectFolder(handle);
      };
      button('Connect Project Folder to Database',async()=>acceptPickedFolder(await root.showDirectoryPicker({mode:'readwrite'})));
      button('Sync Folder Now',async()=>{
        if(!folderSession)throw new Error('Connect a project folder first.');
        for(const session of folderSessions.values())await runFolderSync(session);
        status.textContent='Folder sync checked.';
      });
    }
    if(!isHomePage()){
    const projectTitle=input('New project name');projectTitle.maxLength=300;
    const projectType=element('select','',{'aria-label':'Project type'});
    for(const [value,title] of [['novel','Novel'],['story','Story'],['news','News Article']])projectType.append(element('option',title,{value}));
    dialog.append(projectType);
    button('Create database project',async()=>{
      if(!workspace)throw new Error('Connect first.');
      const title=projectTitle.value.trim();if(!title)throw new Error('Enter a project name.');
      const intentKey='lm_database_create_intent_v1';
      let intent;try{intent=JSON.parse(root.localStorage.getItem(intentKey)||'null');}catch{}
      const type=projectType.value;
      if(type==='news'&&!connection.capabilities?.features?.includes('owner-workspace'))throw new Error('Upgrade the server schema to use a News workspace.');
      if(!intent || intent.profileId!==connection.profile.id || intent.title!==title || intent.type!==type){intent={id:root.LmParagraphModel.newId(),profileId:connection.profile.id,title,type};root.localStorage.setItem(intentKey,JSON.stringify(intent));}
      let state;
      try{state=await workspace.createProject({id:intent.id,title,type});}
      catch(error){if(error.status!==409)throw error;state=await workspace.openProject(intent.id,{refresh:true,lazy:true});if(state.manifest.project.title!==title || state.manifest.project.type!==type)throw new Error('Project identity/title mismatch.');}
      if(type!=='news'&&!Object.keys(state.documents).length)await workspace.createDocument(state.projectId,{title:'Draft 1'});
      await workspace.flush(state.projectId);root.localStorage.removeItem(intentKey);
      await openProject(state.projectId,type);
    });
    }
    button('Open Cached Project',async()=>{
      let remembered;try{remembered=JSON.parse(root.localStorage.getItem('lm_database_editor_selection_v1')||'null');}catch{}
      const profile=root.LmDatabaseProfiles.list().find(item=>item.id===(select.value||remembered?.profileId));
      if(!remembered || !profile || remembered.profileId!==profile.id)throw new Error('No cached project was found for this profile.');
      const cache=await root.LmWorkingStore.open();
      try{if(!await cache.readRemoteProject(JSON.stringify([profile.instanceId,profile.userId,profile.id]),remembered.projectId))throw new Error('The cached project is unavailable.');}finally{cache.close();}
      root.location.href='story-novel-project-editor.html?'+new URLSearchParams({databaseProfile:profile.id,databaseProject:remembered.projectId});
    });
    button('Choose Local Folder',async()=>{dialog.close();await selectLocalProjectFolder();});
    button('Disconnect',async()=>{if(isHomePage()){await disconnectHome();clearSelection();renderFolder();status.textContent='Disconnected';return;}const profileId=connection?.profile.id||select.value;if(profileId)root.LmDatabaseProfiles.disconnect(profileId);if(homeConnection?.profile.id===profileId)homeConnection=null;if(folderSession?.connection.profile.id===profileId)stopFolderSync();clearSelection();renderFolder();status.textContent='Disconnected; pending edits are saved on this device.';});
    button('Close',async()=>dialog.close());
    dialog.append(projects);
    renderHistory();
    const preferred=root.LmDatabaseEditor?.current()?.profileId||root.LmNewsDatabaseEditor?.current()?.profileId;
    if(preferred){select.value=preferred;select.dispatchEvent(new Event('change'));}
    dialog.addEventListener('close',()=>{token.value='';store?.close();dialog.remove();dialog=null;},{once:true});
    dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
    document.body.append(dialog);dialog.focus();
    if(folderSession){folderSession.render=renderFolder;renderFolder();}
    if(prefill?.authenticated && homeConnection && isHomePage()){
      connection=homeConnection;
      for(const field of [name,url,token])field.parentElement.hidden=true;
      select.hidden=true;history.hidden=true;
      for(const node of dialog.querySelectorAll('button'))if(node.textContent==='Connect / Test')node.hidden=true;
      const heading=dialog.querySelector('h2');
      heading.textContent='Choose projects to sync';
      dialog.setAttribute('aria-label','Choose projects to sync');
      heading.nextElementSibling.hidden=true;
      if(prefill.folder){
        dialog.classList.add('folder-upload-panel');
        status.remove();
        const uploadPanel=dialog;
        const closeUpload=element('button','',{type:'button',class:'folder-upload-close','aria-label':'Close upload panel',title:'Close'});
        closeUpload.innerHTML=typeof lmIcon==='function'?lmIcon('close'):'×';
        closeUpload.onclick=()=>{if(!busy)uploadPanel.close();};
        uploadPanel.append(closeUpload);
        for(const node of uploadPanel.querySelectorAll('button'))if(node.textContent==='Close')node.remove();
        for(const node of dialog.querySelectorAll('button')){
          if(['Connect Project Folder to Database','Open Cached Project','Choose Local Folder','Disconnect','Sync Folder Now'].includes(node.textContent))node.hidden=true;
        }
        void action(()=>acceptPickedFolder(prefill.folder));
      }
    }
  }
  function settingsHtml(index,active){
    return `<section class="advanced-developer-settings-section" data-advanced-developer-section="${index}" ${active?'':'hidden'}>
      <div class="advanced-developer-settings-copy"><h4>Storage &amp; Database</h4></div>
      <div class="advanced-editor-settings-list" data-cloud-admin-settings></div>
    </section>`;
  }
  async function restoreCloudFolder(connection,container){
    if(!isHomePage())return false;
    if(localStorage.getItem(folderKey(connection.profile)+':workspace-detached')==='true')return false;
    if(localStorage.getItem(localOnlyKey(connection.profile))==='true'){
      const local=await readStoredDirectoryHandle(localOnlyKey(connection.profile)+':workspace');
      if(local&&await verifyProjectPermission(local,false))await loadWorkspaceFolder(local);
      homeSynced=false;
      updateHomeStorage();
      return false;
    }
    if(homeSynced){container?.remove();return true;}
    const key=folderKey(connection.profile);
    let handle=await readStoredDirectoryHandle(key+':workspace');
    const ids=JSON.parse(localStorage.getItem(key+':projects')||'[]');
    if(!handle)handle=await readStoredDirectoryHandle(ids[0]||key);
    const hint=connection.capabilities?.schemaVersion>=6
      ?(await connection.adapter.request('/workspace/folder')).path:null;
    if(!handle&&!hint)return;
    async function activate(selected){
      await loadWorkspaceFolder(selected);
      await saveStoredDirectoryHandle(selected,key+':workspace');
      if(!hint&&connection.capabilities?.schemaVersion>=6)
        await connection.adapter.request('/workspace/folder',{method:'POST',body:{path:selected.name}});
      for(const id of ids.length?ids:[key]){
        const saved=await readStoredDirectoryHandle(id);
        if(saved&&await verifyProjectPermission(saved,false))
          folderSessions.set(id,{id,handle:saved,connection,engine:root.LmFolderSync.create(saved,connection)});
      }
      folderSession=[...folderSessions.values()].at(-1)||null;
      if(!folderTimer)folderTimer=setInterval(async()=>{
        if([...folderSessions.values()].some(item=>item.task))return;
        for(const item of folderSessions.values()){
          if(Date.now()>=(item.retryAt||0))await runFolderSync(item).catch(()=>{});
        }
      },15000);
      homeSynced=true;
      updateHomeStorage();
      setHomeMenuStatus(`Workspace ready: ${selected.name || 'Selected folder'}`);
      container?.remove();
      return true;
    }
    async function containsProjects(selected){
      if(!selected)return false;
      try{
        await selected.getFileHandle('Chapters_info.json');
        return true;
      }catch(error){if(error.name!=='NotFoundError')throw error;}
      for await(const entry of selected.values()){
        if(entry.kind!=='directory')continue;
        try{await entry.getFileHandle('Chapters_info.json');return true;}
        catch(error){if(error.name!=='NotFoundError')throw error;}
        if(!['Novels','Stories','News Articles'].includes(entry.name))continue;
        for await(const child of entry.values()){
          if(child.kind!=='directory')continue;
          try{await child.getFileHandle('Chapters_info.json');return true;}
          catch(error){if(error.name!=='NotFoundError')throw error;}
        }
      }
      return false;
    }
    async function findProjects(selected){
      try{return await containsProjects(selected);}
      catch(error){if(error.name==='NotFoundError')return false;throw error;}
    }
    if(handle&&await verifyProjectPermission(handle,false)){
      if(await findProjects(handle))return activate(handle);
      handle=null;
    }
    if(!container)return;
    const note=element('p',hint||handle?.name||'');
    const access=element('button',handle?'Allow synced folder access':'Select synced folder',{type:'button'});
    access.onclick=async()=>{
      access.disabled=true;
      try{
        const selected=handle||await root.showDirectoryPicker({mode:'readwrite'});
        if(!await verifyProjectPermission(selected,true))throw new Error('Folder access was not granted.');
        if(await findProjects(selected))await activate(selected);
        else showRecovery();
      }catch(error){
        if(error.name==='NotFoundError')showRecovery();
        else{note.textContent=error.message;access.disabled=false;}
      }
    };
    function showRecovery(){
      note.textContent='Local project not found. Download cloud projects to a new local workspace?';
      const download=element('button','Download to Local Folder',{type:'button'});
      const cloud=element('button','Continue Cloud Only',{type:'button'});
      download.onclick=async()=>{
        download.disabled=true;cloud.disabled=true;
        try{
          const target=await root.showDirectoryPicker({mode:'readwrite'});
          if(!await verifyProjectPermission(target,true))throw new Error('Folder access was not granted.');
          const projects=await homeProjects();
          if(!projects.length)throw new Error('No cloud projects are available.');
          const replacement=[];
          for(const project of projects){
            note.textContent='Downloading '+project.title+'…';
            const category=await target.getDirectoryHandle({novel:'Novels',story:'Stories',news:'News Articles'}[project.type],{create:true});
            const name=project.id;
            try{await category.getDirectoryHandle(name);throw new Error('A destination already exists for '+project.title);}
            catch(error){if(error.name!=='NotFoundError')throw error;}
            const child=await category.getDirectoryHandle(name,{create:true});
            await root.LmFolderSync.create(child,connection).restoreFromCloud(project.id);
            const id=key+':'+project.id;
            replacement.push({id,child});
          }
          for(const {id,child} of replacement)await saveStoredDirectoryHandle(child,id);
          ids.splice(0,ids.length,...replacement.map(item=>item.id));
          localStorage.setItem(key+':projects',JSON.stringify(ids));
          await connection.adapter.request('/workspace/folder',{method:'POST',body:{path:target.name}});
          localStorage.removeItem(key+':workspace-detached');
          await activate(target);
        }catch(error){note.textContent=error.message;download.disabled=false;cloud.disabled=false;}
      };
      cloud.onclick=async()=>{
        download.disabled=true;cloud.disabled=true;
        try{
          await connection.adapter.request('/workspace/folder',{method:'POST',body:{path:null}});
          stopFolderSync();
          for(const id of [...ids,key,key+':workspace'])await deleteStoredDirectoryHandle(id);
          localStorage.removeItem(key+':projects');
          await clearHomeFolder();
          container.remove();
        }catch(error){note.textContent=error.message;download.disabled=false;cloud.disabled=false;}
      };
      container.replaceChildren(note,download,cloud);
    }
    container.append(note,access);
    if(!handle)showRecovery();
  }
  async function openHomeFolder(){
    if(!homeConnection)return selectLocalProjectFolder();
    try{
      if(!root.showDirectoryPicker)throw new Error('Choose a local folder in Chrome or Edge on a computer.');
      const folder=await root.showDirectoryPicker({mode:'readwrite'});
      if(dialog?.open){
        dialog.addEventListener('close',()=>open({authenticated:true,folder}),{once:true});
        dialog.close();
      }else open({authenticated:true,folder});
    }catch(error){if(error.name!=='AbortError')showMiniReminder(error.message);}
  }
  async function removeHomeWorkspaceLink(){
    const connection=homeConnection;
    if(!connection)throw new Error('Sign in before managing the linked folder.');
    const key=folderKey(connection.profile);
    // Save the account-side change first; a failed request keeps the local association intact.
    if(connection.capabilities?.schemaVersion>=6)await connection.adapter.request('/workspace/folder',{method:'POST',body:{path:null}});
    localStorage.setItem(key+':workspace-detached','true');
    const running=[...folderSessions.values()].map(session=>session.task).filter(Boolean);
    stopFolderSync();await Promise.allSettled(running);
    await deleteStoredDirectoryHandle(key+':workspace');
    await deleteStoredDirectoryHandle(localOnlyKey(connection.profile)+':workspace');
    localStorage.removeItem(localOnlyKey(connection.profile));
    homeSynced=false;
    await clearHomeFolder();
    root.setLocalProjectSession?.(false);
    updateHomeStorage();
  }
  let homeProfilePanel;
  function openHomeProfile(){
    if(!homeConnection&&!workspaceDirectoryHandle)return openCloudLogin();
    if(homeProfilePanel?.open){homeProfilePanel.close();return;}
    const button=document.getElementById('homeProfileButton');
    const panel=createAppPanel('Profile');
    homeProfilePanel=panel;
    panel.classList.add('home-profile-panel');
    const name=homeConnection?.profile.name||'Guest';
    const header=element('header','',{class:'home-profile-header'});
    header.append(element('span',name[0].toUpperCase(),{class:'home-profile-avatar','aria-hidden':'true'}));
    const identity=element('div');
    identity.append(element('strong',name),element('small',homeConnection?.role==='admin'?'Admin':homeConnection?'Writer':'Guest'));
    header.append(identity);
    panel.append(header);
    function detail(iconName,label,value){
      const row=element('p','',{class:'home-profile-detail'});
      const icon=element('span','',{class:'home-profile-detail-icon','aria-hidden':'true'});
      icon.innerHTML=root.lmIcon(iconName);
      const content=element('span','',{class:'home-profile-detail-content'});
      const text=element('strong',value);
      content.append(element('small',label),text);
      row.append(icon,content);
      panel.append(row);
      return text;
    }
    const addUnlink=text=>{
      const row=text.closest('.home-profile-detail');
      const remove=element('button','',{type:'button',class:'home-profile-unlink','aria-label':'Remove linked workspace folder',title:'Remove linked workspace folder'});
      remove.innerHTML=root.lmIcon('close');
      remove.onclick=async()=>{
        remove.disabled=true;
        try{await removeHomeWorkspaceLink();panel.close();openHomeProfile();}
        catch(error){showMiniReminder(error.message);remove.disabled=false;}
      };
      row.append(remove);
    };
    if(workspaceDirectoryHandle){
      const local=detail('homeProjectFolder','Local folder',workspaceDirectoryHandle.name);
      if(homeConnection)addUnlink(local);
    }
    if(homeConnection){
      const count=detail('cloud2','Cloud storage','Loading cloud projects…');
      if(localStorage.getItem(folderKey(homeConnection.profile)+':workspace-detached')!=='true'){
        const linking=detail('homeProjectFolder','Folder linking',homeLocalOnly()?'Local only':homeSynced?'Linked on this device':'Not active on this device; folder access may be required');
        if(!workspaceDirectoryHandle)addUnlink(linking);
      }
      const folderAccess=element('button',homeSynced?'Manage linked folder':'Link or restore local folder',{type:'button'});
      folderAccess.onclick=async()=>{panel.close();await openHomeFolder();};
      panel.append(folderAccess);
      count.setAttribute('aria-live','polite');
      void homeProjects().then(projects=>{count.textContent=projects.length+' cloud project'+(projects.length===1?'':'s');},
        error=>{count.textContent='Cloud project count unavailable: '+error.message;});
    }
    const logout=element('button','Log out',{type:'button'});
    logout.onclick=async()=>{
      logout.disabled=true;
      try{await disconnectHome();panel.close();}
      catch(error){showMiniReminder(error.message);logout.disabled=false;}
    };
    panel.append(logout);
    const dismiss=event=>{if(!panel.contains(event.target)&&!button.contains(event.target))panel.close();};
    document.addEventListener('pointerdown',dismiss);
    panel.addEventListener('close',()=>{
      document.removeEventListener('pointerdown',dismiss);
      button.setAttribute('aria-expanded','false');
    },{once:true});
    button.setAttribute('aria-expanded','true');
    document.body.append(panel);
    panel.focus();
  }
  async function openCloudLogin(){
    if(dialog?.open){dialog.querySelector('#cloudLoginUser')?.focus({preventScroll:true});return;}
    const panel=createAppPanel('Cloud Login');
    panel.dataset.databaseUi='cloud-login';
    dialog=panel;
    const host=document.getElementById('homeLoginSection');
    panel.classList.add('cloud-login');
    panel.setAttribute('aria-labelledby','cloudLoginTitle');
    panel.innerHTML=`
      <button class="cloud-login-close" type="button" data-close aria-label="Close sign-in">×</button>
      <header>
        <span class="cloud-login-brand">Lekhak Manch</span>
        <h2 id="cloudLoginTitle">Sign in</h2>
        <p data-intro>Open your cloud projects and pick up where you left off.</p>
      </header>
      <form novalidate>
        <input id="cloudLoginUser" placeholder="User ID" aria-label="User ID" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="cloudLoginUserError" required>
        <p id="cloudLoginUserError" class="cloud-login-field-error" aria-live="polite"></p>
        <div class="cloud-login-password">
          <input id="cloudLoginPassword" placeholder="Password" aria-label="Password" name="password" type="password" autocomplete="current-password" aria-describedby="cloudLoginPasswordError" required>
          <button type="button" data-password aria-controls="cloudLoginPassword" aria-pressed="false">Show</button>
        </div>
        <p id="cloudLoginPasswordError" class="cloud-login-field-error" aria-live="polite"></p>
        <button class="cloud-login-submit" type="submit">Sign in</button>
        <button class="cloud-login-switch" type="button" data-register>Register</button>
        <div class="cloud-login-local" data-local><button type="button" data-guest>Open local workspace</button><p>Write locally without an account.</p></div>
      </form>
      <p class="cloud-login-status" role="status"></p>
      <div class="cloud-login-projects" data-projects></div>`;
    const form=panel.querySelector('form'),status=panel.querySelector('[role="status"]');
    const projects=panel.querySelector('[data-projects]');
    const passwordToggle=panel.querySelector('[data-password]');
    passwordToggle.innerHTML=root.lmIcon('eye');
    passwordToggle.setAttribute('aria-label','Show password');
    let registering=false;
    const switchMode=panel.querySelector('[data-register]');
    const guest=panel.querySelector('[data-guest]');
    guest.closest('[data-local]').hidden=!isHomePage();
    const fields=form.elements;
    function fieldError(field,message=''){
      fields[field].setAttribute('aria-invalid',String(Boolean(message)));
      document.getElementById(fields[field].getAttribute('aria-describedby')).textContent=message;
    }
    for(const field of ['username','password'])fields[field].addEventListener('input',()=>fieldError(field));
    guest.onclick=async()=>{
      try{
        await selectLocalProjectFolder();
        if(workspaceDirectoryHandle){updateHomeStorage();panel.close();}
      }catch(error){status.textContent=error.message;}
    };
    switchMode.onclick=()=>{
      registering=!registering;
      fieldError('username');fieldError('password');
      panel.querySelector('h2').textContent=registering?'Create an account':'Sign in';
      panel.querySelector('[data-intro]').textContent=registering?'Choose a User ID and a password of at least 12 characters.':'Open your cloud projects and pick up where you left off.';
      form.elements.password.autocomplete=registering?'new-password':'current-password';
      form.elements.password.minLength=registering?12:0;
      form.elements.password.value='';
      form.querySelector('[type=submit]').textContent=registering?'Create account':'Sign in';
      switchMode.textContent=registering?'Back to sign in':'Register';
      status.textContent='';
    };
    passwordToggle.onclick=()=>{
      const input=form.elements.password;
      const visible=input.type==='password';
      input.type=visible?'text':'password';
      passwordToggle.setAttribute('aria-label',visible?'Hide password':'Show password');
      passwordToggle.setAttribute('aria-pressed',String(visible));
    };
    panel.querySelector('[data-close]').onclick=()=>panel.close();
    if(host)panel.querySelector('[data-close]').remove();
    panel.addEventListener('close',()=>{form.reset();panel.remove();dialog=null;},{once:true});
    if(host){
      const intro=element('div','',{class:'home-login-intro'});
      intro.innerHTML=`<h2>Pick up where you left off.</h2>
        <p>A writing studio for stories, novels, and news.</p>
        <figure class="home-login-excerpt">
          <figcaption>Chapter 1 · The Return</figcaption>
          <blockquote>When she returned to the city, the station still smelled of cardamom tea.</blockquote>
        </figure>`;
      panel.classList.remove('lm-app-panel');
      panel.classList.add('home-login-card');
      const back=element('button','',{type:'button',class:'home-login-back','aria-label':'Back to overview'});
      back.innerHTML=root.lmIcon('chevronLeft');
      back.onclick=()=>panel.close();
      host.replaceChildren(back,panel,intro);
      const overview=document.getElementById('homeOverviewPanel');
      const wasHidden=overview?.hidden;
      if(overview)overview.hidden=true;
      host.hidden=false;
      document.getElementById('homeProfileButton')?.setAttribute('aria-expanded','true');
      panel.addEventListener('close',()=>{
        host.hidden=true;
        if(overview)overview.hidden=wasHidden;
        host.replaceChildren();
        document.getElementById('homeProfileButton')?.setAttribute('aria-expanded','false');
      },{once:true});
    }else document.body.append(panel);
    panel.querySelector('#cloudLoginUser').focus();
    form.onsubmit=async event=>{
      event.preventDefault();
      const submit=form.querySelector('[type=submit]');
      if(submit.disabled)return;
      const user=fields.username.value.trim();
      const pass=fields.password.value;
      const userError=!user?'Enter your User ID.':registering&&!/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(user)?'Use 3–32 letters, numbers, dots, hyphens or underscores.':'';
      const passwordError=!pass?'Enter your password.':registering&&pass.length<12?'Use at least 12 characters.':'';
      fieldError('username',userError);fieldError('password',passwordError);
      status.textContent='';
      if(userError||passwordError){fields[userError?'username':'password'].focus();return;}
      submit.disabled=true;
      submit.textContent=registering?'Creating account…':'Signing in…';
      switchMode.disabled=true;
      status.textContent='';
      status.removeAttribute('data-error');
      try{
        const {username,password}=form.elements;
        const response=await fetch(registering?'/api/v1/register':'/api/v1/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:username.value.trim(),password:password.value})});
        let result;
        try{
          result=await response.json();
        }catch{
          throw new Error('The sign-in API did not return JSON. Open the app from the database server’s HTTPS address, then try again.');
        }
        if(!result || typeof result!=='object'){
          throw new Error('The sign-in API returned an invalid response.');
        }
        if(!panel.open)return;
        if(!response.ok){
          const message=result.error?.message||'Sign in failed.';
          const field=response.status===409?'username':response.status===401?'password':null;
          if(field){fieldError(field,message);fields[field].focus();return;}
          throw new Error(message);
        }
        if(typeof result.token!=='string'||!result.token){
          throw new Error('The sign-in API did not return a session token.');
        }
        const sessionAdapter=root.LmRemoteAdapter.create({baseUrl:location.origin,token:result.token});
        const identity=await sessionAdapter.connect();
        const saved=root.LmDatabaseProfiles.list().find(profile=>profile.baseUrl===location.origin&&profile.userId===identity.account.userId&&profile.instanceId===identity.capabilities.instanceId);
        const previous=await root.LmDatabaseProfiles.currentSession();
        if(homeConnection && homeConnection.profile.userId!==identity.account.userId)await disconnectHome();
        if(previous){
          await previous.adapter.request('/logout',{method:'POST'}).catch(()=>{});
          root.LmDatabaseProfiles.disconnect(previous.profile.id);
        }
        homeConnection=await root.LmDatabaseProfiles.connect({id:saved?.id,name:username.value.trim(),baseUrl:location.origin,token:result.token});
        root.setLocalProjectSession?.(false);
        password.value='';
        if(isHomePage()&&workspaceDirectoryHandle&&!homeSynced)await clearHomeFolder();
        updateHomeStorage();
        panel.querySelector('h2').textContent='Your projects';
        panel.querySelector('[data-intro]').textContent='Choose a project to open.';
        form.hidden=true;
        status.textContent='';
        projects.replaceChildren();
        if(isHomePage()){
          const link=element('button','Link Local Folder',{type:'button'});
          link.onclick=openHomeFolder;
          projects.append(link);
        }
        if(isHomePage()){
          const permission=element('div');
          projects.prepend(permission);
          try{if(await restoreCloudFolder(homeConnection,permission) && !registering){
            panel.close();
            return;
          }}catch(error){permission.textContent='Local folder could not be restored: '+error.message;}
        }
        const available=await homeProjects();
        if(!available.length)status.textContent='No cloud projects yet.';
        for(const project of available){
          const button=element('button',project.title,{type:'button'});
          button.onclick=()=>void openHomeProject(project.id,project.type).catch(error=>{status.textContent=error.message;});
          projects.append(button);
        }
      }catch(error){form.hidden=false;form.elements.password.value='';status.dataset.error='true';status.textContent=error.message;}
      finally{submit.disabled=false;switchMode.disabled=false;submit.textContent=registering?'Create account':'Sign in';}
    };
  }
  async function loadAdminSettings(container, refresh=false){
    if(!container || (!refresh && container.dataset.loaded) || container.dataset.loading)return;
    container.dataset.loading='true';
    if(!refresh)container.textContent='Loading…';
    try{
      const connection=await root.LmDatabaseProfiles.currentSession();
      if(connection?.role!=='admin')throw new Error('Sign in as an administrator to manage storage.');
      const data=await connection.adapter.request('/admin/users');
      if(!container.isConnected)return;
      renderAdminSettings(container,connection,data);
      container.dataset.loaded='true';
    }catch(error){
      if(refresh)throw error;
      container.textContent=error.message;
      const retry=element('button','Retry',{type:'button'});
      retry.onclick=()=>loadAdminSettings(container);
      container.append(retry);
    }finally{
      delete container.dataset.loading;
    }
  }

  function renderAdminSettings(panel,connection,data){
    panel.replaceChildren();
    const status=element('p','',{role:'status','aria-live':'polite'});
    panel.append(status);
    const admin=data.accounts.find(user=>user.userId===connection.profile.userId);
    const group=(title,count)=>{
      const section=element('section');
      const heading=element('h5',title,{class:'advanced-developer-subhead'});
      if(count!==undefined)heading.append(element('small',String(count)));
      section.append(heading);
      panel.append(section);
      return section;
    };
    const entry=(section,title,description)=>{
      const row=element('details');
      const summary=element('summary');
      summary.append(element('strong',title),element('small',description));
      const controls=element('div','',{class:'advanced-editor-setting-control cloud-admin-controls'});
      row.append(summary,controls);
      section.append(row);
      return controls;
    };
    const choose=(label,options)=>{
      const select=element('select','',{'aria-label':label});
      for(const [value,name] of options)select.append(element('option',name,{value}));
      return select;
    };
    const action=(parent,label,handler)=>{
      const button=element('button',label,{type:'button'});
      if(label==='Delete project'||label==='Confirm deletion')button.classList.add('cloud-admin-danger');
      parent.append(button);
      button.onclick=async()=>{
        button.disabled=true;
        status.textContent='';
        try{await handler();}
        catch(error){status.textContent=error.message;}
        finally{if(!button.dataset.completed)button.disabled=false;}
      };
    };
    const confirmDeletion=(row,message,handler)=>{
      row.querySelector('[data-admin-delete-confirm]')?.remove();
      const confirmation=element('div','',{'data-admin-delete-confirm':'',role:'group','aria-label':message});
      const cancel=element('button','Cancel',{type:'button'});
      const opener=document.activeElement;
      cancel.onclick=()=>{confirmation.remove();opener?.focus();};
      confirmation.append(element('p',message),cancel);
      action(confirmation,'Confirm deletion',handler);
      row.append(confirmation);
      cancel.focus();
    };
    const post=(path,body)=>connection.adapter.request('/admin/'+path,{method:'POST',body});
    const refresh=()=>loadAdminSettings(panel,true);
    const credentials=group('Administrator');
    const fields=element('div','',{class:'advanced-editor-setting-control cloud-admin-controls'});
    const username=element('input','',{'aria-label':'Administrator username',autocomplete:'username',value:admin?.username||''});
    const current=element('input','',{type:'password','aria-label':'Current password',placeholder:'Current password',autocomplete:'current-password'});
    const password=element('input','',{type:'password','aria-label':'New password',placeholder:'New password',autocomplete:'new-password'});
    for(const [label,input] of [['Username',username],['Current password',current],['New password',password]]){
      const field=element('label',label);
      field.append(input);
      fields.append(field);
    }
    credentials.append(fields);
    action(fields,'Update credentials',async()=>{
      await post('credentials',{username:username.value,currentPassword:current.value,password:password.value});
      current.value=password.value='';
      status.textContent='Credentials updated. Sign in again with your new credentials.';
      credentials.querySelectorAll('input,button').forEach(control=>{control.disabled=true;control.dataset.completed='true';});
      await disconnectHome();
    });
    const projects=group('Stories in Database',data.projects.length);
    const owners=new Map(data.accounts.map(user=>[user.userId,user.username]));
    for(const project of data.projects){
      const row=entry(projects,project.title,
        [project.type,project.orphan?'Unassigned project':owners.get(project.userId),project.blocked?'Blocked':''].filter(Boolean).join(' · '));
      action(row,'Open in editor',()=>openHomeProject(project.id,project.type,connection));
      action(row,project.blocked?'Unblock project':'Block project',async()=>{
        await post('projects/'+project.id,{action:project.blocked?'unblock':'block'});
        await refresh();
      });
      const target=choose('Assign project to',[['','Choose active account'],...data.accounts
        .filter(user=>user.status==='active'&&user.userId!==project.userId)
        .map(user=>[user.userId,user.username])]);
      row.append(target);
      action(row,'Assign project',async()=>{
        if(!target.value)throw new Error('Choose an active account.');
        await post('projects/'+project.id,{action:'transfer',userId:target.value});
        await refresh();
      });
      action(row,'Delete project',async()=>{
        confirmDeletion(row,'Delete '+project.title+'?',async()=>{
          await post('projects/'+project.id,{action:'delete'});
          await refresh();
        });
      });
    }
    if(!data.projects.length)projects.append(element('p','No projects in the database.'));
    const registeredUsers=data.accounts.filter(user=>user.status!=='deleted');
    const users=group('Registered Users',registeredUsers.length);
    for(const user of registeredUsers){
      if(!user.managed){
        const row=element('div','',{class:'cloud-admin-user-summary'});
        row.append(element('strong',user.username),element('small',user.role+' · '+user.status));
        users.append(row);
        continue;
      }
      const row=entry(users,user.username,user.role+' · '+user.status);
      {
        const accountAction=choose('Account action',[['','Choose action'],['active','Restore access'],['blocked','Block'],['banned','Ban'],['deleted','Delete']]);
        const projectAction=choose('Linked projects',[['keep','Keep projects'],['block','Block projects'],['delete','Delete projects']]);
        row.append(accountAction,projectAction);
        action(row,'Apply',async()=>{
          if(!accountAction.value)throw new Error('Choose an account action.');
          const body={status:accountAction.value,projects:projectAction.value};
          const apply=async()=>{
            await post('users/'+user.userId,body);
            await refresh();
          };
          if(body.status==='deleted'||body.projects==='delete'){
            confirmDeletion(row,'Apply deletion for '+user.username+'?',apply);
          }else{
            await apply();
          }
        });
      }
    }
  }
  root.openCloudLogin=openCloudLogin;
  root.openDatabaseConnectionPanel=openCloudLogin;
  root.LmDatabasePanel=Object.freeze({restoreSelectedLocalProject,restoreLinkedProject,projectLinkModes,assertProjectFolderLinked,makeProjectCloudOnly,enableLinkedFolderSession(connection){root.setLocalProjectSession?.(false);localStorage.removeItem(localOnlyKey(connection.profile));},open,settingsHtml,loadAdminSettings,homeProjects,openHomeProject,
    homeConnection:()=>homeConnection,homeSynced:()=>homeSynced,homeLocalOnly,updateHomeStorage,disconnectHome,openHomeProfile,openHomeFolder,
    async stopProjectTabSync(){const running=[...folderSessions.values()].map(session=>session.task).filter(Boolean);await Promise.all(running);stopFolderSync();},
    async restoreHomeCloud(){
      homeConnection=await root.LmDatabaseProfiles.currentSession();
      updateHomeStorage();
      if(homeConnection){
        try{await restoreCloudFolder(homeConnection);}
        catch(error){setHomeMenuStatus('Local folder could not be restored: '+error.message);}
        finally{updateHomeStorage();}
      }
    },
    async disconnectLibraryLink(handle, expected){
      const directory=await handle.getDirectoryHandle('.lekhak-sync');
      const read=async()=> (await (await directory.getFileHandle('folder-link.json')).getFile()).text();
      if(await read()!==expected)throw new Error('The link changed. Reopen its information panel.');
      const link=JSON.parse(expected);
      const paused=[];
      // Match the folder itself, not the currently signed-in account. A saved
      // link can belong to a previous account or a second local copy.
      for(const session of folderSessions.values()){
        if(await handle.isSameEntry(session.handle)){
          paused.push([session,session.retryAt]);session.retryAt=Infinity;
        }
      }
      try{
        await Promise.allSettled(paused.map(([session])=>session.task).filter(Boolean));
        if(await read()!==expected)throw new Error('The link changed while synchronization was finishing. Try again.');
        const connection=typeof homeConnection!=='undefined'&&homeConnection&&JSON.stringify([homeConnection.profile.instanceId,homeConnection.profile.userId])===JSON.stringify(link.account)?homeConnection:null;
        if(connection?.capabilities?.schemaVersion>=11){
          await connection.adapter.request('/workspace/project-links',{method:'POST',body:{id:link.projectId,cloudOnly:true}});
          root.rememberAccountRecentProject?.(connection,{id:link.projectId,cloudId:link.projectId,source:'cloud',linked:false});
        }
        await directory.removeEntry('folder-link.json');
        for(const [session] of paused)folderSessions.delete(session.id);
        if(paused.some(([session])=>session===folderSession))folderSession=[...folderSessions.values()].at(-1)||null;
        if(Array.isArray(link.account)&&link.account.length===2){
          const key='lekhak-linked-folder:'+JSON.stringify(link.account)+':projects';
          const ids=JSON.parse(localStorage.getItem(key)||'[]');
          const kept=[];
          for(const id of ids){
            const saved=await readStoredDirectoryHandle(id);
            if(!saved||!(await saved.isSameEntry(handle)))kept.push(id);
            else await deleteStoredDirectoryHandle(id);
          }
          localStorage.setItem(key,JSON.stringify(kept));
          const direct='lekhak-linked-folder:'+JSON.stringify(link.account)+':'+link.projectId;
          const saved=await readStoredDirectoryHandle(direct);
          if(saved&&await saved.isSameEntry(handle))await deleteStoredDirectoryHandle(direct);
        }
      }finally{
        for(const [session,retryAt] of paused)if(folderSessions.has(session.id))session.retryAt=retryAt;
      }
    },
    async withFolderSyncPaused(projectId, action){
      const id=homeConnection?folderKey(homeConnection.profile)+':'+projectId:null;
      const session=folderSessions.get(id);
      if(session)session.retryAt=Infinity;
      try {
        await session?.task;
        const result=await action();
        if(id){
          folderSessions.delete(id);
          if(folderSession?.id===id)folderSession=[...folderSessions.values()].at(-1)||null;
          const key=folderKey(homeConnection.profile)+':projects';
          localStorage.setItem(key,JSON.stringify(JSON.parse(localStorage.getItem(key)||'[]').filter(item=>item!==id)));
        }
        return result;
      }finally{if(session)session.retryAt=0;}
    },
    async deleteHomeProject(project,connection=homeConnection){
      if(!connection)throw new Error('Connect to the database first.');
      const store=await root.LmWorkingStore.open();
      try {
        if(await store.hasPending([connection.scopeId]))throw new Error('पहले pending Database saves sync करें।');
        const key=folderKey(connection.profile);
        const id=key+':'+project.id;
        await folderSessions.get(id)?.task;
        const lease=await root.LmProjectSession?.acquire(connection,project.id);
        try{await connection.adapter.deleteProject(project.id,project.revision);}finally{await lease?.release();}
        folderSessions.delete(id);
        if(folderSession?.id===id)folderSession=[...folderSessions.values()].at(-1)||null;
        const saved=JSON.parse(localStorage.getItem(key+':projects')||'[]');
        localStorage.setItem(key+':projects',JSON.stringify(saved.filter(item=>item!==id)));
      }finally{store.close();}
    },
    async createHomeProject(details){
      if(!homeConnection)throw new Error('Connect to the database first.');
      const store=await root.LmWorkingStore.open();
      try{
        const workspace=root.LmRemoteWorkspace.create({connection:homeConnection,store});
        const result=await workspace.createProject(details);
        if(details.type!=='news')await workspace.createDocument(result.projectId,{title:'Draft 1'});
        await workspace.flush(result.projectId);
        await openHomeProject(result.projectId,details.type);
      }finally{store.close();}
    },
    async rememberLibraryFolder(handle,projectId,connection=homeConnection,{resumeSync=false}={}){
      if(!connection)throw new Error('Connect to the database first.');
      await assertProjectFolderLinked(connection,projectId);
      const key=folderKey(connection.profile);
      const id=key+':'+projectId;
      await saveStoredDirectoryHandle(handle,id);
      const ids=JSON.parse(localStorage.getItem(key+':projects')||'[]');
      localStorage.setItem(key+':projects',JSON.stringify([...new Set([...ids,id])]));
      if(resumeSync){
        folderSessions.set(id,{id,handle,connection,engine:root.LmFolderSync.create(handle,connection)});
        folderSession=folderSessions.get(id);
        if(!folderTimer)folderTimer=setInterval(async()=>{
          if([...folderSessions.values()].some(item=>item.task))return;
          for(const item of folderSessions.values())if(Date.now()>=(item.retryAt||0))await runFolderSync(item).catch(()=>{});
        },15000);
      }
    },
    async linkNewHomeProject(handle,connection=homeConnection,options={}){
      if(!connection)throw new Error('Connect to the database first.');
      const result=await root.LmFolderSync.create(handle,connection).sync({linkNew:true,onProgress:options.onProgress});
      await assertProjectFolderLinked(connection,result.projectId);
      const key=folderKey(connection.profile);
      const id=key+':'+result.projectId;
      await saveStoredDirectoryHandle(handle,id);
      const ids=JSON.parse(localStorage.getItem(key+':projects')||'[]');
      localStorage.setItem(key+':projects',JSON.stringify([...new Set([...ids,id])]));
      if(result.conflicts.length)throw new Error('Sync conflicts need review.');
      return result;
    }
  });
})(window);
