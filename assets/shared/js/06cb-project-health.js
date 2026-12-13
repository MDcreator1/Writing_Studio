'use strict';
(function projectHealth(root){
  const manifest='Chapters_info.json', naming='Story_Naming.json', drafts='Story_Drafts.json';
  const marker='Local_Files.json', trash='Trash/Trash_Drafts.json', edits='Temp_Chapter_Draft.json';
  const transactions=['Story_Naming.promotion.json','Text_Import.transaction.json'];
  const record=value=>value&&typeof value==='object'&&!Array.isArray(value);
  const rows=value=>Array.isArray(value)&&value.every(record);
  const adapter=handle=>root.LmLocalFolderAdapter.create(handle);
  const snapshots=new WeakMap();
  const snapshotPath=path=>'Initial_Rendering/Backups/'+path.replaceAll('/','_')+'.previous.json';
  async function preserveInterrupted(handle,journalName,journal){
    if(!['prepared','committed'].includes(journal.phase))throw Error('Unknown recovery state in '+journalName);
    const folder=adapter(handle);
    const paths=new Set([journalName,...journal.previousFiles.map(row=>row.path),...(journal.removePaths||[])]);
    const base='Initial_Rendering/Backups/Interrupted-'+root.crypto.randomUUID()+'/';
    for(const path of paths){
      const parts=root.LmLocalFolderAdapter.pathParts(path);
      if(parts.some(part=>part.includes(':')||part.startsWith('.')))throw Error('Unsafe recovery path.');
      let file;
      try{file=await (await folder.getFileHandle(path)).getFile();}
      catch(error){if(error.name==='NotFoundError')continue;throw error;}
      const target=await folder.getFileHandle(base+path,{create:true});
      await root.LmLocalFolderAdapter.writeHandleText(target,file);
      const bytes=new Uint8Array(await file.arrayBuffer()),saved=new Uint8Array(await (await target.getFile()).arrayBuffer());
      if(saved.length!==bytes.length||bytes.some((v,i)=>v!==saved[i]))throw Error('Interrupted operation backup failed.');
    }
  }
  // Keep the first valid pre-save version per open folder, before metadata is stripped.
  async function protect(handle,path,file){
    if(!handle||!file?.getFile)return;
    if(!snapshots.has(handle))snapshots.set(handle,new Map());
    const cache=snapshots.get(handle);
    if(cache.has(path))return cache.get(path);
    const task=(async()=>{
      const original=await file.getFile();
      if(!original.size)return false;
      const text=await original.text();
      if(!valid(path,JSON.parse(text)))throw Error('Invalid '+path+'. Use Project Health Check.');
      await adapter(handle).writeText(snapshotPath(path),text,{verify:true});
      const current=await file.getFile();
      if(current.lastModified!==original.lastModified||current.size!==original.size||await current.text()!==text)
        throw Error(path+' changed during backup. Save stopped.');
      return true;
    })();
    cache.set(path,task);
    try{if(!await task)cache.delete(path);}catch(error){cache.delete(path);throw error;}
  }
  function valid(path,value){
    if(path===manifest)return record(value)&&typeof value.title==='string'&&value.title.trim()&&
      ['story','novel','news'].includes(value.type||'novel')&&
      (value.type==='news'||value.parts!==undefined||value.chapters!==undefined)&&
      (value.chapters===undefined||rows(value.chapters))&&
      (value.parts===undefined||rows(value.parts)&&value.parts.every(p=>p.chapters===undefined||rows(p.chapters)));
    if(path===naming)return record(value)&&rows(value.entries)&&Array.isArray(value.categories);
    if(path===marker)return value?.version===1&&typeof value.id==='string'&&rows(value.files);
    if(path===drafts||path===trash)return rows(value?.drafts??value);
    if(path===edits)return rows(value?.drafts??value)||record(value?.drafts??value);
    return record(value);
  }
  function safeTextPath(path){
    const parts=root.LmLocalFolderAdapter.pathParts(path);
    if(parts.some(p=>p.includes(':')||/[. ]$/.test(p))||/^\./.test(parts[0])||!/\.txt$/i.test(path))throw Error('Unsafe document path');
    return parts.join('/');
  }
  async function scan(handle,{connection,progress=()=>{},metadataOnly=false}={}){
    const folder=adapter(handle),issues=[],documents=[],seen=new Map(),ids=new Map(),duplicates=new Set();
    const report=(path,message,repair=false)=>issues.push({path,message,repair});
    async function read(path,required=false){
      try{
        const data=await folder.readJson(path);
        if(!valid(path,data))throw Error('Invalid file structure');
        return data;
      }catch(error){
        if(error.name==='NotFoundError'&&!required)return;
        report(path,error.name==='NotFoundError'?'Missing file':error.message,true);
      }
    }
    const story=await read(manifest,true);
    if(!metadataOnly)for(const path of transactions)if(await read(path))report(path,'Interrupted operation. Resume on a separate copy.');
    if(story?.type==='news'){
      await read('NewsDesk_Articles.json',true);
      return {issues,documents};
    }
    const files=await read(marker),draftList=await read(drafts,!!files),bin=await read(trash),temporary=await read(edits);
    if(!draftList&&!issues.some(i=>i.path===drafts)){
      try{
        const dir=await folder.getDirectoryHandle('Drafts');
        for await(const [name,file] of dir.entries())if(file.kind==='file'&&/\.txt$/i.test(name)){
          report(drafts,'Draft text exists without an index',true);break;
        }
      }catch(error){if(error.name!=='NotFoundError')throw error;}
    }
    if(!story?.namingData)await read(naming,true);
    else await read(naming);
    if(!metadataOnly)for(const path of ['Story_Facts.json','Project_Editor_Settings.json','Story_Word_Editing.json'])await read(path);
    const register=(list,source,kind,base)=>{
      for(const [index,item] of list.entries()){
        if(!record(item))continue;
        const number=String(index+1).padStart(2,'0');
        let path=item.contentPath||item.content_path||base+number+'.txt';
        try{path=safeTextPath(path);}catch{report(source,'Invalid path for '+(item.title||kind),true);continue;}
        const key=path.toLowerCase(),id=kind+':'+item.id;
        if(seen.has(key)){duplicates.add(key);report(source,'Duplicate document path '+path,true);}
        if(item.id!=null&&ids.has(id))report(source,'Duplicate '+kind+' ID for '+ids.get(id)+' and '+path,true);
        seen.set(key,item);ids.set(id,path);
        documents.push({path,item,source});
      }
    };
    register([...(story?.parts||[]).flatMap(p=>p.chapters||[]),...(story?.chapters||[])],manifest,'chapter','Chapters/chapter_');
    register(draftList?.drafts||draftList||[],drafts,'draft','Drafts/draft_');
    register(bin?.drafts||bin||[],trash,'trash','Trash/draft_');
    register(Object.values(temporary?.drafts||temporary||{}),edits,'edit','Edited_Chapter/chapter_edit_');
    if(metadataOnly)return {issues,documents,files};
    let next=0,done=0;
    await Promise.all(Array.from({length:Math.min(6,documents.length)},async()=>{
      while(next<documents.length){
        const {path,item,source}=documents[next++];
        try{
          if(path.startsWith('LocalFileRefs/')){
            const ref=files?.files.find(row=>row.id===item.id&&row.contentPath===path);
            if(!ref){report(marker,'Unmatched reference '+path,true);continue;}
            if(root.LmLocalFiles){
              const saved=await root.LmLocalFiles.record('local-file-project:'+files.id+':'+ref.id);
              const original=saved?.handle||(ref.mergedLocal===true&&await (await handle.getDirectoryHandle('Merged Files')).getFileHandle(ref.name));
              if(!original||await original.queryPermission({mode:'readwrite'})!=='granted')throw Error('Access required');
              await original.getFile();
            }
          }else{
            const file=await (await folder.getFileHandle(path)).getFile();
            if(!file.size&&Number(item.wordCount||item._wordCount)>0)report(path,'Empty file with a nonzero saved word count',true);
          }
        }catch(error){
          if(path.startsWith('LocalFileRefs/'))report(item.title||path,'Use the file menu to reconnect the original.');
          else report(path,(error.name==='NotFoundError'?'Missing file':error.message)+' ('+source+')',true);
        }finally{progress(++done,documents.length);}
      }
    }));
    for(const issue of issues){
      if(!issue.repair||!originalMetadata(issue.path))continue;
      try{
        const text=await folder.readText(snapshotPath(issue.path));
        if(valid(issue.path,JSON.parse(text)))issue.previous=text;
      }catch{/* A missing snapshot must never be substituted with another project's data. */}
    }
    if(connection){
      const link=await read('.lekhak-sync/folder-link.json');
      if(link&&JSON.stringify(link.account)===JSON.stringify([connection.profile.instanceId,connection.profile.userId])){
        const pending=await read('.lekhak-sync/review-pending.json');
        if(pending&&!['complete','aborted'].includes(pending.phase))report('Sync','Pending transaction. Reopen the linked project to resume verified review.');
        try{
          const cloud=await root.verifyLibraryCloudProject(connection,link.projectId);
          const remote=new Map(cloud.documents.map(d=>[d.id,d])),linkedPaths=new Set();
          const entries=Object.entries(link.documents||{}),counts=new Map();
          for(const [,entry] of entries){
            const key=safeTextPath(entry.path).toLowerCase();
            counts.set(key,(counts.get(key)||0)+1);
          }
          for(const [id,entry] of entries){
            const key=safeTextPath(entry.path).toLowerCase();
            if(linkedPaths.has(key))report(entry.path,'Multiple cloud identities. Review the link before syncing.');
            linkedPaths.add(key);
            if(!seen.has(key))report(entry.path,'Link has no matching local record.');
            const doc=remote.get(id);
            if(!doc||doc.deleted||doc.revision!==entry.remoteRevision)report(entry.path,'Cloud version differs or was removed. Use linked review.');
            else if(seen.has(key)&&counts.get(key)===1&&!duplicates.has(key)){
              const issue=issues.find(i=>i.path===entry.path&&i.repair);
              if(issue)issue.cloud={id,revision:doc.revision,projectId:link.projectId};
            }
          }
        }catch(error){report('Cloud',error.message);}
      }
    }
    return {issues,documents,files};
  }
  async function preflight(handle){
    const {issues}=await scan(handle,{metadataOnly:true});
    const bad=issues.find(row=>row.message!=='Missing file'||row.path===manifest||row.path==='NewsDesk_Articles.json');
    if(bad)throw Error(bad.path+' - '+bad.message+'. Open My Library > Health Check.');
    if(issues.some(row=>row.path===naming)){
      const folder=adapter(handle);
      for(const file of ['Story_Naming.pending.json','Initial_Rendering/Backups/Story_Naming.previous.json','Initial_Rendering/Backups/Story_Naming.schema-v1.json']){
        try{await folder.getFileHandle(file);}
        catch(error){if(error.name==='NotFoundError')continue;throw error;}
        throw Error('Story_Naming.json missing. A recovery source exists. Open My Library > Health Check.');
      }
    }
  }
  function originalMetadata(path){return [manifest,drafts,edits,trash].includes(path);}
  function embeddedText(item){
    if(!item)return '';
    if(typeof item.lastAutosavedText==='string'&&item.lastAutosavedText.trim())return item.lastAutosavedText;
    const html=item.contentHTML||item.content_html||item.lastAutosavedHTML||item.content;
    if(typeof html!=='string'||!html.trim())return '';
    // Template contents stay inert, including any embedded URLs.
    const template=document.createElement('template');
    template.innerHTML=html;
    for(const node of template.content.querySelectorAll('script,style,iframe,object'))node.remove();
    for(const br of template.content.querySelectorAll('br'))br.replaceWith('\n');
    for(const block of template.content.querySelectorAll('p,div,li,h1,h2,h3,blockquote'))block.append('\n');
    return template.content.textContent.replace(/\n$/,'');
  }

  // Never edit a damaged project in place. Keep the sync history outside the working copy.
  async function recover(handle,parent,replacements=new Map()){
    if(await handle.resolve(parent)!==null)throw Error('Choose a destination outside the project.');
    await root.assertLibraryFolderClosed(handle);
    const original=await scan(handle);
    if(original.files||original.documents.some(doc=>doc.path.startsWith('LocalFileRefs/')))
      throw Error('This project references original files. Use Reconnect original file in the editor.');
    const allowed=new Set(original.issues.filter(row=>row.repair&&!row.path.startsWith('.')).map(row=>row.path));
    for(const [path,text] of replacements){
      if(!allowed.has(path))throw Error('The report changed. Check the project again.');
      if(/\.json$/i.test(path)){
        if(!valid(path,JSON.parse(text)))throw Error('Invalid replacement for '+path);
      }else{safeTextPath(path);if(!text.trim())throw Error('Empty replacement for '+path);}
    }
    const name='Recovery-'+root.crypto.randomUUID();
    try{await parent.getDirectoryHandle(name);throw Error('Destination exists.');}catch(error){if(error.name!=='NotFoundError')throw error;}
    const bundle=await parent.getDirectoryHandle(name,{create:true});
    const copy=await bundle.getDirectoryHandle('Local copy',{create:true});
    const archive=await bundle.getDirectoryHandle('Original metadata',{create:true});
    await root.copyLibraryProjectVerified(handle,copy,{archive});
    const dest=adapter(copy);
    const copied=await scan(copy);
    for(const [path,text] of replacements){
      if(!copied.issues.some(issue=>issue.path===path&&issue.repair))throw Error('File changed. Check the saved copy again.');
      let existing;
      try{existing=await dest.getFileHandle(path);}
      catch(error){if(error.name!=='NotFoundError')throw error;}
      if(existing){
        const file=await existing.getFile();
        const backup=await adapter(archive).getFileHandle(path,{create:true});
        await root.LmLocalFolderAdapter.writeHandleText(backup,file);
        const bytes=new Uint8Array(await file.arrayBuffer()),saved=new Uint8Array(await (await backup.getFile()).arrayBuffer());
        if(saved.length!==bytes.length||bytes.some((v,i)=>v!==saved[i]))throw Error('Backup verification failed.');
      }
      await dest.writeText(path,text,{verify:true});
    }
    if(original.issues.some(row=>transactions.includes(row.path))){
      await root.LmNamingFileSafety.recoverPromotion(copy);
    }
    return {copy,name,report:await scan(copy)};
  }
  function button(label,action){
    const el=document.createElement('button');el.type='button';el.textContent=label;el.className='story-library-action';el.onclick=action;return el;
  }
  async function open({handle,connection,id}={}){
    const panel=document.createElement('dialog');panel.className='project-gate-card project-health';
    panel.dataset.databaseUi='true';
    const title=document.createElement('h2');title.textContent='Project Health Check';
    const status=document.createElement('p'),list=document.createElement('div'),actions=document.createElement('div');
    status.setAttribute('role','status');list.className='health-list';actions.className='health-actions';
    const close=button('Close',()=>panel.close());
    panel.append(title,status,list,actions,close);document.body.append(panel);
    panel.addEventListener('close',()=>panel.remove(),{once:true});panel.showModal();
    const run=async action=>{
      if(panel.dataset.busy)return;
      panel.dataset.busy='true';actions.inert=list.inert=true;close.disabled=true;
      try{await action();}catch(error){status.textContent=error.name==='AbortError'?'Cancelled':error.message;}
      finally{delete panel.dataset.busy;actions.inert=list.inert=false;close.disabled=false;}
    };
    panel.oncancel=e=>{if(panel.dataset.busy)e.preventDefault();};
    const check=async()=>{
      actions.replaceChildren();list.replaceChildren();status.textContent='Checking project…';
      if(!handle){
        const cloud=await root.verifyLibraryCloudProject(connection,id);
        status.textContent='Verified '+cloud.documents.filter(d=>!d.deleted).length+' cloud documents.';
        actions.append(button('Save cloud copy',()=>run(async()=>{
          const parent=await root.showDirectoryPicker({mode:'readwrite'});
          const dir=await parent.getDirectoryHandle('Cloud recovery-'+root.crypto.randomUUID(),{create:true});
          const engine=root.LmFolderSync.create(dir,connection);
          try{
            await engine.restoreFromCloud(id,{independent:true,onProgress:message=>{status.textContent=message;}});
            const report=await scan(dir);
            status.textContent=dir.name+' · '+report.issues.length+' local issues. Check the copy before use.';
          }finally{await engine.close();}
        })));
        return;
      }
      if(!await root.verifyProjectPermission(handle,true))throw Error('Folder access required. Select the project folder again.');
      const result=await scan(handle,{connection,progress:(done,total)=>{status.textContent='Checking '+done+' / '+total;}});
      const replacements=new Map();
      status.textContent=handle.name+' · '+result.documents.length+' documents · '+result.issues.length+' issues';
      for(const issue of result.issues){
        const row=document.createElement('div');row.textContent=issue.path+' — '+issue.message;list.append(row);
        if(!issue.repair||issue.path.startsWith('.'))continue;
        const choose=button('Choose backup',()=>run(async()=>{
          const [selected]=await root.showOpenFilePicker();
          const file=await selected.getFile();
          const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
          if(/\.json$/i.test(issue.path)&&!valid(issue.path,JSON.parse(text)))throw Error('Invalid backup for '+issue.path);
          replacements.set(issue.path,text);choose.textContent='Selected · '+file.name;
        }));
        row.append(choose);
        const matches=result.documents.filter(doc=>doc.path===issue.path);
        const embedded=matches.length===1?embeddedText(matches[0].item):'';
        function offer(label,get){
          const use=button(label,()=>run(async()=>{
            const value=await get();
            if(!value.trim())throw Error('The backup is empty.');
            if(root.confirm('Use '+label+' for '+issue.path+' in the new copy?\n'+value.length+' characters\n'+value.slice(0,200))){
              replacements.set(issue.path,value);choose.textContent='Selected · '+label;
            }
          }));
          row.append(use);
        }
        if(embedded.trim())offer('Saved text',async()=>embedded);
        if(issue.previous)offer('Previous metadata',async()=>issue.previous);
        if(issue.path===naming){
          for(const suffix of ['pending','previous','schema-v1']){
            const path=suffix==='pending'?'Story_Naming.pending.json':'Initial_Rendering/Backups/Story_Naming.'+suffix+'.json';
            try{
              const backup=await adapter(handle).readText(path);
              if(valid(naming,JSON.parse(backup)))offer('Naming '+suffix,async()=>backup);
            }catch{/* Only validated backups are offered. */}
          }
        }
        if(issue.cloud)offer('Cloud revision '+issue.cloud.revision,async()=>{
          const {id,revision,projectId}=issue.cloud;
          const info=await connection.adapter.manifest(projectId);
          const doc=info.documents.find(item=>item.id===id);
          if(info.project.id!==projectId||!doc||doc.deleted||doc.revision!==revision)throw Error('Cloud changed. Run the check again.');
          const body=await connection.adapter.readDocument(id,{revision,scan:true});
          if(body.documentId!==id||body.revision!==revision||!Array.isArray(body.paragraphs)||body.paragraphs.some(p=>typeof p.text!=='string'))throw Error('Cloud document verification failed.');
          return root.LmParagraphModel.toText(body.paragraphs);
        });
      }
      if(result.files||result.documents.some(doc=>doc.path.startsWith('LocalFileRefs/'))){
        actions.append(button('Check again',()=>run(check)));
        return;
      }
      actions.append(button('Create recovery copy',()=>run(async()=>{
        const parent=await root.showDirectoryPicker({mode:'readwrite'});
        if(!root.confirm('Create an independent local copy with '+replacements.size+' replacements? The original and cloud project stay unchanged. External files remain references.'))return;
        status.textContent='Copying and verifying files…';
        const saved=await recover(handle,parent,replacements);
        status.textContent='Saved '+saved.name+'/Local copy · '+saved.report.issues.length+' remaining issues.';
        actions.replaceChildren(button('Check saved copy',()=>run(async()=>{handle=saved.copy;connection=null;await check();})));
        list.replaceChildren();
      })));
    };
    panel.prepend(button('Check folder',()=>run(async()=>{handle=await root.showDirectoryPicker({mode:'readwrite'});await check();})));
    if(handle||id)await run(check);
    else status.textContent='Select a project folder, even if it is missing from My Library.';
  }
  function attach(row,options){
    if(!row||!options.handle&&!options.id)return;
    const control=button('Health',e=>{e.stopPropagation();void open(options);});
    control.className='story-library-row-action health-check';control.title='Project Health Check';
    (row.querySelector('.story-library-row-actions')||row).append(control);
  }
  function header(panel,picker){
    const head=panel.querySelector('.my-folder-library-header');
    if(!head)return;
    let check=head.querySelector('.health-folder');
    if(!check){
      check=button('Health Check',()=>open({connection:root.LmDatabasePanel?.homeConnection?.()}));
      check.className='health-folder';head.querySelector('form')?.before(check);
    }
    check.hidden=picker;
  }
  root.LmProjectHealth=Object.freeze({scan,recover,open,attach,header,valid,embeddedText,protect,preflight,preserveInterrupted});
})(window);
