import { readdir,readFile,writeFile } from 'node:fs/promises';
import { resolve,posix } from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const root=resolve(import.meta.dirname,'..'),files=[];
async function walk(dir){for(const entry of await readdir(resolve(root,dir),{withFileTypes:true})){if(entry.name.startsWith('.')||entry.name==='node_modules')continue;const path=posix.join(dir,entry.name);if(entry.isDirectory())await walk(path);else files.push(path);}}
for(const dir of ['assets','tests','server/src','server/tests','server/migrations'])await walk(dir);
const css=[];for(const path of files.filter(p=>p.endsWith('.css'))){const text=await readFile(resolve(root,path),'utf8');css.push({path,sha256:createHash('sha256').update(text).digest('hex'),important:(text.match(/!important/g)||[]).length,media:(text.match(/@media/g)||[]).length,hasReducedMotion:text.includes('prefers-reduced-motion'),outlineRemoval:(text.match(/outline\s*:\s*(?:none|0)\s*[;}]/g)||[]).length});}
const inventory=JSON.parse(await readFile(resolve(root,'docs/refinement/inventory.json'),'utf8'));
const previous=new Map(inventory.rows.map(row=>[row.path,row.sha256]));const changed=[],added=[];
for(const path of files.filter(p=>/\.(?:js|mjs|cjs|css|html|sql)$/.test(p))){const text=await readFile(resolve(root,path));const hash=createHash('sha256').update(text).digest('hex');if(!previous.has(path))added.push(path);else if(previous.get(path)!==hash)changed.push(path);}
const ai=await readFile(resolve(root,'assets/pages/ai-agents/js/ai-agents.js'),'utf8');
const storage={'lm_project_folder_name':'Project A','lm_naming_data_A':JSON.stringify({entries:[{name:'A'}]}),'lm_naming_data_B':JSON.stringify({entries:[{name:'B'}]})};Object.defineProperty(storage,'getItem',{value:key=>storage[key]??null});
const context=vm.createContext({localStorage:storage,activeProjectData:{manifest:{}},console});
const a=ai.indexOf('function loadProjectStorageData()'),b=ai.indexOf('\nfunction ',a+10);if(a<0||b<0)throw Error('Source boundary changed');
vm.runInContext(ai.slice(a,b),context);context.loadProjectStorageData();
const probes=[{name:'AI overview mixed storage scopes',title:context.activeProjectData.manifest.title,namingEntry:context.activeProjectData.namingData.entries[0].name}];
const tests=files.filter(p=>p.endsWith('.test.js'));
const keywordFiles={};for(const word of ['news','theme','responsive','ai-agents']){const matches=[];for(const path of tests){const text=await readFile(resolve(root,path),'utf8');if(text.toLowerCase().includes(word))matches.push(path);}keywordFiles[word]=matches;}
await writeFile(resolve(root,'docs/refinement/BATCH_08_EVIDENCE.json'),JSON.stringify({generatedAt:new Date().toISOString(),isolation:'Read-only source inventory and VM fake localStorage; no app data changes',css,baselineDiff:{changed,added,scope:'assets/tests/server src/tests/migrations; excludes root HTML and audit scripts'},testKeywordReferences:keywordFiles,probes},null,2)+'\n');
console.log(JSON.stringify({cssFiles:css.length,important:css.reduce((n,row)=>n+row.important,0),cssWithoutOwnReducedMotion:css.filter(row=>!row.hasReducedMotion).length,baselineChanged:changed.length,baselineAdded:added.length,testKeywordReferenceCounts:Object.fromEntries(Object.entries(keywordFiles).map(([key,value])=>[key,value.length])),probes}));
