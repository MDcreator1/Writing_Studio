async function workspaceProjectManifestSummaries() {
  if (!workspaceDirectoryHandle) return [];
  const summaries = [];

  const scanProjectDirectory = async (entry, typeFolderName = '') => {
    try {
      const manifest = await readProjectManifestFromDirectory(entry);
      summaries.push({
        folderName: entry.name,
        typeFolderName,
        projectPath: projectWorkspacePath(entry.name, typeFolderName),
        title: manifest.title || entry.name,
        author: manifest.author || '',
        type: manifest.type || 'novel',
        language: manifest.language || 'en',
        createdAt: manifest.createdAt || '',
        updatedAt: manifest.updatedAt || manifest.createdAt || ''
      });
      return true;
    } catch (error) {
      if (error.name !== 'NotFoundError') console.warn('Story scan failed:', entry.name, error);
      return false;
    }
  };

  const scans=[];
  for await (const entry of workspaceDirectoryHandle.values()) {
    if (entry.kind !== 'directory') continue;
    scans.push((async()=>{
      if (await scanProjectDirectory(entry, '')) return;
      const children=[];
      for await (const childEntry of entry.values()) {
        if (childEntry.kind === 'directory') children.push(scanProjectDirectory(childEntry, entry.name));
      }
      await Promise.all(children);
    })());
  }
  await Promise.all(scans);

  return summaries;
}

async function workspaceStoryTitleExists(storyTitle, excludeFolderName = '', type = '', excludeTypeFolderName = currentProjectTypeFolderName()) {
  if (!workspaceDirectoryHandle) return false;
  const targetKey = uniqueNameKey(storyTitle);
  const targetFolderKey = uniqueNameKey(sanitizeStoryFolderName(storyTitle));
  const excludePathKey = uniqueNameKey(projectWorkspacePath(excludeFolderName, excludeTypeFolderName));
  if (!targetKey) return false;

  const summaries = await workspaceProjectManifestSummaries();
  for (const summary of summaries) {
    const summaryPathKey = uniqueNameKey(summary.projectPath || summary.folderName);
    if (excludePathKey && summaryPathKey === excludePathKey) continue;
    if (uniqueNameKey(summary.folderName) === targetFolderKey) return true;
    if (uniqueNameKey(summary.title || summary.folderName) === targetKey) return true;
  }
  return false;
}

function setStoryLibraryPanel(open) {
  const panel = document.getElementById('storyLibraryPanel');
  const button = document.getElementById('storyLibraryBtn');
  if (!panel || !button) return;
  if (open && typeof closeHomeRecentProjectsPanel === 'function') closeHomeRecentProjectsPanel();
  if (open && panel.hidden && typeof window.prepareFloatingPanelFocusReturn === 'function') {
    window.prepareFloatingPanelFocusReturn(panel);
  }
  panel.hidden = !open;
  document.getElementById('top-bar')?.classList.toggle('is-story-library-open', open);
  button.classList.toggle('is-open', open);
  button.setAttribute('aria-expanded', String(open));
  if (open) positionStoryLibraryPanel();
}

function positionStoryLibraryPanel() {
  const panel = document.getElementById('storyLibraryPanel');
  const button = document.getElementById('storyLibraryBtn');
  if (!panel || !button || panel.hidden) return;
  const buttonRect = button.getBoundingClientRect();
  const positionConfig = lmFloatingPanelPositionConfig?.('storyLibraryPanel', {
    gap: 8,
    topOffset: 0,
    leftOffset: 0,
    rightOffset: 0,
    panelWidth: 250,
    viewportPadding: 12
  }) || {};
  const viewportPadding = lmPanelNumber?.(positionConfig.viewportPadding, 12) ?? 12;
  const gap = lmPanelNumber?.(positionConfig.gap, 8) ?? 8;
  const leftOffset = lmPanelNumber?.(positionConfig.leftOffset, 0) ?? 0;
  const rightOffset = lmPanelNumber?.(positionConfig.rightOffset, 0) ?? 0;
  const topOffset = lmPanelNumber?.(positionConfig.topOffset, 0) ?? 0;
  const panelWidth = Math.min(lmPanelNumber?.(positionConfig.panelWidth, 250) ?? 250, window.innerWidth - viewportPadding * 2);
  panel.style.width = `${panelWidth}px`;
  panel.style.maxWidth = `${window.innerWidth - viewportPadding * 2}px`;
  panel.style.maxHeight = `${Math.max(0, window.innerHeight - viewportPadding * 2)}px`;
  const actualWidth = panel.getBoundingClientRect().width || panelWidth;
  let left = buttonRect.left + leftOffset - rightOffset;
  left = Math.max(viewportPadding, Math.min(left, window.innerWidth - actualWidth - viewportPadding));
  let top = buttonRect.bottom + gap + topOffset;
  const panelHeight = panel.offsetHeight || 160;
  if (top + panelHeight > window.innerHeight - viewportPadding && buttonRect.top - gap - panelHeight >= viewportPadding) {
    top = buttonRect.top - gap - panelHeight;
  }
  top = Math.max(viewportPadding, Math.min(top, window.innerHeight - panelHeight - viewportPadding));
  panel.style.inset = `${top}px auto auto ${left}px`;
}

function toggleStoryLibraryPanel(event) {
  event?.preventDefault();
  event?.stopPropagation();
  const panel = document.getElementById('storyLibraryPanel');
  setStoryLibraryPanel(Boolean(panel?.hidden));
}

function closeStoryLibraryPanel() {
  setStoryLibraryPanel(false);
}

function isHomePage() {
  return document.body?.dataset.page === 'home' || window.location.pathname.toLowerCase().endsWith('/home.html');
}

function storyLibraryContextText() {
  const copy = text();
  if (isHomePage()) return copy;
  return {
    ...copy,
    storyLibraryTitle: 'Stories / Novels',
    newStory: 'New Story / Novel',
    openExistingStories: 'Recent Stories / Novels',
    existingStoriesTitle: 'Recent Stories / Novels',
    noExistingStoriesFound: 'No recent stories or novels found'
  };
}

let localEditorSelection=null;
function rememberLocalEditorSelection(handle,entry,connection){
  localEditorSelection={handle,id:entry.id,profileId:connection?.profile.id};
  window.sessionStorage.setItem('lm_local_project_selection:'+entry.id,JSON.stringify({id:entry.id,typeFolderName:entry.typeFolderName||'',profileId:connection?.profile.id}));
  if(!isHomePage()){
    const url=new URL(window.location.href);
    for(const key of ['databaseProfile','databaseProject','linkedProfile','linkedProject','localProfile','localProject'])url.searchParams.delete(key);
    url.searchParams.set('localProject',entry.id);
    if(connection)url.searchParams.set('localProfile',connection.profile.id);
    window.history.replaceState({},'',url);
  }
}
function linkedEditorQuery() {
  const binding=window.LmLinkedReview?.bindingFor?.(projectDirectoryHandle);
  if(binding)return '?'+new URLSearchParams({linkedProfile:binding.profileId,linkedProject:binding.remoteProjectId});
  if(localEditorSelection?.handle===projectDirectoryHandle){
    const query=new URLSearchParams({localProject:localEditorSelection.id});
    if(localEditorSelection.profileId)query.set('localProfile',localEditorSelection.profileId);
    return '?'+query;
  }
  return '';
}

function navigateToWorkspacePage() {
  if (isHomePage()) window.location.href = 'story-novel-project-editor.html'+linkedEditorQuery();
}

function navigateToNewsWorkspacePage() {
  if (window.location.pathname.toLowerCase().endsWith('/news-article-editor.html')) {
    if (typeof window.restoreNewsWorkspace === 'function') window.restoreNewsWorkspace();
    return;
  }
  window.location.href = 'news-article-editor.html'+linkedEditorQuery();
}

function navigateToHomePage() {
  if (!isHomePage()) window.location.href = 'home.html';
}

function openNewStoryPanel(anchorId = 'storyLibraryBtn') {
  if (typeof anchorId !== 'string') anchorId = 'storyLibraryBtn';
  if (typeof closeHomeRecentProjectsPanel === 'function') closeHomeRecentProjectsPanel();
  if (!workspaceDirectoryHandle && !isHomePage()) {
    setHomeMenuStatus(text().chooseWorkspaceFirst);
    showProjectGate(text().chooseWorkspaceFirst);
    return;
  }
  closeStoryLibraryPanel();
  setHomeMenuStatus('');
  openStoryInfoModal({ mode: 'create', anchorId });
  const storage=document.getElementById('homeNewProjectStorage');
  if(storage){
    const cloud=Boolean(window.LmDatabasePanel?.homeConnection());
    storage.value=cloud?'cloud':'local';
    storage.closest('label').hidden=!(workspaceDirectoryHandle&&cloud);
  }

}

async function listWorkspaceStories() {
  if (!workspaceDirectoryHandle) return [];
  const stories = await workspaceProjectManifestSummaries();
  return stories.sort((first, second) => first.title.localeCompare(second.title));
}

function projectRecentTimeValue(project = {}) {
  const value = project.updatedAt || project.createdAt || '';
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function recentProjectMetaText(project = {}) {
  const typeLabel = storyTypeLabel(project.type);
  const author = project.author ? ` - ${project.author}` : '';
  const updatedAt = project.updatedAt || project.createdAt || '';
  const date = new Date(updatedAt);
  const timeLabel = Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString(text().locale, { year: 'numeric', month: 'short', day: 'numeric' });
  return [typeLabel + author, timeLabel ? `${text().storyInfoLastSaved}: ${timeLabel}` : '']
    .filter(Boolean)
    .join(' - ');
}

async function listWorkspaceRecentProjects() {
  if (!workspaceDirectoryHandle) return [];
  const projects = await workspaceProjectManifestSummaries();
  return projects.sort((first, second) =>
    projectRecentTimeValue(second) - projectRecentTimeValue(first) ||
    first.title.localeCompare(second.title)
  );
}

function recentProjectButtonHtml(project, dataAttribute = 'data-story-folder', includeMeta = true) {
  return `
    <button class="story-library-story-btn" type="button" ${dataAttribute}="${escapeHtml(dataAttribute === 'data-recent-project' ? project.id : project.projectPath || project.folderName)}">
      ${dataAttribute==='data-recent-project'&&isHomePage()?recentProjectStorageTagHtml(project):''}<span class="recent-project-copy"><span>${escapeHtml(project.title)}</span>
      ${includeMeta ? `<small>${escapeHtml(recentProjectMetaText(project))}</small>` : ''}</span>
    </button>`;
}

function recentProjectStorageTagHtml(project){
  if(typeof lmIcon!=='function')return '';
  const cloud=project.source==='cloud'||!!project.cloudId,folder=project.source!=='cloud'||project.linked;
  const label=cloud&&folder?'Cloud and local folder':cloud?'Cloud project':'Local folder';
  return `<span class="recent-storage-tag" role="img" aria-label="${label}" title="${label}">${cloud?lmIcon('cloud2'):''}${folder?lmIcon('homeProjectFolder'):''}</span>`;
}

function showProjectListLoading(list, context = 'library') {
  list.setAttribute('aria-busy', 'true');
  const rows = Array.from({ length: context === 'recent-editor' ? 3 : 4 }, () => '<div class="project-library-skeleton-row"><span class="project-library-skeleton-icon"></span><span class="project-library-skeleton-copy"><span class="project-library-skeleton-title"></span><span class="project-library-skeleton-meta"></span></span></div>').join('');
  list.innerHTML = '<div class="project-library-loading project-library-loading--' + context + '" role="status" aria-live="polite"><span class="project-library-loading-label">Loading projects...</span><div class="project-library-skeleton-stack" aria-hidden="true">' + rows + '</div></div>';
}

let recentListRequest = 0;
async function renderRecentProjectsList() {
  const libraryCopy = storyLibraryContextText();
  const list = document.getElementById('storyLibraryList');
  if (!list) return;
  list.hidden = false;
  const request = ++recentListRequest;
  showProjectListLoading(list, isHomePage() ? 'recent-home' : 'recent-editor');
  positionStoryLibraryPanel();
  try {
  const connection=await recentProjectsConnection();
  if(connection){
    await renderAccountRecentProjects(connection,'all',list,null,request,()=>request===recentListRequest);
    positionStoryLibraryPanel();return;
  }
  if(typeof ensureGuestWorkspaceContext==='function')await ensureGuestWorkspaceContext();
  if(typeof workspaceDirectoryHandle==='undefined'||!workspaceDirectoryHandle){
    list.innerHTML=`<div class="story-library-empty">${escapeHtml(libraryCopy.noExistingStoriesFound)}</div>`;return;
  }
  const stories = await pruneMissingRecentProjects();
  if(request!==recentListRequest)return;
  if (!stories.length) {
    list.innerHTML = `<div class="story-library-empty">${escapeHtml(libraryCopy.noExistingStoriesFound)}</div>`;
  } else {
    list.innerHTML = `
      <div class="story-library-kicker">${escapeHtml(libraryCopy.existingStoriesTitle)}</div>
      ${stories.map(story => `<div class="story-library-action-row">${recentProjectButtonHtml(story, 'data-recent-project', false)}<button class="story-library-row-action" type="button" data-remove-recent="${escapeHtml(story.id)}" aria-label="Remove from recent projects" title="Remove from Recent only">×</button></div>`).join('')}`;
  }
  positionStoryLibraryPanel();
  } catch(error) { if(request===recentListRequest)list.textContent=error.message; }
  finally { if(request===recentListRequest)list.setAttribute('aria-busy','false'); }
}

async function renderExistingStoriesList() {
  await renderRecentProjectsList();
}

function setHomeMenuStatus(message = '') {
  const status = document.getElementById('homeMenuStatus');
  if (!status) return;
  status.hidden = !message;
  status.textContent = message;
}

function resetHomeStoryList() {
  const list = document.getElementById('homeStoryList');
  if (!list) return;
  list.hidden = true;
  list.innerHTML = '';
}

function setHomeRecentProjectsPanel(open) {
  const panel = document.getElementById('homeRecentProjectsModal');
  if (!panel) return false;
  if (open && !panel.classList.contains('is-visible') && typeof window.prepareFloatingPanelFocusReturn === 'function') {
    window.prepareFloatingPanelFocusReturn(panel);
  }
  panel.classList.toggle('is-visible', Boolean(open));
  if (open) positionHomeRecentProjectsPanel();
  return true;
}

function closeHomeRecentProjectsPanel() {
  setHomeRecentProjectsPanel(false);
}

function positionHomeRecentProjectsPanel() {
  const panel = document.getElementById('homeRecentProjectsModal');
  const card = panel?.querySelector('.home-recent-projects-card');
  const anchor = document.getElementById('storyLibraryBtn') || document.getElementById('openExistingStoriesBtn');
  if (!panel || !card || !anchor || !panel.classList.contains('is-visible')) return;

  const anchorRect = anchor.getBoundingClientRect();
  const positionConfig = lmFloatingPanelPositionConfig?.('homeRecentProjectsPanel', {
    gap: 20,
    topOffset: 50,
    leftOffset: 120,
    rightOffset: 0,
    viewportPadding: 12,
    panelWidth: 430
  }) || {
    gap: 20,
    topOffset: 50,
    leftOffset: 120,
    rightOffset: 0,
    viewportPadding: 12,
    panelWidth: 430
  };
  const gap = lmPanelNumber?.(positionConfig.gap, 20) ?? 20;
  const viewportPadding = lmPanelNumber?.(positionConfig.viewportPadding, 12) ?? 12;
  const leftOffset = lmPanelNumber?.(positionConfig.leftOffset, 120) ?? 120;
  const rightOffset = lmPanelNumber?.(positionConfig.rightOffset, 0) ?? 0;
  const topOffset = lmPanelNumber?.(positionConfig.topOffset, 50) ?? 50;
  const panelWidth = Math.min(lmPanelNumber?.(positionConfig.panelWidth, 430) ?? 430, window.innerWidth - viewportPadding * 2);
  panel.style.width = `${panelWidth}px`;

  const cardHeight = Math.min(card.offsetHeight || 420, window.innerHeight - viewportPadding * 2);
  let left = anchorRect.right + gap + leftOffset - rightOffset;
  if (left + panelWidth > window.innerWidth - viewportPadding) {
    left = Math.max(viewportPadding, anchorRect.left - panelWidth - gap + leftOffset - rightOffset);
  }
  let top = anchorRect.top + topOffset;
  top = Math.max(viewportPadding, Math.min(top, window.innerHeight - cardHeight - viewportPadding));
  panel.style.inset = `${top}px auto auto ${left}px`;
}

function openWritingTypePlaceholder(label) {
  setHomeMenuStatus(`${label} desk overview is ready. Its dedicated project creator will be connected next.`);
}

function homeRecentProjectsEmptyHtml(title, body, actionHtml = '') {
  return `
    <div class="home-recent-projects-empty">
      <strong>${escapeHtml(title)}</strong>
      <p>${escapeHtml(body)}</p>
      ${actionHtml}
    </div>`;
}

let homeRecentStorage='local';
let homeRecentRequest=0;

function accountRecentKey(connection) {
  const profile=connection?.profile;
  return profile?.instanceId&&profile?.userId?'lm_account_recent_projects_v1:'+JSON.stringify([profile.instanceId,profile.userId]):null;
}

function readAccountRecentProjects(connection) {
  try {
    const key=accountRecentKey(connection),rows=key?JSON.parse(localStorage.getItem(key)||'[]'):[];
    return Array.isArray(rows)?rows.filter(row=>row&&typeof row.id==='string'&&['cloud','local'].includes(row.source)):[];
  } catch { return []; }
}

function readPendingAccountRecents(key) {
  const pendingKey = key + ':pending';
  const raw = localStorage.getItem(pendingKey);
  if (!raw) return [];
  let rows;
  try { rows = JSON.parse(raw); } catch { rows = null; }
  const valid = Array.isArray(rows) ? rows.filter(row => row && typeof row.id === 'string' &&
    row.id.trim() && typeof row.lastOpenedAt === 'string' && Number.isFinite(Date.parse(row.lastOpenedAt)) &&
    (row.linked === undefined || typeof row.linked === 'boolean')) : [];
  if (!Array.isArray(rows) || valid.length !== rows.length) {
    try {
      const recoveryKey = pendingKey + ':recovery';
      if (localStorage.getItem(recoveryKey) == null) localStorage.setItem(recoveryKey, raw);
    } catch (error) {
      console.warn('Could not retain invalid Recent project queue:', error);
      throw error;
    }
  }
  return valid;
}

async function findAccountRecentFolders(connection,handle){
  if(!connection||!handle)return [];
  const matches=await Promise.all(readAccountRecentProjects(connection).filter(row=>row.source==='local').map(async row=>{
    try{
      const saved=await readAccountHandle(connection,row.id);
      if(!saved)return null;
      return await boundedProjectFolderRead(()=>handle.isSameEntry(saved))?row:null;
    }catch{return null;}
  }));
  return matches.filter(Boolean);
}

function rememberAccountRecentProject(connection,project) {
  const key=accountRecentKey(connection);
  if(!key)return;
  try {
    const history=readAccountRecentProjects(connection);
    const previous=history.find(row=>(project.cloudId||project.source==='cloud')&&(row.cloudId||row.id)===(project.cloudId||project.id));
    const entry={...project,linked:project.linked??previous?.linked,lastOpenedAt:new Date().toISOString()};
    const rows=history.filter(row=>!(row.source===entry.source&&row.id===entry.id));
    // A linked folder and its cloud project are one recent item.
    const unique=rows.filter(row=>!entry.cloudId||row.cloudId!==entry.cloudId);
    localStorage.setItem(key,JSON.stringify([entry,...unique].slice(0,7)));
    window.requestProjectTabsRefresh?.();
    if(entry.cloudId||entry.source==='cloud'){
      const pending=readPendingAccountRecents(key);
      const item={id:entry.cloudId||entry.id,linked:entry.linked,lastOpenedAt:entry.lastOpenedAt};
      localStorage.setItem(key+':pending',JSON.stringify([...pending.filter(row=>row.id!==item.id),item].slice(-7)));
      void synchronizeAccountRecentProjects(connection).catch(error=>console.warn('Recent project sync deferred:',error.message));
    }
  } catch(error) { console.warn('Could not remember account recent project:',error); }
}

const accountRecentTasks=new Map();
async function importAccountRecentProjects(connection,projects,preferLocal=false) {
  try{return await connection.adapter.request('/workspace/recent-projects',{method:'POST',body:{action:'import',preferLocal,projects}});}
  catch(error){
    if(error.status!==404)throw error;
    // Old history can contain deleted projects. Import only references still accessible.
    for(const project of [...projects].reverse())try{
      await connection.adapter.request('/workspace/recent-projects',{method:'POST',body:{action:'import',preferLocal,projects:[project]}});
    }catch(failure){if(failure.status!==404)throw failure;}
  }
}
function synchronizeAccountRecentProjects(connection) {
  const key=accountRecentKey(connection);
  if(!key||!connection.adapter?.request)return Promise.resolve(readAccountRecentProjects(connection));
  const previous=accountRecentTasks.get(key)||Promise.resolve();
  const task=previous.catch(()=>{}).then(async()=>{
    // Upgrade the former browser-only account history once, without using guest history.
    if(!localStorage.getItem(key+':cloud-migrated')){
      const projects=readAccountRecentProjects(connection).filter(row=>row.cloudId||row.source==='cloud').map(row=>({id:row.cloudId||row.id,linked:row.linked,lastOpenedAt:row.lastOpenedAt}));
      if(projects.length)await importAccountRecentProjects(connection,projects);
      localStorage.setItem(key+':cloud-migrated','true');
    }
    const pending=readPendingAccountRecents(key);
    for(const row of pending){
      try{await connection.adapter.request('/workspace/recent-projects',{method:'POST',body:{action:'open',id:row.id,linked:row.linked}});}
      catch(error){if(error.status!==404)throw error;}
      const remaining=readPendingAccountRecents(key).filter(item=>item.id!==row.id||item.lastOpenedAt!==row.lastOpenedAt);
      localStorage.setItem(key+':pending',JSON.stringify(remaining));
    }
    const response=await connection.adapter.request('/workspace/recent-projects');
    const cached=readAccountRecentProjects(connection);
    const remote=response.projects.map(project=>{
      const local=cached.find(row=>row.source==='local'&&row.cloudId===project.id);
      return {...(local||{}),...project,id:local?.id||project.id,cloudId:project.id,source:local?'local':'cloud',linked:!!project.linked};
    });
    const pendingIds=new Set(readPendingAccountRecents(key).map(row=>row.id));
    const rows=[...remote.filter(row=>!pendingIds.has(row.cloudId)),...cached.filter(row=>row.source==='local'&&!row.cloudId||pendingIds.has(row.cloudId||row.id))]
      .sort((a,b)=>Date.parse(b.lastOpenedAt)-Date.parse(a.lastOpenedAt)).slice(0,7);
    localStorage.setItem(key,JSON.stringify(rows));window.requestProjectTabsRefresh?.();return rows;
  });
  accountRecentTasks.set(key,task);
  void task.finally(()=>{if(accountRecentTasks.get(key)===task)accountRecentTasks.delete(key);}).catch(()=>{});
  return task;
}

async function migrateLinkedRecentHistory(connection,handle) {
  const account=JSON.stringify([connection.profile.instanceId,connection.profile.userId]);
  const roots=[handle];
  if(typeof workspaceDirectoryHandle!=='undefined'&&workspaceDirectoryHandle&&workspaceDirectoryHandle!==handle)roots.push(workspaceDirectoryHandle);
  for(const root of roots){
    const identity=await window.LmFolderSync.lockKey(root);
    const marker=accountRecentKey(connection)+':legacy-local:'+identity;
    if(localStorage.getItem(marker))continue;
    let data;
    try{data=await window.LmLocalFolderAdapter.create(root).readJson('Local_Project_Library.json');}
    catch(error){if(error.name==='NotFoundError')continue;throw error;}
    if(data?.version!==1||!Array.isArray(data.projects))continue;
    const projects=[];
    for(const entry of [...data.projects].filter(row=>row.lastOpenedAt&&!row.recentHidden).sort((a,b)=>Date.parse(b.lastOpenedAt)-Date.parse(a.lastOpenedAt))){
      let folder=await readStoredDirectoryHandle(projectHistoryHandleKey(entry.id));
      if(!folder&&!entry.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE)){
        try{folder=root;for(const part of [...splitProjectPath(entry.typeFolderName||''),entry.folderName]){
          if(!part||part==='.'||part==='..'||/[\\/]/.test(part))throw Error('Invalid recent folder path');
          folder=await folder.getDirectoryHandle(part);
        }}catch{folder=null;}
      }
      if(!folder)continue;
      try{
        const link=await boundedProjectFolderRead(()=>window.LmFolderSync.create(folder,connection).readLink());
        if(link&&!link.initializing&&JSON.stringify(link.account)===account&&!projects.some(row=>row.id===link.projectId))projects.push({id:link.projectId,linked:true,lastOpenedAt:entry.lastOpenedAt});
      }catch{/* A missing or inaccessible folder never supplies another account's history. */}
      if(projects.length===7)break;
    }
    if(projects.length){
      await synchronizeAccountRecentProjects(connection);
      await importAccountRecentProjects(connection,projects,true);
    }
    localStorage.setItem(marker,'true');
  }
}

