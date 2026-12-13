'use strict';
(function(root){
  const io=root.LmLocalFiles,marker='Local_Files.json',prefix='LocalFileRefs/';
  const projects=new WeakMap(),references=new WeakMap();
  let menu=null;
  let loading=null,picking=false,removing=null;
  let pendingSourceWrites=0;
  root.addEventListener?.('beforeunload',event=>{if(pendingSourceWrites){event.preventDefault();event.returnValue='';}});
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
    const state={handle,data,selected:new Set(),handles:new Map(),wordTasks:new Map(),wordQueue:Promise.resolve()};projects.set(handle,state);return state;
  }
  async function resolveFile(path){
    const state=active();
    if(!state||!path.startsWith(prefix))return null;
    const file=state.data.files.find(file=>file.contentPath===path);
    if(!file)throw new Error('This local file reference is no longer in the project.');
    if(state.handles.has(file.id))return state.handles.get(file.id);
    const saved=await io.record('local-file-project:'+state.data.id+':'+file.id);
    let handle=saved?.handle;
    if(!handle&&file.mergedLocal===true){
      handle=await (await state.handle.getDirectoryHandle('Merged Files')).getFileHandle(file.name);
    }
    if(!handle&&file.relativePath){
      const parts=file.relativePath.split('/'),name=parts.pop();let directory=typeof workspaceDirectoryHandle!=='undefined'?workspaceDirectoryHandle:null;
      if(directory){for(const part of parts)directory=await directory.getDirectoryHandle(part);handle=await directory.getFileHandle(name);}
    }
    if(!handle)throw new Error('Use the file menu to reconnect '+file.name);
    if(await handle.queryPermission({mode:'readwrite'})!=='granted'){
      throw new Error('Click '+file.name+' to restore access.');
    }
    if(active()!==state)throw Error('Project changed.');
    if(state.handles.has(file.id))return state.handles.get(file.id);
    const proxy={kind:'file',name:handle.name,getFile:()=>handle.getFile(),isSameEntry:other=>handle.isSameEntry(references.get(other)?.handle||other)};
    references.set(proxy,{handle,baseline:null,markdown:/\.(?:md|markdown)$/i.test(file.name),recoveryKey:'local-markdown-recovery:'+state.data.id+':'+file.id,queue:Promise.resolve()});state.handles.set(file.id,proxy);return proxy;
  }
  async function acknowledgeMarkdownSave(ref, recovery, content) {
    const acknowledgement = { ...recovery, pending: false, savedHash: content.hash };
    ref.pendingAcknowledgement = acknowledgement;
    try {
      await io.record(ref.recoveryKey, acknowledgement);
      ref.pendingAcknowledgement = null;
    } catch (error) {
      console.warn('Markdown recovery acknowledgement failed:', error);
      root.showMiniReminder?.('Markdown file saved. Recovery cleanup is pending. Save again or reopen the file to retry cleanup.');
    }
  }
  async function readReference(proxy,{reload=false}={}){
    const ref=references.get(proxy),content=await io.readText(ref.handle);
    if(ref.baseline&&!reload&&ref.baseline.hash!==content.hash)throw new Error('The original file changed outside this editor. Reload it explicitly before editing the new version.');
    ref.baseline=content;
    if(ref.markdown){
      const recovery=await io.record(ref.recoveryKey);
      if(recovery?.pending && recovery.text === content.text){
        await acknowledgeMarkdownSave(ref, recovery, content);
      } else if(reload && recovery?.pending){
        await io.record(ref.recoveryKey,{...recovery,pending:false,discardedAt:Date.now()});
      }
      // A reload may interrupt a writer before its atomic close. Restore only
      // the exact pending source whose baseline still matches this file.
      else if(!reload&&recovery?.pending&&recovery.baselineHash===content.hash&&typeof recovery.text==='string'){
        root.showMiniReminder?.('Recovered an interrupted Markdown save. Review the source and save again.');
        return recovery.text;
      }
    }
    return content.text;
  }
  async function writeReference(proxy,text){
    const ref=references.get(proxy);
    if(!ref.baseline)throw new Error('Open the original text file before saving it.');
    if(!ref.markdown){ref.baseline=await io.saveText(ref.handle,text,ref.baseline);return;}
    if(typeof text!=='string')throw new Error('Markdown source is unavailable. Original file kept.');
    pendingSourceWrites++;
    const task=ref.queue.catch(()=>{}).then(()=>io.lock(ref.recoveryKey,async()=>{
      // Keep the previous original and pending literal source durably BEFORE
      // obtaining the native writer. No editor/preview HTML is journalled.
      if(text===ref.baseline.text){
        if((await io.readText(ref.handle)).hash!==ref.baseline.hash)throw new Error('This file changed outside this editor. Original was not overwritten.');
        const previous=ref.pendingAcknowledgement || await io.record(ref.recoveryKey);
        if(previous && previous.text === text && (previous.pending || ref.pendingAcknowledgement))await acknowledgeMarkdownSave(ref, previous, ref.baseline);
        else if(previous?.pending)await io.record(ref.recoveryKey,{...previous,pending:false,discardedAt:Date.now()});
        return;
      }
      const recovery={pending:true,text,baselineHash:ref.baseline.hash,previousText:ref.baseline.text,at:Date.now()};
      await io.record(ref.recoveryKey,recovery);
      ref.pendingAcknowledgement = null;
      ref.baseline=await io.saveText(ref.handle,text,ref.baseline);
      await acknowledgeMarkdownSave(ref, recovery, ref.baseline);
    }));
    ref.queue=task;
    try{await task;}finally{pendingSourceWrites--;}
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
    }).catch(error=>{if(node.className==='cn'){node.textContent='Word count unavailable';node.title=error.message;}}).finally(()=>{
      node.classList.remove('local-file-word-count-pending','local-file-shimmer');node.removeAttribute('aria-busy');node.removeAttribute('aria-label');
    });
  }
  async function requestedSelection(){
    const state=active();if(!state)return;
    // A serialized draft is only a reference, even if a snapshot says "loaded".
    for(const draft of chapterDrafts){
      if(!state.data.files.some(file=>file.id===draft.id&&file.contentPath===draft.contentPath))continue;
      if(draft.contentHandle&&state.handles.get(draft.id)===draft.contentHandle)continue;
      Object.assign(draft,{content:'',richContentHTML:'',contentHandle:null,
        _contentLoadState:'unloaded',_contentPresented:false,accessError:null});
    }
    const key='local-file-project-open:'+state.data.id,id=root.sessionStorage.getItem(key);
    // Never open a snapshot of a previously selected or hidden local file.
    if(!id){
      if(chapterDrafts.length){activeEditorMode='draft';if(!chapterDrafts[curDraft])curDraft=0;}
      return;
    }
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
    if(!source.showOpenFilePicker)throw new Error('Use Chrome or Edge to open original local text or Markdown files.');
    const [handle]=await source.showOpenFilePicker({id:'lekhak-local-text',multiple:false,types:[{description:'Text and Markdown',accept:{'text/plain':['.txt','.text'],'text/markdown':['.md','.markdown']}}]});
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
    if(source.LmProjectTabPage?.setContext&&!source.LmProjectTabPage.context().workspace)source.LmProjectTabPage.setContext({workspace,local:source.LmProjectTabPage.context().local});
    if(source.LmProjectTabsHost?.shouldIntercept(source))return await source.LmProjectTabsHost.openLocalFile(source,project);
    await source.openProjectFromLibrary(async()=>project,{throwErrors:true});
    if(active())await refreshFromDisk(project.fileId);
    }finally{picking=false;finishLoading();}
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
      root.LmProjectTabPage?.setContext({workspace:saved.workspace,local:root.LmProjectTabPage.context().local});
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
    if(activeEditorDocument()?._contentLoadState!=='quarantined')await saveCurrentProject();
    await prepare(projectDirectoryHandle);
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
  function checkFileEdits(rows){
    const status=document.getElementById('save-status')?.classList;
    if(pendingSourceWrites||(typeof isAutoSaveRunning!=='undefined'&&isAutoSaveRunning)||status?.contains('is-busy'))
      throw Error('Wait for the current save to finish.');
    const current=activeEditorDocument();
    if(current?._contentLoadState==='loaded'&&rows.some(row=>row.id===current.id)&&
       (status?.contains('is-dirty')||(typeof hasExplicitEditorDocumentEdit==='function'&&hasExplicitEditorDocumentEdit(current))))
      throw Error('Save your edits first: '+current.title);
  }
  function mergeType(state,rows){
    const types=rows.map(row=>{
      const name=state.data.files.find(file=>file.id===row.id&&!file.hidden)?.name||'';
      return /\.(md|markdown)$/i.test(name)?'md':/\.(txt|text)$/i.test(name)?'txt':null;
    });
    return types.length>1&&types.every(type=>type===types[0])?types[0]:null;
  }
  async function mergeFiles(state,rows){
    const type=mergeType(state,rows);
    if(!type||state!==active()||loading||picking||removing)return;
    picking=true;
    let written='';
    try{
      checkFileEdits(rows);
      const parts=[];
      for(const row of rows){
        if(active()!==state)throw Error('Project changed.');
        const proxy=await resolveFile(row.contentPath),ref=references.get(proxy);
        const source=await io.readText(ref.handle);
        if(ref.baseline&&ref.baseline.hash!==source.hash)throw Error('Reload the changed file first: '+row.title);
        if(ref.markdown&&(await io.record(ref.recoveryKey))?.pending)throw Error('Review the interrupted save first: '+row.title);
        if(!source.text.trim()&&knownCount(row,state)>0)throw Error('Unexpected empty file: '+row.title);
        parts.push(source.text);
      }
      const merged=parts.join('\n\n');
      if(new TextEncoder().encode(merged).length>20*1024*1024)throw Error('Merged file exceeds the 20 MB editor limit.');
      await io.lock('lm-local-file-project-register',async()=>{
        checkFileEdits(rows);
        const latest=await io.json(state.handle,marker,null),disk=await io.json(state.handle,'Story_Drafts.json',null);
        if(active()!==state||latest?.id!==state.data.id||disk?.drafts?.length!==chapterDrafts.length||
          disk.drafts.some((row,i)=>row.id!==chapterDrafts[i].id||row.contentPath!==chapterDrafts[i].contentPath)||
          rows.some(row=>!latest.files.some(file=>file.id===row.id&&!file.hidden&&file.contentPath===row.contentPath)))
          throw Error('File list changed. Reopen the project.');
        const id=crypto.randomUUID(),name='Merged-'+id.slice(0,8)+'.'+type;
        const file={id,name,path:'Merged Files/'+name,contentPath:prefix+id+'.txt',mergedLocal:true,hidden:false,external:false,wordCount:countText(merged)};
        const row={...draftMetadata(file,root),_wordCount:file.wordCount,wordCount:file.wordCount};
        const folder=await state.handle.getDirectoryHandle('Merged Files',{create:true});
        try{await folder.getFileHandle(name);throw Error('Output already exists. Try again.');}
        catch(error){if(error.name!=='NotFoundError')throw error;}
        const output=await folder.getFileHandle(name,{create:true}),blank=await io.readText(output);
        if(blank.text||blank.bom)throw Error('Output is no longer empty.');
        await io.saveText(output,merged,blank);written=file.path;
        if((await io.readText(output)).text!==merged)throw Error('Could not verify merged file.');
        if(active()!==state)throw Error('Project changed.');
        await io.record('local-file-project:'+latest.id+':'+id,{handle:output});
        // Register the reference before exposing the new draft, never the reverse.
        latest.files.push(file);
        await io.writeJSON(state.handle,marker,latest);
        await io.writeJSON(state.handle,'Story_Drafts.json',{...disk,drafts:[...disk.drafts,row]});
        state.data=latest;state.selected.clear();state.anchor=null;
        if(active()===state)chapterDrafts.push(root.normalizeDraft(row,chapterDrafts.length));
      });
      root.showMiniReminder?.('Created '+written);
    }catch(error){
      throw Error((written?'File saved at '+written+'. ':'')+error.message);
    }finally{picking=false;if(active()===state)render();}
  }
  function fileHeader(box,state){
    const rows=chapterDrafts.filter(row=>state.selected.has(row.id)),busy=Boolean(loading||removing||picking);
    const header=document.createElement('div'),label=document.createElement('span'),actions=document.createElement('span');
    header.className='draft-box-title has-active-draft'+(rows.length?' has-draft-selection':'');
    label.className='draft-title-label';label.textContent='Local File';actions.className='draft-title-actions';
    function button(icon,title,disabled,action){
      const btn=document.createElement('button');btn.type='button';btn.disabled=busy||disabled;
      btn.className='draft-title-delete-btn'+(icon==='mergeDrafts'?' draft-title-promote-btn draft-title-merge-btn':'');
      btn.innerHTML=lmIcon(icon);btn.title=title;btn.setAttribute('aria-label',title);
      btn.onclick=async event=>{
        event.stopPropagation();
        if(active()!==state||loading||removing||picking||btn.disabled)return;
        try{await action();}catch(error){root.showMiniReminder?.(error.message);}
      };
      actions.append(btn);
    }
    const type=mergeType(state,rows);
    button('mergeDrafts',type?'Merge selected files':'Select at least two files of the same type',!type,async()=>{
      if(await root.requestAdvancedSettingsDecision({title:'Merge '+rows.length+' files?',
        message:'Combine saved text in list order into a new .'+type+' file in Merged Files. Save any edits first. Originals stay in history.',
        actions:[{value:false,label:'Cancel'},{value:true,label:'Merge'}]}))await mergeFiles(state,rows);
    });
    const targets=rows.length?rows:[chapterDrafts[curDraft]].filter(Boolean);
    button('draftDelete','Remove from history',!targets.length||targets.length>=chapterDrafts.length,async()=>{
      const ok=await root.requestAdvancedSettingsDecision({title:'Remove from history?',
        message:(targets.length===1?targets[0].title:targets.length+' selected files')+' will leave this list. Original files stay on disk.',
        actions:[{value:false,label:'Cancel'},{value:true,label:'Remove'}]});
      if(ok&&active()===state)await removeReference(targets);
    });
    const count=document.createElement('span');count.className='draft-count-pill'+(rows.length?' is-selecting':'');
    count.textContent=(rows.length?rows.length+'/':'')+chapterDrafts.length;
    actions.append(count);header.append(label,actions);box.append(header);
  }
  async function removeReference(draft){
    const state=active();
    const ids=new Set((Array.isArray(draft)?draft:[draft]).map(row=>row.id));
    if(!state||removing||loading||picking||!ids.size||chapterDrafts.length<=ids.size||chapterDrafts.filter(row=>ids.has(row.id)).length!==ids.size)return;
    const current=activeEditorDocument(),wasCurrent=ids.has(current?.id),editor=document.getElementById('editor'),wasInert=editor?.inert;
    removing={ids};if(editor)editor.inert=true;
    render();
    try{
      await paint();
      checkFileEdits(chapterDrafts);
      if(active()!==state)throw new Error('The project changed. Reopen its file list.');
      if(wasCurrent){
        const index=chapterDrafts.findIndex(row=>row.id===current.id);
        let next=index-1;
        while(next>=0&&ids.has(chapterDrafts[next].id))next--;
        if(next<0)next=chapterDrafts.findIndex(row=>!ids.has(row.id));
        if(!await ensureDraftContentLoaded(next))throw new Error('The adjacent file could not be opened. Nothing was removed.');
        if(active()!==state)throw Error('Project changed.');
        clearTimeout(autoSaveTimer);stopTimedAutoSave();curDraft=next;activeEditorMode='draft';
        if(typeof editorDocumentLoadSequence==='number')editorDocumentLoadSequence+=1;
        // Only saved files may leave history. Do not queue a deferred save by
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
        const remaining=chapterDrafts.filter(row=>!ids.has(row.id));
        if(!remaining.length)throw new Error('Keep at least one file in this project.');
        if(latest.id!==state.data.id||latest.files.filter(file=>ids.has(file.id)).length!==ids.size)throw Error('File list changed. Reopen the project.');
        for(const file of latest.files)if(ids.has(file.id))file.hidden=true;
        chapterDrafts=remaining;curDraft=Math.max(0,remaining.findIndex(row=>row.id===selectedId));
        try{
          await writeDraftsDataToProject();await io.writeJSON(state.handle,marker,latest);state.data=latest;
          state.selected.clear();state.anchor=null;
        }catch(error){
          chapterDrafts=previousRows;curDraft=Math.max(0,previousRows.findIndex(row=>row.id===selectedId));
          await writeDraftsDataToProject().catch(()=>{});throw error;
        }
      });
    }finally{
      removing=null;if(editor)editor.inert=wasInert;
      if(active()===state){render();if(typeof updateChapterStatus==='function')updateChapterStatus();}
    }
  }
  async function reconnect(draft=null,retry=false){
    const state=active();
    if(!state||picking||loading||removing)return;
    picking=true;
    try{
      let selected;
      if(retry&&draft){
        const saved=await io.record('local-file-project:'+state.data.id+':'+draft.id);
        if(saved?.handle){
          await io.permission(saved.handle);
          selected=[saved.handle];
        }
      }
      selected??=await root.showOpenFilePicker({multiple:!draft,id:'lekhak-local-text'});
      const matches=[],seen=new Set();
      for(const handle of selected){
        const candidates=chapterDrafts.filter(row=>(!draft||row.id===draft.id)&&
          state.data.files.some(file=>!file.hidden&&file.id===row.id&&file.name===handle.name&&file.contentPath===row.contentPath));
        if(candidates.length!==1||seen.has(handle.name))throw Error('Select one original per entry. Use the file menu for duplicate names: '+handle.name);
        seen.add(handle.name);
        const row=candidates[0];
        if(row._contentLoadState==='loaded'&&row.contentHandle)continue;
        const key='local-file-project:'+state.data.id+':'+row.id;
        const saved=await io.record(key);
        if(saved?.handle&&!await handle.isSameEntry(saved.handle))throw Error('Different file: '+handle.name+'. Use Open New File to keep both.');
        await io.permission(handle);
        const content=await io.readText(handle),count=countText(content.text),previous=knownCount(row,state);
        if(!content.text.trim()&&previous>0)throw Error(handle.name+' is empty. Previous reference kept.');
        const pending=await io.record('local-markdown-recovery:'+state.data.id+':'+row.id);
        if(pending?.pending&&pending.baselineHash!==content.hash&&pending.text!==content.text)
          throw Error('An interrupted save and a newer file both exist. Both versions have been kept.');
        matches.push({row,key,handle,count,verify:!saved?.handle,previous});
      }
      if(!matches.length){root.showMiniReminder?.('Files already open. Use Reload From Disk to refresh.');return;}
      const verify=matches.filter(match=>match.verify);
      if(verify.length&&!root.confirm('Verify the original folders before reconnecting. Previous and selected word counts:\n'+
        verify.map(({handle,previous,count})=>handle.name+'  '+(previous??'?')+' → '+count).join('\n')))return;
      for(const {row,key,handle,count} of matches){
        if(active()!==state||!chapterDrafts.includes(row)||row._contentLoadState==='loaded'&&row.contentHandle)throw Error('File list changed. Retry.');
        await io.record(key,{handle});
        state.handles.delete(row.id);state.wordTasks.delete(row.id);
        Object.assign(row,{contentHandle:null,content:'',richContentHTML:'',_contentLoadState:'unloaded',
          _contentPresented:false,_wordCount:count,wordCount:count,_contentUnavailableReason:null,accessError:null});
      }
      if(active()!==state)return;
      const target=matches.find(match=>match.row===activeEditorDocument())||
        (draft||activeEditorDocument()?._contentLoadState!=='loaded'?matches[0]:null);
      if(!target){root.showMiniReminder?.('Reconnected '+matches.length+' file(s).');return;}
      const index=chapterDrafts.indexOf(target.row);
      if(index<0)return;
      if(target.row!==activeEditorDocument())await switchDraft(index);
      else{
        await ensureActiveDocumentContentLoaded();
        if(active()!==state||target.row!==activeEditorDocument())return;
        loadEditor();
        if(typeof resetEditorHistoryForActiveDocument==='function')resetEditorHistoryForActiveDocument();
        if(typeof updateChapterStatus==='function')updateChapterStatus();
      }
    }catch(error){if(error.name!=='AbortError')root.showMiniReminder?.(error.message);}
    finally{picking=false;if(active()===state)render();}
  }
  function showMenu(index,button){
    closeMenu();const draft=chapterDrafts[index];if(!draft)return;
    menu=document.createElement('div');menu.className='local-file-project-menu';menu.setAttribute('popover','manual');
    for(const [label,action] of [
      ['Reconnect original file',()=>reconnect(draft)],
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
    root.LmLocalMarkdown?.schedule();
    if(!active())return false;
    closeMenu();document.body.dataset.localFileProject='true';
    const summary=document.getElementById('story-summary');
    summary.hidden=false;
    if(!summary.querySelector('.local-file-project-info')){
      const content=document.createElement('div');content.className='local-file-project-info';
      const title=document.createElement('strong');title.textContent='Local File Project';
      const info=document.createElement('p');info.textContent='Original files stay in their own folders.';
      const restore=document.createElement('button');restore.type='button';restore.className='panel-mini-btn local-file-reconnect';
      restore.textContent='Reconnect Files';restore.onclick=event=>{event.stopPropagation();return reconnect();};
      content.append(title,info,restore);summary.prepend(content);
    }
    const add=document.getElementById('addChapterBtn');add.textContent='Open New File';add.disabled=Boolean(loading||removing);
    const box=document.getElementById('draftBox');box.hidden=false;box.innerHTML='';
    fileHeader(box,active());
    chapterDrafts.forEach((draft,index)=>{
      if(loading?.fileId===draft.id)return;
      const row=document.createElement('div');row.className='chap-item draft-item'+(isDraftActive()&&curDraft===index?' active':'');
      row.dataset.editorDocument='draft';row.dataset.editorDocumentIndex=String(index);
      if(removing?.ids.has(draft.id)){row.classList.add('local-file-row-removing');row.setAttribute('aria-busy','true');row.setAttribute('aria-label','Removing '+draft.title+' from history');}
      const label=document.createElement('div');label.className='chap-item-main';const name=document.createElement('span');name.className='chap-title';name.textContent=draft.title;
      const count=document.createElement('span');count.className='cn';
      const state=active(),file=state.data.files.find(file=>file.id===draft.id);
      const unavailable=()=>{
        row.dataset.reconnect='true';count.className='local-file-access';
        count.textContent='Reconnect file';count.title=draft.accessError||count.textContent;
      };
      if(draft._contentLoadState==='quarantined')unavailable();
      else{
        renderCount(draft,count,state);
        if(file?.external&&!state.handles.has(file.id)){
          void resolveFile(file.contentPath).catch(()=>{
            if(active()===state&&!state.handles.has(file.id))unavailable();
          });
        }
      }
      label.append(name,count);
      row.title=active().data.files.find(file=>file.id===draft.id)?.path||'Original local file';
      const selected=state.selected.has(draft.id);
      row.setAttribute('aria-selected',String(selected));
      if(selected)row.className+=' is-selected';
      row.onclick=event=>{
        if(loading||removing||picking)return;
        if(event?.shiftKey||event?.ctrlKey||event?.metaKey){
          event.preventDefault();
          event.stopPropagation();
          if(event.shiftKey){
            const activeIndex=isDraftActive()&&chapterDrafts[curDraft]?curDraft:index;
            const anchor=state.anchor??activeIndex;
            state.selected.clear();
            for(const item of chapterDrafts.slice(Math.min(anchor,index),Math.max(anchor,index)+1))state.selected.add(item.id);
          }else if(state.selected.has(draft.id))state.selected.delete(draft.id);
          else state.selected.add(draft.id);
          state.anchor=index;render();return;
        }
        state.anchor=index;
        if(state.selected.size){state.selected.clear();render();}
        if(row.dataset.reconnect||draft._contentLoadState==='quarantined')void reconnect(draft,true);
        else if(!isDraftActive()||curDraft!==index)void switchDraft(index).finally(()=>{if(active()===state&&draft._contentLoadState==='quarantined')render();});
      };
      const dots=document.createElement('button');dots.className='chapter-menu-btn';dots.disabled=Boolean(removing);dots.innerHTML=lmIcon('kebab');dots.title='File actions';dots.setAttribute('aria-label','Actions for '+draft.title);dots.onclick=event=>{event.stopPropagation();if(!loading&&!removing)showMenu(index,dots);};row.append(label,dots);box.append(row);
    });
    appendLoadingRow();
    syncSidebarScrollThumbs();return true;
  }
  document.addEventListener('click',event=>{if(menu&&!menu.contains(event.target)&&!event.target.closest('.chapter-menu-btn'))closeMenu();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu();});
  root.LmLocalFileProject=Object.freeze({active,prepare,resolveFile,isReference:handle=>references.has(handle),readReference,writeReference,pick,importLegacy,createOrOpen,refreshFromDisk,requestedSelection,removeReference,render,marker,prefix,
    currentFile:()=>active()?.data.files.find(file=>file.id===activeEditorDocument()?.id)||null});
})(window);
