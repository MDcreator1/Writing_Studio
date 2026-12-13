import { readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const root=resolve(import.meta.dirname,'..');
const inventory=JSON.parse(await readFile(resolve(root,'docs/refinement/inventory.json'),'utf8'));
const reviews=[];
for(let n=1;n<=8;n++){const id=String(n).padStart(2,'0');reviews.push({id,text:await readFile(resolve(root,`docs/refinement/BATCH_${id}_REVIEW_HI.md`),'utf8')});}
// Explicit full-source claims only; mentions/hashes/test passes never imply review.
const full=new Set(['server/src/start.js','server/src/db.js','server/src/migrate.js','server/src/lan.js','story-novel-focus-editor.html','local-file-editor.html','assets/pages/story-novel-project-editor/js/04-editor-boot.js','assets/shared/js/06f-local-folder-adapter.js','assets/shared/js/06j-editor-working-copy.js','assets/shared/js/06s-project-session.js','assets/shared/js/06w-project-tab-host.js','assets/shared/js/06x-project-tabs.js','assets/shared/js/04aa-naming-matcher.js','assets/pages/story-novel-project-editor/js/00fa-naming-scan-policy.js','assets/pages/story-novel-project-editor/js/00fb-naming-scan-memory.js','server/src/project-sessions.js','server/src/staging.js','assets/pages/home/js/01-home-responsive.js']);
const rows=[];
for(const row of inventory.rows){
  const basename=row.path.split('/').at(-1);
  const batches=reviews.filter(review=>review.text.includes(basename)).map(review=>review.id);
  let hash=null;try{hash=createHash('sha256').update(await readFile(resolve(root,row.path))).digest('hex');}catch{}
  const structural=row.path.endsWith('.css')||row.path.endsWith('.html');
  let status=full.has(row.path)?'source-reviewed':row.path.endsWith('/editor-processing-worker.js')?'snapshot-only':batches.length?'partial/mentioned':structural?'structural-only':'unreviewed';
  if(row.path.startsWith('tests/')||row.path.startsWith('server/tests/'))status='test-source-unreviewed';
  rows.push({path:row.path,status,batches,currentHash:hash,baselineState:hash===null?'missing':hash===row.sha256?'same':'changed'});
}
const counts={};for(const row of rows)counts[row.status]=(counts[row.status]||0)+1;
const supplements=['server/package.json','server/package-lock.json','server/compose.yaml',...(await readdir(resolve(root,'scripts'))).filter(name=>name.startsWith('refinement-')).map(name=>'scripts/'+name)];
const findings=reviews.flatMap(review=>[...review.text.matchAll(/^### (B\d+-R\d+-\d+) — (.+)$/gm)].map(match=>({id:match[1],title:match[2],batch:review.id})));
await writeFile(resolve(root,'docs/refinement/COVERAGE_INDEX.json'),JSON.stringify({generatedAt:new Date().toISOString(),counts,meaning:'Source review is not runtime verification. Partial/mentioned includes dependency observations; read the linked batch scope. Test execution does not review test source.',rows,supplements,findings},null,2)+'\n');
const md=['# प्रति-फ़ाइल समीक्षा coverage index','',`प्रारंभिक सूची: **${rows.length} files**। Findings headings: **${findings.length}** (इनमें keep decisions और investigation भी हैं; यह bug count नहीं)।`,'','Source-reviewed = स्पष्ट full-source review claim; runtime/browser verified नहीं। Partial/mentioned = नाम रिपोर्ट में आया है, पूर्ण review नहीं; exact scope के लिए batch पढ़ें। Structural-only = paths/CSS inventory; semantic review बाकी। Test-source-unreviewed = test चलना उसके source की पूरी समीक्षा नहीं। Snapshot-only = hash, semantic review नहीं।','','| स्थिति | फ़ाइलें |','|---|---:|',...Object.entries(counts).map(([key,value])=>`| ${key} | ${value} |`),'','| फ़ाइल | समीक्षा स्थिति | Baseline hash | Batch evidence |','|---|---|---|---|',...rows.map(row=>`| \`${row.path}\` | ${row.status} | ${row.baselineState} | ${row.batches.map(id=>`[${id}](BATCH_${id}_REVIEW_HI.md)`).join(', ')||'—'} |`),'','## प्रारंभिक code inventory से अलग supporting files','',...supplements.map(path=>`- \`${path}\` — config/lockfile या audit utility; full product review count में स्वतः शामिल नहीं।`),'','## Findings index','','सभी findings खुले हैं जब तक उनके batch record में verified resolution न जुड़े। Repeated themes को deduplicate करके ही fixes estimate करें।','',...findings.map(row=>`- [${row.id}](BATCH_${row.batch}_REVIEW_HI.md): ${row.title}`),''];
await writeFile(resolve(root,'docs/refinement/COVERAGE_INDEX_HI.md'),md.join('\n'));
console.log(JSON.stringify({files:rows.length,counts,findings:findings.length,missingOrChanged:rows.filter(row=>row.baselineState!=='same').length}));