async function recentProjectsConnection() {
  const home=window.LmDatabasePanel?.homeConnection?.();
  if(home)return home;
  if(hasLocalProjectSessionChoice()||window.isHomePage?.()&&!window.frameElement?.dataset.lmProjectTab)return null;
  const binding=typeof projectDirectoryHandle!=='undefined'?window.LmLinkedReview?.connectionFor?.(projectDirectoryHandle):null;
  if(binding)return binding;
  const query=new URLSearchParams(location.search);
  const profileId=window.LmDatabaseEditor?.current?.()?.profileId||query.get('databaseProfile')||query.get('linkedProfile')||query.get('localProfile');
  if(profileId)return window.LmDatabaseProfiles.resume(profileId);
  // A local-only workspace can still belong to a signed-in account.
  return window.LmDatabaseProfiles?.currentSession?.()||null;
}

async function renderAccountRecentProjects(connection,storage,list,count,request,isCurrent=()=>request===homeRecentRequest&&window.LmDatabasePanel?.homeConnection?.()===connection) {
  let recent;
  try{recent=await synchronizeAccountRecentProjects(connection);}catch{recent=readAccountRecentProjects(connection);}
  if(!isCurrent())return;
  list.replaceChildren();
  if(isHomePage()){
    const kicker=document.createElement('div');kicker.className='story-library-kicker';kicker.textContent=text().existingStoriesTitle||'Recent Projects';
    list.append(kicker);
  }
  let total=0;
  for(const entry of recent){
    const project=entry;
    const button=document.createElement('button');button.type='button';button.className='story-library-story-btn';
    if(isHomePage()){
      const tags=document.createElement('span');tags.className='recent-storage-tag-host';tags.innerHTML=recentProjectStorageTagHtml(project);button.append(tags);
    }
    const copy=document.createElement('span');copy.className='recent-project-copy';
    const title=document.createElement('span');title.className='recent-project-title';title.textContent=project.title||entry.title;
    copy.append(title);
    if(isHomePage()){const detail=document.createElement('small');detail.textContent=recentProjectMetaText(project);copy.append(detail);}
    button.append(copy);
    button.onclick=()=>{
      const opening=entry.source==='cloud'||entry.cloudId
        ?window.LmDatabasePanel.openHomeProject(entry.cloudId||entry.id,project.type,connection)
        :openProjectFromLibrary(async()=>resolveRecentLibraryProject({...entry,accountConnection:connection,handle:await readAccountHandle(connection,entry.id)}));
      Promise.resolve(opening).catch(error=>showMiniReminder(error.message));
    };
    const row=document.createElement('div');row.className='story-library-action-row';
    const remove=document.createElement('button');remove.type='button';remove.className='story-library-row-action';
    remove.textContent='×';remove.title='Remove from Recent only';remove.setAttribute('aria-label','Remove from recent projects');
    remove.onclick=async()=>{
      try{
        await accountRecentTasks.get(accountRecentKey(connection))?.catch(()=>{});
        if(entry.cloudId||entry.source==='cloud')await connection.adapter.request('/workspace/recent-projects',{method:'POST',body:{action:'remove',id:entry.cloudId||entry.id}});
        const key=accountRecentKey(connection);
        localStorage.setItem(key,JSON.stringify(readAccountRecentProjects(connection).filter(item=>!(item.id===entry.id&&item.source===entry.source))));
        if(isHomePage())await renderHomeRecentProjectsPanel();else await renderRecentProjectsList();
      }catch(error){showMiniReminder(error.message);}
    };
    row.append(button,remove);list.append(row);total++;
  }
  if(count)count.textContent=total?`${total} project${total===1?'':'s'}`:text().noExistingStoriesFound;
  if(!total)list.innerHTML=`<div class="story-library-empty">${escapeHtml(text().noExistingStoriesFound)}</div>`;
  positionHomeRecentProjectsPanel();
}
async function openSyncedDatabaseSetup() {
  try {
    if(!workspaceDirectoryHandle)await selectLocalProjectFolder();
    if(!workspaceDirectoryHandle)return;
    let prefill;
    try {
      const file=await workspaceDirectoryHandle.getFileHandle('Lekhak_Database.json');
      const config=JSON.parse(await (await file.getFile()).text());
      if(typeof config.baseUrl==='string'){
        prefill={name:typeof config.name==='string'?config.name:'',baseUrl:window.LmRemoteAdapter.normalizeUrl(config.baseUrl)};
      }
    } catch(error) {
      if(error.name!=='NotFoundError')showMiniReminder('Folder connection details: '+error.message);
    }
    openDatabaseConnectionPanel(prefill);
  }catch(error){showMiniReminder(error.message);}
}

async function linkedHomeProjects(connection) {
  const linked=new Map();
  if(!connection||!workspaceDirectoryHandle)return linked;
  for(const local of await listWorkspaceRecentProjects()){
    const reference=local.projectPath||local.folderName;
    try{
      const {handle}=await resolveWorkspaceStoryHandle(reference);
      const link=await window.LmFolderSync.create(handle,connection).readLink();
      if(link&&!link.initializing)linked.set(link.projectId,{reference,handle});
    }catch(error){if(error.name!=='NotFoundError')console.warn(error.message);}
  }
  return linked;
}

async function removeHomeProject(local, project) {
  try{
    const choice=local&&project ? await new Promise(resolve=>{
      const dialog=window.LmAppPanel.create('Remove synced project');
      const title=document.createElement('h3');
      title.textContent='Remove synced project?';
      const form=document.createElement('form');
      form.addEventListener('submit',event=>event.preventDefault());
      for(const [value,label] of [['cancel','Cancel'],['local','Local only'],['cloud','Cloud only'],['both','Both']]){
        const button=document.createElement('button');
        button.type='button';button.value=value;button.textContent=label;
        button.onclick=()=>{dialog.returnValue=value;dialog.close();};
        form.append(button);
      }
      dialog.append(title,form);
      dialog.addEventListener('close',()=>{resolve(dialog.returnValue);dialog.remove();},{once:true});
      document.body.append(dialog);dialog.focus();
    }) : local?'local':'cloud';
    if(!['local','cloud','both'].includes(choice))return;
    const removeLocal=choice==='local'||choice==='both';
    const removeCloud=choice==='cloud'||choice==='both';
    await window.LmDatabasePanel.withFolderSyncPaused(project?.id,async()=>{
      let parent=workspaceDirectoryHandle;
      let name, actual;
      if(removeLocal){
        const path=splitProjectPath(local.reference);
        name=path.pop();
        if(!name)throw new Error('Project folder is unavailable.');
        for(const part of path)parent=await parent.getDirectoryHandle(part);
        actual=await parent.getDirectoryHandle(name);
        await assertLibraryFolderClosed(actual);
        if(!project){
          try{
            const journal=await actual.getDirectoryHandle('.lekhak-sync');
            await journal.getFileHandle('folder-link.json');
            throw new Error('Connect this project’s Database account before deleting a linked folder.');
          }catch(error){if(error.name!=='NotFoundError')throw error;}
        }
        if(local.handle&&!(await actual.isSameEntry(local.handle)))throw new Error('Project folder changed.');
      }
      if(removeCloud)await window.LmDatabasePanel.deleteHomeProject(project);
      if(removeLocal){
        await assertLibraryFolderClosed(actual);
        await parent.removeEntry(name,{recursive:true});
      }
      if(removeCloud&&!removeLocal&&local){
        const journal=await local.handle.getDirectoryHandle('.lekhak-sync');
        await journal.removeEntry('folder-link.json');
      }
    });
    await renderHomeRecentProjectsPanel();
  }catch(error){showMiniReminder(error.message);}
}

function homeProjectDeleteButton(local,project){
  const button=document.createElement('button');
  button.className='story-library-row-action';
  button.type='button';button.textContent='×';button.setAttribute('aria-label','Delete project');
  button.title='Delete project';
  button.onclick=()=>void removeHomeProject(local,project);
  return button;
}

async function renderHomeRecentProjectsPanel(storage = homeRecentStorage) {
  if(!window.LmDatabasePanel?.homeSynced()&&!window.LmDatabasePanel?.homeConnection())storage='local';
  if(window.LmDatabasePanel?.homeConnection()&&arguments.length===0)storage='all';
  window.LmDatabasePanel?.updateHomeStorage();
  homeRecentStorage=storage;
  const request=++homeRecentRequest;
  const list = document.getElementById('homeRecentProjectsPanelList');
  const count = document.getElementById('homeRecentProjectsCount');
  if (!list) return false;
  try {
  resetHomeStoryList();
  closeStoryLibraryPanel();
  setHomeMenuStatus('');
  if (count) {
    count.textContent = text().existingStoriesTitle || 'Recent Projects';
    count.hidden = false;
  }
  showProjectListLoading(list, 'recent-home');
  setHomeRecentProjectsPanel(true);

  document.querySelectorAll('[data-recent-storage]').forEach(button =>
    button.setAttribute('aria-pressed',String(button.dataset.recentStorage===storage)));
  const accountConnection=window.LmDatabasePanel?.homeConnection();
  if(accountConnection){
    await renderAccountRecentProjects(accountConnection,storage,list,count,request);
    return true;
  }
  if(!workspaceDirectoryHandle){
    list.innerHTML=`<div class="story-library-empty">${escapeHtml(text().noExistingStoriesFound)}</div>`;
    if(count)count.textContent=text().noExistingStoriesFound;
    return true;
  }
  if(storage!=='local'){
    const connection=window.LmDatabasePanel?.homeConnection();
    if(!connection){
      list.innerHTML=homeRecentProjectsEmptyHtml('Database connection','Connect to see projects.',
        storage==='synced'
          ? '<button type="button" onclick="openSyncedDatabaseSetup()">Synced Database</button>'
          : '<button type="button" onclick="openDatabaseConnectionPanel()">Database</button>');
      return true;
    }
    try{
      let projects=await window.LmDatabasePanel.homeProjects();
      const linked=await linkedHomeProjects(connection);
      if(storage==='synced')projects=projects.filter(project=>linked.has(project.id));
      if(request!==homeRecentRequest)return true;
      list.replaceChildren();
      count.textContent=projects.length+' projects';
      if(!projects.length)list.innerHTML=homeRecentProjectsEmptyHtml(text().noExistingStoriesFound,'Opened projects will appear here.');
      for(const project of projects){
        const button=document.createElement('button');
        button.type='button';button.className='story-library-story-btn';
        const title=document.createElement('span');title.textContent=project.title;
        const detail=document.createElement('small');
        detail.textContent=recentProjectMetaText(project);
        button.append(title,detail);
        button.onclick=()=>window.LmDatabasePanel.openHomeProject(project.id,project.type,connection,{linkedHandle:linked.get(project.id)?.handle}).catch(error=>showMiniReminder(error.message));
        const row=document.createElement('div');
        row.className='story-library-action-row';
        row.append(button,homeProjectDeleteButton(linked.get(project.id),project));
        list.append(row);
      }
    }catch(error){if(request===homeRecentRequest)list.textContent=error.message;}
    positionHomeRecentProjectsPanel();
    return true;
  }
  const connection=window.LmDatabasePanel?.homeConnection();
  const stories = connection ? (await pruneMissingRecentProjects()).filter(item=>!item.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE)) : await pruneMissingRecentProjects();
  if(request!==homeRecentRequest)return true;
  const projectList = document.createElement('div');
  projectList.innerHTML = stories.length
    ? `<div class="story-library-kicker">${escapeHtml(text().existingStoriesTitle)}</div>
      ${stories.map(story => recentProjectButtonHtml(story, 'data-recent-project')).join('')}`
    : '';
  try { await appendExternalProjects(projectList,connection); }
  catch (error) { if (request===homeRecentRequest) showMiniReminder(error.message); }
  if(request!==homeRecentRequest)return true;
  const projectCount = projectList.querySelectorAll('.story-library-story-btn').length;
  if (count) count.textContent = projectCount ? `${projectCount} project${projectCount === 1 ? '' : 's'}` : text().noExistingStoriesFound;
  if (!projectCount) projectList.innerHTML = homeRecentProjectsEmptyHtml(text().noExistingStoriesFound, 'Opened projects will appear here.');
  const linked=await linkedHomeProjects(connection);
  if(request!==homeRecentRequest)return true;
  const byReference=new Map([...linked].map(([id,local])=>[local.reference,{id,local}]));
  for(const button of projectList.querySelectorAll('[data-recent-project]')){
    const entry=stories.find(item=>item.id===button.dataset.recentProject);
    if(!entry||entry.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE))continue;
    const reference=projectWorkspacePath(entry.folderName,entry.typeFolderName);
    const match=byReference.get(reference);
    const row=document.createElement('div');
    row.className='story-library-action-row';
    button.before(row);row.append(button);
    const remove=homeProjectDeleteButton({reference},null);
    if(match)remove.onclick=async()=>{
      try{
        const project=(await connection.adapter.manifest(match.id)).project;
        await removeHomeProject(match.local,project);
      }catch(error){showMiniReminder(error.message);}
    };
    row.append(remove);
  }
  list.replaceChildren(...projectList.childNodes);
  positionHomeRecentProjectsPanel();
  return true;
  } catch(error) { if(request===homeRecentRequest)list.textContent=error.message; return false; }
  finally { if(request===homeRecentRequest)list.setAttribute('aria-busy','false'); }
}

async function renderHomeRecentProjectsList(showWorkspaceLibrary = false) {
  if (document.getElementById('homeRecentProjectsModal')) {
    if(showWorkspaceLibrary)await showMyFolderLibrary();
    else await renderHomeRecentProjectsPanel();
    return;
  }

  const list = document.getElementById('homeStoryList');
  if (!list) return;
  list.hidden = false;

  if (!workspaceDirectoryHandle) {
    list.innerHTML = `<div class="story-library-empty">${escapeHtml(text().chooseWorkspaceFirst)}</div>`;
    setHomeMenuStatus(text().chooseWorkspaceFirst);
    showProjectGate(text().chooseWorkspaceFirst);
    return;
  }

  setHomeMenuStatus('');
  list.innerHTML = `<div class="story-library-empty">${escapeHtml(text().loading)}</div>`;
  const stories = await listWorkspaceRecentProjects();
  list.innerHTML = stories.length
    ? `<div class="story-library-kicker">${escapeHtml(text().existingStoriesTitle)}</div>
      ${stories.map(story => recentProjectButtonHtml(story, 'data-home-story-folder')).join('')}`
    : `<div class="story-library-empty">${escapeHtml(text().noExistingStoriesFound)}</div>`;
  positionStoryLibraryPanel();
}

async function renderHomeExistingStoriesList() {
  await renderHomeRecentProjectsList();
}

async function resolveWorkspaceStoryHandle(storyReference) {
  if (!workspaceDirectoryHandle) throw new Error(text().chooseWorkspaceFirst);
  const reference = String(storyReference || '').trim();
  if (!reference) throw new DOMException(text().noExistingStoriesFound, 'NotFoundError');

  const referenceParts = splitProjectPath(reference);
  if (referenceParts.length > 1) {
    try {
      const folderName = referenceParts.pop();
      let directory = workspaceDirectoryHandle;
      for (const part of referenceParts) {
        directory = await directory.getDirectoryHandle(part);
      }
      const handle = await directory.getDirectoryHandle(folderName);
      return {
        handle,
        typeFolderName: referenceParts.join('/')
      };
    } catch (pathError) {
      if (pathError.name !== 'NotFoundError') throw pathError;
    }
  }

  try {
    const handle = await workspaceDirectoryHandle.getDirectoryHandle(reference);
    return { handle, typeFolderName: '' };
  } catch (directError) {
    if (directError.name !== 'NotFoundError') throw directError;
  }

  const referenceKey = uniqueNameKey(reference);
  const referenceFolderKey = uniqueNameKey(sanitizeStoryFolderName(reference));
  const summaries = await workspaceProjectManifestSummaries();
  for (const summary of summaries) {
    const titleKey = uniqueNameKey(summary.title || summary.folderName);
    const titleFolderKey = uniqueNameKey(sanitizeStoryFolderName(summary.title || summary.folderName));
    if (
      uniqueNameKey(summary.folderName) === referenceKey ||
      uniqueNameKey(summary.folderName) === referenceFolderKey ||
      uniqueNameKey(summary.projectPath) === referenceKey ||
      uniqueNameKey(summary.projectPath) === referenceFolderKey ||
      titleKey === referenceKey ||
      titleFolderKey === referenceFolderKey
    ) {
      const handle = await workspaceProjectDirectoryHandle(summary.folderName, summary.typeFolderName);
      return { handle, typeFolderName: summary.typeFolderName || '' };
    }
  }

  throw new DOMException(text().noExistingStoriesFound, 'NotFoundError');
}

const OPENED_PROJECT_HISTORY_KEY = 'opened-project-history';
const EXTERNAL_PROJECT_SCOPE = '@external-';
let visibleRecentProjects = [];
let visibleRecentProjectsRoot=null;
let localLibraryActionPending = false;
const LOCAL_PROJECT_LIBRARY_FILE = 'Local_Project_Library.json';
const externalLibrarySessions = new WeakMap();
const externalLibraryFallbackRoot = {};

