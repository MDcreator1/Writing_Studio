'use strict';
(function(root){
  const panels=new Map();let holding=false,hasSavedProjects=false;
  try{const saved=JSON.parse(sessionStorage.getItem('lm_open_project_tabs_v2')||'null');const matches=!root.frameElement?.dataset.lmProjectTab&&saved?.base===location.pathname+location.search;hasSavedProjects=Boolean(matches&&saved.tabs?.some(tab=>!tab.home));holding=Boolean(matches&&saved.active!=='base'&&saved.tabs?.length>0);}catch{}
  const bar=(extra='')=>'<i class="startup-shimmer '+extra+'"></i>';
  const row=()=>'<div class="startup-chapter-row">'+bar('startup-file-icon')+'<span>'+bar('startup-row-title')+bar('startup-row-count')+'</span></div>';
  const category=()=>'<div class="startup-category">'+bar('startup-category-title')+'<div>'+bar('startup-name')+bar('startup-name')+'</div></div>';
  const templates={
    sidebar:'<div class="startup-project-info">'+bar('startup-heading')+bar('startup-short')+bar('startup-long')+'</div>'+bar('startup-open-button')+'<div class="startup-draft-group">'+bar('startup-heading')+row()+row()+row()+'</div>',
    header:'<div class="startup-header-title">'+bar('startup-heading')+'</div><div class="startup-stats">'+bar()+bar()+bar()+bar()+'</div>',
    editor:'<div class="startup-paper">'+bar('startup-line')+bar('startup-line')+bar('startup-line startup-short')+bar('startup-line')+bar('startup-line startup-long')+'</div>',
    right:'<div class="startup-right-tabs">'+bar()+bar()+bar()+'</div><div class="startup-naming-intro">'+bar('startup-heading')+bar('startup-long')+bar('startup-short')+'</div>'+category()+category()+category()
  };
  for(const [name,id] of Object.entries({sidebar:'chapter-panel',header:'editor-info-panel',editor:'editor-wrap',right:'note-panel'})){
    const target=document.getElementById(id);if(!target)continue;
    const overlay=document.createElement('div');overlay.className='editor-startup-skeleton startup-'+name;overlay.setAttribute('aria-hidden','true');overlay.innerHTML=templates[name];
    target.classList.add('startup-pending');target.setAttribute('aria-busy','true');target.append(overlay);panels.set(name,{target,overlay,ready:false});
  }
  function reveal(name){const entry=panels.get(name);if(!entry)return;entry.overlay.remove();entry.target.classList.remove('startup-pending');entry.target.classList.add('startup-ready');entry.target.removeAttribute('aria-busy');panels.delete(name);}
  function ready(name){const entry=panels.get(name);if(entry)entry.ready=true;if(!holding)reveal(name);}
  function complete(){
    if(holding)return;
    for(const name of [...panels.keys()])reveal(name);
    delete document.documentElement.dataset.editorStartup;
  }
  function finishTabs(){holding=false;complete();}
  function failure(){if(!holding)complete();}
  function afterPaint(){return new Promise(resolve=>{
    // Hidden retained tabs cannot paint yet. Their DOM can still finish loading
    // before activation; waiting for animation frames here would deadlock boot.
    if(root.frameElement?.hidden||document.hidden)root.setTimeout(resolve,0);
    else {
      // The frame can be hidden between these two paints during tab restore.
      // A paused animation frame must never hold editor readiness indefinitely.
      const fallback=root.setTimeout(resolve,100);
      root.requestAnimationFrame(()=>root.requestAnimationFrame(()=>{root.clearTimeout(fallback);resolve();}));
    }
  });}
  root.LmEditorStartup=Object.freeze({ready,complete,finishTabs,failure,afterPaint,waitingForTabs:()=>holding,hasSavedProjects:()=>hasSavedProjects});
})(window);
