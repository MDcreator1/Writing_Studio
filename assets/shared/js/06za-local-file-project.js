'use strict';
(function(root){
  const io=root.LmLocalFiles,marker='Local_Files.json',prefix='LocalFileRefs/';
  const projects=new WeakMap(),references=new WeakMap();
  let menu=null;
  let loading=null,picking=false,removing=null;
  const active=()=>typeof projectDirectoryHandle!=='undefined'?projects.get(projectDirectoryHandle)||null:null;
  const paint=()=>root.LmEditorStartup?.afterPaint()||new Promise(resolve=>root.requestAnimationFrame(()=>root.requestAnimationFrame(resolve)));
  function appendLoadingRow(){
    const box=document.getElementById('draftBox');
    if(!loading||!box||box.querySelector('.local-file-opening-row'))return;
    const row=document.createElement('div');row.className='chap-item draft-item local-file-opening-row';row.setAttribute('aria-busy','true');row.setAttribute('aria-label','Opening '+loading.name);
    row.innerHTML='<span class="local-file-shimmer local-file-opening-icon"></span><span class="chap-item-main"><span class="local-file-shimmer local-file-opening-name"></span><span class="local-file-shimmer local-file-opening-path"></span></span>';
    box.append(row);
  }
  async function beginLoading(name){
    if(loading)return false;
    const wrap=document.getElementById('editor-wrap');if(!wrap||!active())return false;
    const overlay=document.createElement('div');overlay.className='local-file-opening-overlay';overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');
    overlay.innerHTML='<div class="local-file-opening-sheet"><div class="local-file-opening-caption"><span class="local-file-opening-orbit" aria-hidden="true"></span><strong>Opening local file</strong><span class="local-file-opening-step"></span></div><div class="local-file-opening-lines" aria-hidden="true"><i class="local-file-shimmer"></i><i class="local-file-shimmer"></i><i class="local-file-shimmer"></i><i class="local-file-shimmer"></i><i class="local-file-shimmer"></i></div></div>';
    const editor=document.getElementById('editor'),add=document.getElementById('addChapterBtn'),title=document.getElementById('cur-chap');
    loading={name,fileId:null,overlay,editor,wasInert:editor?.inert,add,wasDisabled:add?.disabled,title,project:projectDirectoryHandle};
    wrap.setAttribute('aria-busy','true');wrap.append(overlay);
    if(editor)editor.inert=true;if(add)add.disabled=true;
    title?.classList.add('local-file-opening-title');title?.setAttribute('aria-busy','true');
    appendLoadingRow();loadingStep('Preparing '+name+'…');await paint();return true;
  }
  function loadingStep(message){const step=loading?.overlay.querySelector('.local-file-opening-step');if(step)step.textContent=message;}
  function finishLoading(){
    if(!loading)return;
    const previous=loading;loading=null;previous.overlay.remove();document.querySelector('.local-file-opening-row')?.remove();
    document.getElementById('editor-wrap')?.removeAttribute('aria-busy');
    if(previous.editor)previous.editor.inert=previous.wasInert;
    if(previous.add)previous.add.disabled=previous.wasDisabled;
    previous.title?.classList.remove('local-file-opening-title');previous.title?.removeAttribute('aria-busy');
    if(active()&&projectDirectoryHandle===previous.project)render();
  }
  async function prepare(handle){
    const data=await io.json(handle,marker,null);
    if(!data){projects.delete(handle);return null;}
    if(data.version!==1||!Array.isArray(data.files)||typeof data.id!=='string')throw new Error('Invalid Local File Project reference list.');
    const drafts=await io.json(handle,'Story_Drafts.json',null);
    if(!Array.isArray(drafts?.drafts)||drafts.drafts.some(draft=>!data.files.some(file=>file.id===draft.id&&file.contentPath===draft.contentPath&&String(file.contentPath).startsWith(prefix))))throw new Error('Local File Project metadata is incomplete. Original files were kept.');
    const state={handle,data,handles:new Map(),wordTasks:new Map(),wordQueue:Promise.resolve()};projects.set(handle,state);return state;
  }
  async function resolveFile(path){
    const state=active();
    if(!state||!path.startsWith(prefix))return null;
    const file=state.data.files.find(file=>file.contentPath===path);
    if(!file)throw new Error('This local file reference is no longer in the project.');
    if(state.handles.has(file.id))return state.handles.get(file.id);
    const saved=await io.record('local-file-project:'+state.data.id+':'+file.id);
    let handle=saved?.handle;
    if(!handle&&file.relativePath){
      const parts=file.relativePath.split('/'),name=parts.pop();let directory=typeof workspaceDirectoryHandle!=='undefined'?workspaceDirectoryHandle:null;
      if(directory){for(const part of parts)directory=await directory.getDirectoryHandle(part);handle=await directory.getFileHandle(name);}
    }
    if(!handle)throw new Error('Reopen this original text file with Open New File to restore access: '+file.name);
    if(await handle.queryPermission({mode:'readwrite'})!=='granted')throw new Error('Use Open New File and select '+file.name+' to allow access again.');
    const proxy={kind:'file',name:handle.name,getFile:()=>handle.getFile(),isSameEntry:other=>handle.isSameEntry(references.get(other)?.handle||other)};
    references.set(proxy,{handle,baseline:null});state.handles.set(file.id,proxy);return proxy;
  }
  async function readReference(proxy,{reload=false}={}){
    const ref=references.get(proxy),content=await io.readText(ref.handle);
    if(ref.baseline&&!reload&&ref.baseline.hash!==content.hash)throw new Error('The original file changed outside this editor. Reload it explicitly before editing the new version.');
    ref.baseline=content;return content.text;
  }
  async function writeReference(proxy,text){
    const ref=references.get(proxy);
    if(!ref.baseline)throw new Error('Open the original text file before saving it.');
    ref.baseline=await io.saveText(ref.handle,text,ref.baseline);
  }
  const countText=value=>typeof storageWordCountFromText==='function'?storageWordCountFromText(value):(String(value).trim().match(/\S+/gu)||[]).length;
  const countLabel=count=>count.toLocaleString()+' '+(typeof text==='function'?text().words:'words');
  function knownCount(draft,state){
    return [draft._wordCount,draft.wordCount,state.data.files.find(file=>file.id===draft.id)?.wordCount].find(value=>Number.isFinite(value)&&value>=0);
  }
  async function rememberCount(state,id,count){
    await io.lock('lm-local-file-project-register',async()=>{
      if(active()!==state)return;
      const latest=await io.json(state.handle,marker,null),file=latest?.files.find(file=>file.id===id);
      if(!file)return;file.wordCount=count;
      await io.writeJSON(state.handle,marker,latest);if(active()===state)state.data=latest;
    });
  }
  function renderCount(draft,node,state){
    const known=knownCount(draft,state);
    if(Number.isFinite(known)){node.textContent=countLabel(known);return;}
    node.classList.add('local-file-word-count-pending','local-file-shimmer');node.setAttribute('aria-busy','true');node.setAttribute('aria-label','Counting words');
    if(!state.wordTasks.has(draft.id)){
      const task=state.wordQueue.catch(()=>{}).then(async()=>{
        if(active()!==state)return null;
        const handle=await resolveFile(draft.contentPath),value=await readReference(handle);
        if(active()!==state)return null;
        const count=countText(value),current=chapterDrafts.find(item=>item.id===draft.id);
        if(current){current._wordCount=count;current.wordCount=count;}
        await rememberCount(state,draft.id,count);return count;
      });
      state.wordTasks.set(draft.id,task);state.wordQueue=task;
    }
    void state.wordTasks.get(draft.id).then(count=>{
      if(count===null||active()!==state)return;
      node.textContent=countLabel(count);
    }).catch(error=>{node.textContent='Word count unavailable';node.title=error.message;}).finally(()=>{
      node.classList.remove('local-file-word-count-pending','local-file-shimmer');node.removeAttribute('aria-busy');node.removeAttribute('aria-label');
    });
  }
  async function requestedSelection(){
    const state=active();if(!state)return;
    const key='local-file-project-open:'+state.data.id,id=root.sessionStorage.getItem(key);
    if(!id)return;
    const index=chapterDrafts.findIndex(draft=>draft.id===id);
    if(index>=0){curDraft=index;curChap=0;activeEditorMode='draft';root.sessionStorage.removeItem(key);}
  }
  async function writeList(state){await io.writeJSON(state.handle,marker,state.data);}
  function draftMetadata(file,source){
    const row=source.normalizeDraft({...source.createDefaultDraft(0),id:file.id,title:file.name,content:'',contentPath:file.contentPath},0);
    delete row.contentHandle;delete row._contentLoadState;delete row._contentPresented;return row;
  }
  async function createOrOpen(workspace,handle,source){
    await io.permission(workspace);await io.permission(handle);await io.readText(handle);
    const parent=await workspace.getDirectoryHandle(source.projectTypeFolderName('novel'),{create:true});
    let folder;
    try{folder=await parent.getDirectoryHandle('Local File Project');}
    catch(error){if(error.name!=='NotFoundError')throw error;folder=await parent.getDirectoryHandle('Local File Project',{create:true});}
    return io.lock('lm-local-file-project-register',async()=>{
      let data=await io.json(folder,marker,null);
      const existing=await io.json(folder,'Chapters_info.json',null);
      if(existing&&!data)throw new Error('A regular project already uses the name Local File Project. Rename that project before creating the local-file project.');
      if(!data){
        data={version:1,id:crypto.randomUUID(),files:[]};
        const manifest={...source.createProjectManifest('Local File Project'),title:'Local File Project',type:'novel',parts:[],chapters:[],synopsis:'A collection of original local text files. Text stays in the original files; project settings and reference paths are stored here.'};
        await io.writeJSON(folder,'Chapters_info.json',manifest);
        await io.writeJSON(folder,'Story_Drafts.json',{drafts:[]});
        await io.writeJSON(folder,'Story_Naming.json',source.normalizeNamingData());
        await io.writeJSON(folder,marker,data);
      }
      if(data.version!==1||!Array.isArray(data.files))throw new Error('Invalid Local File Project reference list.');
      const draftData=await io.json(folder,'Story_Drafts.json',{drafts:[]});
      let file;
      for(const candidate of data.files){const stored=await io.record('local-file-project:'+data.id+':'+candidate.id);if(stored?.handle&&await handle.isSameEntry(stored.handle)){file=candidate;break;}}
      // Recover a missing browser handle by matching the real workspace-relative path.
      const relative=await workspace.resolve(handle),relativePath=relative?.join('/')||null;
      if(!file&&relativePath)file=data.files.find(candidate=>candidate.relativePath===relativePath);
      if(!file){const id=crypto.randomUUID();file={id,contentPath:prefix+id+'.txt'};data.files.push(file);}
      Object.assign(file,{name:handle.name,relativePath,path:relativePath||handle.name,external:!relative,hidden:false});
      await io.record('local-file-project:'+data.id+':'+file.id,{handle});
      if(!draftData.drafts.some(draft=>draft.id===file.id))draftData.drafts.push(draftMetadata(file,source));
      await io.writeJSON(folder,'Story_Drafts.json',draftData);await io.writeJSON(folder,marker,data);
      root.sessionStorage.setItem('local-file-project-open:'+data.id,file.id);
      return {handle:folder,typeFolderName:source.projectTypeFolderName('novel'),fileId:file.id,localOnly:true};
    });
  }
  async function chooseWorkspace(source){
    let workspace=source.LmProjectTabPage?.context().workspace;
    if(!workspace&&typeof source.ensureGuestWorkspaceContext==='function')workspace=await source.ensureGuestWorkspaceContext();
    if(workspace)return workspace;
    return new Promise((resolve,reject)=>{
      const panel=document.createElement('dialog');panel.className='project-gate-card';
      const heading=document.createElement('h2');heading.textContent='Choose your project workspace';
      const copy=document.createElement('p');copy.textContent='Local File Project will be created in Novels alongside your other projects.';
      const choose=document.createElement('button');choose.textContent='Choose Workspace';
      const cancel=document.createElement('button');cancel.textContent='Cancel';
      const finish=(value,error)=>{panel.close();panel.remove();error?reject(error):resolve(value);};
      choose.onclick=async()=>{try{finish(await source.showDirectoryPicker({mode:'readwrite',id:'lekhak-local-files-library'}));}catch(error){finish(null,error);}};
      cancel.onclick=()=>finish(null,new DOMException('Cancelled','AbortError'));
      panel.addEventListener('cancel',event=>{event.preventDefault();cancel.click();});panel.append(heading,copy,choose,cancel);document.body.append(panel);panel.showModal();
    });
  }
  async function pick(source=root){
    if(picking||removing)return;
    picking=true;
    try{
    if(!source.showOpenFilePicker)throw new Error('Use Chrome or Edge to open original local text files.');
    const [handle]=await source.showOpenFilePicker({id:'lekhak-local-text',multiple:false,types:[{description:'Plain text',accept:{'text/plain':['.txt','.text']}}]});
    await io.permission(handle);
    const workspace=await chooseWorkspace(source);
    await io.permission(workspace);
    await beginLoading(handle.name);
    loadingStep('Saving the current file…');
    // Finish any live save before changing that project's draft/reference JSON.
    if(active())await source.LmProjectTabPage?.prepareClose();
    loadingStep('Reading file details and preparing its reference…');
    const project=await createOrOpen(workspace,handle,source);
    if(loading)loading.fileId=project.fileId;
    // Adding a reference to the current folder is an editor-local operation;
    // do not run the app-wide project-opening loader or create another tab.
    if(active()&&typeof projectDirectoryHandle.isSameEntry==='function'&&await projectDirectoryHandle.isSameEntry(project.handle)){
      await refreshFromDisk(project.fileId);return;
    }
    if(source.LmProjectTabPage?.setContext&&!source.LmProjectTabPage.context().workspace)source.LmProjectTabPage.setContext({workspace,local:true});
    if(source.LmProjectTabsHost?.shouldIntercept(source))return await source.LmProjectTabsHost.openLocalFile(source,project);
    await source.openProjectFromLibrary(async()=>project,{throwErrors:true});
    if(active())await refreshFromDisk(project.fileId);
    }finally{finishLoading();picking=false;}
  }
  async function importLegacy(){
    const id=new URLSearchParams(location.search).get('localFileImport');if(!id)return;
    try{
      const saved=await io.record('local-file:'+id);
      if(!saved?.workspace||!saved?.handle)throw new Error('Use Open Local File to choose the original file again.');
      if(await saved.workspace.queryPermission({mode:'readwrite'})!=='granted'||await saved.handle.queryPermission({mode:'readwrite'})!=='granted')throw new Error('Use Open Local File to allow access to the original file again.');
      const project=await createOrOpen(saved.workspace,saved.handle,root);
      const recovery=await io.record('local-file-recovery:'+id);
      if(typeof recovery?.text==='string'){
        const backups=await io.json(project.handle,'Local_Files_Recovery.json',{files:[]});
        backups.files=backups.files.filter(item=>item.legacyId!==id);
        backups.files.push({legacyId:id,fileId:project.fileId,text:recovery.text,at:recovery.at});
        await io.writeJSON(project.handle,'Local_Files_Recovery.json',backups);
      }
      root.LmProjectTabPage?.setContext({workspace:saved.workspace,local:true});
      history.replaceState({},'',location.pathname);
      await openProjectFromLibrary(async()=>project,{throwErrors:true});
    }catch(error){showMiniReminder(error.message);}
  }
  async function refreshFromDisk(fileId){
    if(!active())return;
    const ownLoading=await beginLoading(active().data.files.find(file=>file.id===fileId)?.name||'local file');
    if(loading)loading.fileId=fileId;
    try{
    loadingStep('Loading project settings…');
    const added=await io.json(projectDirectoryHandle,'Story_Drafts.json',{drafts:[]});
    await saveCurrentProject();await prepare(projectDirectoryHandle);
    await readDraftsDataFromProject();
    for(const draft of added.drafts)if(!chapterDrafts.some(row=>row.id===draft.id))chapterDrafts.push(normalizeDraft(draft,chapterDrafts.length));
    await writeDraftsDataToProject();
    if(fileId){root.sessionStorage.setItem('local-file-project-open:'+active().data.id,fileId);await requestedSelection();}
    loadingStep('Reading the original text file…');
    if(!await ensureActiveDocumentContentLoaded())throw new Error('The selected local file could not be loaded.');
    loadingStep('Preparing the editor…');
    renderChapters();loadEditor();if(typeof updateChapterStatus==='function')updateChapterStatus();await paint();
    }catch(error){
      const item=activeEditorDocument();
      if(item&&item._contentLoadState!=='loaded'){
        item._contentLoadState='quarantined';item._contentUnavailableReason='local-file-open-failed';
        renderChapters();loadEditor();
      }
      throw error;
    }finally{if(ownLoading)finishLoading();}
  }
  function closeMenu(){menu?.remove();menu=null;}
  async function removeReference(draft){
    const state=active();
    if(!state||removing||loading||chapterDrafts.length<2||!chapterDrafts.some(row=>row.id===draft.id))return;
    const current=activeEditorDocument(),wasCurrent=current?.id===draft.id,editor=document.getElementById('editor'),wasInert=editor?.inert;
    removing={id:draft.id};if(wasCurrent&&editor)editor.inert=true;
    render();
    try{
      await paint();await saveCurrentProject();
      if(active()!==state)throw new Error('The project changed. Reopen its file list.');
      if(wasCurrent){
        const index=chapterDrafts.findIndex(row=>row.id===draft.id),next=index>0?index-1:index+1;
        if(!await ensureDraftContentLoaded(next))throw new Error('The adjacent file could not be opened. Nothing was removed.');
        clearTimeout(autoSaveTimer);stopTimedAutoSave();curDraft=next;activeEditorMode='draft';
        if(typeof editorDocumentLoadSequence==='number')editorDocumentLoadSequence+=1;
        // The previous file was already saved. Do not queue a deferred save by
        // its old index: that index will refer to a different file after removal.
        loadEditor();if(typeof updateChapterStatus==='function')updateChapterStatus();
        if(typeof resetEditorHistoryForActiveDocument==='function')resetEditorHistoryForActiveDocument();
        render();await paint();
      }
      await io.lock('lm-local-file-project-register',async()=>{
        if(active()!==state||chapterDrafts.length<2)throw new Error('The file list changed. Nothing was removed.');
        const latest=await io.json(state.handle,marker,null);if(!latest)throw new Error('The local file project changed. Reopen it.');
        const disk=await io.json(state.handle,'Story_Drafts.json',null);
        if(!Array.isArray(disk?.drafts)||disk.drafts.length!==chapterDrafts.length||disk.drafts.some(row=>!chapterDrafts.some(current=>current.id===row.id)))throw new Error('The file list changed in another window. Reopen it before removing this entry.');
        const selectedId=activeEditorDocument()?.id,previousRows=chapterDrafts;
        const remaining=chapterDrafts.filter(row=>row.id!==draft.id);
        if(!remaining.length)throw new Error('Keep at least one file in this project.');
        const item=latest.files.find(file=>file.id===draft.id);if(item)item.hidden=true;
        chapterDrafts=remaining;curDraft=Math.max(0,remaining.findIndex(row=>row.id===selectedId));
        try{
          await writeDraftsDataToProject();await io.writeJSON(state.handle,marker,latest);state.data=latest;
        }catch(error){
          chapterDrafts=previousRows;curDraft=Math.max(0,previousRows.findIndex(row=>row.id===selectedId));
          await writeDraftsDataToProject().catch(()=>{});throw error;
        }
      });
    }finally{
      removing=null;if(wasCurrent&&editor)editor.inert=wasInert;
      if(active()===state){render();if(typeof updateChapterStatus==='function')updateChapterStatus();}
    }
  }
  function showMenu(index,button){
    closeMenu();const draft=chapterDrafts[index];if(!draft)return;
    menu=document.createElement('div');menu.className='local-file-project-menu';menu.setAttribute('popover','manual');
    for(const [label,action] of [
      ['Reload From Disk',async()=>{if(!await root.requestAdvancedSettingsDecision({title:'Reload file?',message:'Replace this editor’s text with the current original file on disk? Unsaved edits in this file will be discarded.',actions:[{value:false,label:'Cancel'},{value:true,label:'Reload'}]}))return;
        if(curDraft!==index)await saveCurrentProject();
        const file=await resolveFile(draft.contentPath);const text=await readReference(file,{reload:true});
        draft.content=editorContentFromProjectText(draft,text);draft._contentLoadState='loaded';draft._wordCount=countText(text);draft.wordCount=draft._wordCount;await rememberCount(active(),draft.id,draft._wordCount);curDraft=index;activeEditorMode='draft';renderChapters();loadEditor();}],
      ['Download',async()=>{const file=await resolveFile(draft.contentPath),ref=references.get(file);const blob=await ref.handle.getFile();const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=draft.title;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}],
      ['Remove from History',()=>removeReference(draft)]
    ]){if(label==='Remove from History'&&chapterDrafts.length<2)continue;const control=document.createElement('button');control.textContent=label;if(label==='Remove from History')control.className='local-file-remove-action';control.onclick=()=>{closeMenu();void Promise.resolve().then(action).catch(error=>showMiniReminder(error.message));};menu.append(control);}
    document.body.append(menu);menu.showPopover();
    const rect=button.getBoundingClientRect(),bounds=menu.getBoundingClientRect(),chapter=document.getElementById('chapter-panel')?.getBoundingClientRect();
    const config=root.LEKHAK_FLOATING_PANEL_POSITIONS?.panelPositions?.draftActionsPanel||{},gap=Number(config.gap??15);
    const preferred=(chapter?.right||rect.right)+gap;
    const left=preferred+bounds.width<=innerWidth-gap?preferred:Math.max(gap,innerWidth-bounds.width-gap);
    const top=Math.max(gap,Math.min(rect.top+Number(config.topOffset??-15),innerHeight-bounds.height-gap));
    menu.style.left=left+'px';menu.style.top=top+'px';
  }
  function render(){
    if(!active())return false;
    closeMenu();document.body.dataset.localFileProject='true';
    const summary=document.getElementById('story-summary');
    summary.hidden=false;
    if(!summary.querySelector('.local-file-project-info')){
      const content=document.createElement('div');content.className='local-file-project-info';
      const title=document.createElement('strong');title.textContent='Local File Project';
      const info=document.createElement('p');info.textContent='Original files stay in their own folders. Settings and file references are saved in this novel project.';
      content.append(title,info);summary.prepend(content);
    }
    const add=document.getElementById('addChapterBtn');add.textContent='Open New File';add.disabled=Boolean(loading||removing);
    const box=document.getElementById('draftBox');box.hidden=false;box.innerHTML='<div class="draft-box-title"><span class="draft-title-label">Local File</span><span class="draft-count-pill">'+chapterDrafts.length+'</span></div>';
    chapterDrafts.forEach((draft,index)=>{
      if(loading?.fileId===draft.id)return;
      const row=document.createElement('div');row.className='chap-item draft-item'+(isDraftActive()&&curDraft===index?' active':'');
      row.dataset.editorDocument='draft';row.dataset.editorDocumentIndex=String(index);
      if(removing?.id===draft.id){row.classList.add('local-file-row-removing');row.setAttribute('aria-busy','true');row.setAttribute('aria-label','Removing '+draft.title+' from history');}
      const label=document.createElement('div');label.className='chap-item-main';const name=document.createElement('span');name.className='chap-title';name.textContent=draft.title;
      const count=document.createElement('span');count.className='cn';renderCount(draft,count,active());label.append(name,count);
      row.title=active().data.files.find(file=>file.id===draft.id)?.path||'Original local file';
      row.onclick=()=>{if(!loading&&!removing)void switchDraft(index);};const dots=document.createElement('button');dots.className='chapter-menu-btn';dots.disabled=Boolean(removing);dots.innerHTML=lmIcon('kebab');dots.title='File actions';dots.setAttribute('aria-label','Actions for '+draft.title);dots.onclick=event=>{event.stopPropagation();if(!loading&&!removing)showMenu(index,dots);};row.append(label,dots);box.append(row);
    });
    appendLoadingRow();
    syncSidebarScrollThumbs();return true;
  }
  document.addEventListener('click',event=>{if(menu&&!menu.contains(event.target)&&!event.target.closest('.chapter-menu-btn'))closeMenu();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu();});
  root.LmLocalFileProject=Object.freeze({active,prepare,resolveFile,isReference:handle=>references.has(handle),readReference,writeReference,pick,importLegacy,createOrOpen,refreshFromDisk,requestedSelection,removeReference,render,marker,prefix});
})(window);