function externalLibrarySession() {
  const root = (typeof workspaceDirectoryHandle !== 'undefined' && workspaceDirectoryHandle) || externalLibraryFallbackRoot;
  let session = externalLibrarySessions.get(root);
  if (!session) {
    session = { loading: null, entries: [], updates: new Map() };
    externalLibrarySessions.set(root, session);
  }
  return session;
}

async function prepareLocalExternalLibrary() {
  const session = externalLibrarySession();
  if (!session.loading) session.loading = (async () => {
    const history = await readOpenedProjectHistory();
    const entries = history.filter(entry => entry.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE));
    const checks = await Promise.all(entries.map(entry => savedProjectFolderAvailable(entry.handle, true)));
    const byId = new Map(entries.filter((_,index) => checks[index]).map(entry => [entry.id,entry]));
    for (const [id,entry] of session.updates) { if(entry)byId.set(id,entry);else byId.delete(id); }
    session.entries = [...byId.values()];
  })().catch(error => { session.loading = null; throw error; });
  await session.loading;
  return session.entries;
}

function updateLocalExternalLibrary(entry, remove = false) {
  if(!remove&&!entry.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE))return;
  const session = externalLibrarySession();
  session.updates.set(entry.id, remove ? null : entry);
  session.entries = session.entries.filter(item => item.id !== entry.id);
  if (!remove && entry.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE)) session.entries.unshift(entry);
}

function warmLocalExternalLibrary() {
  if(typeof window==='undefined'||window.LmDatabaseEditor?.active()||window.LmNewsDatabaseEditor?.active())return;
  if(isLocalOnlyProjectSession() && !window.LmDatabasePanel?.homeConnection()) {
    void prepareLocalExternalLibrary().catch(error => console.warn('External library startup check failed:',error));
  }
}

let projectTabLocalSessionChoice;
function hasLocalProjectSessionChoice() {
  if(window.LmProjectTabsHost&&projectTabLocalSessionChoice!==undefined)return projectTabLocalSessionChoice;
  try { return window.sessionStorage?.getItem('lm_local_workspace_only') === 'true'; } catch { return false; }
}

function setLocalProjectSession(enabled) {
  projectTabLocalSessionChoice=Boolean(enabled);
  try { window.sessionStorage?.setItem('lm_local_workspace_only',enabled?'true':'false'); } catch {}
}

function isLocalOnlyProjectSession() {
  if(typeof window==='undefined')return false;
  const query=new URLSearchParams(window.location?.search||'');
  if(query.has('databaseProfile')||query.has('databaseProject')||window.LmDatabaseEditor?.active()||window.LmNewsDatabaseEditor?.active())return false;
  if(hasLocalProjectSessionChoice()||window.LmDatabasePanel?.homeLocalOnly?.())return true;
  if(window.LmProjectTabsHost&&projectTabLocalSessionChoice===false)return false;
  try { if(window.sessionStorage?.getItem('lm_local_workspace_only')==='false')return false; } catch {}
  return !window.LmDatabasePanel?.homeConnection?.();
}

function localProjectLibraryRoot() {
  if (typeof window === 'undefined' || !isLocalOnlyProjectSession()) return null;
  return typeof workspaceDirectoryHandle !== 'undefined' ? workspaceDirectoryHandle : null;
}

const PROJECT_HISTORY_METADATA_KEY='opened-project-history-metadata-v2';
const projectHistoryHandleKey=id=>'local-library-handle:'+id;
function accountHandleKey(connection,id){
  const {instanceId,userId}=connection.profile;
  return 'account-library-handle:'+JSON.stringify([instanceId,userId,id]);
}
async function readAccountHandle(connection,id){
  const handle=await readStoredDirectoryHandle(accountHandleKey(connection,id));
  if(handle)return handle;
  // Old versions stored handles by ID only. Accept a legacy ID only from this account's own history.
  const row=readAccountRecentProjects(connection).find(item=>item.source==='local'&&item.id===id);
  if(!row)return null;
  const legacy=await readStoredDirectoryHandle(projectHistoryHandleKey(id));
  if(!legacy||legacy.name!==row.folderName)return null;
  await saveStoredDirectoryHandle(legacy,accountHandleKey(connection,id));
  return legacy;
}

async function readBrowserProjectHistoryEntries() {
  const metadata=await readStoredDirectoryHandle(PROJECT_HISTORY_METADATA_KEY);
  const legacy=(await readStoredDirectoryHandle(OPENED_PROJECT_HISTORY_KEY))||[];
  if(!Array.isArray(legacy))throw new Error('Saved project history is invalid.');
  if(metadata==null)return legacy;
  if(metadata.version!==2||!Array.isArray(metadata.projects))throw new Error('Saved project library metadata is invalid.');
  return Promise.all(metadata.projects.map(async entry=>{
    let handle;
    try{handle=await readStoredDirectoryHandle(projectHistoryHandleKey(entry.id));}
    catch(error){console.warn('Saved project folder connection unavailable:',error);}
    return {...entry,handle:handle||legacy.find(old=>old.id===entry.id)?.handle||null};
  }));
}

async function writeBrowserProjectHistoryEntries(entries,{refreshHandleId}={}) {
  const metadata=await readStoredDirectoryHandle(PROJECT_HISTORY_METADATA_KEY);
  const legacy=(await readStoredDirectoryHandle(OPENED_PROJECT_HISTORY_KEY))||[];
  if(!Array.isArray(legacy))throw new Error('Saved project history is invalid.');
  const known=new Set([...legacy,...(metadata?.projects||[])].map(entry=>entry.id));
  await Promise.all(entries.filter(entry=>entry.handle&&(entry.id===refreshHandleId||!known.has(entry.id))).map(async entry=>{
    try{await saveStoredDirectoryHandle(entry.handle,projectHistoryHandleKey(entry.id));}
    catch(error){console.warn('Project metadata will be retained; reconnect its folder if needed:',entry.id,error);}
  }));
  const projects=entries.map(({handle,...entry})=>entry);
  // Keep legacy records readable as fallback connections. Never serialize their stale handles again.
  await saveStoredDirectoryHandle({version:2,projects},PROJECT_HISTORY_METADATA_KEY);
}

async function readProjectHistoryEntries() {
  const root = localProjectLibraryRoot();
  if (!root) return readBrowserProjectHistoryEntries();
  let cached = [];
  try { cached = await readBrowserProjectHistoryEntries(); }
  catch (error) { console.warn('Saved folder handles unavailable:', error); }
  const adapter = window.LmLocalFolderAdapter.create(root);
  let data;
  try { data = await adapter.readJson(LOCAL_PROJECT_LIBRARY_FILE); }
  catch (error) {
    if (error.name !== 'NotFoundError') throw error;
    // An unscoped browser list must not seed another guest workspace's recents.
    const scoped=[];
    for(const entry of cached){
      if(!entry.handle||entry.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE))continue;
      try{
        const relative=await boundedProjectFolderRead(()=>root.resolve(entry.handle));
        if(relative?.length)scoped.push(entry);
      }catch{/* Keep unrelated or inaccessible browser records outside this library. */}
    }
    await writeProjectHistoryEntries(scoped);
    return scoped;
  }
  if (data?.version !== 1 || !Array.isArray(data.projects) || data.projects.some(item => !item || typeof item.id !== 'string' || typeof item.folderName !== 'string' || typeof item.typeFolderName !== 'string')) {
    throw new Error('Local_Project_Library.json is invalid. The file has been kept unchanged.');
  }
  const entries = await Promise.all(data.projects.map(async item => {
    let handle = cached.find(entry => entry.id === item.id)?.handle;
    if (!handle && item.typeFolderName.startsWith(EXTERNAL_PROJECT_SCOPE)) {
      try { handle = await readStoredDirectoryHandle('local-library-handle:' + item.id); } catch {}
    }
    if (!item.typeFolderName.startsWith(EXTERNAL_PROJECT_SCOPE)) {
      try {
        handle = root;
        const parts = [...splitProjectPath(item.typeFolderName), item.folderName];
        if (parts.some(part => part === '.' || part === '..' || /[\\/]/.test(part))) throw new Error('Invalid saved project path.');
        for (const part of parts) handle = await handle.getDirectoryHandle(part);
      } catch { handle = null; }
    }
    return { ...item, handle };
  }));
  return entries;
}

async function writeProjectHistoryEntries(entries,options={}) {
  const root = localProjectLibraryRoot();
  if (root) {
    const projects = entries.map(entry => ({
      id: entry.id, title: entry.title || entry.folderName, folderName: entry.folderName,
      typeFolderName: entry.typeFolderName || '', type: entry.type || 'novel', author: entry.author || '',
      source: entry.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE) ? 'external' : 'workspace',
      relativePath: entry.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE) ? null : [entry.typeFolderName, entry.folderName].filter(Boolean).join('/'),
      lastOpenedAt: entry.lastOpenedAt || null, status: entry.status || 'unchecked',
      recentHidden: Boolean(entry.recentHidden)
    }));
    await window.LmLocalFolderAdapter.create(root).writeJson(LOCAL_PROJECT_LIBRARY_FILE, { version: 1, updatedAt: new Date().toISOString(), projects });
    // The JSON file is authoritative; IndexedDB caches metadata and individual folder connections.
    try { await writeBrowserProjectHistoryEntries(entries,options); }
    catch (error) { console.warn('Could not cache project library metadata:', error); }
  } else await writeBrowserProjectHistoryEntries(entries,options);
  if(typeof window!=='undefined')window.requestProjectTabsRefresh?.();
}

async function removeOpenedProjectFromRecent(id, { fromLibrary = false } = {}) {
  await withProjectHistoryLock(async () => {
    const entries = await readProjectHistoryEntries();
    const keepRegistry = localProjectLibraryRoot() && !fromLibrary;
    const remaining = keepRegistry ? entries.map(entry => entry.id === id ? {...entry,recentHidden:true} : entry) : entries.filter(entry => entry.id !== id);
    await writeProjectHistoryEntries(remaining);
    visibleRecentProjects = remaining.filter(entry=>!entry.recentHidden);
    if(!keepRegistry)updateLocalExternalLibrary({id},true);
  });
}

async function copyLibraryProjectVerified(source, target, {archive}={}) {
  const fingerprints = [];
  async function hash(file) {
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())), byte => byte.toString(16).padStart(2, '0')).join('');
  }
  async function copy(from, to, prefix = '') {
    for await (const [name, entry] of from.entries()) {
      const destination=archive&&!prefix&&['.lekhak-sync','initial_rendering'].includes(name.toLowerCase())?archive:to;
      if (entry.kind === 'directory') await copy(entry, await destination.getDirectoryHandle(name, { create: true }), prefix + name + '/');
      else {
        const file = await entry.getFile();
        const digest = await hash(file);
        const output = await destination.getFileHandle(name, { create: true });
        const writable = await output.createWritable();
        await writable.write(file); await writable.close();
        if (await hash(await output.getFile()) !== digest) throw new Error('Copy verification failed. Original folder has been kept.');
        fingerprints.push([prefix + name, digest]);
      }
    }
  }
  async function inventory(directory, prefix = '', result = []) {
    for await (const [name, entry] of directory.entries()) {
      if (entry.kind === 'directory') await inventory(entry, prefix + name + '/', result);
      else result.push([prefix + name, await hash(await entry.getFile())]);
    }
    return result;
  }
  await copy(source, target);
  const canonical = rows => JSON.stringify(rows.sort((a, b) => a[0].localeCompare(b[0])));
  if (canonical(await inventory(source)) !== canonical(fingerprints)) {
    throw new Error('Project changed while copying. Original folder and the copied files have been kept.');
  }
}

async function rememberMovedLibraryProject(source,movedHandle,name){
  const account=typeof recentProjectsConnection==='function'?await recentProjectsConnection():null;
  if(account){
    const previous=(await findAccountRecentFolders(account,source))[0];
    const manifest=await readProjectManifestFromDirectory(movedHandle);
    const id=previous?.id||crypto.randomUUID();
    await saveStoredDirectoryHandle(movedHandle,accountHandleKey(account,id));
    rememberAccountRecentProject(account,{...previous,id,source:'local',folderName:name,title:manifest.title||name,
      type:manifest.type||previous?.type||'novel',typeFolderName:EXTERNAL_PROJECT_SCOPE+id});
    return;
  }
  await withProjectHistoryLock(async()=>{
    const history=await readProjectHistoryEntries();
    const previous=await findOpenedProject(source,history);
    const manifest=await readProjectManifestFromDirectory(movedHandle);
    const id=previous?.id||crypto.randomUUID();
    const entry={...previous,id,handle:movedHandle,folderName:name,title:manifest.title||name,type:manifest.type||previous?.type||'novel',
      typeFolderName:EXTERNAL_PROJECT_SCOPE+id,status:'available',recentHidden:previous?.recentHidden||false};
    const next=[entry,...history.filter(item=>item!==previous)];
    await writeProjectHistoryEntries(next,{refreshHandleId:id});
    if(previous)updateLocalExternalLibrary(previous,true);
    updateLocalExternalLibrary(entry);visibleRecentProjects=next.filter(item=>!item.recentHidden);
  });
}

async function assertLibraryFolderClosed(folder) {
  if (projectDirectoryHandle && await folder.isSameEntry(projectDirectoryHandle)) {
    throw new Error('Close this project before deleting or moving its folder.');
  }
  await window.LmProjectTabsHost?.assertFolderClosed?.(folder);
}

async function manageLocalLibraryProject(reference, action, button) {
  if (localLibraryActionPending || !['delete', 'move'].includes(action)) return;
  localLibraryActionPending = true;
  button.disabled = true;
  const workspace = workspaceDirectoryHandle;
  try {
    // Request the destination directly from the click, before activation expires.
    const destination = action === 'move'
      ? await window.showDirectoryPicker({ id: 'lekhak-project-move', mode: 'readwrite' }) : null;
    const segments = splitProjectPath(reference);
    if (!workspace || !segments.length || segments.some(part => part === '.' || part === '..')) throw new Error('Project folder is unavailable.');
    let parent = workspace;
    const name = segments.pop();
    for (const part of segments) parent = await parent.getDirectoryHandle(part);
    const source = await parent.getDirectoryHandle(name);
    await assertLibraryFolderClosed(source);
    let linkedProject=null;
    let linkedConnection=null;
    try {
      const linkFile=await (await source.getDirectoryHandle('.lekhak-sync')).getFileHandle('folder-link.json');
      linkedProject=JSON.parse(await (await linkFile.getFile()).text());
      linkedConnection=await projectLibraryConnection();
      if(action!=='move'||!await libraryProjectSyncKey(source,linkedConnection))throw new Error('Connect and verify this linked project before changing its folder.');
    } catch (error) { if (error.name !== 'NotFoundError') throw error; }
    if (workspace !== workspaceDirectoryHandle) throw new Error('Workspace changed. Open the library again.');
    if (destination) {
      if (await workspace.resolve(destination) !== null || await source.resolve(destination) !== null) throw new Error('Choose a destination outside this workspace and project.');
      try {
        await destination.getDirectoryHandle(name);
        throw new Error('A folder with this name already exists at the destination.');
      } catch (error) { if (error.name !== 'NotFoundError') throw error; }
    }
    if (!window.confirm(action === 'delete'
      ? `Delete “${name}” and all its files permanently?`
      : `Move “${name}” to “${destination.name}”? The original is removed only after the copy is verified. Keep this project closed in other tabs.`)) return;
    const relocate=async()=>{
    await assertLibraryFolderClosed(source);
    let movedHandle=null;
    if (destination) {
      movedHandle=await destination.getDirectoryHandle(name, { create: true });
      await copyLibraryProjectVerified(source,movedHandle);
      if(linkedProject){
        await window.LmDatabasePanel.rememberLibraryFolder(movedHandle,linkedProject.projectId,linkedConnection);
        await accountExternalProjects(linkedConnection,{id:linkedProject.projectId,title:name,folderName:name,path:movedHandle.name});
        await saveStoredDirectoryHandle(movedHandle,'external-project:'+JSON.stringify(linkedProject.account)+':'+linkedProject.projectId);
      }
    }
    if (workspace !== workspaceDirectoryHandle || (projectDirectoryHandle && await source.isSameEntry(projectDirectoryHandle))) throw new Error('Project or workspace changed. Original folder has been kept.');
    const actual = await parent.getDirectoryHandle(name);
    if (!await actual.isSameEntry(source)) throw new Error('Project folder changed. Original folder has been kept.');
    if(movedHandle)await rememberMovedLibraryProject(source,movedHandle,name);
    await assertLibraryFolderClosed(source);
    await parent.removeEntry(name, { recursive: true });
    };
    if(linkedProject) {
      await window.LmDatabasePanel.withFolderSyncPaused(linkedProject.projectId,relocate);
      // Re-register the new handle after the old sync session has been retired.
      await window.LmDatabasePanel.rememberLibraryFolder(await destination.getDirectoryHandle(name),linkedProject.projectId,linkedConnection,{resumeSync:true});
    } else await relocate();
    if(localProjectLibraryRoot())await pruneMissingRecentProjects();
    document.getElementById('myFolderLibrary')?.close();
    await showMyFolderLibrary();
    showMiniReminder(action === 'delete' ? 'Project folder deleted.' : 'Project moved outside the workspace.');
  } catch (error) {
    if (error.name !== 'AbortError') showMiniReminder(error.message);
  } finally {
    localLibraryActionPending = false;
    button.disabled = false;
  }
}

async function readOpenedProjectHistory() {
  try {
    visibleRecentProjects = await readProjectHistoryEntries();
  } catch (error) {
    console.warn('Could not read recent projects:', error);
    if (localProjectLibraryRoot()) visibleRecentProjects = [];
  }
  return visibleRecentProjects;
}

async function withProjectHistoryLock(update) {
  if (!globalThis.navigator?.locks) return update();
  // Cancel only the queued lock request, never run a history mutation unlocked.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    return await navigator.locks.request(OPENED_PROJECT_HISTORY_KEY, { signal: controller.signal }, async () => {
      clearTimeout(timer);
      return update();
    });
  } finally { clearTimeout(timer); }
}

async function recentProjectFolderExists({ handle }) {
  try {
    // Reading one directory entry checks the folder itself, even if it is empty.
    await boundedProjectFolderRead(async () => {
      for await (const entry of handle.values()) break;
    });
    return true;
  } catch (error) {
    return error?.name !== 'NotFoundError';
  }
}

async function pruneMissingRecentProjects() {
  const root=localProjectLibraryRoot();
  if(root!==visibleRecentProjectsRoot){visibleRecentProjects=[];visibleRecentProjectsRoot=root;}
  try {
      const projects = await readProjectHistoryEntries();
      // Folder I/O must never hold the history write lock needed by opening.
      const exists = localProjectLibraryRoot() ? projects.map(() => true) : await Promise.all(projects.map(recentProjectFolderExists));
      const remaining = projects.filter((_, index) => exists[index]);
      const available = await Promise.all(remaining.map(project => savedProjectFolderAvailable(project.handle, true)));
      visibleRecentProjects = remaining.filter((entry, index) => available[index]&&!entry.recentHidden);
      if (localProjectLibraryRoot()) {
        const statuses = new Map(remaining.map((entry,index) => [entry.id,available[index] ? 'available' : 'unavailable']));
        if(projects.some(entry => entry.status !== statuses.get(entry.id)))await withProjectHistoryLock(async()=>{
          const latest=await readProjectHistoryEntries();
          await writeProjectHistoryEntries(latest.map(entry => ({...entry,status:entry.lastOpenedAt===projects.find(old=>old.id===entry.id)?.lastOpenedAt?(statuses.get(entry.id)||entry.status):entry.status})));
        });
        visibleRecentProjects=visibleRecentProjects.slice(0,7);
      } else if (remaining.length !== projects.length) {
        await withProjectHistoryLock(async()=>{
          const latest=await readProjectHistoryEntries();
          const removed=new Set(projects.filter((_,index)=>!exists[index]).map(entry=>entry.id));
          await writeProjectHistoryEntries(latest.filter(entry=>!removed.has(entry.id)));
        });
      }
      return visibleRecentProjects;
  } catch (error) {
    console.warn('Could not check recent project folders:', error);
    return visibleRecentProjects;
  }
}

// Validate on listing, after workspace restoration, instead of competing with
// project opening from a startup scan of the previous workspace.

async function findOpenedProject(handle, projects) {
  const matches = await Promise.all(projects.map(async project => {
    try {
      return await boundedProjectFolderRead(() => handle.isSameEntry(project.handle)) ? project : null;
    } catch (error) {
      console.warn('Could not compare a saved project folder:', error);
      return null;
    }
  }));
  return matches.find(Boolean) || null;
}

