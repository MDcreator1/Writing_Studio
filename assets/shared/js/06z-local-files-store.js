'use strict';
(function(root){
  const DB='lekhak-manch-project',STORE='handles';
  async function database(){return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB,1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);};
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('Close other app windows and try again.'));
  });}
  async function record(key,value){
    const db=await database();
    try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,value===undefined?'readonly':'readwrite');let result;
      const request=value===undefined?tx.objectStore(STORE).get(key):tx.objectStore(STORE).put(value,key);
      request.onsuccess=()=>{result=request.result;};
      tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Local storage failed.'));
    });}finally{db.close();}
  }
  async function permission(handle){
    if(await handle.queryPermission({mode:'readwrite'})==='granted')return;
    // File picking and slow saves do not share a durable user activation.
    // When activation has expired, request permission from a fresh button click.
    if(root.navigator?.userActivation?.isActive!==false){
      try{
        if(await handle.requestPermission({mode:'readwrite'})==='granted')return;
        throw new Error('Read and write permission is required.');
      }catch(error){if(error.name!=='SecurityError')throw error;}
    }
    return new Promise((resolve,reject)=>{
      const panel=document.createElement('dialog');panel.className='project-gate-card';
      const heading=document.createElement('h2');heading.textContent='Allow editing';
      const copy=document.createElement('p');copy.textContent='Allow access to '+handle.name+' to open and save this local file project.';
      const allow=document.createElement('button');allow.type='button';allow.className='story-library-action';allow.textContent='Allow Editing';
      const cancel=document.createElement('button');cancel.type='button';cancel.className='story-library-action';cancel.textContent='Cancel';
      const finish=error=>{panel.close();panel.remove();error?reject(error):resolve();};
      allow.onclick=async()=>{
        // This call must be the first asynchronous operation of the click.
        try{const request=handle.requestPermission({mode:'readwrite'});allow.disabled=true;if(await request!=='granted')throw new Error('Read and write permission was not granted.');finish();}catch(error){finish(error);}
      };
      cancel.onclick=()=>finish(new DOMException('Cancelled','AbortError'));
      panel.addEventListener('cancel',event=>{event.preventDefault();cancel.click();});
      panel.append(heading,copy,allow,cancel);document.body.append(panel);panel.showModal();allow.focus();
    });
  }
  async function json(directory,name,fallback){
    try{return JSON.parse(await (await (await directory.getFileHandle(name)).getFile()).text());}
    catch(error){if(error.name==='NotFoundError')return fallback;throw error;}
  }
  async function writeJSON(directory,name,data){
    const writable=await (await directory.getFileHandle(name,{create:true})).createWritable();
    try{await writable.write(JSON.stringify(data,null,2));await writable.close();}catch(error){await writable.abort().catch(()=>{});throw error;}
  }
  const lock=(key,action)=>root.navigator?.locks?root.navigator.locks.request(key,action):action();
  async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');}
  function decode(bytes){
    const view=new Uint8Array(bytes);let encoding='utf-8',bom=false,offset=0;
    if(view[0]===255&&view[1]===254){encoding='utf-16le';bom=true;offset=2;}
    else if(view[0]===254&&view[1]===255){encoding='utf-16be';bom=true;offset=2;}
    else if(view[0]===239&&view[1]===187&&view[2]===191){bom=true;offset=3;}
    let text;
    try{text=new TextDecoder(encoding,{fatal:true}).decode(view.subarray(offset));}catch{throw new Error('Use a UTF-8 or UTF-16 text file. This encoding cannot be safely edited.');}
    if(text.includes('\0'))throw new Error('This appears to be a binary file. Choose a plain text file.');
    const crlf=(text.match(/\r\n/g)||[]).length,lf=(text.match(/(?<!\r)\n/g)||[]).length;
    if(crlf&&lf)throw new Error('This file mixes line endings. Normalize it to LF or CRLF before editing.');
    if(/\r(?!\n)/.test(text))throw new Error('Use LF or CRLF line endings before editing this file.');
    return {text:text.replace(/\r\n/g,'\n'),encoding,bom,newline:crlf?'\r\n':'\n'};
  }
  function encode(text,format){
    text=text.replace(/\r\n?/g,'\n').replace(/\n/g,format.newline);
    if(format.encoding==='utf-8'){
      const body=new TextEncoder().encode(text);if(!format.bom)return body;
      const bytes=new Uint8Array(body.length+3);bytes.set([239,187,191]);bytes.set(body,3);return bytes;
    }
    const offset=format.bom?2:0,bytes=new Uint8Array(text.length*2+offset),view=new DataView(bytes.buffer),little=format.encoding==='utf-16le';
    if(offset)bytes.set(little?[255,254]:[254,255]);
    for(let i=0;i<text.length;i++)view.setUint16(offset+i*2,text.charCodeAt(i),little);
    return bytes;
  }
  async function readText(handle){
    const file=await handle.getFile();if(file.size>20*1024*1024)throw new Error('Choose a text file smaller than 20 MB.');
    const bytes=await file.arrayBuffer();return {...decode(bytes),hash:await digest(bytes)};
  }
  async function saveText(handle,text,baseline){
    const before=await readText(handle);
    if(before.hash!==baseline.hash)throw Object.assign(new Error('This file changed outside this editor. Your edits are kept here. Reload the file or download your edits; the original was not overwritten.'),{code:'external-change'});
    const writable=await handle.createWritable({mode:'exclusive'});
    try{
      // Check again after obtaining the writer, before replacing any bytes.
      if((await readText(handle)).hash!==baseline.hash)throw new Error('The file changed while preparing to save. Original kept.');
      const bytes=encode(text,baseline);await writable.write(bytes);await writable.close();
      return {...baseline,text,hash:await digest(bytes)};
    }catch(error){await writable.abort().catch(()=>{});throw error;}
  }
  async function pick(source){ return root.LmLocalFileProject.pick(source); }
  root.LmLocalFiles=Object.freeze({record,permission,json,writeJSON,readText,saveText,decode,encode,lock,pick});
})(typeof window==='undefined'?globalThis:window);
