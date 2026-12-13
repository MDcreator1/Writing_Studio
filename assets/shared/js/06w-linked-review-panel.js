'use strict';

(function linkedReviewPanel(root){
  function el(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
  function button(text,action){const node=el('button',text);node.type='button';node.onclick=action;return node;}
  function message(error){return /[\u0900-\u097f]/.test(error.message||'')?'The review could not be completed. Your local files are preserved.':error.message||'The review could not be completed.';}
  function shell(title){
    const previous=document.activeElement,dialog=el('dialog',undefined,'linked-review-dialog naming-transfer-card');
    const head=el('header',undefined,'linked-review-head');
    const heading=el('h2',title);heading.id='linkedReviewTitle';dialog.setAttribute('aria-labelledby',heading.id);
    head.append(heading);dialog.append(head);document.body.append(dialog);
    root.LmProjectTabsHost?.showOpeningPrompt?.(root,dialog);
    dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});});
    return {dialog,head};
  }
  function display(value){
    if(value===undefined)return 'Not present';
    if(value?.kind&&typeof value.text==='string'){
      const {text,...settings}=value;return text+'\n\nDocument details\n'+JSON.stringify(settings,null,2);
    }
    return typeof value==='string'?value:JSON.stringify(value,null,2);
  }
  function open(review,commit){return new Promise((resolve,reject)=>{
    root.hideAppLoader?.();
    const {dialog,head}=shell('Review project changes');
    let active='documents',busy=false,saved=false,limit=100;
    const choices={},controls=[];
    const summary=el('div',undefined,'linked-review-summary');
    for(const [label,count]of [['Local changes',review.rows.filter(row=>row.localChanged).length],['Cloud changes',review.rows.filter(row=>row.cloudChanged).length],['Conflicts',review.conflicts]]){
      const item=el('span');item.append(el('b',String(count)),el('small',label));summary.append(item);
    }
    if(review.rows.some(row=>!row.history))summary.append(el('small','First review: earlier item history is unavailable.'));
    dialog.append(summary);
    const layout=el('div',undefined,'linked-review-layout naming-transfer-review-layout');
    const nav=el('nav',undefined,'linked-review-nav naming-transfer-review-nav');nav.setAttribute('aria-label','Change categories');
    const content=el('section',undefined,'linked-review-content');
    const tools=el('div',undefined,'linked-review-tools');
    const title=el('h3');tools.append(title);
    const list=el('div',undefined,'linked-review-list');
    const options=el('div',undefined,'linked-review-bulk');
    const error=el('div','', 'linked-review-error');error.setAttribute('role','alert');
    content.append(tools,options,list);layout.append(nav,content);dialog.append(layout);
    const footer=el('footer',undefined,'linked-review-footer');
    const clearLabel=el('label');const clear=el('input');clear.type='checkbox';clearLabel.append(clear,el('span','Clear links to removed documents'));
    controls.push(clear);
    const unresolved=el('small');
    function update(){
      const count=review.rows.filter(row=>row.conflict&&(!choices[row.key]||choices[row.key]==='merge')).length;
      const removed=review.rows.filter(row=>choices[row.key]==='delete'||choices[row.key]==='local'&&!row.local||choices[row.key]==='cloud'&&!row.cloud||!row.conflict&&(!choices[row.key]||choices[row.key]==='merge')&&row.merged===undefined).length;
      unresolved.textContent=count?`${count} unresolved conflict${count===1?'':'s'}`:'All choices are ready'+(removed?` · ${removed} removal${removed===1?'':'s'}`:'');
      apply.disabled=busy||count>0;
    }
    const cancel=button('Cancel',()=>{if(!busy)dialog.close();});
    const apply=button('Apply choices & open',async()=>{
      busy=true;error.textContent='';update();
      for(const node of controls)node.disabled=true;cancel.disabled=true;apply.textContent='Applying changes…';
      try{const result=await commit({choices:{...choices},clearLinks:clear.checked});saved=true;dialog.close();resolve(result);}
      catch(failure){
        error.textContent=message(failure);busy=false;
        if(failure.reviewPending){dialog.dataset.recovery='true';apply.textContent='Retry saved choices';}
        else {for(const node of controls)node.disabled=false;apply.textContent='Apply choices & open';}
        cancel.disabled=false;update();
      }
    });
    footer.append(clearLabel,unresolved,cancel,apply);dialog.append(error,footer);
    function render(){
      controls.splice(0,controls.length,clear);
      nav.replaceChildren();
      for(const [key,label]of Object.entries(root.LmLinkedReviewModel.labels)){
        const rows=review.rows.filter(row=>row.category===key),conflicts=rows.filter(row=>row.conflict).length;
        const node=button('',()=>{if(busy||dialog.dataset.recovery)return;active=key;limit=100;render();});
        node.classList.toggle('is-active',key===active);node.setAttribute('aria-pressed',String(key===active));
        node.append(el('span',label),el('b',String(rows.length)));if(conflicts)node.append(el('small',`${conflicts} conflicts`));nav.append(node);
      }
      const rows=review.rows.filter(row=>row.category===active);title.textContent=root.LmLinkedReviewModel.labels[active];
      options.replaceChildren();
      for(const [value,label]of [['merge','Merge compatible'],['cloud','Use cloud'],['local','Keep local']]){
        const node=button(label,()=>{for(const row of rows)choices[row.key]=value;render();});
        node.title=value==='local'?'Discard cloud changes in this category and keep the local version':value==='cloud'?'Use the cloud version for this category':'Combine only changes that can be merged safely';
        controls.push(node);options.append(node);
      }
      list.replaceChildren();
      for(const row of rows.slice(0,limit)){
        const item=el('article',undefined,'linked-review-row naming-transfer-review-row');
        const line=el('div',undefined,'linked-review-row-head');const label=el('div');
        label.append(el('strong',row.title),el('small',`${row.action} · ${row.localChanged?'Local':''}${row.localChanged&&row.cloudChanged?' + ':''}${row.cloudChanged?'Cloud':''}${row.conflict?' · Conflict':''}`));
        const select=el('select');select.setAttribute('aria-label','Version for '+row.title);
        for(const [value,text]of [['merge',row.conflict?'Choose a version':'Merge compatible'],['local','Keep local'],['cloud','Use cloud'],...(row.type==='project'?[]:[['delete','Delete item']])]){
          const option=el('option',text);option.value=value;select.append(option);
        }
        select.value=choices[row.key]||'merge';select.onchange=()=>{choices[row.key]=select.value;update();};controls.push(select);line.append(label,select);item.append(line);
        const detail=el('details');detail.append(el('summary','Compare versions'));
        detail.addEventListener('toggle',()=>{
          if(!detail.open||detail.dataset.loaded)return;detail.dataset.loaded='true';
          const columns=el('div',undefined,'linked-review-versions');
          for(const [label,value]of [['Last sync',row.base?.value],['Local',row.local?.value],['Cloud',row.cloud?.value]]){
            const box=el('section');box.append(el('b',label));const text=label==='Last sync'&&!row.history?'Unavailable before the first review':display(value),pre=el('pre',text.slice(0,20000));box.append(pre);
            if(text.length>20000)box.append(button('Show complete version',event=>{pre.textContent=text;event.currentTarget.remove();}));columns.append(box);
          }
          detail.append(columns);
        });item.append(detail);list.append(item);
      }
      if(!rows.length)list.append(el('small','No changes in this category.'));
      if(rows.length>limit)list.append(button(`Show next ${Math.min(100,rows.length-limit)} changes`,()=>{limit+=100;render();}));
      update();
    }
    head.append(button('×',()=>{if(!busy)dialog.close();}));head.lastElementChild.setAttribute('aria-label','Close review');
    dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
    dialog.addEventListener('close',()=>{if(!saved){const error=new Error('Project opening cancelled.');error.code='review_cancelled';reject(error);}},{once:true});
    render();dialog.showModal();
  });}
  function offline(){return new Promise(resolve=>{
    root.hideAppLoader?.();const {dialog,head}=shell('Cloud connection unavailable');
    dialog.append(el('p','Open the local copy now. Review cloud changes when connected.'));
    const actions=el('footer',undefined,'linked-review-footer');let answer=false;
    actions.append(button('Cancel',()=>dialog.close()),button('Open offline',()=>{answer=true;dialog.close();}));dialog.append(actions);
    dialog.addEventListener('close',()=>resolve(answer),{once:true});dialog.showModal();
  });}
  function loading(){
    root.hideAppLoader?.();const {dialog}=shell('Checking project changes');dialog.classList.add('is-checking');
    const status=el('small','Reading saved files…');status.setAttribute('aria-live','polite');
    const progress=el('progress');progress.setAttribute('aria-label','Comparing local and cloud data');dialog.append(status,progress);
    dialog.addEventListener('cancel',event=>event.preventDefault());dialog.showModal();
    return {update:text=>{status.textContent=text;},close:()=>{if(dialog.open)dialog.close();}};
  }
  root.LmLinkedReviewPanel=Object.freeze({open,offline,loading});
})(window);
