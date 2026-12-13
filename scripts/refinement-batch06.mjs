import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const root=resolve(import.meta.dirname,'..'), sources={},snapshot=[];
const paths=['05-advanced-draft-promote.js','05a-advanced-import-splitting.js','05b-text-import-progress.js','06-text-import.js','01i-draft-promote-smart-clipboard.js'].map(n=>'assets/pages/story-novel-project-editor/js/'+n).concat('assets/shared/js/06aa-naming-file-safety.js');
for(const path of paths){const source=await readFile(resolve(root,path),'utf8');sources[path.split('/').at(-1)]=source;snapshot.push({path,sha256:createHash('sha256').update(source).digest('hex')});}
const source=sources['06-text-import.js'];
const context=vm.createContext({DataView,TextDecoder});
vm.runInContext(source.slice(source.indexOf('function textImportFindZipEntry('),source.indexOf('async function textImportInflateRaw(')),context);
const bytes=new Uint8Array(100),view=new DataView(bytes.buffer),name=new TextEncoder().encode('word/document.xml');
view.setUint32(78,0x06054b50,true);view.setUint32(94,0,true);view.setUint16(88,1,true);
view.setUint32(0,0x02014b50,true);view.setUint16(28,name.length,true);view.setUint32(42,99,true);bytes.set(name,46);
const probes=[];
try{context.textImportFindZipEntry(bytes,'word/document.xml');probes.push({name:'malformed ZIP local header offset',threw:false});}catch(error){probes.push({name:'malformed ZIP local header offset',threw:true,error:error.name,message:error.message});}
const split=vm.createContext({advancedPromoteNormalizedText:value=>String(value||'').replace(/\r\n?/g,'\n').trim(),advancedPromoteWordCount:value=>(String(value).match(/[\p{L}\p{N}\p{M}]+/gu)||[]).length,ADVANCED_IMPORT_SMART_LOOK_AHEAD:0});
const splitter=sources['05a-advanced-import-splitting.js'];
vm.runInContext(splitter.slice(splitter.indexOf('function advancedImportAutoSplit('),splitter.indexOf('function advancedImportGenerateChapters(')),split);
probes.push({name:'split reconstruction punctuation boundary',source:'one, two three four',result:split.advancedImportAutoSplit('one, two three four',1,true)});
probes.push({name:'raw import source ownership static guards',checksProjectIdentity:/projectDirectoryHandle\s*[!=]==|expectedProject|capturedProject/.test(source.slice(source.indexOf('async function createTextImportDraft()'),source.indexOf('async function runRawTextImport()'))),fileReadUsesStateIdentity:/textImportState !== importState/.test(source)});
await writeFile(resolve(root,'docs/refinement/BATCH_06_EVIDENCE.json'),JSON.stringify({generatedAt:new Date().toISOString(),isolation:'VM byte arrays/split helpers; no user data or live application mutations',snapshot,probes},null,2)+'\n');
console.log(JSON.stringify(probes));
