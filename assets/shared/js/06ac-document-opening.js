'use strict';
(function(root){
  let current=null,naming=null;
  function clearNaming(token){
    if(!token||naming!==token)return;
    token.overlay.remove();token.panel.removeAttribute('aria-busy');token.panel.classList.remove('document-naming-pending');naming=null;
  }
  function beginNaming(){
    clearNaming(naming);
    const workspace=document.getElementById('tab-tags'),panel=document.getElementById('tag-display');if(!workspace||workspace.hidden||!panel)return null;
    const overlay=document.createElement('div');overlay.className='document-naming-overlay';overlay.setAttribute('role','status');overlay.setAttribute('aria-label','Loading names for the selected document');
    const existing=[...panel.querySelectorAll('.naming-category-card')];
    const categories=existing.length?existing:Array.from({length:4},()=>null);
    overlay.innerHTML=categories.map(category=>{
      const headerHeight=Math.max(34,Math.round(category?.querySelector('.cat-title')?.getBoundingClientRect().height||38));
      const entries=category?.querySelector('.category-entries');
      const count=entries&&!entries.hidden?Math.min(5,entries.querySelectorAll('.tag-item').length):0;
      return '<div class="cat-section naming-category-card document-naming-category"><div class="cat-title document-naming-title" style="height:'+headerHeight+'px"><i class="document-naming-chevron"></i><i class="document-naming-heading"></i><i class="document-naming-count"></i><i class="document-naming-add"></i></div><div class="document-naming-entries">'+Array.from({length:count},()=>'<div class="tag-item document-naming-entry"><i></i></div>').join('')+'</div></div>';
    }).join('');
    panel.classList.add('document-naming-pending');panel.setAttribute('aria-busy','true');
    // Keep the overlay outside the list: rendering categories replaces its HTML.
    workspace.append(overlay);
    const parent=workspace.getBoundingClientRect(),list=panel.getBoundingClientRect();
    overlay.style.top=Math.max(0,list.top-parent.top+workspace.scrollTop)+'px';
    naming={panel,overlay,sequence:null};return naming;
  }
  function begin(title){
    if(current||root.LmLocalFileProject?.active())return null;
    const wrap=document.getElementById('editor-wrap'),editor=document.getElementById('editor');if(!wrap)return null;
    const overlay=document.createElement('div');overlay.className='document-opening-overlay';overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');
    overlay.innerHTML='<div class="document-opening-paper"><div class="document-opening-label"></div><i></i><i></i><i></i><i></i><i></i></div>';
    overlay.querySelector('.document-opening-label').textContent='Opening '+(title||'document')+'…';
    const token={overlay,editor,inert:editor?.inert,naming:beginNaming()};current=token;
    if(editor)editor.inert=true;wrap.setAttribute('aria-busy','true');wrap.append(overlay);return token;
  }
  function paint(){return root.LmEditorStartup?.afterPaint()||new Promise(resolve=>root.requestAnimationFrame(()=>root.requestAnimationFrame(resolve)));}
  async function end(token){
    if(!token||token!==current)return;
    await paint();
    if(token!==current)return;
    token.overlay.remove();if(token.editor)token.editor.inert=token.inert;
    document.getElementById('editor-wrap')?.removeAttribute('aria-busy');current=null;
    if(token.naming?.sequence===null)clearNaming(token.naming);
  }
  function namingFor(sequence){if(!naming)return null;naming.sequence=sequence;return naming;}
  async function namingReady(token,sequence){if(!token||token.sequence!==sequence)return;await paint();if(token.sequence===sequence)clearNaming(token);}
  root.LmDocumentOpening=Object.freeze({begin,paint,end,namingFor,namingReady,active:()=>Boolean(current)});
})(window);
