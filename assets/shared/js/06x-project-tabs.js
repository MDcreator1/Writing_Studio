'use strict';

(function initializeProjectTabs() {
  const bar=document.getElementById('top-bar');if(!bar)return;
  const embedded=window.frameElement?.dataset.lmProjectTab;
  const mobile=window.matchMedia('(max-width: 940px)');
  if(mobile.matches&&!embedded){
    const start=()=>{if(!mobile.matches){mobile.removeEventListener('change',start);initializeProjectTabs();}};
    mobile.addEventListener('change',start);return;
  }
  const host=embedded?window.parent.LmProjectTabsHost:window.createProjectTabsHost(window);if(!host)return;
  window.LmProjectTabsHost=host;
  // sessionStorage is shared by sibling frames. Capture this page's storage
  // choice before another tab changes the compatibility value.
  setLocalProjectSession(hasLocalProjectSessionChoice());
  if(!embedded){
    const wrapper=document.createElement('div');wrapper.id='projectTabBasePage';wrapper.style.display='contents';
    for(const child of [...document.body.children])if(!['SCRIPT','STYLE','LINK'].includes(child.tagName))wrapper.append(child);
    document.body.append(wrapper);
  }
  const strip=document.createElement('div');strip.className='project-tabs-strip';
  const tabs=document.createElement('nav');tabs.id='recentProjectTabs';tabs.className='recent-project-tabs';tabs.setAttribute('aria-label','Open projects');
  const plus=document.createElement('button');plus.type='button';plus.className='project-tab-add';plus.textContent='+';
  plus.title='Open a new project tab';plus.setAttribute('aria-label',plus.title);
  strip.append(tabs,plus);bar.insertBefore(strip,bar.querySelector('.topbar-actions'));
  const syncViewport=()=>{strip.hidden=mobile.matches||(typeof isHomePage==='function'&&isHomePage());if(mobile.matches)document.querySelector('#myFolderLibrary.project-tab-picker[open]')?.close();};
  mobile.addEventListener('change',syncViewport);syncViewport();
  let timer,version=0;
  async function prepareClose(){
    if(typeof isProjectDataLoading!=='undefined'&&isProjectDataLoading)throw new Error('Wait for the project to finish loading.');
    const deadline=Date.now()+30000;
    while(typeof isAutoSaveRunning!=='undefined'&&isAutoSaveRunning){
      if(Date.now()>=deadline)throw new Error('The current save is still running. Try closing this tab again shortly.');
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    if(typeof window.prepareNewsProjectSwitch==='function')return window.prepareNewsProjectSwitch();
    if(window.LmDatabaseEditor?.active()){
      await window.LmDatabaseEditor.prepareLeave();
      // A metadata flush may already be in flight when the last document save
      // is staged. Drain that flush, then upload the newly staged document.
      for(let pass=0;pass<2;pass++){
        try{await window.LmDatabaseEditor.sync();}
        catch(error){if(error.status===0)return;throw error;}
        if(!window.LmDatabaseEditor.current()?.pending)return;
      }
      throw new Error('Cloud sync is still pending. Wait and close the tab again.');
    }
    if(typeof hasActiveStory==='function'&&hasActiveStory()&&typeof projectDirectoryHandle!=='undefined'&&projectDirectoryHandle)await saveCurrentProject();
  }
  async function refresh(){
    const homePage=typeof isHomePage==='function'&&isHomePage();
    if(!homePage&&(window.lmProjectTabsSkipBaseRestore||!window.lmProjectTabStartup?.ready||(typeof hasActiveStory==='function'&&!hasActiveStory())))return;
    const own=++version,query=new URLSearchParams(location.search);
    const remote=query.get('databaseProject')||query.get('linkedProject');
    const connection=await recentProjectsConnection();if(own!==version)return;
    const handle=typeof projectDirectoryHandle!=='undefined'?projectDirectoryHandle:null;
    const title=typeof projectManifest!=='undefined'?projectManifest?.title:null;
    const home=typeof isHomePage==='function'&&isHomePage();
    const entry=connection?readAccountRecentProjects(connection).find(row=>(remote&&(row.cloudId||row.id)===remote)||query.get('localProject')===row.id):null;
    host.update(window,{home,restoring:false,url:location.pathname+location.search,title:home?'New tab':title||entry?.title||document.getElementById('storySummaryTitle')?.textContent||'Project',handle,
      cloudKey:remote&&connection?JSON.stringify([connection.profile.instanceId,connection.profile.userId,connection.profile.id,remote]):null});
  }
  window.LmProjectTabPage={prepareClose,refresh,
    async ready(){
      if(typeof isHomePage==='function'&&isHomePage())return;
      for(let count=0;count<1800;count++){
        if(window.lmProjectTabStartup?.error)throw new Error(window.lmProjectTabStartup.error);
        if(window.lmProjectTabStartup?.ready)return;
        await new Promise(resolve=>setTimeout(resolve,50));
      }
      throw new Error('Project loading is taking too long. Try opening it again.');
    },
    setOpening(value,message='Opening project…'){
      plus.disabled=value;
      let indicator=document.getElementById('projectTabOpeningStatus');
      if(value&&!indicator){indicator=document.createElement('div');indicator.id='projectTabOpeningStatus';indicator.className='project-tab-opening-status';indicator.setAttribute('role','status');document.body.append(indicator);}
      if(value&&indicator)indicator.textContent=message;
      if(!value)indicator?.remove();
    },cloudKey:()=>{
      const query=new URLSearchParams(location.search),id=query.get('databaseProject')||query.get('linkedProject');
      const profileId=query.get('databaseProfile')||query.get('linkedProfile');
      const profile=window.LmDatabaseProfiles?.list().find(row=>row.id===profileId);
      return id&&profile?JSON.stringify([profile.instanceId,profile.userId,profile.id,id]):null;
    },handle:()=>typeof projectDirectoryHandle!=='undefined'?projectDirectoryHandle:null,
    suspend(){for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();},
    context:()=>({workspace:typeof workspaceDirectoryHandle!=='undefined'?workspaceDirectoryHandle:null,local:hasLocalProjectSessionChoice()}),
    setContext(context){if(context.workspace)workspaceDirectoryHandle=context.workspace;setLocalProjectSession(context.local);},
    async dispose(){
      if(window.LmNewsDatabaseEditor?.disposeProjectTab)await window.LmNewsDatabaseEditor.disposeProjectTab();
      if(window.LmDatabaseEditor?.active())window.LmDatabaseEditor.leave();
      await window.LmDatabasePanel?.stopProjectTabSync?.();await window.LmProjectSession?.releaseAll?.();
      if(typeof clearActiveStoryState==='function')clearActiveStoryState({preserveBrowserCache:true});
    }
  };
  function render(records,active){
    syncViewport();
    const focused=document.activeElement?.dataset.projectTab,fragment=document.createDocumentFragment();
    let pending=false;
    for(const record of records){
      if(record.failed||record.home)continue;
      if(record.restoring||record.booting){pending=true;continue;}
      const item=document.createElement('div');item.className='project-tab-item';item.classList.toggle('is-active',record.id===active);
      item.classList.toggle('is-restoring',Boolean(record.restoring||record.booting));
      const button=document.createElement('button');button.type='button';button.className='recent-project-tab';
      button.dataset.projectTab=record.id;button.title=record.title;
      const label=document.createElement('span');label.className='project-tab-label';label.textContent=record.title;button.append(label);
      if(record.id===active)button.setAttribute('aria-current','page');
      button.disabled=Boolean(record.booting||record.restoring);
      if(record.booting||record.closing)button.setAttribute('aria-busy','true');button.onclick=()=>host.activate(record.id);
      const close=document.createElement('button');close.type='button';close.className='project-tab-close';close.textContent='×';
      close.title='Close '+record.title;close.setAttribute('aria-label',close.title);close.disabled=record.booting||record.closing;
      close.onpointerdown=event=>event.preventDefault();
      close.onclick=()=>void host.close(record.id).catch(error=>window.showMiniReminder?.(error.message));item.append(button,close);fragment.append(item);
    }
    if(pending){
      const indicator=document.createElement('span');indicator.className='project-tabs-loading';indicator.setAttribute('role','status');indicator.setAttribute('aria-label','Loading projects');
      fragment.append(indicator);
    }
    tabs.replaceChildren(fragment);
    if(focused)tabs.querySelector(`[data-project-tab="${focused}"]`)?.focus({preventScroll:true});
  }
  host.register(window,window.LmProjectTabPage,render);
  window.requestProjectTabsRefresh=()=>{clearTimeout(timer);timer=setTimeout(()=>void refresh().catch(console.warn),50);};
  plus.onclick=async()=>{
    host.enable();let panel=document.getElementById('myFolderLibrary');
    if(!panel){
      panel=document.createElement('dialog');panel.id='myFolderLibrary';panel.className='project-gate-card';panel.dataset.databaseUi='true';
      panel.setAttribute('aria-labelledby','projectTabLibraryTitle');
      panel.innerHTML='<header class="my-folder-library-header"><h2 id="projectTabLibraryTitle">My Library</h2><form method="dialog"><button class="story-info-close" type="submit" aria-label="Close My Library">×</button></form></header><p role="alert"></p><div class="story-library-list" aria-live="polite"></div>';
      document.body.append(panel);
    }
    panel.classList.add('project-tab-picker');
    if(!panel.querySelector('.project-tab-picker-actions')){
      const footer=document.createElement('div');footer.className='project-tab-picker-actions';
      const folder=document.createElement('button');folder.type='button';folder.textContent='Open Project Folder';folder.className='story-library-action';
      folder.onclick=()=>void pickExternalWorkspaceProject();
      const file=document.createElement('button');file.type='button';file.textContent='Open Local File';file.className='story-library-action';
      file.onclick=()=>void window.LmLocalFiles.pick(window).catch(error=>{if(error.name!=='AbortError')window.showMiniReminder?.(error.message);});
      footer.append(folder,file);panel.append(footer);
    }
    const position=()=>{
      const rect=plus.getBoundingClientRect(),width=Math.min(300,innerWidth-16);
      panel.style.setProperty('--tab-picker-left',Math.max(8,Math.min(rect.left,innerWidth-width-8))+'px');
      panel.style.setProperty('--tab-picker-top',(rect.bottom+5)+'px');
    };
    position();
    const dismiss=event=>{if(panel.open&&!panel.contains(event.target)&&!plus.contains(event.target))panel.close();};
    const escape=event=>{if(event.key==='Escape'&&panel.open){panel.close();plus.focus();}};
    document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',escape);window.addEventListener('resize',position);
    panel.addEventListener('close',()=>{panel.classList.remove('project-tab-picker');document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape);window.removeEventListener('resize',position);},{once:true});
    await showMyFolderLibrary({tabPicker:true});
    // Keep the established library's opening handlers and native folder checks,
    // presenting just its project titles in this compact picker.
    for(const button of panel.querySelectorAll('.story-library-story-btn')){
      const title=button.querySelector('.recent-project-copy > span')
        ||button.querySelector('.library-project-title-line > span:not(.library-project-open-status)')
        ||button.querySelector(':scope > span:not(.library-source-icon)');
      const name=title?.textContent?.trim()||button.querySelector('strong')?.textContent?.trim()||'Untitled project';
      button.replaceChildren(document.createTextNode(name));
      button.closest('.story-library-action-row')?.replaceChildren(button);
    }
    position();
  };
  tabs.addEventListener('keydown',event=>{
    const buttons=[...tabs.querySelectorAll('.recent-project-tab')],index=buttons.indexOf(document.activeElement);
    if(index<0||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length]?.focus();
  });
  tabs.addEventListener('wheel',event=>{if(tabs.scrollWidth<=tabs.clientWidth||Math.abs(event.deltaX)>=Math.abs(event.deltaY))return;tabs.scrollLeft+=event.deltaY;event.preventDefault();},{passive:false});
  window.addEventListener('storage',window.requestProjectTabsRefresh);window.addEventListener('pageshow',window.requestProjectTabsRefresh);
  window.addEventListener('lm-project-tab-activated',()=>{void window.LmProjectSession?.renewAll?.();});
  window.addEventListener('pagehide',()=>host.detach(window));window.requestProjectTabsRefresh();
  if(!embedded)void window.LmProjectTabPage.ready().then(async()=>{await refresh();await host.restore();}).catch(async error=>{console.warn('Project tabs restore:',error);await host.restore({baseFailed:true});});
  document.addEventListener('click',event=>{
    if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.defaultPrevented)return;
    const link=event.target.closest('a.brand-home-link');
    if(link&&host.shouldIntercept(window)){event.preventDefault();void host.openHome(window).catch(error=>window.showMiniReminder?.(error.message));}
  });
})();
