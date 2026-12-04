'use strict';
(function(root){
  const key='lm_naming_scan_policy_v1';
  function settings(){
    let saved={};
    try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
    const recent=Math.floor(Number(saved.recent));
    return {
      mode:['all','recent','selected'].includes(saved.mode)?saved.mode:'all',
      recent:Number.isFinite(recent)?Math.max(1,Math.min(10000,recent)):2,
      parts:Array.isArray(saved.parts)?saved.parts.filter(part=>typeof part==='string'):[],
      drafts:saved.drafts!==false,
      unassigned:saved.unassigned!==false,
      operation:['full','presence','counts','source'].includes(saved.operation)?saved.operation:'full',
      names:saved.names==='orphan'?'orphan':'all'
    };
  }
  function groups(){
    return (projectManifest?.parts||[]).map((part,index)=>({
      key:String(part.id||part.createdAt||index),index,title:part.title||'Part '+(index+1)
    }));
  }
  function plan(){
    const config=settings(),parts=groups();
    const selected=new Set(config.mode==='recent'?parts.slice(-config.recent).map(part=>part.key):config.parts);
    const chapterIndices=chapters.flatMap((chapter,index)=>{
      const part=parts[chapter.partIndex];
      return config.mode==='all'||(!part&&config.unassigned)||(part&&selected.has(part.key))?[index]:[];
    });
    if(config.mode==='selected'&&!parts.some(part=>selected.has(part.key)))throw new Error('Select at least one part.');
    const draftIndices=config.drafts?chapterDrafts.map((_,index)=>index):[];
    if(!chapterIndices.length&&!draftIndices.length)throw new Error('Choose at least one part or include drafts.');
    return {chapterIndices,draftIndices,operation:config.operation,names:config.names==='orphan'?'orphan':'all',
      limited:chapterIndices.length!==chapters.length||draftIndices.length!==chapterDrafts.length};
  }
  function update(field,value){
    const config=settings();
    if(field==='recent')value=Math.max(1,Math.min(10000,Math.floor(Number(value)||2)));
    if(field==='parts')value=Array.from(document.querySelectorAll('[data-scan-part]:checked'),input=>input.value);
    config[field]=value;
    try{localStorage.setItem(key,JSON.stringify(config));}
    catch(error){showMiniReminder('Scan preferences could not be saved: '+error.message);}
    const host=document.querySelector('[data-naming-scan-policy]');
    if(host){
      host.querySelectorAll('[data-scan-condition]').forEach(row=>{
        row.hidden=row.dataset.scanCondition!==config.mode;
      });
    }
  }
  function html(){
    const config=settings();
    const select=(field,values)=>'<select aria-label="'+field+'" onchange="LmNamingScanPolicy.update(\''+field+'\',this.value)">'+values.map(([value,label])=>'<option value="'+value+'" '+(config[field]===value?'selected':'')+'>'+label+'</option>').join('')+'</select>';
    const row=(title,control,condition='')=>'<div class="advanced-runtime-setting-row" '+(condition?'data-scan-condition="'+condition+'" '+(config.mode!==condition?'hidden':''):'')+'><span><strong>'+title+'</strong></span>'+control+'</div>';
    return '<div class="advanced-runtime-settings-list" data-naming-scan-policy>'+
      row('Documents to scan',select('mode',[['all','Entire story'],['recent','Recent parts'],['selected','Selected parts']]))+
      row('Recent part count','<input aria-label="Recent part count" type="number" min="1" max="10000" value="'+config.recent+'" onchange="LmNamingScanPolicy.update(\'recent\',this.value)">','recent')+
      row('Selected parts','<div>'+groups().map(part=>'<label><input data-scan-part type="checkbox" value="'+escapeHtml(part.key)+'" '+(config.parts.includes(part.key)?'checked':'')+' onchange="LmNamingScanPolicy.update(\'parts\')">'+escapeHtml(part.title)+'</label>').join('')+'</div>','selected')+
      row('Include drafts','<input type="checkbox" aria-label="Include drafts" '+(config.drafts?'checked':'')+' onchange="LmNamingScanPolicy.update(\'drafts\',this.checked)">')+
      row('Include unassigned chapters','<input type="checkbox" aria-label="Include unassigned chapters" '+(config.unassigned?'checked':'')+' onchange="LmNamingScanPolicy.update(\'unassigned\',this.checked)">')+
      row('Names to scan',select('names',[['all','All names'],['orphan','Orphan names only']]))+
      row('Scan purpose',select('operation',[['full','Full scan'],['presence','Presence only'],['counts','Occurrence counts'],['source','Source repair only']]))+
      '<p>Limited scans preserve first-appearance records and whole-story totals. Run Entire story to verify global values.</p></div>';
  }
  root.LmNamingScanPolicy=Object.freeze({settings,plan,update,html});
})(window);
