'use strict';
(function(root){
  const file='Initial_Rendering/Naming_Scan_Memory.json';
  let database;
  function openDatabase(){
    if(!database)database=new Promise((resolve,reject)=>{
      const request=indexedDB.open('lm_naming_scan_memory',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('projects');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    }).catch(error => {
      database = undefined;
      throw error;
    });
    return database;
  }
  async function cloudStore(key,value){
    const db=await openDatabase();
    return new Promise((resolve,reject)=>{
      const transaction=db.transaction('projects',value===undefined?'readonly':'readwrite');
      const request=value===undefined?transaction.objectStore('projects').get(key):transaction.objectStore('projects').put(value,key);
      transaction.oncomplete=()=>resolve(request.result);
      transaction.onerror=()=>reject(transaction.error);
      transaction.onabort=()=>reject(transaction.error);
    });
  }
  async function create(entries){
    const handle=projectDirectoryHandle;
    const project=root.LmDatabaseEditor?.projectIdentity();
    const identity=location.origin+':'+project;
    let records={};
    try{
      if(project)records=await cloudStore(identity)||{};
      else if(handle)records=JSON.parse(await readFileText(await getProjectFileHandle(file)))||{};
    }catch(error){if(error.name!=='NotFoundError')console.warn('Naming memory read skipped:',error);}
    if(!records||typeof records!=='object'||Array.isArray(records))records={};
    const signature=JSON.stringify([2,entries.map(entry=>[entry.id,root.LmNamingMatcher.names(entry)])]);
    return {
      counts(documentKey,contentHash,text){
        const previous=records[documentKey];
        if(contentHash&&previous?.contentHash===contentHash&&previous.signature===signature&&
          previous.counts&&typeof previous.counts==='object'&&!Array.isArray(previous.counts)&&
          Object.values(previous.counts).every(count=>Number.isSafeInteger(count)&&count>=0)){
          return previous.counts;
        }
        const counts={};
        for(const entry of entries){
          const count=root.LmNamingMatcher.count(entry,text);
          if(count)counts[entry.id]=count;
        }
        if(contentHash)records[documentKey]={contentHash,signature,counts};
        return counts;
      },
      async save(){
        if(project!==root.LmDatabaseEditor?.projectIdentity()||handle!==projectDirectoryHandle)return;
        try{
          if(project)await cloudStore(identity,records);
          else if(handle){
            const directory=await getProjectDirectoryHandle('Initial_Rendering',{create:true});
            await writeFileText(await directory.getFileHandle('Naming_Scan_Memory.json',{create:true}),JSON.stringify(records));
          }
        }catch(error){console.warn('Optional Naming scan memory could not be saved:',error);}
      }
    };
  }
  root.LmNamingScanMemory=Object.freeze({create});
})(window);