async function finishProjectLibraryOpen(project, manifest) {
  document.getElementById('myFolderLibrary')?.close();
  try {
    const connection=project.accountConnection||project.linkedConnection||(typeof recentProjectsConnection==='function'?await recentProjectsConnection():null);
    if(connection){
      const binding=window.LmLinkedReview?.bindingFor?.(project.handle);
      if(binding?.mode==='hybrid'){
        try{await migrateLinkedRecentHistory(connection,project.handle);}
        catch(error){console.warn('Legacy linked recent history migration deferred:',error.message);}
      }
      const accountMatches=typeof findAccountRecentFolders==='function'?await findAccountRecentFolders(connection,project.handle):[];
      const previous=accountMatches[0];
      const id=binding?.remoteProjectId||previous?.id||project.id||(project.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE)?project.typeFolderName.slice(EXTERNAL_PROJECT_SCOPE.length):crypto.randomUUID());
      if(accountMatches.length>1){
        const duplicateIds=new Set(accountMatches.filter(row=>row.id!==id).map(row=>row.id));
        localStorage.setItem(accountRecentKey(connection),JSON.stringify(readAccountRecentProjects(connection).filter(row=>!duplicateIds.has(row.id))));
      }
      await saveStoredDirectoryHandle(project.handle,accountHandleKey(connection,id));
      rememberAccountRecentProject(connection,{id,source:'local',title:manifest.title||project.handle.name,type:manifest.type,
        folderName:project.handle.name,typeFolderName:project.typeFolderName,linked:binding?.mode==='hybrid',cloudId:binding?.remoteProjectId});
      if(!binding&&typeof rememberLocalEditorSelection==='function')rememberLocalEditorSelection(project.handle,{id,typeFolderName:project.typeFolderName},connection);
      return;
    }
    const storeOpen = async () => {
      const projects = await readProjectHistoryEntries();
      const previous = projects.find(item => project.id && item.id === project.id) ||
        projects.find(item => project.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE) && item.typeFolderName === project.typeFolderName) ||
        await findOpenedProject(project.handle, projects);
      const entry = {
        id: previous?.id || (project.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE) ? project.typeFolderName.slice(EXTERNAL_PROJECT_SCOPE.length) : crypto.randomUUID()),
        handle: project.handle,
        typeFolderName: project.typeFolderName,
        folderName: project.handle.name,
        title: manifest.title || project.handle.name,
        type: manifest.type,
        author: manifest.author,
        lastOpenedAt: new Date().toISOString(),
        status: 'available',
        recentHidden: false
      };
      const ordered = [entry, ...projects.filter(item => item !== previous)];
      const recent = localProjectLibraryRoot() ? ordered : ordered.slice(0,7);
      visibleRecentProjects = recent;
      await writeProjectHistoryEntries(recent,{refreshHandleId:entry.id});
      if(typeof rememberLocalEditorSelection==='function')rememberLocalEditorSelection(project.handle,entry,null);
      visibleRecentProjects = recent;
      updateLocalExternalLibrary(entry);
    };
    await withProjectHistoryLock(storeOpen);
  } catch (error) {
    console.warn('Could not save recent projects:', error);
    if(typeof showMiniReminder==='function')showMiniReminder('Project opened, but its library entry could not be saved: '+error.message);
  } finally {
    window.requestProjectTabsRefresh?.();
  }
}

function externalProjectScope(previous) {
  if (previous?.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE)) return previous.typeFolderName;
  return EXTERNAL_PROJECT_SCOPE + (previous?.id || crypto.randomUUID());
}

async function validateExternalProjectFiles(handle) {
  let checking=PROJECT_MANIFEST_FILE;
  // An interrupted promotion can temporarily reference an unwritten chapter.
  // Restore the journal before treating that intermediate manifest as invalid.
  await window.LmNamingFileSafety?.recoverPromotion?.(handle);
  try {
    const file = await handle.getFileHandle(PROJECT_MANIFEST_FILE);
    const manifest = JSON.parse(await readFileText(file));
    const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);
    const validList = value => Array.isArray(value) && value.every(isRecord);
    if (!isRecord(manifest) || typeof manifest.title !== 'string' || !manifest.title.trim()) throw new Error();
    if (isNewsProjectType(manifest.type)) {
      checking=NEWS_PROJECT_DATA_FILE;
      const news = await handle.getFileHandle(NEWS_PROJECT_DATA_FILE);
      if (!isRecord(JSON.parse(await readFileText(news)))) throw new Error();
    } else if (
      (manifest.type && !['story', 'novel'].includes(manifest.type)) ||
      (!validList(manifest.parts) && !validList(manifest.chapters)) ||
      (manifest.parts !== undefined && !validList(manifest.parts)) ||
      (manifest.chapters !== undefined && !validList(manifest.chapters))
    ) {
      throw new Error();
    }
    if (!isNewsProjectType(manifest.type)) {
      const chapters = [...(manifest.chapters || [])];
      for (const part of manifest.parts || []) {
        if (part.chapters === undefined) continue;
        if (!validList(part.chapters)) throw new Error();
        chapters.push(...part.chapters);
      }
      for (const chapter of chapters) {
        const path = chapter.contentPath ?? chapter.content_path;
        if (path === undefined || path === '') continue;
        if (typeof path !== 'string') throw new Error();
        checking=path;
        const segments = path.split(/[\\/]/);
        if (segments.some(segment => !segment || segment === '.' || segment === '..')) throw new Error();
        let directory = handle;
        const fileName = segments.pop();
        for (const segment of segments) directory = await directory.getDirectoryHandle(segment);
        await directory.getFileHandle(fileName);
      }
    }
  } catch (error) {
    if (error.name === 'NotAllowedError') throw error;
    throw new Error('This folder is missing valid Lekhak Manch project files. Check '+checking+' in Project Health Check. '+(error.message||'Invalid structure.'),{cause:error});
  }
}

async function projectLibraryConnection({includeCloudLibrary=false}={}) {
  const panel=window.LmDatabasePanel;
  const active=panel?.homeConnection();
  if(!active&&(hasLocalProjectSessionChoice()||window.isHomePage?.()&&!window.frameElement?.dataset.lmProjectTab))return null;
  // Browsing cloud projects stays available while a local folder has sync disabled.
  if(includeCloudLibrary&&active)return active;
  if(includeCloudLibrary&&typeof recentProjectsConnection==='function'){
    const account=await recentProjectsConnection();
    if(account)return account;
  }
  if(isLocalOnlyProjectSession())return null;
  if(active)return active;
  const linked=typeof projectDirectoryHandle!=='undefined'?window.LmLinkedReview?.connectionFor?.(projectDirectoryHandle):null;
  if(linked)return linked;
  const profileId=window.LmDatabaseEditor?.current()?.profileId || new URLSearchParams(location.search).get('databaseProfile');
  return profileId ? window.LmDatabaseProfiles.resume(profileId) : window.LmDatabaseProfiles.currentSession();
}

async function accountExternalProjects(connection, entry) {
  const key='external-projects:'+JSON.stringify([connection.profile.instanceId,connection.profile.userId]);
  const response=await connection.adapter.request('/workspace/external-projects',entry?{method:'POST',body:entry}:undefined);
  const projects=[...response.projects];
  // Preserve old shortcuts only for their original account and workspace. New ones live in the account.
  const workspace=workspaceDirectoryHandle;
  if(workspace&&!entry){
    try{
      const remembered=await readStoredDirectoryHandle('lekhak-linked-folder:'+JSON.stringify([connection.profile.instanceId,connection.profile.userId])+':workspace');
      if(remembered&&await workspace.isSameEntry(remembered)){
        const legacy=await window.LmLocalFolderAdapter.create(workspace).readJson('.lekhak-sync/external-projects.json');
        if(Array.isArray(legacy?.[key]))for(const row of legacy[key])if(!projects.some(item=>item.id===row.id))projects.push(row);
      }
    }catch(error){if(error.name!=='NotFoundError')console.warn('Legacy shortcuts unavailable:',error);}
  }
  return projects;
}

async function pickExternalWorkspaceProject() {
  await openProjectFromLibrary(async () => {
    if (!supportsLocalProjectFolders()) throw new Error(text().projectUnsupported);
    const handle = await window.showDirectoryPicker({ id: 'lekhak-manch-local-project', mode: 'readwrite' });
    if (workspaceDirectoryHandle) {
      const relativePath = await monitorProjectOpenStep('Checking the selected folder against the workspace', () => workspaceDirectoryHandle.resolve(handle));
      if (relativePath) throw new Error('Choose a folder outside your workspace. Use My Folder Library for projects inside it.');
    }

    const account=await recentProjectsConnection();
    const previous = await monitorProjectOpenStep('Reading saved project history and folder identities', async () => account
      ?(await findAccountRecentFolders(account,handle))[0]:findOpenedProject(handle, await readOpenedProjectHistory()));
    return { handle, typeFolderName: externalProjectScope(previous), askCloudUpload: true };
  });
}

function decorateLibraryProject(button, source, info={}) {
  button.dataset.projectSource=source;
  const icon=document.createElement('span');
  icon.className='library-source-icon';
  icon.setAttribute('aria-hidden','true');
  icon.innerHTML=lmIcon(['cloud','synced'].includes(source)?'cloudDatabase':'projectFolderDefault');
  const lines=[];
  if(info.path)lines.push('Folder: '+info.path);
  if(info.external)lines.push('External folder · full device path is unavailable in this browser');
  if(info.accountId)lines.push('Account ID: '+info.accountId);
  if(info.projectId)lines.push('Cloud project ID: '+info.projectId);
  if(lines.length){
    const description=lines.join('\n');
    icon.setAttribute('aria-label',description);
    let tooltip=null;
    let owner=null;
    const hide=()=>{tooltip?.remove();tooltip=null;owner?.removeEventListener('close',hide);owner?.removeEventListener('scroll',hide,true);owner=null;};
    const show=()=>{
      hide();
      tooltip=document.createElement('div');
      tooltip.className='library-source-popover';
      tooltip.setAttribute('popover','manual');tooltip.setAttribute('role','tooltip');
      tooltip.textContent=description;
      // A native popover stays above the library dialog and its scrolling area.
      document.body.append(tooltip);
      owner=icon.closest('dialog');
      owner?.addEventListener('close',hide);owner?.addEventListener('scroll',hide,true);
      if(typeof tooltip.showPopover==='function')tooltip.showPopover();
      const rect=icon.getBoundingClientRect();
      const bounds=tooltip.getBoundingClientRect();
      tooltip.style.left=Math.max(8,Math.min(rect.left,window.innerWidth-bounds.width-8))+'px';
      tooltip.style.top=(rect.bottom+8+bounds.height<window.innerHeight?rect.bottom+8:Math.max(8,rect.top-bounds.height-8))+'px';
    };
    icon.addEventListener('mouseenter',show);icon.addEventListener('mouseleave',hide);
    button.addEventListener('focus',show);button.addEventListener('blur',hide);
    button.addEventListener('click',hide);
    icon.addEventListener('keydown',event=>{if(event.key==='Escape')hide();});
  }
  button.prepend(icon);
}

async function verifyLibraryCloudProject(connection, projectId, cache = new Map(), {summaryOnly=false}={}) {
  if(!connection?.adapter)throw new Error('Connect to the linked cloud account to verify this project.');
  const key=JSON.stringify([connection.profile.instanceId,connection.profile.userId])+':'+projectId;
  const checkKey=key+(summaryOnly?':summary':':full');
  if(!cache.has(checkKey))cache.set(checkKey,(async()=>{
    let manifest;
    try{manifest=await connection.adapter.manifest(projectId);}
    catch(error){if(error.status===404)error.libraryProjectMissing=true;throw error;}
    if(manifest?.project?.id===projectId&&manifest.project.metadata?.deletedAt){
      throw Object.assign(new Error('Cloud project has been deleted.'),{libraryProjectMissing:true});
    }
    if(manifest?.project?.id!==projectId||manifest.project.metadata?.deletedAt||manifest.project.admin_blocked||!Array.isArray(manifest.documents)){
      throw new Error('Cloud project is deleted, unavailable or invalid.');
    }
    const ids=new Set();
    for(const document of manifest.documents){
      if(!document?.id||ids.has(document.id))throw new Error('Missing or duplicate cloud document ID. Sync stopped.');
      ids.add(document.id);
      if(document.project_id && document.project_id!==projectId){
        throw new Error('Cloud document belongs to a different project.');
      }
    }
    if(!summaryOnly){
      const documents=manifest.documents.filter(document=>!document.deleted);
      if(!documents.length)throw new Error('Cloud project has no available document data.');
      for(const document of documents){
        const body=await connection.adapter.readDocument(document.id,{revision:document.revision,scan:true});
        if(body?.documentId!==document.id||body.revision!==document.revision||!Array.isArray(body.paragraphs)||
          body.paragraphs.some(paragraph=>typeof paragraph.text!=='string'))throw new Error('Cloud document data is incomplete or invalid.');
      }
    }
    return manifest;
  })());
  return cache.get(checkKey);
}

async function libraryProjectSyncKey(handle, connection, cache, {summaryOnly=false}={}) {
  try {
    const directory=await handle.getDirectoryHandle('.lekhak-sync');
    const file=await (await directory.getFileHandle('folder-link.json')).getFile();
    const original=await file.text();
    const link=JSON.parse(original);
    if(!(link?.version===1&&!link.initializing&&typeof link.projectId==='string'&&Array.isArray(link.account)&&link.account.length===2))return null;
    if(!connection || JSON.stringify(link.account)!==JSON.stringify([connection.profile.instanceId,connection.profile.userId])){
      return null;
    }
    let modes=cache?.get('project-link-modes');
    if(!modes){modes=Promise.resolve(window.LmDatabasePanel?.projectLinkModes?.(connection)||[]);cache?.set('project-link-modes',modes);}
    const mode=(await modes).find(row=>row.id===link.projectId);
    if(mode?.cloudOnly)return null;
    let manifest;
    try{manifest=await verifyLibraryCloudProject(connection,link.projectId,cache,{summaryOnly});}
    catch(error){
      if(!error.libraryProjectMissing)throw error;
      // Keep stale link information until the user removes it explicitly.
      return null;
    }
    if(!summaryOnly){
      const available=new Set(manifest.documents.filter(document=>!document.deleted).map(document=>document.id));
      if(Object.keys(link.documents||{}).some(id=>!available.has(id)))throw new Error('Cloud link is incomplete: linked documents are missing or deleted.');
    }
    return JSON.stringify(link.account)+':'+link.projectId;
  } catch(error) {
    if(error.name==='NotFoundError')return null;
    throw error;
  }
}

async function rememberDownloadedLibraryProject(handle, project, connection) {
  if(connection){
    const account=JSON.stringify([connection.profile.instanceId,connection.profile.userId]);
    await saveStoredDirectoryHandle(handle,'external-project:'+account+':'+project.id);
    await accountExternalProjects(connection,{id:project.id,title:project.title,folderName:handle.name,path:handle.name});
    return;
  }
  await withProjectHistoryLock(async()=>{
    const history=await readOpenedProjectHistory();
    const previous=await findOpenedProject(handle,history);
    const relative=await workspaceDirectoryHandle?.resolve(handle);
    const typeFolderName=relative?.length?relative.slice(0,-1).join('/'):externalProjectScope(previous);
    const entry={id:previous?.id||crypto.randomUUID(),handle,typeFolderName,folderName:handle.name,title:project.title,type:project.type};
    const ordered=[entry,...history.filter(item=>item!==previous)];
    const next=localProjectLibraryRoot()?ordered:ordered.slice(0,7);
    await writeProjectHistoryEntries(next);
    visibleRecentProjects=next;
    updateLocalExternalLibrary(entry);
  });
}

function appendLibraryProjectGroup(target, group, label) {
  if(!group.childNodes.length)return;
  if(target.childNodes.length){
    const separator=document.createElement('div');
    separator.className='story-library-project-separator';
    separator.setAttribute('role','separator');
    separator.setAttribute('aria-label',label);
    separator.textContent=label;
    target.append(separator);
  }
  target.append(...group.childNodes);
}

async function appendExternalProjects(list,connection,options={}){
  if(!connection&&!options.includeLocalHistory)return;
  const useSnapshot=!connection&&options.includeLocalHistory;
  if(useSnapshot&&typeof workspaceDirectoryHandle!=='undefined'&&!workspaceDirectoryHandle)return;
  const projects=useSnapshot ? [...await prepareLocalExternalLibrary()] : connection ? await accountExternalProjects(connection) : [];
  if(options.includeLocalHistory&&!useSnapshot){
    const history=connection
      ?await Promise.all(readAccountRecentProjects(connection).filter(project=>project.source==='local'&&project.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE)).map(async project=>({...project,handle:await readAccountHandle(connection,project.id)})))
      :(await readOpenedProjectHistory()).filter(project=>project.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE));
    projects.push(...history);
  }
  if(!options.grouped&&projects.length && list.querySelector('.story-library-story-btn')){
    const separator=document.createElement('div');
    separator.className='story-library-project-separator';
    separator.setAttribute('role','separator');
    separator.setAttribute('aria-label','External projects');
    separator.textContent='External Projects';
    list.append(separator);
  }
  const account=connection?JSON.stringify([connection.profile.instanceId,connection.profile.userId]):null;
  const seenHandles=[];
  const candidates=useSnapshot?projects:await Promise.all(projects.map(async project=>{
    const key=account?'external-project:'+account+':'+project.id:null;
    const handle=project.handle||(key?await readStoredDirectoryHandle(key):null);
    return await savedProjectFolderAvailable(handle)?{...project,handle}:null;
  }));
  for(const project of candidates.filter(Boolean)){
    const button=document.createElement('button');
    button.type='button';button.className='story-library-story-btn';
    const title=document.createElement('span');title.textContent=project.title;
    const detail=document.createElement('small');detail.textContent='External project · '+project.folderName;
    button.append(title,detail);
    const key=account?'external-project:'+account+':'+project.id:null;
    const remembered=project.handle||(key?await readStoredDirectoryHandle(key):null);
    if(connection&&remembered){
      try { await boundedProjectFolderRead(() => remembered.getFileHandle(PROJECT_MANIFEST_FILE)); }
      catch(error) { if(error.name==='NotFoundError')continue; /* Keep permission-limited folders available for reopening. */ }
      let duplicate=false;
      for(const previous of seenHandles){
        try{if(await boundedProjectFolderRead(() => remembered.isSameEntry(previous))){duplicate=true;break;}}
        catch(error){console.warn('Could not compare a saved external folder:',error);}
      }
      if(duplicate)continue;
      seenHandles.push(remembered);
    }
    let syncKey=null;
    if(connection&&options.syncedContent&&remembered){
      try{syncKey=await boundedProjectFolderRead(() => libraryProjectSyncKey(remembered,connection,options.cloudChecks,{summaryOnly:true}));}
      catch(error){if(error.status!==429)options.errors?.push('External project sync status: '+error.message);}
    }
    if(syncKey&&options.syncedKeys?.has(syncKey))continue;
    if(options.decorate)decorateLibraryProject(button,syncKey?'synced':'external',{
      path:remembered?.name||project.folderName,external:true,
      accountId:syncKey?connection.profile.userId:null,projectId:syncKey?syncKey.slice(syncKey.lastIndexOf(':')+1):null
    });
    if(syncKey)detail.textContent='Cloud Linked · External · '+project.folderName;
    button.onclick=()=>openProjectFromLibrary(() => resolveRecentLibraryProject({ ...project, handle: remembered, typeFolderName:externalProjectScope(project) }));
    let row=button;
    if(options.decorate){
      row=document.createElement('div');row.className='story-library-action-row';
      const actions=document.createElement('span');actions.className='story-library-row-actions';
      row.append(button,actions);
      window.LmProjectHealth?.attach(row,{handle:remembered,connection});
      try{if(connection)await boundedProjectFolderRead(() => window.LmLibraryTransfer?.addCloudAction(row,remembered,connection,project.title,Boolean(syncKey)));}
      catch(error){options.errors?.push('External project actions: '+error.message);}
    }
    if(syncKey){
      button.onclick=event=>{
        event.preventDefault();
        event.stopPropagation();
        window.LmDatabasePanel.openHomeProject(syncKey.slice(syncKey.lastIndexOf(':')+1),project.type,connection,{linkedHandle:remembered})
          .catch(error=>showMiniReminder(error.message));
      };
      options.syncedKeys?.add(syncKey);
      options.syncedContent.append(row);
    }
    else list.append(row);
  }
}

