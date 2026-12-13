'use strict';

(function linkedReview(root){
  const baselinePath='.lekhak-sync/review-baseline.json';
  const pendingPath='.lekhak-sync/review-pending.json';
  const linkPath='.lekhak-sync/folder-link.json';
  const clone=value=>structuredClone(value);
  const model=()=>root.LmLinkedReviewModel;
  const gates=new WeakMap();
  const offline=new WeakSet();
  const backgroundCaches=new WeakMap();
  let activeLease=null;
  const paths={naming:'Story_Naming.json',facts:'Story_Facts.json',dictionary:'Story_Word_Editing.json',editor:'Project_Editor_Settings.json',news:'NewsDesk_Articles.json'};
  const extraPath='Project_Extra_Metadata.json';
  function isExtra(row){return !['naming-category','naming-entry','fact','dictionary-rule','news-article'].includes(row.kind)&&
    !(row.kind==='project-settings'&&['naming-state','dictionary-state','editor-advanced','news-state'].includes(row.payload.id));}
  const category=kind=>['naming-category','naming-entry','fact'].includes(kind)?'naming':'settings';
  const pretty=value=>String(value).replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]/g,' ');
  const jsonPreferences=new Set(['lm_editor_advanced_settings_v1','lm_editor_quick_settings_pins_v1','lm_advanced_import_promote_settings_v1',
    'lm_rendering_snapshot_scope_v1','lm_editor_statuses_visible','lm_tool_dock_position','lm_floating_panel_positions']);
  async function optional(folder,path,fallback){try{return await folder.readJson(path);}catch(error){if(error.name==='NotFoundError')return fallback;throw error;}}
  async function uuid(value){
    const bytes=new Uint8Array(await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
    bytes[6]=(bytes[6]&15)|128;bytes[8]=(bytes[8]&63)|128;
    const hex=[...bytes.slice(0,16)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
    return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
  }
  function record(entities,key,type,group,title,value,extra={}){
    const label=String(title||type).replace(/\s+/g,' ');
    entities[key]={type,category:group,title:label.length>160?label.slice(0,157)+'…':label,value,...extra};
  }
  function normalizeSettings(settings={}){
    const result=clone(settings);delete result.documentOrder;delete result.folderMetadata;
    if(result.documentSettings)result.documentSettings=normalizeSettings(result.documentSettings);
    const target=result.documentSettings||result;
    target.formatting={...Object.fromEntries(['fontSize','fontFamily','alignment','lineHeight','paragraphGap','paragraphMargin'].map(key=>[key,null])),...target.formatting};
    target.editorSettings=target.editorSettings||{};target.notes=target.notes||[];
    return result;
  }
  function metadataEntities(entities,rows){
    for(const row of rows){
      if(row.deleted)continue;
      const payload=clone(row.payload),legacy=String(payload.id??row.id),key=JSON.stringify(['metadata',row.kind,legacy]);
      if(row.kind==='project-settings'){
        if(legacy==='naming-state'&&payload.schemaVersion===undefined)payload.schemaVersion=2;
        if(legacy==='editor-advanced')for(const [key,value]of Object.entries(payload.preferences?.values||{})){
          if(jsonPreferences.has(key)&&typeof value==='string'&&/^[\[{]/.test(value.trim()))try{payload.preferences.values[key]=JSON.parse(value);}catch{}
        }
        for(const leaf of model().flatten(Object.fromEntries(Object.entries(payload).filter(([key])=>key!=='id')))){
          record(entities,key+':'+JSON.stringify(leaf.path),'setting',legacy==='naming-state'?'naming':category(row.kind),pretty(legacy)+' / '+leaf.path.map(pretty).join(' / '),leaf.value,
            {kind:row.kind,legacy,path:leaf.path});
        }
      }else record(entities,key,'metadata',category(row.kind),payload.name||payload.title||payload.description||legacy,payload,{kind:row.kind,legacy});
    }
  }
  function metadataRows(entities){
    const rows=new Map();
    for(const entity of Object.values(entities)){
      if(!['setting','metadata'].includes(entity.type))continue;
      const key=JSON.stringify([entity.kind,entity.legacy]);
      if(entity.type==='metadata')rows.set(key,{kind:entity.kind,payload:clone(entity.value)});
      else{
        if(!rows.has(key))rows.set(key,{kind:entity.kind,payload:{id:entity.legacy}});
        model().setPath(rows.get(key).payload,entity.path,entity.value);
      }
    }
    const result=[...rows.values()];
    for(const row of result)if(row.kind==='project-settings'&&row.payload.id==='editor-advanced'){
      for(const [key,value]of Object.entries(row.payload.preferences?.values||{}))if(jsonPreferences.has(key)&&value&&typeof value==='object')row.payload.preferences.values[key]=JSON.stringify(value);
    }
    return result;
  }
  async function capture(context,{remote=true,baseline,textCache,verifyText=true,onProgress=()=>{}}={}){
    const {folder,connection}=context;
    const link=clone(await context.readLink());
    if(!link||link.initializing)throw new Error('Finish linking this project before reviewing changes.');
    const local=await context.inventory({textCache,verifyText,onProgress:message=>onProgress(message)});
    const cloud=remote?await connection.adapter.manifest(link.projectId):null;
    if(cloud&&(cloud.project?.id!==link.projectId||!Array.isArray(cloud.documents)||
      cloud.documents.some(d=>!d.id||d.project_id&&d.project_id!==link.projectId)||
      new Set(cloud.documents.map(d=>d.id)).size!==cloud.documents.length))
      throw Error('Cloud project or document identity mismatch. Open My Library > Health Check.');
    const entities={},cloudEntities={},localDocuments=new Map(),bodies=new Map();
    const remoteDocuments=new Map((cloud?.documents||[]).map(item=>[item.id,item]));
    const parts=[],partIds=new Set(),localPartTitles=new Set((local.manifest.parts||[]).map(part=>part.title));
    for(const [index,part]of (local.manifest.parts||[]).entries()){
      const mapped=link.parts?.find(item=>item.title===part.title&&!partIds.has(item.id))||
        (link.parts?.[index]&&!partIds.has(link.parts[index].id)&&!localPartTitles.has(link.parts[index].title)?link.parts[index]:null);
      const id=mapped?.id||await uuid(link.projectId+':part:'+index+':'+part.title);
      partIds.add(id);
      parts.push(id);record(entities,'part:'+id,'part','documents',part.title,{title:part.title,synopsis:part.synopsis||'',orderKey:(index+1)*1024},{id});
    }
    const info=value=>({title:value.title||'',type:value.type||'novel',language:value.language||'en',author:value.author||value.metadata?.author||'',synopsis:value.synopsis||value.metadata?.synopsis||''});
    record(entities,'project','project','documents','Project information',info(local.manifest));
    if(cloud){
      record(cloudEntities,'project','project','documents','Project information',info(cloud.project));
      for(const [index,part]of cloud.parts.filter(item=>!item.deleted).entries())record(cloudEntities,'part:'+part.id,'part','documents',part.title,{title:part.title,synopsis:part.synopsis||'',orderKey:(index+1)*1024},{id:part.id});
    }
    const used=new Set(),kindCounts=new Map(),byPath=new Map(),byLegacy=new Map(),localIds=new Map();
    for(const row of local.documents)if(row.legacyId)localIds.set(row.legacyId,(localIds.get(row.legacyId)||0)+1);
    for(const [id,row] of Object.entries(link.documents||{})){
      if(!row.path||byPath.has(row.path))throw Error('Duplicate linked document identity: '+row.path);
      byPath.set(row.path,id);
      if(row.legacyId){
        if(!byLegacy.has(row.legacyId))byLegacy.set(row.legacyId,[]);
        byLegacy.get(row.legacyId).push(id);
      }
    }
    for(const [index,document]of local.documents.entries()){
      const pathId=byPath.get(document.path);
      const legacyIds=localIds.get(document.legacyId)===1?byLegacy.get(document.legacyId)||[]:[];
      if(legacyIds.length>1||pathId&&legacyIds.length&&!legacyIds.includes(pathId))
        throw new Error('Duplicate linked document identity: '+document.title+' ('+document.path+'). Check the link before syncing.');
      const id=pathId||legacyIds[0]||await uuid(link.projectId+':document:'+document.legacyId+':'+document.path);
      if(used.has(id))throw new Error('Duplicate linked document identity: '+document.title);used.add(id);
      localDocuments.set(id,document);
      link.documents[id]={...link.documents[id],path:document.path,legacyId:document.legacyId,kind:document.kind};
      const settings=normalizeSettings(document.settings);
      const rank=(kindCounts.get(document.kind)||0)+1;kindCounts.set(document.kind,rank);
      record(entities,'document:'+id,'document','documents',document.title,{kind:document.kind,title:document.title,text:document.text,settings,
        partId:document.kind==='chapter'&&document.part!==null?parts[document.part]:null,orderKey:rank*1024},{id});
    }
    for(const [id,document]of localDocuments)if(document.kind==='recovery'){
      const chapters=[...localDocuments.entries()].filter(([,item])=>item.kind==='chapter');
      const source=chapters.find(([,item])=>item.path===document.original.chapterKey)||chapters[Number(document.original.chapterIndex)];
      if(!source)throw new Error('Recovery source chapter is missing: '+document.title);
      const bytes=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([source[1].title,source[1].text])));
      const hash=[...new Uint8Array(bytes)].map(value=>value.toString(16).padStart(2,'0')).join('');
      entities['document:'+id].value.settings={sourceDocumentId:source[0],sourceBaseHash:document.original.sourceBaseHash||hash,documentSettings:entities['document:'+id].value.settings};
    }
    const defaults={naming:local.manifest.namingData||{},facts:{facts:local.manifest.facts||local.manifest.storyFacts||[]},dictionary:{version:1,rules:[]},
      editor:{globalTextFormatting:local.manifest.globalTextFormatting||{},autoScroll:local.manifest.autoScroll||{},smartPaste:local.manifest.smartPaste||{}},news:{articles:[]}};
    const groups=local.manifest.type==='news'?['news']:['naming','facts','dictionary','editor'];
    const files={};
    for(const group of groups){
      const data=await optional(folder,paths[group],defaults[group]);files[paths[group]]=data;
      const rows=context.metadataGroup(group,data,link);
      if(group==='naming'){
        const settings=rows.find(row=>row.kind==='project-settings'&&row.payload.id==='naming-state');
        if(settings){settings.payload.categoryIds=rows.filter(row=>row.kind==='naming-category').map(row=>row.payload.id);settings.payload.entryIds=rows.filter(row=>row.kind==='naming-entry').map(row=>row.payload.id);}
      }
      metadataEntities(entities,rows);
    }
    files[extraPath]=await optional(folder,extraPath,{records:[]});
    metadataEntities(entities,(files[extraPath].records||[]).filter(isExtra));
    if(cloud){
      const documents=cloud.documents.filter(item=>!item.deleted&&['chapter','draft','trash','recovery'].includes(item.kind));
      const partIndexes=new Map(cloud.parts.filter(item=>!item.deleted).map((part,index)=>[part.id,index]));
      documents.sort((a,b)=>{
        if(a.kind!==b.kind)return a.kind.localeCompare(b.kind);
        const part=a.kind==='chapter'?(partIndexes.get(a.part_id)??partIndexes.size)-(partIndexes.get(b.part_id)??partIndexes.size):0;
        return part||(a.settings?.documentOrder||0)-(b.settings?.documentOrder||0)||a.id.localeCompare(b.id);
      });
      const ranks=new Map();
      let completed=0,next=0;
      const reads=await Promise.allSettled(Array.from({length:Math.min(4,documents.length)},async()=>{
        while(next<documents.length){
          const document=documents[next++],cached=baseline?.cache?.[document.id];
          const body=cached?.revision===document.revision?clone(cached.body):await connection.adapter.readDocument(document.id,{revision:document.revision,scan:true});
          if(body.revision!==document.revision)throw new Error('Cloud document changed during comparison. Reopen the project and try again.');
          bodies.set(document.id,body);
          onProgress(`Checking cloud documents ${++completed} / ${documents.length}`);
        }
      }));
      const failure=reads.find(result=>result.status==='rejected');
      if(failure)throw failure.reason;
      for(const document of documents){
        const body=bodies.get(document.id);
        const rank=(ranks.get(document.kind)||0)+1;ranks.set(document.kind,rank);
        record(cloudEntities,'document:'+document.id,'document','documents',document.title,{kind:document.kind,title:document.title,
          text:root.LmParagraphModel.toText(body.paragraphs),settings:normalizeSettings(document.settings),partId:document.part_id||null,orderKey:rank*1024},{id:document.id});
      }
      metadataEntities(cloudEntities,cloud.metadata);
    }
    // Inventory hashes include text and document settings. Hash the small digest
    // here instead of serializing every chapter body a second time.
    const fingerprint=await context.digest({manifest:local.manifest,documents:local.documents.map(item=>[item.path,item.original,item.hash||item.text]),files,link:await context.readLink()});
    return {entities,cloudEntities,link,local,cloud,localDocuments,remoteDocuments,bodies,files,fingerprint,textCache};
  }
  function validate(target,{clearLinks=false}={}){
    const documents=new Map(Object.values(target).filter(row=>row.type==='document').map(row=>[row.id,row]));
    const parts=new Set(Object.values(target).filter(row=>row.type==='part').map(row=>row.id));
    const titles=new Set();
    if(target.project?.value.type!=='news'&&![...documents.values()].some(row=>['chapter','draft'].includes(row.value.kind)))throw new Error('Keep at least one chapter or draft.');
    for(const row of documents.values()){
      const value=row.value;
      if(value.partId&&!parts.has(value.partId))throw new Error('A retained chapter uses a removed part: '+row.title);
      if(value.kind==='chapter'){
        const key=value.title.trim().toLowerCase();if(titles.has(key))throw new Error('Chapter titles must be unique: '+value.title);titles.add(key);
      }
      if(value.kind==='recovery'&&!documents.has(value.settings.sourceDocumentId))throw new Error('Keep the source chapter or remove its temporary edit: '+row.title);
    }
    const orderedParts=Object.values(target).filter(row=>row.type==='part').sort((a,b)=>a.value.orderKey-b.value.orderKey||a.id.localeCompare(b.id));
    const partIndexes=new Map(orderedParts.map((row,index)=>{row.value.orderKey=(index+1)*1024;return [row.id,index];}));
    for(const kind of ['chapter','draft','trash','recovery']){
      [...documents.values()].filter(row=>row.value.kind===kind).sort((a,b)=>{
        const part=kind==='chapter'?(partIndexes.get(a.value.partId)??partIndexes.size)-(partIndexes.get(b.value.partId)??partIndexes.size):0;
        return part||a.value.orderKey-b.value.orderKey||a.id.localeCompare(b.id);
      }).forEach((row,index)=>{row.value.orderKey=(index+1)*1024;});
    }
    const rows=metadataRows(target),categories=new Set(rows.filter(row=>row.kind==='naming-category').map(row=>String(row.payload.id)));
    const activeDocuments=[...documents.values()].filter(row=>['chapter','draft'].includes(row.value.kind)).sort((a,b)=>a.value.orderKey-b.value.orderKey||a.id.localeCompare(b.id));
    for(const row of rows.filter(row=>row.kind==='naming-entry')){
      if(row.payload.categoryId!=null&&!categories.has(String(row.payload.categoryId)))throw new Error('Keep the category used by name: '+(row.payload.name||row.payload.id));
      const source=row.payload.source,document=source&&documents.get(String(source.documentId));
      if(source?.documentId&&(!document||!['chapter','draft'].includes(document.value.kind))){
        if(!clearLinks)throw new Error('A name points to a removed document. Enable “Clear links to removed documents” or keep the document.');
        row.payload.source=null;
        const key=JSON.stringify(['metadata',row.kind,String(row.payload.id)]);target[key].value=row.payload;
      }else if(source?.documentId&&document){
        const index=activeDocuments.filter(row=>row.value.kind===document.value.kind).findIndex(row=>row.id===document.id);
        row.payload.source={...source,documentType:document.value.kind,documentTitle:document.value.title,documentKey:'database/'+document.id,documentIndex:index,documentNo:index+1};
        target[JSON.stringify(['metadata',row.kind,String(row.payload.id)])].value=row.payload;
      }
    }
    return target;
  }
  async function prepare(context,state,target){
    const {folder,connection}=context,{link,cloud}=state;
    const operations=[],writes={};
    const parts=Object.values(target).filter(row=>row.type==='part').sort((a,b)=>a.value.orderKey-b.value.orderKey||a.id.localeCompare(b.id));
    const documents=Object.values(target).filter(row=>row.type==='document').sort((a,b)=>a.value.orderKey-b.value.orderKey||a.id.localeCompare(b.id));
    const nextLink=clone(link);nextLink.parts=parts.map(row=>({id:row.id,title:row.value.title,synopsis:row.value.synopsis}));nextLink.documents={};
    const oldParts=Object.values(state.cloudEntities).filter(row=>row.type==='part').sort((a,b)=>a.value.orderKey-b.value.orderKey||a.id.localeCompare(b.id));
    const partsReordered=!model().equal(parts.map(row=>row.id),oldParts.map(row=>row.id));
    const reorderKinds=new Set();
    for(const kind of ['chapter','draft','trash','recovery']){
      const old=Object.values(state.cloudEntities).filter(row=>row.type==='document'&&row.value.kind===kind).sort((a,b)=>a.value.orderKey-b.value.orderKey||a.id.localeCompare(b.id));
      if(!model().equal(old.map(row=>row.id),documents.filter(row=>row.value.kind===kind).map(row=>row.id)))reorderKinds.add(kind);
    }
    for(const row of parts){
      const old=cloud.parts.find(item=>item.id===row.id);
      if(partsReordered||!model().equal(state.cloudEntities['part:'+row.id]?.value,row.value))operations.push({type:'part.put',id:row.id,baseRevision:old?.revision||0,...row.value,orderKey:partsReordered?row.value.orderKey:Number(old?.order_key||row.value.orderKey),deleted:false});
    }
    for(const old of cloud.parts.filter(row=>!row.deleted&&!parts.some(item=>item.id===row.id)))operations.push({type:'part.put',id:old.id,title:old.title,synopsis:old.synopsis||'',orderKey:Number(old.order_key),baseRevision:old.revision,deleted:true});
    for(const row of documents){
      const old=state.remoteDocuments.get(row.id),value=row.value,local=state.localDocuments.get(row.id);
      if(old?.deleted&&!state.bodies.has(row.id))state.bodies.set(row.id,await connection.adapter.readDocument(row.id,{revision:old.revision,scan:true,includeDeleted:true}));
      const basePath=local?.kind===value.kind?local.path:(value.kind==='chapter'?'Main Story/':value.kind==='trash'?'Trash/':value.kind==='recovery'?'Edited_Chapter/':'Drafts/')+'Sync-'+row.id+'.txt';
      nextLink.documents[row.id]={path:basePath,legacyId:local?.legacyId||row.id,kind:value.kind};
      writes[basePath]=value.text;
      if(reorderKinds.has(value.kind)||!model().equal(state.cloudEntities['document:'+row.id]?.value,value)){
        const localValue={...value,settings:{...value.settings,folderMetadata:local?.settings?.folderMetadata||old?.settings?.folderMetadata||{}}};
        const order=reorderKinds.has(value.kind)?value.orderKey:(old?.settings?.documentOrder??value.orderKey);
        const ops=context.uploadOperations(row.id,localValue,old,old?state.bodies.get(row.id):null,order,value.partId);
        const patch=ops.at(-1);patch.partId=value.partId;patch.deleted=false;
        patch.settings.documentOrder=order;
        operations.push(...ops);
      }
    }
    for(const old of cloud.documents.filter(row=>!row.deleted&&['chapter','draft','trash','recovery'].includes(row.kind)&&!nextLink.documents[row.id])){
      operations.push({type:'document.patch',id:old.id,baseRevision:old.revision,deleted:true,upserts:[],deletedIds:[]});
    }
    const metadata=metadataRows(target),oldRows=cloud.metadata;
    const rowKey=row=>JSON.stringify([row.kind,String(row.payload.id??row.id)]);
    const desired=new Map(metadata.map(row=>[rowKey(row),row]));
    for(const row of metadata){
      const old=oldRows.find(item=>rowKey(item)===rowKey(row));
      if(old&&!old.deleted&&model().equal(old.payload,row.payload))continue;
      const id=old?.id||await uuid(JSON.stringify([link.projectId,row.kind,String(row.payload.id)]));
      operations.push({type:'metadata.put',id,kind:row.kind,payload:row.payload,baseRevision:old?.revision||0,deleted:false});
    }
    const managedKinds=new Set(['naming-category','naming-entry','fact','dictionary-rule','project-settings','news-article','note']);
    for(const old of oldRows.filter(row=>!row.deleted&&managedKinds.has(row.kind)&&!desired.has(rowKey(row))))operations.push({type:'metadata.put',id:old.id,kind:old.kind,payload:old.payload,baseRevision:old.revision,deleted:true});
    const info=target.project.value;
    // A project-wide revision guard joins the same atomic commit as all records.
    if(operations.length||!model().equal(info,state.cloudEntities.project.value))operations.unshift({type:'project.update',baseRevision:cloud.project.revision,title:info.title,projectType:info.type,language:info.language,author:info.author,synopsis:info.synopsis});
    const manifest={...clone(state.local.manifest),...info,chapters:[],parts:parts.map(row=>({title:row.value.title,synopsis:row.value.synopsis,chapters:[]}))};
    const draftRows=[],trashRows=[],recoveryRows=[],chapters=documents.filter(row=>row.value.kind==='chapter');
    for(const row of documents){
      const value=row.value,local=state.localDocuments.get(row.id),entry=nextLink.documents[row.id];
      const old=state.remoteDocuments.get(row.id),settings=value.settings.documentSettings||value.settings;
      const item={...clone(local?.original||old?.settings?.folderMetadata||{}),id:entry.legacyId,title:value.title,contentPath:entry.path,
        notes:settings.notes||[],...settings.formatting,editorSettings:settings.editorSettings||{}};
      if(!local||local.text!==value.text){delete item.richContentHTML;delete item.contentHTML;delete item.content;}
      if(value.kind==='chapter'){
        const index=chapters.indexOf(row);entry.chapterIndex=index;
        const partIndex=parts.findIndex(part=>part.id===value.partId);
        (partIndex<0?manifest.chapters:manifest.parts[partIndex].chapters).push(item);
      }else if(value.kind==='draft')draftRows.push(item);
      else if(value.kind==='trash')trashRows.push({...item,deletedAt:value.settings.deletedAt||item.deletedAt});
      else if(value.kind==='recovery'){
        const source=nextLink.documents[value.settings.sourceDocumentId];
        recoveryRows.push({...item,chapterKey:source.path,chapterIndex:chapters.findIndex(row=>row.id===value.settings.sourceDocumentId),sourceBaseHash:value.settings.sourceBaseHash,lastAutosavedText:value.text});
      }
    }
    const settings=metadata.find(row=>row.kind==='project-settings'&&row.payload.id==='editor-advanced')?.payload;
    for(const key of ['globalTextFormatting','autoScroll','smartPaste'])if(settings?.[key])manifest[key]=settings[key];
    writes['Story_Drafts.json']=JSON.stringify({drafts:draftRows});writes['Trash/Trash_Drafts.json']=JSON.stringify({drafts:trashRows});writes['Temp_Chapter_Draft.json']=JSON.stringify({drafts:recoveryRows});
    const groups=info.type==='news'?['news']:['naming','facts','dictionary','editor'];
    for(const group of groups){
      const kinds=group==='naming'?['naming-category','naming-entry']:group==='facts'?['fact']:group==='dictionary'?['dictionary-rule']:group==='news'?['news-article']:[];
      const settingsId={naming:'naming-state',dictionary:'dictionary-state',editor:'editor-advanced',news:'news-state'}[group];
      const rows=metadata.filter(row=>kinds.includes(row.kind)||row.kind==='project-settings'&&row.payload.id===settingsId);
      writes[paths[group]]=JSON.stringify(context.folderMetadata(group,rows,nextLink));
    }
    writes[extraPath]=JSON.stringify({records:metadata.filter(isExtra)});
    writes['Chapters_info.json']=JSON.stringify(manifest);
    // Legacy hashes are deliberately invalidated; this version owns reconciliation.
    writes[linkPath]=JSON.stringify(nextLink);
    const before={},observed={};
    for(const path of Object.keys(writes)){
      try{before[path]=await folder.readText(path);}catch(error){if(error.name!=='NotFoundError')throw error;before[path]=null;}
      observed[path]={before:await context.digest(before[path]),after:await context.digest(writes[path])};
      if(before[path]===writes[path]){delete writes[path];delete before[path];}
    }
    const operationId=root.crypto.randomUUID();
    const cache={};
    for(const row of documents){
      const body=clone(state.bodies.get(row.id)||{documentId:row.id,revision:0,paragraphs:[]});
      const patch=operations.find(op=>op.type==='document.patch'&&op.id===row.id);
      if(patch){
        const paragraphs=new Map(body.paragraphs.map(item=>[item.id,item]));
        for(const id of patch.deletedIds)paragraphs.delete(id);
        for(const item of patch.upserts)paragraphs.set(item.id,item);
        body.paragraphs=[...paragraphs.values()].sort((a,b)=>Number(a.orderKey)-Number(b.orderKey));
      }
      cache[row.id]={revision:patch?null:state.remoteDocuments.get(row.id)?.revision,body};
    }
    return {version:1,projectId:link.projectId,operationId,batch:operations.length?{protocolVersion:1,operationId,operations}:null,
      expectedRevision:cloud.project.revision,before,writes,target,cache,observed,phase:'prepared',createdAt:new Date().toISOString()};
  }
  async function verifyObserved(context,journal,{finished=false}={}){
    const entries=Object.entries(journal.observed||{});
    let next=0,valid=true;
    // Independent read-only checks can overlap. Drain all workers before any writes.
    const results=await Promise.allSettled(Array.from({length:Math.min(8,entries.length)},async()=>{
      while(next<entries.length){
        const [path,hashes]=entries[next++];
        let value=null;try{value=await context.folder.readText(path);}catch(error){if(error.name!=='NotFoundError')throw error;}
        const hash=await context.digest(value);
        const expected=journal.writes[path]!==undefined?hashes.after:hashes.before;
        if(finished?hash!==expected:hash!==hashes.before&&hash!==hashes.after)valid=false;
      }
    }));
    const failure=results.find(result=>result.status==='rejected');
    if(failure)throw failure.reason;
    return valid;
  }
  async function finish(context,journal){
    const {folder}=context;
    if(!await verifyObserved(context,journal))throw new Error('New local edits arrived during synchronization. Reopen the project to review both versions.');
    for(const [path,value]of Object.entries(journal.writes)){
      let current=null;try{current=await folder.readText(path);}catch(error){if(error.name!=='NotFoundError')throw error;}
      if(current!==value&&current!==journal.before[path])throw new Error('An interrupted sync found a newer local edit in '+path+'. Its backup and review record are preserved.');
      if(current!==value)await folder.writeText(path,value,{verify:true});
    }
    const local=await capture(context,{remote:false});
    if(!await verifyObserved(context,journal,{finished:true}))throw new Error('New local edits arrived during synchronization. Reopen the project to review both versions.');
    const revision=journal.receipt?.revision??journal.expectedRevision;
    for(const item of Object.values(journal.cache||{}))if(item.revision===null){item.revision=revision;item.body.revision=revision;}
    await folder.writeJson(baselinePath,{version:1,local:journal.baselineLocal||local.entities,cloud:journal.target,cache:journal.cache||{},remoteRevision:revision,
      localFingerprint:local.fingerprint,syncedAt:new Date().toISOString()});
    journal.phase='complete';
    await folder.writeJson(pendingPath,{version:1,phase:'complete',projectId:journal.projectId,operationId:journal.operationId});
    // Prune only our UUID-named archives after the transaction has finished.
    if(folder.getDirectoryHandle)try{
      const dir=await folder.getDirectoryHandle('.lekhak-sync/review-backups');
      const archives=[];
      for await(const [name,entry] of dir.entries()){
        if(entry.kind==='file' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.json$/i.test(name)){
          archives.push({name,time:(await entry.getFile()).lastModified});
        }
      }
      archives.sort((a,b)=>b.time-a.time);
      for(const item of archives.slice(10))if(item.time<Date.now()-30*86400000 && item.name!==journal.operationId+'.json')await dir.removeEntry(item.name);
    }catch(error){if(error.name!=='NotFoundError')console.warn('Review backup cleanup deferred',error);}
  }
  async function recover(context){
    const journal=await optional(context.folder,pendingPath,null);
    if(!journal||['complete','aborted'].includes(journal.phase))return;
    if(journal.version!==1||(await context.readLink())?.projectId!==journal.projectId)throw new Error('The saved sync recovery belongs to another project.');
    let diverged=false;
    for(const [path,value]of Object.entries(journal.writes)){
      let current=null;try{current=await context.folder.readText(path);}catch(error){if(error.name!=='NotFoundError')throw error;}
      if(current!==value&&current!==journal.before[path]){diverged=true;break;}
    }
    if(diverged||!await verifyObserved(context,journal)){journal.phase='aborted';await context.folder.writeJson(pendingPath,journal);return {stale:true};}
    if(journal.batch){
      let receipt;
      try{receipt=await context.connection.adapter.receipt(journal.projectId,journal.operationId);}
      catch(error){if(error.status!==404)throw error;}
      if(!receipt){
        const current=await context.connection.adapter.manifest(journal.projectId);
        if(current.project.revision!==journal.expectedRevision){journal.phase='aborted';await context.folder.writeJson(pendingPath,journal);return {stale:true};}
        receipt=await context.connection.adapter.apply(journal.projectId,journal.batch);
      }
      journal.receipt=receipt;
    }
    await finish(context,journal);
  }
  async function apply(context,state,review,answer){
    const target=validate(model().resolve(state.entities,state.cloudEntities,review,answer.choices),answer);
    const current=await capture(context,{baseline:state.baseline,textCache:state.textCache});
    if(current.fingerprint!==state.fingerprint||current.cloud.project.revision!==state.cloud.project.revision)throw new Error('Local or cloud data changed during review. Close this panel and review the latest changes.');
    const journal=await prepare(context,state,target);
    if(journal.batch){
      if(journal.batch.operations.length>10000)throw new Error('This selection exceeds the 10,000-operation transaction limit. Keep more cloud versions to reduce the upload.');
      if(new TextEncoder().encode(JSON.stringify(journal.batch)).length>67108864)throw new Error('This selection exceeds the 64 MiB transaction limit. Reduce the selected local changes.');
      if(journal.batch.operations.some(op=>(op.upserts?.length||0)+(op.deletedIds?.length||0)>100000))throw new Error('One document exceeds the paragraph transaction limit. Split it before synchronizing.');
    }
    if(answer.pushOnly){
      for(const path of Object.keys(journal.writes))if(!path.startsWith('.lekhak-sync/')){delete journal.writes[path];delete journal.before[path];}
      journal.baselineLocal=state.entities;
    }
    const checked=await capture(context,{baseline:state.baseline,textCache:state.textCache});
    if(checked.fingerprint!==state.fingerprint||checked.cloud.project.revision!==state.cloud.project.revision)throw new Error('Data changed while preparing the review. Review the latest changes before applying.');
    await root.LmDatabasePanel?.assertProjectFolderLinked?.(context.connection,state.link.projectId);
    const archive='.lekhak-sync/review-backups/'+journal.operationId+'.json';
    const cloudBackup=Object.fromEntries(Object.entries(state.cloudEntities).filter(([key,value])=>!model().equal(value?.value,target[key]?.value)));
    await context.folder.writeJson(archive,{version:1,createdAt:journal.createdAt,files:journal.before,cloud:cloudBackup});
    await context.folder.writeJson(pendingPath,journal);
    try{
      if(journal.batch)journal.receipt=await context.connection.adapter.apply(state.link.projectId,journal.batch);
      journal.phase='cloud-committed';await context.folder.writeJson(pendingPath,journal);
      await finish(context,journal);
    }catch(error){
      if(journal.phase==='prepared'&&[400,401,403,409,413,423,429].includes(error.status)){
        journal.phase='aborted';await context.folder.writeJson(pendingPath,journal);error.reviewPending=false;
      }else error.reviewPending=true;
      throw error;
    }
    return {projectId:state.link.projectId,pushed:journal.batch?1:0,pulled:review.rows.filter(row=>row.cloudChanged).length,deferred:0,conflicts:[]};
  }
  async function legacyBaseline(context,state){
    const result={version:0,local:{},cloud:{}};
    const remember=(side,key,unchanged)=>{if(unchanged&&state[side==='local'?'entities':'cloudEntities'][key])result[side][key]=clone(state[side==='local'?'entities':'cloudEntities'][key]);};
    for(const key of new Set([...Object.keys(state.entities),...Object.keys(state.cloudEntities)])){
      const l=state.entities[key],c=state.cloudEntities[key];
      if(model().equal(l?.value,c?.value)){remember('local',key,true);remember('cloud',key,true);}
    }
    for(const [id,local]of state.localDocuments){
      const entry=state.link.documents[id],key='document:'+id;
      if(!entry?.baseline)continue;
      const oldTextHash=await context.digest([local.kind,local.title,local.text]);
      const hash=await context.documentHash(local.kind,local.title,local.text,state.entities[key].value.settings);
      remember('local',key,entry.baseline===local.hash||entry.baseline===oldTextHash||entry.baseline===hash);
      remember('cloud',key,state.remoteDocuments.get(id)?.revision===entry.remoteRevision);
    }
    for(const [group,file]of Object.entries(paths)){
      const stamp=state.link.metadata?.[group];if(!stamp||!state.files[file])continue;
      const localHash=await context.digest(JSON.parse(model().canonical(state.files[file])));
      const rows=context.metadataGroup(group,state.files[file],state.link),keys=new Set();
      const temp={};metadataEntities(temp,rows);for(const key of Object.keys(temp))keys.add(key);
      const kinds=group==='naming'?['naming-category','naming-entry']:group==='facts'?['fact']:group==='dictionary'?['dictionary-rule']:group==='news'?['news-article']:[];
      const settingsId={naming:'naming-state',dictionary:'dictionary-state',editor:'editor-advanced',news:'news-state'}[group];
      const cloudRows=state.cloud.metadata.filter(row=>!row.deleted&&(kinds.includes(row.kind)||row.kind==='project-settings'&&row.payload.id===settingsId));
      const cloudTemp={};metadataEntities(cloudTemp,cloudRows);for(const key of Object.keys(cloudTemp))keys.add(key);
      const cloudHash=await context.rowHash(cloudRows);
      for(const key of keys){remember('local',key,stamp.localHash===localHash);remember('cloud',key,stamp.remoteHash===cloudHash);}
    }
    if(state.link.projectInfo){
      const old={...state.entities.project.value,...state.link.projectInfo};
      result.local.project={...state.entities.project,value:old};result.cloud.project=clone(result.local.project);
    }
    for(const [index,part]of (state.link.parts||[]).entries()){
      const key='part:'+part.id,old={type:'part',category:'documents',title:part.title,id:part.id,value:{title:part.title,synopsis:part.synopsis||'',orderKey:(index+1)*1024}};
      result.local[key]=clone(old);result.cloud[key]=clone(old);
    }
    return result;
  }
  async function work(context,{interactive=false,pushOnly=false,onProgress=()=>{}}={}){
    const link=await context.readLink();
    if(!link||link.initializing)return {projectId:link?.projectId,pushed:0,pulled:0,deferred:1,conflicts:[],requiresReview:true};
    await root.LmDatabasePanel?.assertProjectFolderLinked?.(context.connection,link.projectId);
    const lease=await root.LmProjectSession.acquire(context.connection,link.projectId,{interactive});
    const progress=interactive?root.LmLinkedReviewPanel?.loading?.():null;
    try{
      const pending=await optional(context.folder,pendingPath,null);
      if(pushOnly&&pending&&!['complete','aborted'].includes(pending.phase)&&Object.keys(pending.writes).some(path=>!path.startsWith('.lekhak-sync/')))
        return {projectId:link.projectId,pushed:0,pulled:0,deferred:1,conflicts:[],requiresReview:true};
      await recover(context);
      onProgress('Comparing local and cloud changes…');
      let baseline=await optional(context.folder,baselinePath,null);
      let cached=backgroundCaches.get(context.handle);
      const strict=interactive||!cached||Date.now()-cached.started>60000;
      if(!cached){
        cached={started:Date.now(),texts:new Map()};
        backgroundCaches.set(context.handle,cached);
      }
      const state=await capture(context,{baseline,textCache:cached.texts,verifyText:strict,onProgress:message=>{onProgress(message);progress?.update(message);}});
      if(strict)cached.started=Date.now();
      if(!baseline)baseline=await legacyBaseline(context,state);
      state.baseline={...baseline,cache:Object.fromEntries([...state.bodies].map(([id,body])=>[id,{revision:state.remoteDocuments.get(id).revision,body}]))};
      const review=model().plan(state.entities,state.cloudEntities,baseline);
      if(!review.rows.length){
        if(baseline?.version===1&&baseline.localFingerprint===state.fingerprint&&baseline.remoteRevision===state.cloud.project.revision)
          return {projectId:link.projectId,pushed:0,pulled:0,deferred:0,conflicts:[]};
        const cache=Object.fromEntries([...state.bodies].map(([id,body])=>[id,{revision:state.remoteDocuments.get(id).revision,body}]));
        await context.folder.writeJson(baselinePath,{version:1,local:state.entities,cloud:state.cloudEntities,cache,remoteRevision:state.cloud.project.revision,localFingerprint:state.fingerprint,syncedAt:new Date().toISOString()});
        return {projectId:link.projectId,pushed:0,pulled:0,deferred:0,conflicts:[]};
      }
      if(!interactive&&(review.cloudChanged||review.conflicts))return {projectId:link.projectId,pushed:0,pulled:0,deferred:review.rows.length,
        requiresReview:true,conflicts:review.rows.filter(row=>row.conflict).map(row=>({id:row.key,title:row.title,reason:'Review local and cloud changes before opening this project.'}))};
      if(interactive){
        progress?.close();
        let retry=false;
        return await root.LmLinkedReviewPanel.open(review,async answer=>{
          if(retry){const recovered=await recover(context);if(recovered?.stale)throw new Error('New edits were found. Close the panel and review the latest changes.');return {projectId:link.projectId,pushed:0,pulled:0,deferred:0,conflicts:[]};}
          try{return await apply(context,state,review,answer);}catch(error){retry=!!error.reviewPending;throw error;}
        });
      }
      return await apply(context,state,review,{choices:{},pushOnly});
    }finally{progress?.close();await lease.release();}
  }
  async function synchronize(context,options={}){
    if(!options.linkedOpen&&root.isLocalOnlyProjectSession?.())return {pushed:0,pulled:0,deferred:1,conflicts:[],requiresReview:false,localOnly:true};
    if(offline.has(context.handle)&&!options.interactive)return {pushed:0,pulled:0,deferred:1,conflicts:[],requiresReview:true};
    if(!root.navigator?.locks)throw new Error('This browser cannot safely synchronize a linked folder.');
    const progress=options.interactive?root.LmLinkedReviewPanel?.loading?.():null;
    const controller=options.interactive?new AbortController():null;
    let timer;
    try{
      progress?.update('Checking local folder and sync availability…');
      const key=await root.LmFolderSync.lockKey(context.handle);
      if(controller)timer=setTimeout(()=>controller.abort(),20000);
      return await root.navigator.locks.request(key+':worker',controller?{signal:controller.signal}:{ifAvailable:true},async worker=>{
        clearTimeout(timer);
        if(!worker)throw new Error('Another sync is in progress. Try again after it finishes.');
        progress?.close();
        return root.navigator.locks.request(key,{ifAvailable:true},async guard=>{
          if(!guard&&options.interactive)return {pushed:0,pulled:0,deferred:1,conflicts:[],requiresReview:true};
          return work(context,{...options,pushOnly:!guard});
        });
      });
    }catch(error){
      if(controller?.signal.aborted&&error.name==='AbortError')throw new Error('The previous sync is still finishing. Try opening this project again shortly.');
      throw error;
    }finally{clearTimeout(timer);progress?.close();}
  }

  async function beforeOpen(handle,options={}){
    // A local workspace choice is already an explicit offline decision.
    // Ignore stale link files and do not resume any saved cloud account.
    if(options.localOnly||root.isLocalOnlyProjectSession?.()){
      offline.add(handle);
      if(activeLease){await activeLease.lease.release();activeLease=null;}
      return;
    }
    if(gates.has(handle))return gates.get(handle);
    const task=(async()=>{
      const folder=root.LmLocalFolderAdapter.create(handle),link=await optional(folder,linkPath,null);
      if(!link||link.initializing)return;
      let connection=options.connection;
      try{
        connection=connection||(typeof root.projectLibraryConnection==='function'?await root.projectLibraryConnection():null);
        if(connection&&JSON.stringify([connection.profile.instanceId,connection.profile.userId])!==JSON.stringify(link.account)){
          // A local copy belonging to another account must never resume that account.
          offline.add(handle);
          if(activeLease){await activeLease.lease.release();activeLease=null;}
          return;
        }
      }catch{/* The offline decision remains explicit. */}
      if(!connection||root.navigator.onLine===false){
        if(!await root.LmLinkedReviewPanel.offline())throw new Error('Project opening cancelled.');
        offline.add(handle);return;
      }
      root.LmFolderSync.releaseLocalEditor();
      const engine=root.LmFolderSync.create(handle,connection);
      let lease;
      try{
        root.hideAppLoader?.();
        lease=await root.LmProjectSession.acquire(connection,link.projectId,{interactive:true,onLost:async()=>{
          if(activeLease?.handle!==handle)return;
          if(typeof projectDirectoryHandle!=='undefined'&&projectDirectoryHandle===handle){
            const editor=document.getElementById('editor');if(editor)editor.contentEditable='false';
            await root.saveCurrentProject?.();
          }
        }});
        const result=await synchronize(engine.reviewContext,{interactive:true});
        if(result?.requiresReview)throw new Error('Close other local editor tabs, then review this project again.');
        offline.delete(handle);
        await activeLease?.lease.release();activeLease={handle,lease,connection,projectId:link.projectId};lease=null;
      }catch(error){
        if(['network','disconnected','uncertain'].includes(error.code)||error.status===0){
          if(await root.LmLinkedReviewPanel.offline()){offline.add(handle);return;}
        }
        throw error;
      }finally{await lease?.release();await engine.close();await root.LmFolderSync.holdLocalEditor(handle);}
    })();
    gates.set(handle,task);try{return await task;}finally{gates.delete(handle);}
  }
  function releaseActive(handle){if(activeLease&&activeLease.handle!==handle){void activeLease.lease.release();activeLease=null;}}
  function abortOpen(handle){if(activeLease?.handle===handle){void activeLease.lease.release();activeLease=null;}}
  async function seed(context){
    const state=await capture(context);
    // Never accept a newer, unreviewed cloud version as an initial baseline.
    if(model().plan(state.entities,state.cloudEntities,null).rows.length)return false;
    const cache=Object.fromEntries([...state.bodies].map(([id,body])=>[id,{revision:state.remoteDocuments.get(id).revision,body}]));
    await context.folder.writeJson(baselinePath,{version:1,local:state.entities,cloud:state.cloudEntities,cache,remoteRevision:state.cloud.project.revision,
      localFingerprint:state.fingerprint,syncedAt:new Date().toISOString()});
    return true;
  }
  root.LmLinkedReview=Object.freeze({
    bindingFor:handle=>activeLease?.handle===handle?{
      mode:'hybrid',folderHandle:handle,projectId:activeLease.projectId,remoteProjectId:activeLease.projectId,
      profileId:activeLease.connection.profile.id,accountId:activeLease.connection.profile.userId
    }:null,
    isOffline:handle=>offline.has(handle),connectionFor:handle=>activeLease?.handle===handle?activeLease.connection:null,synchronize,beforeOpen,capture,prepare,apply,recover,validate,metadataRows,normalizeSettings,releaseActive,abortOpen,seed});
})(typeof window==='undefined'?globalThis:window);