let folderLibraryRequest = 0;
async function showMyFolderLibrary({tabPicker=false}={}) {
  const panel = document.getElementById('myFolderLibrary');
  if (!panel || panel.open) return;
  const request = ++folderLibraryRequest;
  const list = panel.querySelector('.story-library-list');
  const alert = panel.querySelector('[role="alert"]');
  window.LmProjectHealth?.header(panel,tabPicker);
  panel.openingProjectButton=null;
  if(!panel.dataset.openStatusListener){
    panel.dataset.openStatusListener='true';
    panel.addEventListener('click',event=>{
      const button=event.target.closest('.story-library-story-btn');
      if(button&&panel.contains(button))panel.openingProjectButton=button;
    },true);
  }
  closeStoryLibraryPanel();
  closeHomeRecentProjectsPanel();
  if(tabPicker)panel.show();else panel.showModal();
  panel.addEventListener('close', () => document.getElementById('storyLibraryBtn')?.focus(), { once: true });
  alert.textContent = '';
  showProjectListLoading(list,tabPicker?'tab-picker':'library');
  try {
  const connection=await monitorProjectOpenStep('Library: checking the saved cloud connection', () => projectLibraryConnection({includeCloudLibrary:true})).catch(error=>{
    alert.textContent='Cloud connection: '+error.message;return null;
  });
  if(connection&&!workspaceDirectoryHandle){
    const handle=await window.LmDatabasePanel?.accountWorkspace?.(connection);
    if(handle&&!workspaceDirectoryHandle&&!hasLocalProjectSessionChoice())workspaceDirectoryHandle=handle;
  }else if(!connection&&isLocalOnlyProjectSession()&&typeof ensureGuestWorkspaceContext==='function')await ensureGuestWorkspaceContext();
  panel.querySelector('.folder-library-tabs')?.remove();
  const content=document.createElement('div');
  const cloudContent=document.createElement('div');
  const externalContent=document.createElement('div');
  const syncedKeys=new Set();
  const cloudChecks=new Map();
  const errors=[];
  // One failing source must not hide accessible projects from another source.
  try{
    const projects=workspaceDirectoryHandle?await monitorProjectOpenStep('Library: reading workspace folders and project manifests', () => listWorkspaceStories()):[];
        content.innerHTML=projects.map(project=>`<div class="story-library-action-row">${recentProjectButtonHtml(project,'data-folder-library-project')}<span class="story-library-row-actions"><button type="button" class="story-library-row-action" data-library-action="move" data-project-reference="${escapeHtml(project.projectPath||project.folderName)}" title="Move outside workspace" aria-label="Move project outside workspace">Move</button><button type="button" class="story-library-row-action" data-library-action="delete" data-project-reference="${escapeHtml(project.projectPath||project.folderName)}" title="Delete project folder" aria-label="Delete project folder">${typeof lmIcon==='function'?lmIcon('delete'):'×'}</button></span></div>`).join('');
    for(const button of content.querySelectorAll('[data-folder-library-project]')){
      let syncKey=null;
      let localHandle=null;
      try{
        const resolved=await resolveWorkspaceStoryHandle(button.dataset.folderLibraryProject);
        localHandle=resolved.handle||resolved;
        if(connection)syncKey=await libraryProjectSyncKey(localHandle,connection,cloudChecks,{summaryOnly:true});
      }catch(error){if(error.status!==429)errors.push('Project sync status: '+error.message);}
      decorateLibraryProject(button,syncKey?'synced':'local',{
        path:[workspaceDirectoryHandle?.name,button.dataset.folderLibraryProject].filter(Boolean).join('/'),
        accountId:syncKey?connection.profile.userId:null,projectId:syncKey?syncKey.slice(syncKey.lastIndexOf(':')+1):null
      });
      window.LmProjectHealth?.attach(button.closest('.story-library-action-row'),{handle:localHandle,connection});
      await window.LmLibraryTransfer?.addCloudAction(button.closest('.story-library-action-row'),localHandle,connection,localHandle?.name||'Project',Boolean(syncKey));
      if(syncKey){
        button.onclick=event=>{
          event.preventDefault();
          event.stopPropagation();
          window.LmDatabasePanel.openHomeProject(syncKey.slice(syncKey.lastIndexOf(':')+1),null,connection,{linkedHandle:localHandle})
            .catch(error=>showMiniReminder(error.message));
        };
        syncedKeys.add(syncKey);
        const detail=button.querySelector('small');
        if(detail)detail.textContent='Cloud Linked · '+detail.textContent;
        cloudContent.append(button.closest('.story-library-action-row'));
      }
    }
  }catch(error){errors.push('Local projects: '+error.message);}
  // Build all sources off-screen and publish the complete list once.
  try{await monitorProjectOpenStep('Library: reading saved external project folders', () => appendExternalProjects(externalContent,connection,{decorate:true,includeLocalHistory:true,grouped:true,syncedContent:cloudContent,syncedKeys,cloudChecks,errors}));}
  catch(error){errors.push('External projects: '+error.message);}
  if(connection){
    let after;
    const seen=new Set();
    try{
      const linkModes=new Map((await window.LmDatabasePanel.projectLinkModes(connection)).map(row=>[row.id,row]));
      do{
        const page=await connection.adapter.listProjects(after);
        for(const project of page.projects){
          if(seen.has(project.id)||syncedKeys.has(JSON.stringify([connection.profile.instanceId,connection.profile.userId])+':'+project.id))continue;
          seen.add(project.id);
          try{await verifyLibraryCloudProject(connection,project.id,cloudChecks,{summaryOnly:true});}
          catch(error){
            if(error.libraryProjectMissing)continue;
            if(error.status!==429)errors.push((project.title||'Cloud project')+': '+error.message);
          }
          const button=document.createElement('button');
          button.type='button';button.className='story-library-story-btn';
          const title=document.createElement('span');title.textContent=project.title;
          const detail=document.createElement('small');detail.textContent='Cloud · '+(project.type||'Project');
          button.append(title,detail);
          let mode=linkModes.get(project.id);
          const savedKey='lekhak-linked-folder:'+JSON.stringify([connection.profile.instanceId,connection.profile.userId])+':'+project.id;
          const linkedHandle=mode?.cloudOnly?null:await readStoredDirectoryHandle(savedKey).catch(()=>null);
          if(linkedHandle&&!mode&&connection.capabilities?.schemaVersion>=11){
            mode=await connection.adapter.request('/workspace/project-links',{method:'POST',body:{id:project.id,cloudOnly:false,registerOnly:true}});
            linkModes.set(project.id,mode);
          }
          const isLinked=!mode?.cloudOnly&&(!!linkedHandle||mode?.cloudOnly===false);
          detail.textContent=isLinked?'Cloud Linked'+(linkedHandle?.name?' · '+linkedHandle.name:''):'Cloud · '+(project.type||'Project');
          decorateLibraryProject(button,isLinked?'synced':'cloud',{accountId:connection.profile.userId,projectId:project.id,path:linkedHandle?.name});
          button.onclick=()=>window.LmDatabasePanel.openHomeProject(project.id,project.type,connection,{triggerButton:button}).catch(error=>{
            if(!setLibraryProjectOpenStatus(error.message,{busy:false,button}))alert.textContent=error.message;
          });
          const row=document.createElement('div');row.className='story-library-action-row';
          row.append(button);
          window.LmLibraryTransfer?.addDownload(row,project,connection);
          window.LmProjectHealth?.attach(row,{id:project.id,handle:linkedHandle,connection});
          cloudContent.append(row);
        }
        const next=page.projects.length===50?page.projects.at(-1).id:null;
        if(next&&next===after)throw new Error('The project list did not advance. Try again.');
        after=next;
      }while(after&&panel.open);
    }catch(error){errors.push('Cloud projects: '+error.message);}
  }
  if(panel.open&&request===folderLibraryRequest){
    const grouped=document.createElement('div');
    appendLibraryProjectGroup(grouped,cloudContent,'Cloud & Cloud Linked Projects');
    appendLibraryProjectGroup(grouped,content,'Local Projects');
    appendLibraryProjectGroup(grouped,externalContent,'External Projects');
    list.replaceChildren(...(grouped.childNodes.length?[...grouped.childNodes]:[text().noExistingStoriesFound]));
    list.setAttribute('aria-busy','false');
    alert.textContent=errors.join(' · ');
  }
  } catch(error) {
    if(panel.open&&request===folderLibraryRequest){list.textContent='Could not load projects.';alert.textContent=error.message;}
  } finally {
    if(request===folderLibraryRequest)list.setAttribute('aria-busy','false');
  }
}

document.addEventListener('click', event => {
  const removeRecent = event.target.closest('[data-remove-recent]');
  if (removeRecent) {
    event.preventDefault(); event.stopPropagation();
    void removeOpenedProjectFromRecent(removeRecent.dataset.removeRecent).then(renderRecentProjectsList).catch(error => showMiniReminder(error.message));
    return;
  }
  const action = event.target.closest('[data-library-action]');
  if (action) {
    event.preventDefault(); event.stopPropagation();
    void manageLocalLibraryProject(action.dataset.projectReference, action.dataset.libraryAction, action);
    return;
  }
  if (localLibraryActionPending) return;
  const libraryButton = event.target.closest('[data-folder-library-project]');
  if (libraryButton) {
    openWorkspaceStory(libraryButton.dataset.folderLibraryProject);
    return;
  }
  const recentButton = event.target.closest('[data-recent-project]');
  if (!recentButton) return;
  const project = visibleRecentProjects.find(item => item.id === recentButton.dataset.recentProject);
  if (!project) return;
  openProjectFromLibrary(async () => {
    // Request from the click before any asynchronous work consumes activation.
    return resolveRecentLibraryProject(project);
  });
});

async function resolveRecentLibraryProject(project) {
  if(project.accountConnection){
    await checkSavedExternalProject(project);
    return project;
  }
  if (!project.typeFolderName?.startsWith(EXTERNAL_PROJECT_SCOPE) && workspaceDirectoryHandle) {
    // Resolve from the current workspace, rather than requesting permission on
    // the pre-restart handle copied into Recent Projects.
    const resolved = await resolveWorkspaceStoryHandle(projectWorkspacePath(project.folderName, project.typeFolderName));
    return { ...project, handle: resolved.handle || resolved, typeFolderName: resolved.typeFolderName ?? project.typeFolderName ?? '' };
  }
  await checkSavedExternalProject(project);
  return { ...project, typeFolderName: externalProjectScope(project) };
}

async function checkSavedExternalProject(project) {
  try {
    await boundedProjectFolderRead(async()=>{
      if(!project.handle)throw Object.assign(new Error('Project folder not exist. The saved path is unavailable.'),{name:'NotFoundError'});
      if(await project.handle.queryPermission({mode:'readwrite'})!=='granted')throw new Error('Folder permission is unavailable.');
      await project.handle.getFileHandle(PROJECT_MANIFEST_FILE);
    });
  } catch(cause) {
    const message=cause.name==='NotFoundError'?'Project folder not exist / Path not exist.':'Saved project folder is unavailable: '+cause.message;
    throw Object.assign(new Error(message),{code:'saved_project_unavailable',project,cause});
  }
}

function showUnavailableLibraryProject(project, message) {
  const panel=document.createElement('dialog');panel.className='project-gate-card';
  panel.setAttribute('aria-label','Project folder unavailable');
  const heading=document.createElement('h2');heading.textContent='Project folder unavailable';
  const detail=document.createElement('p');detail.textContent=message+' — '+(project.title||project.folderName);
  const status=document.createElement('p');status.setAttribute('role','status');
  const controls=document.createElement('div');controls.className='story-info-actions';
  const close=()=>{panel.close();panel.remove();};
  const remove=document.createElement('button');remove.type='button';remove.textContent='Remove from library';
  remove.onclick=async()=>{
    remove.disabled=true;
    try{await removeOpenedProjectFromRecent(project.id,{fromLibrary:true});close();document.getElementById('myFolderLibrary')?.close();}
    catch(error){status.textContent=error.message;remove.disabled=false;}
  };
  const replace=document.createElement('button');replace.type='button';replace.textContent='Choose replacement folder';
  replace.onclick=()=>{
    // Capture the picker promise synchronously from this user gesture.
    const selected=window.showDirectoryPicker({id:'lekhak-manch-local-project',mode:'readwrite'});
    close();
    void openProjectFromLibrary(async()=>{
      const handle=await selected;
      await validateExternalProjectFiles(handle);
      return {...project,handle,folderName:handle.name,typeFolderName:externalProjectScope(project)};
    });
  };
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.onclick=close;
  controls.append(remove,replace,cancel);panel.append(heading,detail,status,controls);
  panel.addEventListener('cancel',event=>{event.preventDefault();close();});
  document.body.append(panel);panel.showModal();
}

const projectFolderAvailability = new WeakMap();
async function savedProjectFolderAvailable(handle, fresh = false) {
  if (!handle) return false;
  const cached=projectFolderAvailability.get(handle);
  if(!fresh&&cached&&cached.until>Date.now())return cached.result;
  const result=(async()=>{
    try { return await boundedProjectFolderRead(async () => {
      if (await handle.queryPermission({ mode: 'readwrite' }) !== 'granted') return false;
      await handle.getFileHandle(PROJECT_MANIFEST_FILE);
      return true;
    }); } catch { return false; }
  })();
  projectFolderAvailability.set(handle,{result,until:Date.now()+5000});
  return result;
}

async function openWorkspaceStory(folderName) {
  if (!workspaceDirectoryHandle) return;
  await openProjectFromLibrary(async () => {
    const resolved = await resolveWorkspaceStoryHandle(folderName);
    return { handle: resolved?.handle || resolved, typeFolderName: resolved?.typeFolderName || '' };
  });
}

let projectOpenPending = false;

// Bound read-only checks of remembered handles. Chrome may leave these pending
// after a restart; timing out must neither delete history nor mutate folder data.
async function boundedProjectFolderRead(action) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(action),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('A saved project folder is not responding. Select its folder again to reconnect it.')), 4000);
      })
    ]);
  } finally { clearTimeout(timer); }
}

function setLibraryProjectOpenStatus(message,{busy=true,button}={}) {
  const panel=document.getElementById('myFolderLibrary');
  button=button||panel?.openingProjectButton;
  if(!panel?.open||!button||!panel.contains(button))return false;
  let status=button.querySelector('.library-project-open-status');
  if(!status){
    status=document.createElement('small');status.className='library-project-open-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const title=button.querySelector(':scope > :is(span,strong):not(.library-source-icon)');
    if(title&&button.insertBefore){
      const line=document.createElement('span');line.className='library-project-title-line';
      button.insertBefore(line,title);line.append(title,status);
      status.updateLayout=()=>{
        status.classList.remove('is-status-compact');
        if(status.hidden||!line.clientWidth)return;
        const needed=title.scrollWidth+status.scrollWidth+10;
        status.classList.toggle('is-status-compact',needed>line.clientWidth);
      };
      if(typeof ResizeObserver==='function'){
        const observer=new ResizeObserver(()=>status.updateLayout());observer.observe(line);
        panel.addEventListener('close',()=>observer.disconnect(),{once:true});
      }
    }else button.append(status);
  }
  status.textContent=message;status.hidden=!message;
  status.setAttribute('title',message);
  button.classList.toggle('is-project-opening',!!message&&busy);
  button.setAttribute('aria-busy',String(!!message&&busy));
  status.updateLayout?.();
  const alert=panel.querySelector('[role="alert"]');if(alert)alert.textContent='';
  return true;
}

async function monitorProjectOpenStep(stage, action) {
  window.LmProjectTabsHost?.reportOpening?.(window,stage);
  setLibraryProjectOpenStatus(stage+'…');
  const timer = setTimeout(() => {
    if (document.querySelector('.linked-review-dialog[open]')) return;
    const message = 'Project opening is waiting: ' + stage + '. Please report this message.';
    console.warn(message);
    if(!setLibraryProjectOpenStatus(message)){
      setHomeMenuStatus(message);
      showMiniReminder(message);
    }
  }, 12000);
  try { return await action(); }
  finally { clearTimeout(timer); }
}

async function openProjectFromLibrary(resolveProject, {throwErrors=false,continuation=false}={}) {
  if (projectOpenPending&&!continuation) {
    if(throwErrors)throw new Error('Another project is already opening. Wait for it to finish.');
    return;
  }
  const ownsOpening=!projectOpenPending;
  projectOpenPending = true;
  if(!window.LmProjectTabsHost?.shouldIntercept(window)||continuation)showAppLoader(text().loadingProject);
  try {
    const project = await resolveProject();
    if (!project) return;
    if(!project.projectTabBootstrap&&!continuation&&window.LmProjectTabsHost?.shouldIntercept(window)){
      return await window.LmProjectTabsHost.openLocal(window,project);
    }
    if(isLocalOnlyProjectSession()){project.localOnly=true;project.askCloudUpload=false;project.accountConnection=null;project.linkedConnection=null;}
    project.accountConnection=project.accountConnection||(typeof recentProjectsConnection==='function'?await recentProjectsConnection():null);
    if(project.accountConnection&&project.askCloudUpload){
      const known=(await findAccountRecentFolders(project.accountConnection,project.handle))[0];
      if(known){
        project.id=known.id;project.typeFolderName=known.typeFolderName||project.typeFolderName;
        project.askCloudUpload=false;project.localOnly=!known.linked;
      }
    }
    const { handle: storyHandle, typeFolderName } = project;
    const libraryAlert = document.querySelector('#myFolderLibrary[open] [role=alert]');
    if (libraryAlert) libraryAlert.textContent = '';
    if (!(await monitorProjectOpenStep('Checking folder permission', () => verifyProjectPermission(storyHandle, true)))) {
      throw new Error(text().projectPermissionNeeded);
    }
    await monitorProjectOpenStep('Recovering interrupted project changes', () => window.LmNamingFileSafety?.recoverPromotion?.(storyHandle));
    if(!project.localOnly&&!project.askCloudUpload&&!project.linkedOpen){
      const connection=await projectLibraryConnection({includeCloudLibrary:true}).catch(()=>null);
      if(connection){
        const link=await window.LmFolderSync.create(storyHandle,connection).readLink().catch(()=>null);
        if(link?.projectId){
          setLocalProjectSession(false);
          window.LmDatabasePanel.enableLinkedFolderSession(connection);
          project.linkedConnection=connection;
          if(isHomePage()){
            await window.LmDatabasePanel.openHomeProject(link.projectId,null,connection,{linkedHandle:storyHandle,typeFolderName,libraryContinuation:true});
            return;
          }
        }
      }
    }
    if (typeFolderName.startsWith(EXTERNAL_PROJECT_SCOPE)) await monitorProjectOpenStep('Checking project files and chapter paths', () => validateExternalProjectFiles(storyHandle));
    const manifest = await monitorProjectOpenStep('Reading Chapters_info.json', () => readProjectManifestFromDirectory(storyHandle));
    if(project.askCloudUpload){
      const connection=await monitorProjectOpenStep('Checking the saved cloud connection', () => project.accountConnection||projectLibraryConnection({includeCloudLibrary:true}));
      if(connection){
        hideAppLoader();
        const choice=await new Promise(resolve=>{
          const panel=window.LmAppPanel.create('Open external project');
          panel.classList.add('project-gate-card');
          const title=document.createElement('h2');title.textContent='Upload this project to Cloud?';
          panel.append(title);
          let answer;
          for(const [value,label] of [['upload','Upload to Cloud'],['local','Open locally'],['cancel','Cancel']]){
            const button=document.createElement('button');
            button.type='button';button.textContent=label;
            button.onclick=()=>{answer=value;panel.close();};panel.append(button);
          }
          panel.addEventListener('close',()=>resolve(answer),{once:true});
          document.body.append(panel);panel.focus();
        });
        if(!choice||choice==='cancel')return;
        showAppLoader(text().loadingProject);
        if(choice==='upload'){
          await window.LmDatabaseEditor?.prepareLeave();
          if(projectDirectoryHandle&&hasActiveStory()&&document.getElementById('saveBtn')?.dataset.saveState==='unsaved')await saveCurrentProject();
          window.LmFolderSync?.releaseLocalEditor();
          try{
            const result=await window.LmDatabasePanel.linkNewHomeProject(storyHandle,connection);
            if(result.conflicts.length)throw new Error('Review the folder sync conflicts before opening the cloud project.');
            await window.LmDatabasePanel.openHomeProject(result.projectId,manifest.type,connection,{libraryContinuation:true});
          }finally{if(projectDirectoryHandle)await window.LmFolderSync?.holdLocalEditor(projectDirectoryHandle);}
          return;
        }
        project.localOnly=true;
        const account=JSON.stringify([connection.profile.instanceId,connection.profile.userId]);
        const id=project.typeFolderName.slice(EXTERNAL_PROJECT_SCOPE.length);
        await saveStoredDirectoryHandle(storyHandle,'external-project:'+account+':'+id);
        try{await accountExternalProjects(connection,{id,folderName:storyHandle.name,title:manifest.title||storyHandle.name});}
        catch(error){console.warn('Local project remains available; cloud folder registration deferred:',error.message);}
      }
    }
    const databaseActive=window.LmDatabaseEditor?.active();
    if(databaseActive)await window.LmDatabaseEditor.prepareLeave();
    const saveButton = document.getElementById('saveBtn');
    if (saveButton && projectDirectoryHandle && hasActiveStory()) {
      if (isAutoSaveRunning || isProjectDataLoading || document.getElementById('save-status')?.classList.contains('is-busy')) {
        throw new Error('A save or project load is in progress. Try opening the project again when it finishes.');
      }
      if (saveButton.dataset.saveState === 'unsaved' && (isDraftActive() || isChapterEditUnlocked || isChapterEditDraftActive())) {
        await saveCurrentProject();
      }
    }
    if (isNewsProjectType(manifest.type)) {
      if(databaseActive)window.LmDatabaseEditor.leave({clearRoute:true});
      await activateNewsProjectHandle(storyHandle, typeFolderName, manifest, {connection:project.linkedConnection,localOnly:project.localOnly});
      await finishProjectLibraryOpen(project, manifest);
      closeStoryLibraryPanel();
      if (typeof closeHomeRecentProjectsPanel === 'function') closeHomeRecentProjectsPanel();
      resetHomeStoryList();
      setHomeMenuStatus('');
      hideProjectGate();
      if (typeof saveToStorage === 'function') saveToStorage(false);
      navigateToNewsWorkspacePage();
      return;
    }
    const loaded = await monitorProjectOpenStep('Loading project data and linked-project review', () => loadLocalProject(storyHandle, true, { typeFolderName, linkedConnection:project.linkedConnection,localOnly:project.localOnly }));
    if(loaded&&databaseActive)window.LmDatabaseEditor.leave({clearRoute:true});
    if (!loaded) throw new Error(text().noExistingStoriesFound);
    await monitorProjectOpenStep('Saving recent project history', () => finishProjectLibraryOpen(project, manifest));
    closeStoryLibraryPanel();
    if (typeof closeHomeRecentProjectsPanel === 'function') closeHomeRecentProjectsPanel();
    resetHomeStoryList();
    setHomeMenuStatus('');
    hideProjectGate();
    if (typeof saveToStorage === 'function') saveToStorage(false);
    if (isHomePage()) {
      navigateToWorkspacePage();
      return;
    }
    refreshProjectUI();
  } catch (error) {
    if(throwErrors)throw error;
    if(error?.code==='saved_project_unavailable'){
      projectOpenPending=false;hideAppLoader();
      showUnavailableLibraryProject(error.project,error.message);
      return;
    }
    if (error?.name === 'AbortError') {setLibraryProjectOpenStatus('Project opening cancelled.',{busy:false});return;}
    console.warn('Story open failed:', error);
    const message = error?.name === 'NotFoundError'
      ? text().noExistingStoriesFound
      : error?.message || text().projectPermissionNeeded;
    const alert = document.querySelector('#myFolderLibrary[open] [role="alert"]');
    if (!setLibraryProjectOpenStatus(message,{busy:false})) {
      setHomeMenuStatus(message);
      if (alert) alert.textContent = message;
      else showMiniReminder(message);
    }
  } finally {
    if(ownsOpening)projectOpenPending = false;
    hideAppLoader();
  }
}

async function createStoryFromInfoForm() {
  const storage=document.getElementById('homeNewProjectStorage')?.value||'local';
  if(storage!=='local'&&!window.LmDatabasePanel.homeConnection()){
    if(storage==='synced')await openSyncedDatabaseSetup();
    else openDatabaseConnectionPanel();
    return;
  }
  if(storage==='cloud'){
    try{
      await window.LmDatabasePanel.createHomeProject({
        title:document.getElementById('storyTitleInp').value.trim()||'Untitled Story',
        type:document.getElementById('storyTypeInp').value,
        language:document.getElementById('storyLanguageInp').value==='hi'?'hi':'en',
        author:document.getElementById('storyAuthorInp').value.trim(),
        synopsis:document.getElementById('storySynopsisInp').value.trim()
      });
    }catch(error){showMiniReminder(error.message);}
    return;
  }
  if (!workspaceDirectoryHandle && isHomePage()) {
    await selectLocalProjectFolder();
    if(!workspaceDirectoryHandle)return;
  }
  if (!workspaceDirectoryHandle) {
    showProjectGate(text().chooseWorkspaceFirst);
    return;
  }

  const storyTitle = document.getElementById('storyTitleInp').value.trim() || 'Untitled Story';
  const storyType = document.getElementById('storyTypeInp').value || 'novel';
  if (!isSupportedStoryProjectType(storyType)) {
    const reminder = text().projectTypeUnsupported || 'Only Story Writing, Novel Writing, and News Article Writing can be created right now.';
    setHomeMenuStatus(reminder);
    showMiniReminder(reminder);
    return;
  }
  const typeFolderName = projectTypeFolderName(storyType);
  if (!pendingLocalProjectCreation(storyTitle, storyType) && await workspaceStoryTitleExists(storyTitle, '', storyType, '')) {
    showDuplicateReminder(text().duplicateStoryTitle);
    setHomeMenuStatus(text().duplicateStoryTitle);
    return;
  }
  const saveButton = document.getElementById('saveBtn');
  if (saveButton && projectDirectoryHandle && hasActiveStory()) {
    if (isAutoSaveRunning || isProjectDataLoading || document.getElementById('save-status')?.classList.contains('is-busy')) {
      throw new Error('A save or project load is in progress. Try again when it finishes.');
    }
    if (saveButton.dataset.saveState === 'unsaved' && (isDraftActive() || isChapterEditUnlocked || isChapterEditDraftActive())) {
      await saveCurrentProject();
    }
  }
  if (isNewsProjectType(storyType)) {
    await createNewsProjectFromInfoForm(storyTitle, typeFolderName, {sync:storage==='synced'});
    return;
  }

  const creation = await prepareLocalProjectCreation(storyTitle, storyType, () => {
    const manifest = projectManifestForStorage(normalizeProjectManifest({
      ...createProjectManifest(storyTitle),
      type: storyType,
      author: document.getElementById('storyAuthorInp').value.trim(),
      language: document.getElementById('storyLanguageInp').value === 'hi' ? 'hi' : 'en',
      synopsis: document.getElementById('storySynopsisInp').value.trim()
    }));
    const firstDraft = { ...createDefaultDraft(0), title: text().defaultChapterTitle };
    delete firstDraft._contentLoadState;
    delete firstDraft._contentPresented;

    return {
      directories: ['Chapters', PROJECT_CHAPTER_EDIT_DRAFTS_DIR],
      files: [
        [firstDraft.contentPath, ''],
        [PROJECT_DRAFTS_FILE, JSON.stringify({ drafts: [firstDraft] }, null, 2)],
        [PROJECT_NAMING_FILE, JSON.stringify(normalizeNamingData(), null, 2)],
        [PROJECT_TRASH_DRAFTS_FILE, JSON.stringify({ drafts: [] }, null, 2)],
        [PROJECT_MANIFEST_FILE, JSON.stringify(manifest, null, 2)]
      ]
    };
  });
  const { handle: storyHandle, job } = creation;
  if(storage==='synced' && !job.linked){
    try { await window.LmDatabasePanel.linkNewHomeProject(storyHandle); job.linked = true; }
    catch(error) { throw new Error('Local project saved. Sync is pending. Retry Create with the same name: ' + error.message); }
  }
  creation.checkWorkspace();
  const loaded = await loadLocalProject(storyHandle, true, { typeFolderName, freshProject: true });
  if (!loaded) throw new Error(text().storyCreateFailed);
  await finishProjectLibraryOpen({ handle: storyHandle, typeFolderName }, projectManifest);
  creation.complete();
  closeStoryInfoModal();
  hideProjectGate();
  if (typeof saveToStorage === 'function') saveToStorage(false);
  if (isHomePage()) {
    navigateToWorkspacePage();
    return;
  }
  refreshProjectUI();
  setSaveStatusDot('saved', text().storyCreated);
}

const editorDocumentContentLoadPromises = new WeakMap();

function loadEditorDocumentContentCached(documentItem, kind, expectedProjectHandle = projectDirectoryHandle) {
  if (!documentItem) return Promise.resolve(false);
  const needsMarkdownSource=window.LmLocalMarkdown?.isDocument(documentItem)&&!window.LmLocalMarkdown.hasSource(documentItem);
  if (!needsMarkdownSource&&(documentItem._contentLoadState === 'loaded' || documentItem._contentLoadState === 'quarantined' || documentItem.content)) {
    return Promise.resolve(true);
  }
  const pending = editorDocumentContentLoadPromises.get(documentItem);
  if (pending) return pending;
  if (expectedProjectHandle !== projectDirectoryHandle) return Promise.resolve(false);
  const loader = kind === 'draft' ? loadDraftContent : loadChapterContent;
  const task = Promise.resolve(loader(documentItem)).finally(() => {
    if (editorDocumentContentLoadPromises.get(documentItem) === task) {
      editorDocumentContentLoadPromises.delete(documentItem);
    }
  });
  editorDocumentContentLoadPromises.set(documentItem, task);
  return task;
}

async function ensureChapterContentLoaded(chapterIndex = curChap) {
  if (typeof chapterIndex !== 'number' || chapterIndex < 0 || !Array.isArray(chapters) || chapterIndex >= chapters.length) return false;
  const chapter = chapters[chapterIndex];
  if (!chapter) return false;
  return loadEditorDocumentContentCached(chapter, 'chapter');
}

async function ensureDraftContentLoaded(draftIndex = curDraft) {
  if (typeof draftIndex !== 'number' || draftIndex < 0 || !Array.isArray(chapterDrafts) || draftIndex >= chapterDrafts.length) return false;
  const draft = chapterDrafts[draftIndex];
  if (!draft) return false;
  return loadEditorDocumentContentCached(draft, 'draft');
}

async function ensureActiveDocumentContentLoaded() {
  if(window.LmLocalFileProject?.active()&&!chapterDrafts.length)return true;
  if (typeof isDraftActive === 'function' && isDraftActive()) {
    return ensureDraftContentLoaded(curDraft);
  } else {
    return ensureChapterContentLoaded(curChap);
  }
}

function editorContentFromProjectText(documentItem, fileText) {
  if(window.LmLocalMarkdown?.isDocument(documentItem)){
    documentItem.richContentHTML='';
    window.LmLocalMarkdown.rememberSource(documentItem);
    return window.LmLocalMarkdown.sourceHTML(fileText);
  }
  const plainText = String(fileText || '').replace(/\r\n?/g, '\n').trimEnd();
  const richHTML = String(documentItem?.richContentHTML || '');
  if (richHTML && typeof editorHTMLToText === 'function') {
    const richText = editorHTMLToText(richHTML).replace(/\r\n?/g, '\n').trimEnd();
    if (richText === plainText) return richHTML;
  }
  if (documentItem) documentItem.richContentHTML = '';
  return textToEditorHTML(fileText);
}

async function loadChapterContent(chapter) {
  if (!chapter) return false;
  if (chapter._contentLoadState === 'quarantined') return true;
  if (chapter._contentLoadState === 'loaded' || chapter.content) {
    chapter._contentLoadState = 'loaded';
    chapter._wordCount = storageWordCountFromEditorHTML(chapter.content);
    return true;
  }
  if (!chapter.contentPath) return false;

  try {
    if (projectDirectoryHandle) {
      const fileHandle = await getProjectFileHandle(chapter.contentPath);
      chapter.contentHandle = fileHandle;
      const fileText = await readFileText(fileHandle);
      if (!fileText.trim() && Number(chapter._wordCount ?? chapter.wordCount) > 0) {
        const repaired = await window.LmFirstProjectOpenMismatchRepair?.repairDocument?.('chapter', chapter);
        if (!repaired) {
          Object.assign(chapter, { _contentLoadState: 'quarantined', _contentUnavailableReason: 'empty-file-word-count-mismatch' });
          showMiniReminder('Chapter file खाली है; document read-only mode में खोला गया।');
          return true;
        }
      }
      chapter.content = editorContentFromProjectText(chapter, fileText);
      chapter._wordCount = storageWordCountFromText(fileText);
      chapter._contentLoadState = 'loaded';
      return true;
    }
  } catch (error) {
    if(error.name==='NotFoundError'||error.name==='NotAllowedError'){
      Object.assign(chapter,{_contentLoadState:'quarantined',_contentPresented:false,_contentUnavailableReason:error.name,contentHandle:null});
      window.showMiniReminder?.(chapter.contentPath+' - '+error.name+'. Open My Library > Health Check.');
      return true;
    }
    chapter._contentLoadState = 'failed';
    console.warn('Chapter content load failed:', chapter.contentPath, error);
  }
  return false;
}

async function loadDraftContent(draft) {
  if (!draft) return false;
  if(draft._contentLoadState==='quarantined')return true;
  if(window.LmLocalMarkdown?.isDocument(draft)&&!window.LmLocalMarkdown.hasSource(draft)){
    // Browser/project snapshots contain an HTML projection, never authoritative
    // Markdown. A fresh page must read the actual file before it can save.
    draft.content='';draft.richContentHTML='';draft._contentLoadState='unloaded';draft._contentPresented=false;
  }
  if (draft._contentLoadState === 'loaded' || draft.content) {
    draft._contentLoadState = 'loaded';
    draft._wordCount = storageWordCountFromEditorHTML(draft.content);
    return true;
  }
  if (!draft.contentPath) return false;

  try {
    if (projectDirectoryHandle) {
      const fileHandle = await getProjectFileHandle(draft.contentPath);
      draft.contentHandle = fileHandle;
      const fileText = await readFileText(fileHandle);
      if (!window.LmLocalMarkdown?.isDocument(draft)&&!fileText.trim() && Number(draft._wordCount ?? draft.wordCount) > 0) {
        const repaired = await window.LmFirstProjectOpenMismatchRepair?.repairDocument?.('draft', draft);
        if (!repaired) {
          Object.assign(draft, { _contentLoadState: 'quarantined', _contentUnavailableReason: 'empty-file-word-count-mismatch' });
          showMiniReminder('Draft file खाली है; document read-only mode में खोला गया।');
          return true;
        }
      }
      draft.content = editorContentFromProjectText(draft, fileText);
      draft._wordCount = storageWordCountFromText(fileText);
      draft._contentLoadState = 'loaded';
      return true;
    }
  } catch (error) {
    if(window.LmLocalFileProject?.active()&&String(draft.contentPath).startsWith('LocalFileRefs/')){
      Object.assign(draft,{_contentLoadState:'quarantined',_contentPresented:false,
        _contentUnavailableReason:'local-file-open-failed',accessError:error.message,contentHandle:null});
      window.showMiniReminder?.(draft.title+' is unavailable. Use the file menu to reconnect it.');
      return true;
    }
    if(error.name==='NotFoundError'||error.name==='NotAllowedError'){
      Object.assign(draft,{_contentLoadState:'quarantined',_contentPresented:false,_contentUnavailableReason:error.name,contentHandle:null});
      window.showMiniReminder?.(draft.contentPath+' - '+error.name+'. Open My Library > Health Check.');
      return true;
    }
    draft._contentLoadState = 'failed';
    console.warn('Draft content load failed:', draft.contentPath, error);
  }
  return false;
}

async function loadChapterEditDraftContent(draft) {
  if (!draft?.contentPath || draft.content) return;

  try {
    if (projectDirectoryHandle) {
      const fileHandle = await getProjectFileHandle(draft.contentPath);
      draft.contentHandle = fileHandle;
      const fileText = await readFileText(fileHandle);
      draft.content = editorContentFromProjectText(draft, fileText);
      draft.lastAutosavedHTML = draft.lastAutosavedHTML || draft.content;
      draft.lastAutosavedText = draft.lastAutosavedText || fileText.replace(/\r\n?/g, '\n').trimEnd();
      chapterEditDrafts[draft.chapterKey] = normalizeChapterEditDraft(draft, draft.chapterKey);
    }
  } catch (error) {
    console.warn('Chapter edit draft content load failed:', draft.contentPath, error);
  }
}

async function loadTrashDraftContent(draft) {
  if (!draft) return false;
  if (draft._contentLoadState === 'loaded' || draft.content) {
    draft._contentLoadState = 'loaded';
    return true;
  }
  if (!draft.contentPath || !projectDirectoryHandle) return false;
  try {
    const fileHandle = await getProjectFileHandle(draft.contentPath);
    draft.contentHandle = fileHandle;
    const fileText = await readFileText(fileHandle);
    if(!fileText.trim()&&Number(draft._wordCount??draft.wordCount)>0){
      draft._contentLoadState='quarantined';
      window.showMiniReminder?.(draft.contentPath+' is empty. Use Project Health Check.');
      return false;
    }
    draft.content = textToEditorHTML(fileText);
    draft._wordCount = storageWordCountFromText(fileText);
    draft._contentLoadState = 'loaded';
    return true;
  } catch (error) {
    draft._contentLoadState = 'failed';
    console.warn('Trash draft content load failed:', draft.contentPath, error);
  }
  return false;
}

async function ensureProjectDocumentContentsLoaded(options = {}) {
  const tasks = [];
  if (options.chapters) chapters.forEach(chapter => tasks.push(loadChapterContent(chapter)));
  if (options.drafts) chapterDrafts.forEach(draft => tasks.push(loadDraftContent(draft)));
  if (options.trash) chapterTrashDrafts.forEach(draft => tasks.push(loadTrashDraftContent(draft)));
  const results = await Promise.all(tasks);
  if (results.some(result => result !== true)) throw new Error('One or more document files could not be loaded safely.');
  return true;
}

function text() {
  return translations.en;
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function uniqueNameKey(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

function showMiniReminder(message) {
  if (!message) return;
  let reminder = document.getElementById('miniFloatingReminder');
  if (!reminder) {
    reminder = document.createElement('div');
    reminder.id = 'miniFloatingReminder';
    reminder.className = 'mini-floating-reminder';
    reminder.setAttribute('role', 'status');
    reminder.setAttribute('aria-live', 'polite');
    document.body.appendChild(reminder);
  }

  clearTimeout(miniReminderTimer);
  reminder.textContent = message;
  reminder.classList.add('is-visible');
  miniReminderTimer = setTimeout(() => {
    reminder.classList.remove('is-visible');
  }, 2600);
}

function showDuplicateReminder(message) {
  showMiniReminder(message);
  setSaveStatusDot('dirty', message);
}

function partTitleExists(title, excludePartIndex = -1) {
  const titleKey = uniqueNameKey(title);
  if (!titleKey) return false;
  const manifest = normalizeProjectManifest(projectManifest || createProjectManifest());
  return manifest.parts.some((part, index) => index !== excludePartIndex && uniqueNameKey(part.title) === titleKey);
}

function chapterTitleExists(title, excludeChapterIndex = -1) {
  const titleKey = uniqueNameKey(title);
  if (!titleKey) return false;
  ensureChapters();
  return chapters.some((chapter, index) => index !== excludeChapterIndex && uniqueNameKey(chapterDisplayTitle(chapter, index)) === titleKey);
}

function namingCategoryTitleExists(title, excludeCategoryId = '') {
  const titleKey = uniqueNameKey(title);
  if (!titleKey) return false;
  namingData = normalizeNamingData(namingData);
  return namingData.categories.some(category => category.id !== excludeCategoryId && uniqueNameKey(category.title) === titleKey);
}

function factKeywordExists(keyword, excludeFactId = '') {
  const keywordKey = uniqueNameKey(keyword);
  if (!keywordKey) return false;
  storyFacts = normalizeStoryFacts(storyFacts);
  return storyFacts.some(fact => fact.id !== excludeFactId && uniqueNameKey(fact.keyword) === keywordKey);
}

function setTitle(id, value) {
  const el = document.getElementById(id);
  if (el) el.title = value;
}

function setPlaceholder(id, value) {
  const el = document.getElementById(id);
  if (el) el.placeholder = value;
}

function createStatusVisibilityMap(value = true) {
  return EDITOR_STATUS_KEYS.reduce((statusMap, statusKey) => {
    statusMap[statusKey] = Boolean(value);
    return statusMap;
  }, {});
}

function createDefaultStatusVisibilityMap() {
  return {
    ...createStatusVisibilityMap(false),
    save: true,
    words: true,
    paragraphs: true
  };
}

function normalizeStatusVisibility(savedValue) {
  if (savedValue === null) return createDefaultStatusVisibilityMap();
  if (savedValue === 'true' || savedValue === 'false') {
    return createStatusVisibilityMap(savedValue === 'true');
  }

  try {
    const parsedValue = JSON.parse(savedValue);
    if (parsedValue && typeof parsedValue === 'object') {
      return {
        ...createDefaultStatusVisibilityMap(),
        ...Object.fromEntries(
          EDITOR_STATUS_KEYS
            .filter(statusKey => Object.prototype.hasOwnProperty.call(parsedValue, statusKey))
            .map(statusKey => [statusKey, parsedValue[statusKey] !== false])
        )
      };
    }
  } catch (error) {
    console.warn('Status visibility settings parse failed:', error);
  }

  return createDefaultStatusVisibilityMap();
}

function normalizeStatusVisibilityValue(value) {
  if (value && typeof value === 'object') return normalizeStatusVisibility(JSON.stringify(value));
  if (typeof value === 'string') return normalizeStatusVisibility(value);
  if (value === true || value === false) return createStatusVisibilityMap(value);
  return createDefaultStatusVisibilityMap();
}

function normalizeBooleanSetting(value, fallback = false) {
  if (value === true || value === false) return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return fallback;
}

function editorSettingsDefaultFocusTime() {
  if (typeof editorAutoScrollDefaultFocusTimeMs === 'function') return editorAutoScrollDefaultFocusTimeMs();
  const focusTimeKey = typeof EDITOR_AUTO_SCROLL_FOCUS_TIME_KEY === 'string'
    ? EDITOR_AUTO_SCROLL_FOCUS_TIME_KEY
    : '';
  const storedValue = focusTimeKey ? Number(localStorage.getItem(focusTimeKey)) : NaN;
  return Number.isFinite(storedValue) && storedValue > 0 ? Math.round(storedValue) : 320;
}

function normalizeEditorSettings(settings = null) {
  const source = settings && typeof settings === 'object' ? settings : {};
  const defaults = {
    autosaveEnabled: true,
    autoScrollEnabled: true,
    autoScrollMode: 'depth',
    autoScrollEmptyParagraphOnly: false,
    autoScrollClickRepositionEnabled: true,
    autoScrollFocusTime: editorSettingsDefaultFocusTime(),
    autoScrollDepth: null,
    autoScrollBandTop: null,
    autoScrollBandBottom: null,
    visibleStatuses: createDefaultStatusVisibilityMap(),
    findMode: 'safe',
    replaceScope: 'all'
  };

  const rawFocusTime = source.autoScrollFocusTime
    ?? source.auto_scroll_focus_time
    ?? source.editorAutoScrollFocusTime
    ?? source.focusTime;
  const normalizedFocusTime = typeof normalizeEditorAutoScrollFocusTime === 'function'
    ? normalizeEditorAutoScrollFocusTime(rawFocusTime ?? defaults.autoScrollFocusTime)
    : Math.max(1, Math.round(Number(rawFocusTime ?? defaults.autoScrollFocusTime) || defaults.autoScrollFocusTime));

  return {
    autosaveEnabled: normalizeBooleanSetting(
      source.autosaveEnabled ?? source.autoSaveEnabled ?? source.autosave_enabled,
      defaults.autosaveEnabled
    ),
    autoScrollEnabled: normalizeBooleanSetting(
      source.autoScrollEnabled ?? source.editorAutoScrollEnabled ?? source.auto_scroll_enabled,
      defaults.autoScrollEnabled
    ),
    autoScrollMode: normalizeEditorAutoScrollMode(
      source.autoScrollMode ?? source.editorAutoScrollMode ?? source.auto_scroll_mode ?? defaults.autoScrollMode
    ),
    autoScrollEmptyParagraphOnly: normalizeBooleanSetting(
      source.autoScrollEmptyParagraphOnly
        ?? source.editorAutoScrollEmptyOnly
        ?? source.auto_scroll_empty_paragraph_only,
      defaults.autoScrollEmptyParagraphOnly
    ),
    autoScrollClickRepositionEnabled: normalizeBooleanSetting(
      source.autoScrollClickRepositionEnabled
        ?? source.editorAutoScrollClickRepositionEnabled
        ?? source.auto_scroll_click_reposition_enabled,
      defaults.autoScrollClickRepositionEnabled
    ),
    autoScrollFocusTime: normalizedFocusTime,
    autoScrollDepth: normalizeNullableEditorSetting(
      source.autoScrollDepth ?? source.editorAutoScrollDepth ?? source.auto_scroll_depth ?? defaults.autoScrollDepth
    ),
    autoScrollBandTop: normalizeNullableEditorSetting(
      source.autoScrollBandTop ?? source.editorAutoScrollBandTop ?? source.auto_scroll_band_top ?? defaults.autoScrollBandTop
    ),
    autoScrollBandBottom: normalizeNullableEditorSetting(
      source.autoScrollBandBottom ?? source.editorAutoScrollBandBottom ?? source.auto_scroll_band_bottom ?? defaults.autoScrollBandBottom
    ),
    visibleStatuses: normalizeStatusVisibilityValue(
      source.visibleStatuses ?? source.visible_statuses ?? source.statuses ?? defaults.visibleStatuses
    ),
    findMode: normalizeEditorFindMode(source.findMode ?? source.editorFindMode ?? source.find_mode ?? defaults.findMode),
    replaceScope: normalizeEditorReplaceScope(
      source.replaceScope ?? source.editorReplaceScope ?? source.replace_scope ?? defaults.replaceScope
    )
  };
}

function projectAutoScrollSettingsTemplate() {
  const source = projectManifest?.autoScroll && typeof projectManifest.autoScroll === 'object'
    ? projectManifest.autoScroll
    : {};
  return normalizeEditorSettings({
    autoScrollEnabled: normalizeBooleanSetting(source.enabled, true),
    autoScrollMode: normalizeEditorAutoScrollMode(source.mode || 'depth'),
    autoScrollEmptyParagraphOnly: normalizeBooleanSetting(source.emptyOnly, false),
    autoScrollClickRepositionEnabled: normalizeBooleanSetting(source.clickRepositionEnabled, true),
    autoScrollFocusTime: source.focusTime ?? editorSettingsDefaultFocusTime(),
    autoScrollDepth: source.depth ?? '72%',
    autoScrollBandTop: source.bandTop ?? '34%',
    autoScrollBandBottom: source.bandBottom ?? '78%'
  });
}

function comparableEditorAutoScrollPosition(value, fallbackValue) {
  const rawValue = value === undefined || value === null || value === '' ? fallbackValue : value;
  const normalizedValue = String(rawValue ?? '').trim().toLowerCase();
  const numericValue = Number.parseFloat(normalizedValue);
  if (!Number.isFinite(numericValue)) return normalizedValue;
  // Project manifests store marker percentages as numbers, while documents store
  // them as percentage strings. Unitless marker values therefore mean percent.
  const unit = normalizedValue.endsWith('px') ? 'px' : '%';
  return `${Number(numericValue.toFixed(4))}${unit}`;
}

function activeDocumentAutoScrollPositionOverrides() {
  if (!activeEditorSettingsDocument()) return { depth: false, loop: false };
  const template = projectAutoScrollSettingsTemplate();
  const normalizedSettings = normalizeEditorSettings(currentEditorSettingsSnapshot());
  const normalizedTemplate = normalizeEditorSettings(template);
  const depth = comparableEditorAutoScrollPosition(
    normalizedSettings.autoScrollDepth,
    normalizedTemplate.autoScrollDepth
  ) !== comparableEditorAutoScrollPosition(normalizedTemplate.autoScrollDepth, normalizedTemplate.autoScrollDepth);
  const loop = comparableEditorAutoScrollPosition(
    normalizedSettings.autoScrollBandTop,
    normalizedTemplate.autoScrollBandTop
  ) !== comparableEditorAutoScrollPosition(normalizedTemplate.autoScrollBandTop, normalizedTemplate.autoScrollBandTop) ||
    comparableEditorAutoScrollPosition(
      normalizedSettings.autoScrollBandBottom,
      normalizedTemplate.autoScrollBandBottom
    ) !== comparableEditorAutoScrollPosition(normalizedTemplate.autoScrollBandBottom, normalizedTemplate.autoScrollBandBottom);
  return { depth, loop };
}

function syncEditorAutoScrollGlobalOverrideMarkerState() {
  const depthMarker = document.getElementById('editorAutoScrollDepthMarker');
  const topMarker = document.getElementById('editorAutoScrollTopMarker');
  const bottomMarker = document.getElementById('editorAutoScrollBottomMarker');
  const overrides = activeDocumentAutoScrollPositionOverrides();
  depthMarker?.classList.toggle('has-global-position-override', overrides.depth);
  topMarker?.classList.toggle('has-global-position-override', overrides.loop);
  bottomMarker?.classList.toggle('has-global-position-override', overrides.loop);
  return overrides;
}

function mergeProjectAutoScrollSettings(settings = null) {
  const base = normalizeEditorSettings(settings);
  const template = projectAutoScrollSettingsTemplate();
  return {
    ...base,
    autoScrollEnabled: template.autoScrollEnabled,
    autoScrollMode: template.autoScrollMode,
    autoScrollEmptyParagraphOnly: template.autoScrollEmptyParagraphOnly,
    autoScrollClickRepositionEnabled: template.autoScrollClickRepositionEnabled,
    autoScrollFocusTime: template.autoScrollFocusTime,
    autoScrollDepth: template.autoScrollDepth,
    autoScrollBandTop: template.autoScrollBandTop,
    autoScrollBandBottom: template.autoScrollBandBottom
  };
}

function normalizeNullableEditorSetting(value) {
  if (value === undefined || value === null || value === '') return null;
  return String(value);
}

function normalizeEditorFindMode(mode) {
  return EDITOR_FIND_MODES.includes(mode) ? mode : 'safe';
}

function normalizeEditorReplaceScope(scope) {
  return EDITOR_REPLACE_SCOPES.includes(scope) ? scope : 'all';
}

function isEditorFindModeSystemActive() {
  return true;
}

// Browsers do not expose a reliable physical keyboard connection event.
const editorTouchInput = matchMedia('(pointer: coarse)');
let editorPhysicalKeyboardUsed = false;
function editorAutoScrollAvailable() {
  return !editorTouchInput.matches || editorPhysicalKeyboardUsed;
}
function updateEditorAutoScrollAvailability() {
  const available = editorAutoScrollAvailable();
  document.documentElement.classList.toggle('editor-touch-autoscroll-hidden', !available);
  if (!available) {
    if (typeof cancelEditorCaretAutoScroll === 'function') cancelEditorCaretAutoScroll();
    if (typeof selectAdvancedEditorTopSection === 'function' &&
        document.querySelector('#advancedEditorSettingsModal:not([hidden]) [data-advanced-settings-nav="autoscroll"].is-active')) {
      selectAdvancedEditorTopSection('global');
    }
  }
}
editorTouchInput.addEventListener('change', updateEditorAutoScrollAvailability);
document.addEventListener('keydown', event => {
  if (!editorTouchInput.matches || editorPhysicalKeyboardUsed || !event.isTrusted || event.isComposing ||
      !['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) return;
  editorPhysicalKeyboardUsed = true;
  updateEditorAutoScrollAvailability();
}, true);
updateEditorAutoScrollAvailability();

function isEditorAutoScrollSystemActive() {
  return Boolean(
    editorAutoScrollAvailable() && isEditorAutoScrollEnabled &&
    !(typeof isChapterReviewModeForEditorSettings === 'function' && isChapterReviewModeForEditorSettings()) &&
    (typeof canEditActiveDocument !== 'function' || canEditActiveDocument())
  );
}

function currentEditorFindMode() {
  editorFindMode = normalizeEditorFindMode(editorFindMode);
  return isEditorFindModeSystemActive() ? editorFindMode : 'deep';
}

function currentEditorReplaceScope() {
  editorReplaceScope = normalizeEditorReplaceScope(editorReplaceScope);
  return editorReplaceScope;
}

function editorFindModeLabel(mode = currentEditorFindMode(), short = false) {
  const copy = text();
  const safeMode = normalizeEditorFindMode(mode);
  if (safeMode === 'safe') return short ? copy.safeFindShort : copy.safeFind;
  if (safeMode === 'raw') return short ? copy.rawFindShort : copy.rawFind;
  return short ? copy.deepFindShort : copy.deepFind;
}

function editorReplaceScopeLabel(scope = currentEditorReplaceScope(), short = false) {
  const copy = text();
  const safeScope = normalizeEditorReplaceScope(scope);
  if (safeScope === 'after') return short ? copy.replaceScopeAfterShort : copy.replaceScopeAfter;
  if (safeScope === 'before') return short ? copy.replaceScopeBeforeShort : copy.replaceScopeBefore;
  return short ? copy.replaceScopeAllShort : copy.replaceScopeAll;
}

function visibleStatusCount() {
  const statusKeys = isTrashDraftActive() ? EDITOR_STAT_KEYS : EDITOR_STATUS_KEYS;
  return statusKeys.filter(statusKey => visibleEditorStatuses[statusKey]).length;
}

function applyHeaderStatusVisibility() {
  const hasVisibleStatus = visibleStatusCount() > 0;
  const hasVisibleStat = EDITOR_STAT_KEYS.some(statusKey => visibleEditorStatuses[statusKey]);
  const panel = document.getElementById('editor-info-panel');
  const statBar = document.getElementById('stat-bar');
  const focusStats = document.getElementById('focus-stats');

  if (panel) panel.classList.toggle('is-status-hidden', !hasVisibleStatus);
  if (statBar) statBar.hidden = !hasVisibleStat;
  if (focusStats) focusStats.hidden = !hasVisibleStat;
  document.querySelectorAll('[data-status-key]').forEach(statusEl => {
    const statusKey = statusEl.dataset.statusKey;
    statusEl.hidden = isTrashDraftActive() && statusKey === 'save'
      ? true
      : !visibleEditorStatuses[statusKey];
  });
  if (!hasVisibleStat && typeof hideFocusScrollStats === 'function') hideFocusScrollStats();
  syncFocusSaveStatusIndicator();
}

function defaultSaveStatusText() {
  return isAutoSaveEnabled ? text().autosave : text().autosaveOff;
}

function currentSaveStatusState() {
  const statusDot = document.getElementById('save-status');
  if (!statusDot || statusDot.hidden || !statusDot.classList.contains('is-visible')) return 'idle';
  if (statusDot.classList.contains('is-busy')) return 'busy';
  if (statusDot.classList.contains('is-dirty')) return 'dirty';
  if (statusDot.classList.contains('is-saved')) return 'saved';
  return 'idle';
}

function syncFocusSaveStatusIndicator(state = currentSaveStatusState(), label = document.getElementById('save-status')?.title || '') {
  const editor = document.getElementById('editor');
  if (!editor) return;

  const canEdit = typeof canEditActiveDocument === 'function' && canEditActiveDocument();
  const canShow = Boolean(
    isFocus &&
    canEdit &&
    visibleEditorStatuses.save &&
    !isTrashDraftActive() &&
    state !== 'idle'
  );
  const stateClasses = [
    'is-focus-save-indicator',
    'is-focus-save-busy',
    'is-focus-save-dirty',
    'is-focus-save-saved'
  ];

  editor.classList.remove(...stateClasses);
  editor.removeAttribute('data-focus-save-status');
  editor.removeAttribute('data-focus-save-label');

  if (!canShow) return;

  editor.classList.add('is-focus-save-indicator', `is-focus-save-${state}`);
  editor.dataset.focusSaveStatus = state;
  if (label) editor.dataset.focusSaveLabel = label;
}

function setSaveStatusDot(state = 'idle', label = defaultSaveStatusText()) {
  window.dispatchEvent(new CustomEvent('lm-local-save-status',{detail:state}));
  if (window.LmDatabaseEditor?.active() && (state === 'saved' || state === 'idle')) label = window.LmDatabaseEditor.label();
  const statusDot = document.getElementById('save-status');
  if (!statusDot) return;

  if (isTrashDraftActive()) {
    statusDot.textContent = '';
    statusDot.hidden = true;
    statusDot.classList.remove('is-visible', 'is-busy', 'is-dirty', 'is-saved');
    syncFocusSaveStatusIndicator('idle');
    return;
  }

  clearTimeout(saveStatusHideTimer);
  clearTimeout(saveStatusSettleTimer);
  statusDot.hidden = !visibleEditorStatuses.save;
  statusDot.textContent = '';
  statusDot.setAttribute('aria-label', label);
  statusDot.title = label;
  statusDot.classList.toggle('is-visible', state !== 'idle');
  statusDot.classList.toggle('is-busy', state === 'busy');
  statusDot.classList.toggle('is-dirty', state === 'dirty');
  statusDot.classList.toggle('is-saved', state === 'saved');
  syncFocusSaveStatusIndicator(state, label);

  if (state === 'saved') {
    const savedDuration = typeof lmEditorAdvancedNumber === 'function' ? lmEditorAdvancedNumber('savedStatusDuration', 2500) : 2500;
    saveStatusHideTimer = setTimeout(() => setSaveStatusDot('idle', label), savedDuration);
  }
}

function setSidePanelSaveLine(state = 'idle', label = text().saved) {
  if (window.LmDatabaseEditor?.metadataBusy()) { state='busy';label='Metadata इस डिवाइस पर save हो रही है'; }
  const saveLine = document.getElementById('side-panel-save-line');
  if (!saveLine) return;

  clearTimeout(sidePanelSaveLineHideTimer);
  saveLine.setAttribute('aria-label', label);
  saveLine.title = label;
  saveLine.classList.toggle('is-visible', state !== 'idle');
  saveLine.classList.toggle('is-busy', state === 'busy');
  saveLine.classList.toggle('is-saved', state === 'saved');

  if (state === 'saved') {
    const sideSaveDuration = typeof lmEditorAdvancedNumber === 'function' ? lmEditorAdvancedNumber('sideSaveDuration', 1600) : 1600;
    sidePanelSaveLineHideTimer = setTimeout(() => setSidePanelSaveLine('idle', label), sideSaveDuration);
  }
}

function showSidePanelSaveLine(label = text().saved) {
  setSidePanelSaveLine('saved', label);
}

function showUnsavedSaveStatus(label = text().unsaved) {
  // Dirty means data has changed but no real persistence write is running.
  // Reserve the animated busy state for runAutoSave/manualSave file writes.
  setSaveStatusDot('dirty', label || text().unsaved);
}

function setDefaultSaveStatus() {
  setSaveStatusDot('idle', defaultSaveStatusText());
}

function normalizeEditorAutoScrollMode(mode) {
  return EDITOR_AUTO_SCROLL_MODES.includes(mode) ? mode : 'depth';
}

function currentEditorAutoScrollMode() {
  editorAutoScrollMode = normalizeEditorAutoScrollMode(editorAutoScrollMode);
  return editorAutoScrollMode;
}

function editorAutoScrollModeLabel(mode = currentEditorAutoScrollMode(), short = false) {
  const copy = text();
  const safeMode = normalizeEditorAutoScrollMode(mode);
  if (safeMode === 'band') return short ? copy.editorAutoScrollModeBandShort : copy.editorAutoScrollModeBand;
  return short ? copy.editorAutoScrollModeDepthShort : copy.editorAutoScrollModeDepth;
}

function saveEditorSettings(options = {}) {
  const settings = currentEditorSettingsSnapshot();
  writeEditorSettingsToLocalStorage(settings);
  persistEditorSettingsToActiveDocument(settings);
  syncEditorAutoScrollGlobalOverrideMarkerState();
  if (options.persistProject !== false && typeof persistActiveDocumentSettings === 'function') {
    persistActiveDocumentSettings();
  }
  return settings;
}

function currentEditorSettingsSnapshot() {
  return normalizeEditorSettings({
    autosaveEnabled: isAutoSaveEnabled,
    autoScrollEnabled: isEditorAutoScrollEnabled,
    autoScrollMode: currentEditorAutoScrollMode(),
    autoScrollEmptyParagraphOnly: isEditorAutoScrollEmptyParagraphOnly,
    autoScrollClickRepositionEnabled: isEditorAutoScrollClickRepositionEnabled,
    autoScrollFocusTime: typeof currentEditorAutoScrollFocusTimeMs === 'function'
      ? currentEditorAutoScrollFocusTimeMs()
      : localStorage.getItem(EDITOR_AUTO_SCROLL_FOCUS_TIME_KEY),
    autoScrollDepth: localStorage.getItem(EDITOR_AUTO_SCROLL_DEPTH_KEY),
    autoScrollBandTop: localStorage.getItem(EDITOR_AUTO_SCROLL_BAND_TOP_KEY),
    autoScrollBandBottom: localStorage.getItem(EDITOR_AUTO_SCROLL_BAND_BOTTOM_KEY),
    visibleStatuses: visibleEditorStatuses,
    findMode: editorFindMode,
    replaceScope: editorReplaceScope
  });
}

function setLocalStorageNullableSetting(key, value) {
  const normalizedValue = normalizeNullableEditorSetting(value);
  if (normalizedValue === null) {
    localStorage.removeItem(key);
  } else {
    localStorage.setItem(key, normalizedValue);
  }
}

function writeEditorSettingsToLocalStorage(settings) {
  const normalizedSettings = normalizeEditorSettings(settings);
  localStorage.setItem(AUTOSAVE_ENABLED_KEY, String(normalizedSettings.autosaveEnabled));
  localStorage.setItem(EDITOR_AUTO_SCROLL_ENABLED_KEY, String(normalizedSettings.autoScrollEnabled));
  localStorage.setItem(EDITOR_AUTO_SCROLL_MODE_KEY, normalizedSettings.autoScrollMode);
  localStorage.setItem(EDITOR_AUTO_SCROLL_EMPTY_ONLY_KEY, String(normalizedSettings.autoScrollEmptyParagraphOnly));
  localStorage.setItem(EDITOR_AUTO_SCROLL_CLICK_REPOSITION_KEY, String(normalizedSettings.autoScrollClickRepositionEnabled));
  localStorage.setItem(STATUS_VISIBILITY_KEY, JSON.stringify(normalizedSettings.visibleStatuses));
  localStorage.setItem(FIND_MODE_STORAGE_KEY, normalizedSettings.findMode);
  localStorage.setItem(REPLACE_SCOPE_STORAGE_KEY, normalizedSettings.replaceScope);
  localStorage.setItem(EDITOR_AUTO_SCROLL_FOCUS_TIME_KEY, String(normalizedSettings.autoScrollFocusTime));
  setLocalStorageNullableSetting(EDITOR_AUTO_SCROLL_DEPTH_KEY, normalizedSettings.autoScrollDepth);
  setLocalStorageNullableSetting(EDITOR_AUTO_SCROLL_BAND_TOP_KEY, normalizedSettings.autoScrollBandTop);
  setLocalStorageNullableSetting(EDITOR_AUTO_SCROLL_BAND_BOTTOM_KEY, normalizedSettings.autoScrollBandBottom);
}

function activeEditorSettingsDocument() {
  if (isTrashDraftActive()) return null;
  if (isChapterEditDraftActive()) return activeChapterEditDraft() || chapters[curChap] || null;
  return activeEditorDocument() || null;
}

function persistEditorSettingsToActiveDocument(settings) {
  const documentItem = activeEditorSettingsDocument();
  if (!documentItem) return;
  documentItem.editorSettings = normalizeEditorSettings(settings);
}

function applyEditorSettingsSnapshot(settings) {
  const normalizedSettings = normalizeEditorSettings(settings);
  isAutoSaveEnabled = normalizedSettings.autosaveEnabled;
  isEditorAutoScrollEnabled = normalizedSettings.autoScrollEnabled;
  editorAutoScrollMode = normalizeEditorAutoScrollMode(normalizedSettings.autoScrollMode);
  isEditorAutoScrollEmptyParagraphOnly = normalizedSettings.autoScrollEmptyParagraphOnly;
  isEditorAutoScrollClickRepositionEnabled = normalizedSettings.autoScrollClickRepositionEnabled;
  visibleEditorStatuses = normalizeStatusVisibilityValue(normalizedSettings.visibleStatuses);
  editorFindMode = normalizeEditorFindMode(normalizedSettings.findMode);
  editorReplaceScope = normalizeEditorReplaceScope(normalizedSettings.replaceScope);
  writeEditorSettingsToLocalStorage(normalizedSettings);
  if (typeof restoreEditorAutoScrollDepthSetting === 'function') restoreEditorAutoScrollDepthSetting();

  if (!isAutoSaveEnabled && typeof stopTimedAutoSave === 'function') stopTimedAutoSave();
  if (typeof setDefaultSaveStatus === 'function') setDefaultSaveStatus();
  if (typeof updateEditorSettingsUI === 'function') updateEditorSettingsUI();
  if (typeof positionEditorAutoScrollDepthMarker === 'function') positionEditorAutoScrollDepthMarker();
  if (typeof syncEditorAutoScrollFocusSpeedControl === 'function') syncEditorAutoScrollFocusSpeedControl();
  if (isEditorAutoScrollSystemActive() && typeof scheduleEditorCaretAutoScroll === 'function') {
    scheduleEditorCaretAutoScroll();
  } else if (typeof cancelEditorCaretAutoScroll === 'function') {
    cancelEditorCaretAutoScroll();
  }

  return normalizedSettings;
}

function applyActiveEditorSettingsForDocument(documentItem = activeEditorSettingsDocument()) {
  if (isTrashDraftActive()) return null;
  const sourceSettings = documentItem?.editorSettings || mergeProjectAutoScrollSettings(null);
  const normalizedSettings = applyEditorSettingsSnapshot(sourceSettings);
  if (documentItem) documentItem.editorSettings = normalizedSettings;
  return normalizedSettings;
}

function setEditorSettingsPanel(open) {
  const settingsPanel = document.getElementById('editorSettingsPanel');
  if (open && settingsPanel?.hidden && typeof window.prepareFloatingPanelFocusReturn === 'function') {
    window.prepareFloatingPanelFocusReturn(settingsPanel);
  }
  isEditorSettingsOpen = open;
  if (!open) {
    isStatusSelectorOpen = false;
    isFindSettingsSelectorOpen = false;
    isReplaceSettingsSelectorOpen = false;
    isEditorAutoScrollModeSelectorOpen = false;
    isPasteSettingsSelectorOpen = false;
    isCopySettingsSelectorOpen = false;
  } else if (isTrashModeForEditorSettings()) {
    isStatusSelectorOpen = false;
    isFindSettingsSelectorOpen = false;
    isReplaceSettingsSelectorOpen = false;
    isEditorAutoScrollModeSelectorOpen = false;
    isPasteSettingsSelectorOpen = false;
    isCopySettingsSelectorOpen = false;
  }
  updateEditorSettingsUI();
}

function toggleEditorSettings(event) {
  if (event) event.stopPropagation();
  setEditorSettingsPanel(!isEditorSettingsOpen);
}

function isChapterReviewModeForEditorSettings() {
  return hasActiveStory() &&
    activeEditorMode === 'chapter' &&
    curChap >= 0 &&
    Array.isArray(chapters) &&
    Boolean(chapters[curChap]) &&
    !isChapterEditUnlocked &&
    !isDraftActive() &&
    !isTrashDraftActive();
}

function isTrashModeForEditorSettings() {
  return Boolean(isDraftTrashMode || isTrashDraftActive());
}

function editorSettingsStatusKeys() {
  return isTrashModeForEditorSettings() || isChapterReviewModeForEditorSettings()
    ? EDITOR_STAT_KEYS
    : EDITOR_STATUS_KEYS;
}

function canShowStatusSelectorOptions() {
  return hasActiveStory();
}

function updateEditorSettingsUI() {
  const copy = text();
  const settingsPanel = document.getElementById('editorSettingsPanel');
  const settingsTitle = document.getElementById('editorSettingsTitle');
  const settingsBtn = document.getElementById('editorSettingsBtn');
  const autosaveBtn = document.getElementById('autosaveToggleBtn');
  const autoScrollModeBtn = document.getElementById('editorAutoScrollModeToggleBtn');
  const autoScrollParagraphFollowBtn = document.getElementById('editorAutoScrollEmptyOnlyToggleBtn');
  const autoScrollClickRepositionBtn = document.getElementById('editorAutoScrollClickRepositionToggleBtn');
  const autoScrollDurationRow = document.querySelector('.lm-id-editorAutoScrollFocusSpeedRow');
  const autoScrollApplyAllBtn = document.getElementById('editorAutoScrollApplyAllBtn');
  const findSettingsBtn = document.getElementById('findSettingsToggleBtn');
  const replaceSettingsBtn = document.getElementById('replaceSettingsToggleBtn');
  const globalFormattingBtn = document.getElementById('applyStylesGloballyContainer');
  const statusBtn = document.getElementById('statusVisibilityToggleBtn');
  const autoScrollModePanel = document.getElementById('editorAutoScrollModeSelectorPanel');
  const findSettingsPanel = document.getElementById('findSettingsSelectorPanel');
  const replaceSettingsPanel = document.getElementById('replaceSettingsSelectorPanel');
  const statusSelectorPanel = document.getElementById('statusSelectorPanel');
  const saveStatusOption = document.querySelector('[data-status-option="save"]');
  const statusOptionRows = document.querySelectorAll('#statusSelectorPanel .status-option-row');
  const isTrashMode = isTrashModeForEditorSettings();
  const canShowStatusOptions = canShowStatusSelectorOptions();
  const availableStatusKeys = editorSettingsStatusKeys();
  const statusKeyCount = availableStatusKeys.length;
  const activeStatusCount = availableStatusKeys.filter(statusKey => visibleEditorStatuses[statusKey]).length;
  const activeAutoScrollMode = currentEditorAutoScrollMode();
  const activeFindMode = currentEditorFindMode();
  const activeReplaceScope = currentEditorReplaceScope();
  const isChapterReviewMode = isChapterReviewModeForEditorSettings();
  const autoScrollActive = isEditorAutoScrollEnabled && !isChapterReviewMode;
  const autoScrollPinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('autoscroll') : true;
  const autoScrollParagraphFollowPinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('autoScrollParagraphFollow') : true;
  const autoScrollClickRepositionPinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('autoScrollClickReposition') : true;
  const autoScrollDurationPinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('autoScrollDuration') : true;
  const autoScrollApplyAllPinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('autoScrollApplyAll') : true;
  const findPinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('find') : true;
  const replacePinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('replace') : true;
  const globalFormattingPinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('globalFormatting') : true;

  if (isChapterReviewMode || isTrashMode) {
    isReplaceSettingsSelectorOpen = false;
    isEditorAutoScrollModeSelectorOpen = false;
  }
  if (isTrashMode) isFindSettingsSelectorOpen = false;
  if (!canShowStatusOptions) isStatusSelectorOpen = false;

  applyHeaderStatusVisibility();
  if (settingsPanel) settingsPanel.hidden = !isEditorSettingsOpen;
  if (settingsTitle) settingsTitle.hidden = isTrashMode;
  if (settingsBtn) settingsBtn.setAttribute('aria-expanded', String(isEditorSettingsOpen));
  if (autosaveBtn) {
    autosaveBtn.hidden = isTrashMode || isChapterReviewMode;
    autosaveBtn.setAttribute('aria-pressed', String(isAutoSaveEnabled));
  }
  if (autoScrollModeBtn) {
    autoScrollModeBtn.hidden = isTrashMode || isChapterReviewMode || !autoScrollPinned;
    autoScrollModeBtn.setAttribute('aria-expanded', String(isEditorAutoScrollModeSelectorOpen));
    autoScrollModeBtn.setAttribute('aria-pressed', String(autoScrollActive));
  }
  if (autoScrollParagraphFollowBtn) autoScrollParagraphFollowBtn.hidden = !autoScrollParagraphFollowPinned;
  if (autoScrollClickRepositionBtn) {
    autoScrollClickRepositionBtn.hidden = !autoScrollClickRepositionPinned || activeAutoScrollMode !== 'depth';
  }
  if (autoScrollDurationRow) autoScrollDurationRow.hidden = !autoScrollDurationPinned;
  if (autoScrollApplyAllBtn) autoScrollApplyAllBtn.hidden = !autoScrollApplyAllPinned;
  if (findSettingsBtn) {
    findSettingsBtn.hidden = isTrashMode || !findPinned;
    findSettingsBtn.setAttribute('aria-expanded', String(isFindSettingsSelectorOpen));
    findSettingsBtn.setAttribute('aria-pressed', 'true');
  }
  if (replaceSettingsBtn) {
    replaceSettingsBtn.hidden = isTrashMode || isChapterReviewMode || !replacePinned;
    replaceSettingsBtn.setAttribute('aria-expanded', String(isReplaceSettingsSelectorOpen));
    replaceSettingsBtn.setAttribute('aria-pressed', 'true');
  }
  if (globalFormattingBtn) {
    const showGlobalFormatting = !isTrashMode && globalFormattingPinned;
    globalFormattingBtn.hidden = !showGlobalFormatting;
    globalFormattingBtn.style.display = showGlobalFormatting ? 'flex' : 'none';
  }
  if (statusBtn) {
    statusBtn.hidden = false;
    statusBtn.setAttribute('aria-expanded', String(isStatusSelectorOpen && canShowStatusOptions));
    statusBtn.setAttribute('aria-pressed', String(activeStatusCount > 0));
  }
  if (autoScrollModePanel) autoScrollModePanel.hidden = isTrashMode || isChapterReviewMode || !autoScrollPinned || !isEditorAutoScrollModeSelectorOpen;
  if (findSettingsPanel) findSettingsPanel.hidden = isTrashMode || !findPinned || !isFindSettingsSelectorOpen;
  if (replaceSettingsPanel) replaceSettingsPanel.hidden = isTrashMode || isChapterReviewMode || !replacePinned || !isReplaceSettingsSelectorOpen;
  if (statusSelectorPanel) statusSelectorPanel.hidden = !isStatusSelectorOpen || !canShowStatusOptions;
  statusOptionRows.forEach(optionRow => {
    optionRow.hidden = !canShowStatusOptions || !availableStatusKeys.includes(optionRow.dataset.statusOption);
  });
  if (saveStatusOption) saveStatusOption.hidden = !canShowStatusOptions || !availableStatusKeys.includes('save');

  setText('editorSettingsTitle', copy.editorSettings);
  setText('autosaveSettingLabel', copy.autosaveSetting);
  setText('editorAutoScrollModeLabel', copy.editorAutoScrollMode);
  setText('findSettingsLabel', copy.findSettings);
  setText('replaceSettingsLabel', copy.replaceSettings);
  setText('statusVisibilityLabel', copy.statusVisibilitySetting);
  setText('autosaveSettingState', isAutoSaveEnabled ? copy.settingOn : copy.settingOff);
  setText(
    'editorAutoScrollModeState',
    `${editorAutoScrollModeLabel(activeAutoScrollMode, true)} / ${autoScrollActive ? copy.settingOn : copy.settingOff}`
  );
  setText('findSettingsState', editorFindModeLabel(activeFindMode, true));
  setText('replaceSettingsState', editorReplaceScopeLabel(activeReplaceScope, true));
  setText('statusVisibilityState', `${activeStatusCount}/${statusKeyCount}`);
  setText('findModeSafeLabel', copy.safeFind);
  setText('findModeRawLabel', copy.rawFind);
  setText('findModeDeepLabel', copy.deepFind);
  setText('editorAutoScrollModeDepthLabel', copy.editorAutoScrollModeDepth);
  setText('editorAutoScrollModeBandLabel', copy.editorAutoScrollModeBand);
  setText('editorAutoScrollEmptyOnlyLabel', copy.editorAutoScrollEmptyOnly);
  setText('editorAutoScrollClickRepositionLabel', copy.editorAutoScrollClickReposition);
  setText('editorAutoScrollFocusSpeedPillLabel', copy.editorAutoScrollFocusSpeed);
  setText('editorAutoScrollApplyAllBtn', copy.editorAutoScrollApplyAll);
  document.getElementById('editorAutoScrollFocusSpeedRange')?.setAttribute('aria-label', copy.editorAutoScrollFocusSpeed);
  setText('replaceScopeAfterLabel', copy.replaceScopeAfter);
  setText('replaceScopeBeforeLabel', copy.replaceScopeBefore);
  setText('replaceScopeAllLabel', copy.replaceScopeAll);
  setText('statusOptionSaveLabel', copy.saveStatusSetting);
  setText('statusOptionWordsLabel', copy.words);
  setText('statusOptionCharactersLabel', copy.characters);
  setText('statusOptionParagraphsLabel', copy.paragraphs);
  setText('statusOptionSentencesLabel', copy.sentences);
  setText('statusOptionReadingTimeLabel', copy.readingTimeSetting);
  updateStatusOptionState('save', 'statusOptionSaveState');
  updateStatusOptionState('words', 'statusOptionWordsState');
  updateStatusOptionState('characters', 'statusOptionCharactersState');
  updateStatusOptionState('paragraphs', 'statusOptionParagraphsState');
  updateStatusOptionState('sentences', 'statusOptionSentencesState');
  updateStatusOptionState('readingTime', 'statusOptionReadingTimeState');
  updateFindModeOptionState('safe', 'findModeSafeState');
  updateFindModeOptionState('raw', 'findModeRawState');
  updateFindModeOptionState('deep', 'findModeDeepState');
  updateEditorAutoScrollModeOptionState('depth');
  updateEditorAutoScrollModeOptionState('band');
  updateEditorAutoScrollEmptyOnlyState();
  updateEditorAutoScrollClickRepositionState();
  if (typeof syncEditorAutoScrollFocusSpeedControl === 'function') syncEditorAutoScrollFocusSpeedControl();
  updateReplaceScopeOptionState('after', 'replaceScopeAfterState');
  updateReplaceScopeOptionState('before', 'replaceScopeBeforeState');
  updateReplaceScopeOptionState('all', 'replaceScopeAllState');
  setTitle('editorSettingsBtn', copy.editorSettings);
  setTitle('autosaveToggleBtn', copy.autosaveSetting);
  setTitle('editorAutoScrollModeToggleBtn', copy.editorAutoScrollMode);
  setTitle('findSettingsToggleBtn', copy.findSettings);
  setTitle('replaceSettingsToggleBtn', copy.replaceSettings);
  setTitle('statusVisibilityToggleBtn', copy.statusVisibilitySetting);
  // Paste & Copy settings UI
  updatePasteSettingsUI();
  updateCopySettingsUI();
  syncEditorAutoScrollGlobalOverrideMarkerState();
  if (typeof syncFocusTopControlsState === 'function') syncFocusTopControlsState();
  if (typeof positionFocusTopOpenPanels === 'function') positionFocusTopOpenPanels();
}

function getStoryStorageKey(baseKey) {
  const projectFolder = projectDirectoryHandle?.name || localStorage.getItem(PROJECT_FOLDER_KEY) || 'global';
  return `lm_story:${projectFolder}:${baseKey}`;
}

function smartPasteLineSpacingLabel(value) {
  const safeValue = normalizeSmartPasteLineSpacing(value);
  return safeValue > 0 ? String(safeValue) : 'Default';
}

function smartPasteFontSizeLabel(value) {
  const safeValue = normalizeSmartPasteFontSize(value);
  return safeValue > 0 ? `${safeValue}px` : 'Default';
}

function updateSmartPasteRange(rangeId, valueId, value, formatter) {
  const range = document.getElementById(rangeId);
  const valueEl = document.getElementById(valueId);
  const nextValue = Number(value) || 0;
  if (range) {
    range.value = String(nextValue);
    syncCopyGapsRangeFill(range);
  }
  if (valueEl) valueEl.textContent = formatter(nextValue);
}

function syncCopyGapsRangeFill(rangeEl) {
  if (!rangeEl) return;
  const min = Number(rangeEl.min) || 0;
  const max = Number(rangeEl.max) || 3;
  const val = Number(rangeEl.value) || 0;
  const pct = max === min ? 0 : ((val - min) / (max - min)) * 100;
  const pill = rangeEl.closest('.editor-focus-speed-pill');
  if (pill) pill.style.setProperty('--editor-auto-scroll-focus-speed-fill', pct + '%');
}

function updatePasteSettingsUI() {
  const pasteBtn = document.getElementById('pasteSettingsToggleBtn');
  const pasteState = document.getElementById('pasteSettingsState');
  const pastePanel = document.getElementById('smartPasteOptionsPanel');
  const autoApplyToggleBtn = document.getElementById('autoApplySmartPasteToggleBtn');
  const autoApplyState = document.getElementById('autoApplySmartPasteState');
  const reviewMarginRow = document.getElementById('reviewMarginSettingRow');
  const copy = text();
  const isReviewMode = isChapterReviewModeForEditorSettings();
  const smartPastePinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('smartPaste') : true;
  const reviewMarginPinned = typeof isEditorQuickSettingPinned === 'function' ? isEditorQuickSettingPinned('reviewMargin') : true;

  // ── Mode-based row swap ───────────────────────────────────────
  // Review mode → show margin row, hide paste toggle + panel
  // Edit / Draft → hide margin row, show paste toggle
  if (reviewMarginRow) reviewMarginRow.hidden = !isReviewMode || !reviewMarginPinned;
  if (pasteBtn) pasteBtn.hidden = isReviewMode || !smartPastePinned;
  if ((isReviewMode || !smartPastePinned) && isPasteSettingsSelectorOpen) {
    isPasteSettingsSelectorOpen = false;
  }

  // ── 1. Main panel toggle button and panel visibility ─────────
  if (pastePanel) pastePanel.hidden = !smartPastePinned || !isPasteSettingsSelectorOpen;
  if (!isReviewMode && smartPastePinned) {
    if (pasteBtn) {
      pasteBtn.setAttribute('aria-expanded', String(isPasteSettingsSelectorOpen));
      pasteBtn.setAttribute('aria-pressed', String(Boolean(isPasteSettingsEnabled)));
      pasteBtn.classList.toggle('is-active', Boolean(isPasteSettingsEnabled));
    }
    if (pasteState) {
      pasteState.textContent = isPasteSettingsEnabled ? (copy.settingOn || 'On') : (copy.settingOff || 'Off');
    }
  }

  // ── Sync active margin button ─────────────────────────────────
  if (isReviewMode) {
    const rawMargin = typeof editorReviewModeMarginDefault === 'function' ? editorReviewModeMarginDefault() : 0;
    const activeMargin = String(Number.isFinite(Number(rawMargin)) ? Math.max(0, Number(rawMargin)) : 0);
    const customMarginButton = document.getElementById('reviewMarginBtnCustom');
    const hasPresetMargin = ['0', '8', '16', '24'].includes(activeMargin);
    if (customMarginButton) {
      customMarginButton.hidden = hasPresetMargin;
      customMarginButton.dataset.marginValue = activeMargin;
      customMarginButton.textContent = activeMargin;
    }
    document.querySelectorAll('.review-margin-btn').forEach(btn => {
      const isActive = btn.dataset.marginValue === activeMargin;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  // ── 2. Sliders inside panel ───────────────────────────────────
  updateSmartPasteRange('smartPasteLineSpacingRange', 'smartPasteLineSpacingValue', smartPasteLineSpacing, smartPasteLineSpacingLabel);
  updateSmartPasteRange('smartPasteParagraphGapRange', 'smartPasteParagraphGapValue', smartPasteParagraphGap, value => String(value));
  updateSmartPasteRange('smartPasteFontSizeRange', 'smartPasteFontSizeValue', smartPasteFontSize, smartPasteFontSizeLabel);

  const rangeRows = document.querySelectorAll('.editor-smart-paste-range-row');
  rangeRows.forEach(row => {
    row.style.opacity = isPasteSettingsEnabled ? '1' : '0.5';
    row.style.pointerEvents = isPasteSettingsEnabled ? 'auto' : 'none';
  });
  // ── 3. Independent global-format auto-apply state ────────────
  if (autoApplyToggleBtn) {
    autoApplyToggleBtn.setAttribute('aria-pressed', String(smartPasteAutoApply));
    autoApplyToggleBtn.classList.toggle('is-active', smartPasteAutoApply);
  }
  if (autoApplyState) {
    autoApplyState.textContent = smartPasteAutoApply ? (copy.settingOn || 'On') : (copy.settingOff || 'Off');
  }
  if (typeof syncAdvancedQuickControlsFromRuntime === 'function') syncAdvancedQuickControlsFromRuntime();
}
