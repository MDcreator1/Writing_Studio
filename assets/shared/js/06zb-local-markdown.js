'use strict';
(function(root){
  const isMarkdown=name=>/\.(?:md|markdown)$/i.test(String(name||''));
  const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const allowed=new Set('p br hr h1 h2 h3 h4 h5 h6 strong b em i u s del sub sup mark code pre blockquote ul ol li a img span div table thead tbody tr th td details summary'.split(' '));
  const htmlBlocks=new Set('p div h1 h2 h3 h4 h5 h6 table blockquote ul ol pre details'.split(' '));
  // Preview supports common Markdown blocks. The authoritative source is never
  // regenerated from this view, so unsupported syntax and HTML remain intact.
  function inline(text){
    const tokens=[];
    const token=html=>'\u0000'+(tokens.push(html)-1)+'\u0000';
    let value=String(text).replace(/`([^`\n]+)`/g,(_,code)=>token('<code>'+escape(code)+'</code>'));
    value=value.replace(/<\/?([A-Za-z][\w-]*)[^>]*>/g,(tag,name)=>token(allowed.has(name.toLowerCase())?tag:escape(tag)));
    value=value.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)(?:\s+"([^"]*)")?\)/gi,(_,alt,url,title)=>token('<img src="'+escape(url)+'" alt="'+escape(alt)+'"'+(title?' title="'+escape(title)+'"':'')+'>'));
    value=value.replace(/&(?:#\d{1,7}|#x[\da-f]{1,6}|[a-z][a-z\d]{1,31});/gi,entity=>token(entity));
    value=escape(value)
      .replace(/\[([^\]]+)\]\(([^\s)]+)\)/g,(_,label,url)=>'<a href="'+url+'">'+label+'</a>')
      .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/__(.+?)__/g,'<strong>$1</strong>')
      .replace(/~~(.+?)~~/g,'<del>$1</del>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>').replace(/_([^_\n]+)_/g,'<em>$1</em>');
    return value.replace(/\u0000(\d+)\u0000/g,(_,index)=>tokens[Number(index)]||'');
  }
  function renderHTML(source){
    const lines=String(source||'').replace(/\r\n?/g,'\n').split('\n');
    const output=[];let paragraph=[],list=null,fence=null,code=[],htmlTag=null,htmlLines=[],htmlDepth=0;
    const emitHTML=line=>{
      htmlLines.push(line);
      const tags=line.match(new RegExp('</?'+htmlTag+'\\b[^>]*>','gi'))||[];
      for(const tag of tags)htmlDepth+=tag.startsWith('</')?-1:/\/>$/.test(tag)?0:1;
      if(htmlDepth<=0){output.push(inline(htmlLines.join('\n')));htmlTag=null;htmlLines=[];htmlDepth=0;}
    };
    const flush=()=>{if(paragraph.length){output.push('<p>'+inline(paragraph.join('\n')).replace(/ {2}\n/g,'<br>')+'</p>');paragraph=[];}if(list){output.push('</'+list+'>');list=null;}};
    for(const line of lines){
      if(htmlTag){emitHTML(line);continue;}
      const marker=line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
      if(fence){if(marker&&marker[1][0]===fence[0]&&marker[1].length>=fence.length){output.push('<pre><code>'+escape(code.join('\n'))+'</code></pre>');fence=null;code=[];}else code.push(line);continue;}
      if(marker){flush();fence=marker[1];continue;}
      const rawBlock=line.match(/^\s{0,3}<([a-z][\w-]*)\b/i);
      if(rawBlock&&htmlBlocks.has(rawBlock[1].toLowerCase())){flush();htmlTag=rawBlock[1];emitHTML(line);continue;}
      if(!line.trim()){flush();continue;}
      const heading=line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*$/);
      if(heading){flush();output.push('<h'+heading[1].length+'>'+inline(heading[2])+'</h'+heading[1].length+'>');continue;}
      if(/^\s*(?:\*\s*){3,}$|^\s*(?:-\s*){3,}$|^\s*(?:_\s*){3,}$/.test(line)){flush();output.push('<hr>');continue;}
      const bullet=line.match(/^\s*(?:[-+*]|(\d+)[.)])\s+(.+)$/);
      if(bullet){if(paragraph.length)flush();const type=bullet[1]?'ol':'ul';if(list!==type){if(list)output.push('</'+list+'>');output.push('<'+type+'>');list=type;}output.push('<li>'+inline(bullet[2])+'</li>');continue;}
      const quote=line.match(/^\s*>\s?(.*)$/);
      if(quote){flush();output.push('<blockquote>'+inline(quote[1])+'</blockquote>');continue;}
      if(list)flush();paragraph.push(line);
    }
    if(htmlLines.length)output.push(inline(htmlLines.join('\n')));
    if(fence)output.push('<pre><code>'+escape(code.join('\n'))+'</code></pre>');flush();return output.join('\n');
  }
  function previewURL(value,image=false){
    let url=String(value||'').trim();
    // Some imported README files contain a Markdown link inside an HTML URL.
    // Repair only this preview attribute; the original source stays literal.
    const wrapped=url.match(/^\[[^\]]*\]\((https?:\/\/[^\s]+)\)$/i);
    if(wrapped)url=wrapped[1];
    url=url.replace(/\\&/g,'&');
    return (image?/^https?:\/\//i:/^(?:https?:\/\/|mailto:|#)/i).test(url)&&!/[\u0000-\u0020\u007f]/.test(url)?url:null;
  }
  function safePreview(source){
    // Template contents remain inert until AFTER validation. Unlike parsing a
    // live document, this cannot fetch an unvalidated image/srcset or run code.
    const template=document.createElement('template');template.innerHTML=renderHTML(source);
    for(const node of [...template.content.querySelectorAll('*')]){
      const tag=node.localName;
      if(!allowed.has(tag)){node.remove();continue;}
      const attrs=Object.fromEntries([...node.attributes].map(attr=>[attr.name,attr.value]));
      for(const attr of [...node.attributes])node.removeAttribute(attr.name);
      if(attrs.title)node.setAttribute('title',attrs.title);
      if(/^(?:left|center|right|justify)$/i.test(attrs.align||''))node.style.textAlign=attrs.align.toLowerCase();
      if(tag==='a'){
        const url=previewURL(attrs.href);
        if(url){node.setAttribute('href',url);node.setAttribute('target','_blank');node.setAttribute('rel','noopener noreferrer');}
      }
      if(tag==='img'){
        const url=previewURL(attrs.src,true);
        if(!url){node.replaceWith(document.createTextNode(attrs.alt||'[Image unavailable]'));continue;}
        node.setAttribute('src',url);node.setAttribute('alt',attrs.alt||'');node.setAttribute('referrerpolicy','no-referrer');node.setAttribute('decoding','async');
        for(const key of ['width','height']){
          const size=String(attrs[key]||'').match(/^(\d{1,4})(px|%)?$/i);
          if(size&&+size[1]>0){const unit=size[2]==='%'?'%':'px';node.style[key]=Math.min(+size[1],unit==='%'?100:4096)+unit;}
        }
      }
    }
    return template.content;
  }
  let timer,panel,toolbar,previewControls,controlEvents,scrollTask,currentId=null,preview=false,sourceNodes=null,sourceValue,sourceHTML,sourceEditable,sourceScroll=0,sourceScrollLeft=0,sourceRange=null;
  let pageSize='a4',landscape=false,flatPage=false,pageTask=0,resizeObserver,lastWidth=0,zoom=100,basePageWidth=0;
  const paperSizes={a3:[297,420],a4:[210,297],a5:[148,210],a6:[105,148],b5:[176,250],letter:[216,279],legal:[216,356],tabloid:[279,432],executive:[184,267],novel:[152.4,228.6]};
  function visiblePageIndex(){
    const editor=document.getElementById('editor'),pages=panel?.querySelectorAll('.local-markdown-page-slot');
    if(!editor||!pages?.length)return 0;
    if(editor.scrollTop<=1)return 0;
    if(editor.scrollHeight-editor.clientHeight-editor.scrollTop<=2)return pages.length-1;
    const anchor=editor.getBoundingClientRect().top+editor.clientHeight/2;
    let low=0,high=pages.length-1;
    while(low<high){const middle=(low+high)>>1;if(pages[middle].getBoundingClientRect().bottom<anchor)low=middle+1;else high=middle;}
    return low;
  }
  function updatePageIndicator(){
    if(!preview||!previewControls||panel.hasAttribute('aria-busy'))return;
    const count=panel.querySelectorAll('.local-markdown-page-slot').length;
    const label='Page '+(count?visiblePageIndex()+1:0)+' / '+count,node=previewControls.querySelector('.local-markdown-page-count');
    if(node.textContent!==label)node.textContent=label;
  }
  function schedulePageIndicator(){if(!scrollTask)scrollTask=root.requestAnimationFrame(()=>{scrollTask=null;updatePageIndicator();});}
  function applyZoom(){
    panel.style.setProperty('--md-zoom',zoom/100);
    panel.style.setProperty('--md-canvas-width',Math.ceil(basePageWidth*zoom/100+16)+'px');
    previewControls.querySelector('.local-markdown-zoom-value').textContent=zoom+'%';
    previewControls.querySelector('[data-md-zoom="out"]').disabled=zoom<=50;
    previewControls.querySelector('[data-md-zoom="in"]').disabled=zoom>=200;
  }
  function changeZoom(delta){
    if(!preview)return;
    const editor=document.getElementById('editor'),previous=zoom;
    const page=panel.querySelectorAll('.local-markdown-page-slot')[visiblePageIndex()];
    const anchor=editor.getBoundingClientRect().top+editor.clientHeight/2;
    const offset=page?(anchor-page.getBoundingClientRect().top)/(previous/100):0;
    zoom=Math.max(50,Math.min(200,zoom+delta));applyZoom();
    if(page)editor.scrollTop+=page.getBoundingClientRect().top+offset*zoom/100-anchor;
    updatePageIndicator();root.updateEditorScrollThumb?.(false);
  }
  function paperRatio(size=pageSize,wide=landscape){const [width,height]=paperSizes[size]||paperSizes.a4;return wide?width/height:height/width;}
  function current(){const file=root.LmLocalFileProject?.currentFile?.();return file&&isMarkdown(file.name)?file:null;}
  function isDocument(item){return Boolean(item&&root.LmLocalFileProject?.active()?.data.files.some(file=>file.id===item.id&&isMarkdown(file.name)));}
  // File source and editor HTML are different formats. Never infer loaded source
  // from persisted editor metadata, which can outlive the original file read.
  const loadedSources=new Set();
  function rememberSource(item){if(item)loadedSources.add(item.id);}
  function hasSource(item){return Boolean(item&&loadedSources.has(item.id));}
  function encodeSource(value){return '<p>'+escape(String(value??''))+'</p>';}
  function captureSource(){
    if(!current())return undefined;
    if(preview)return sourceValue;
    const editor=document.getElementById('editor');
    if(!editor)return undefined;
    // Use the normal editor cleaner for transient highlights, without exporting
    // preview pages or normalizing Markdown indentation / trailing whitespace.
    const clone=editor.cloneNode(true);
    if(typeof unwrapHighlights==='function')unwrapHighlights(clone);
    clone.querySelectorAll('.hindi-pending-virama-boundary, [data-lm-pending-virama-boundary]').forEach(node=>node.remove());
    return (clone.textContent||'').replace(/\r\n?/g,'\n');
  }
  function sourceText(item){
    const container=document.createElement('div');container.innerHTML=item?.content||'';
    const text=node=>{
      if(node.nodeType===3)return node.nodeValue||'';
      if(node.nodeName==='BR')return '\n';
      if(node.childNodes.length===1&&node.firstChild.nodeName==='BR')return '';
      return [...node.childNodes].map(text).join('');
    };
    return [...container.childNodes].map(text).join('\n');
  }
  function textPosition(element,offset){
    const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);let node;
    while(node=walker.nextNode()){if(offset<=node.length)return [node,offset];offset-=node.length;}
    return [element,element.childNodes.length];
  }
  function sliceBlock(block,start,end){
    if(block.nodeType===3)return document.createTextNode(block.textContent.slice(start,end));
    const range=document.createRange(),from=textPosition(block,start),to=textPosition(block,end);
    range.setStart(...from);range.setEnd(...to);
    const clone=block.cloneNode(false);clone.append(range.cloneContents());return clone;
  }
  async function paginate(){
    if(!preview||!panel)return;
    const version=++pageTask,editor=document.getElementById('editor');
    panel.classList.toggle('is-flat-page',flatPage);
    const dimensions=paperSizes[pageSize]||paperSizes.a4;
    const preferredWidth=flatPage?794:(landscape?dimensions[1]:dimensions[0])/210*794;
    const width=Math.max(120,Math.min(preferredWidth,editor.clientWidth-24)),height=width*paperRatio();
    basePageWidth=width;applyZoom();
    panel.style.setProperty('--md-page-width',width+'px');panel.style.setProperty('--md-page-height',height+'px');
    panel.style.setProperty('--md-page-padding',Math.max(10,width*.075)+'px');
    const blocks=[...safePreview(sourceValue).childNodes];panel.replaceChildren(...blocks);
    const images=[...panel.querySelectorAll('img')];
    if(images.length){
      let timedOut=false,timeout;
      const ready=images.map(image=>image.complete?Promise.resolve():new Promise(resolve=>{
        const finish=()=>{image.removeEventListener('load',finish);image.removeEventListener('error',finish);resolve();if(timedOut&&image.naturalWidth&&preview&&version===pageTask)queuePages();};
        image.addEventListener('load',finish);image.addEventListener('error',finish);
      }));
      await Promise.race([Promise.all(ready),new Promise(resolve=>{timeout=setTimeout(()=>{timedOut=true;resolve();},2000);})]);
      clearTimeout(timeout);if(!preview||version!==pageTask)return;
    }
    panel.replaceChildren();let body,count=0,lastYield=performance.now();
    const addPage=()=>{
      const page=document.createElement('article');page.className='local-markdown-page';page.setAttribute('aria-label','Page '+(++count));
      body=document.createElement('div');body.className='local-markdown-page-content';
      const number=document.createElement('span');number.className='local-markdown-page-number';number.textContent=String(count);number.setAttribute('aria-hidden','true');
      const slot=document.createElement('div');slot.className='local-markdown-page-slot';
      page.append(body,number);slot.append(page);panel.append(slot);
    };
    addPage();
    const fits=()=>body.scrollHeight<=body.clientHeight+1;
    if(flatPage){
      body.append(...blocks);
      panel.style.setProperty('--md-flat-height',panel.querySelector('.local-markdown-page').offsetHeight+'px');
    }
    for(let index=0;!flatPage&&index<blocks.length;index++){
      if(!preview||version!==pageTask)return;
      const block=blocks[index];if(block.nodeType===3&&!block.textContent.trim())continue;
      body.append(block);
      if(!fits()){
        block.remove();if(body.childNodes.length)addPage();
        body.append(block);
        if(!fits()){
          // Text ranges cannot represent images. Keep a large mixed HTML block
          // intact and accessible instead of dropping its non-text children.
          if(block.nodeName==='IMG'||block.querySelector?.('img')){block.classList.add('local-markdown-media-block');continue;}
          block.remove();const blockText=block.textContent,length=blockText.length;let start=0;
          if(!length){block.style&&(block.style.maxHeight=body.clientHeight+'px',block.style.overflow='auto');body.append(block);}
          while(start<length){
            let low=start+1,high=length,best=start;
            while(low<=high){const middle=Math.floor((low+high)/2),piece=sliceBlock(block,start,middle);body.append(piece);const fit=fits();piece.remove();if(fit){best=middle;low=middle+1;}else high=middle-1;}
            if(best===start)best=start+1;
            // Avoid splitting a surrogate pair or a combining character sequence.
            if(best<length&&/[\uDC00-\uDFFF\p{M}]/u.test(blockText[best])){while(best>start&&/[\uDC00-\uDFFF\p{M}]/u.test(blockText[best]))best--;}
            if(best<=start)best=start+1;
            body.append(sliceBlock(block,start,best));start=best;
            if(start<length){addPage();if(count%8===0||performance.now()-lastYield>=12){await new Promise(resolve=>setTimeout(resolve,0));lastYield=performance.now();if(!preview||version!==pageTask)return;}}
          }
        }
      }
      if(index%20===19||performance.now()-lastYield>=12){await new Promise(resolve=>setTimeout(resolve,0));lastYield=performance.now();if(!preview||version!==pageTask)return;}
    }
    panel.removeAttribute('aria-busy');lastWidth=editor.clientWidth;updatePageIndicator();root.updateEditorScrollThumb?.(false);
  }
  function queuePages(){if(preview){panel.setAttribute('aria-busy','true');void paginate();}}
  function setView(value){
    if(!panel||!toolbar)return;
    const editor=document.getElementById('editor');
    if(value&&!preview){
      sourceValue=getCleanEditorText();sourceHTML=root.LmLocalMarkdown.sourceHTML(sourceValue);sourceScroll=editor.scrollTop;sourceScrollLeft=editor.scrollLeft;sourceEditable=editor.getAttribute('contenteditable');
      const selection=root.getSelection();sourceRange=selection?.rangeCount&&editor.contains(selection.anchorNode)?selection.getRangeAt(0).cloneRange():null;
      sourceNodes=document.createDocumentFragment();sourceNodes.append(...editor.childNodes);editor.append(panel);editor.setAttribute('contenteditable','false');editor.setAttribute('aria-readonly','true');
    }
    if(!value&&preview){
      root.closeCustomSelects?.();
      ++pageTask;panel.remove();
      if(sourceNodes&&editor.isConnected){editor.replaceChildren(sourceNodes);editor.scrollTop=sourceScroll;editor.scrollLeft=sourceScrollLeft;}
      if(sourceEditable===null)editor.removeAttribute('contenteditable');else editor.setAttribute('contenteditable',sourceEditable);
      editor.removeAttribute('aria-readonly');
      if(sourceRange){const selection=root.getSelection();selection?.removeAllRanges();selection?.addRange(sourceRange);}
      sourceNodes=null;sourceValue=sourceHTML=undefined;sourceRange=null;
      root.updateEditorScrollThumb?.(false);
    }
    const changed=preview!==Boolean(value);preview=Boolean(value);panel.hidden=!preview;
    previewControls.hidden=!preview;document.body.classList.toggle('is-local-markdown-preview',preview);
    editor.classList.toggle('has-markdown-pages',preview);
    document.getElementById('editor-wrap')?.classList.toggle('local-markdown-preview-open',preview);
    toolbar.querySelectorAll('[data-md-view]').forEach(button=>{const active=(button.dataset.mdView==='preview')===preview;button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));});
    previewControls.querySelector('.local-markdown-paper-controls').hidden=!preview;
    if(preview)root.syncCustomSelects?.(previewControls);
    if(preview&&changed){editor.scrollTop=0;queuePages();}
  }
  function sync(){
    const file=current(),wrap=document.getElementById('editor-wrap');
    if(!wrap||!file){if(preview)setView(false);toolbar?.remove();panel?.remove();previewControls?.remove();controlEvents?.abort();resizeObserver?.disconnect();toolbar=panel=previewControls=null;currentId=null;wrap?.classList.remove('has-local-markdown','local-markdown-preview-open');return;}
    wrap.classList.add('has-local-markdown');
    if(!toolbar){
      toolbar=document.createElement('div');toolbar.className='local-markdown-toolbar';toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Markdown view');
      for(const [mode,label] of [['source','Markdown Source'],['preview','Preview']]){const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.mdView=mode;button.onclick=()=>setView(mode==='preview');toolbar.append(button);}
      const controls=document.createElement('span');controls.className='local-markdown-paper-controls';
      const size=document.createElement('select');size.id='localMarkdownPageSize';size.setAttribute('aria-label','Preview page size');
      for(const [value,label] of [['a3','A3'],['a4','A4'],['a5','A5'],['a6','A6'],['b5','B5'],['letter','Letter'],['legal','Legal'],['tabloid','Tabloid'],['executive','Executive'],['novel','6 × 9 in']]){const option=document.createElement('option');option.value=value;option.textContent=label;size.append(option);}
      size.value=pageSize;size.onchange=()=>{pageSize=size.value;queuePages();};
      const sizeControl=document.createElement('span');sizeControl.className='local-markdown-size-control';sizeControl.hidden=flatPage;sizeControl.append(size);
      const orientation=document.createElement('select');orientation.id='localMarkdownOrientation';orientation.setAttribute('aria-label','Preview orientation');
      for(const label of ['Portrait','Landscape','Flat Page']){const option=document.createElement('option');option.value=label;option.textContent=label;orientation.append(option);}
      orientation.value=flatPage?'Flat Page':landscape?'Landscape':'Portrait';orientation.onchange=()=>{flatPage=orientation.value==='Flat Page';if(!flatPage)landscape=orientation.value==='Landscape';sizeControl.hidden=flatPage;queuePages();};
      controls.append(orientation,sizeControl);
      previewControls=document.createElement('div');previewControls.className='local-markdown-preview-controls';previewControls.setAttribute('role','group');previewControls.setAttribute('aria-label','Preview zoom and pages');previewControls.hidden=true;
      const out=document.createElement('button');out.type='button';out.dataset.mdZoom='out';out.textContent='−';out.title='Zoom out';out.setAttribute('aria-label','Zoom out');out.onclick=()=>changeZoom(-10);
      const level=document.createElement('span');level.className='local-markdown-zoom-value';level.textContent=zoom+'%';level.setAttribute('aria-label','Preview zoom');
      const zoomIn=document.createElement('button');zoomIn.type='button';zoomIn.dataset.mdZoom='in';zoomIn.textContent='+';zoomIn.title='Zoom in';zoomIn.setAttribute('aria-label','Zoom in');zoomIn.onclick=()=>changeZoom(10);
      const count=document.createElement('span');count.className='local-markdown-page-count';count.setAttribute('role','status');count.setAttribute('aria-live','polite');count.textContent='Page — / —';previewControls.append(out,level,zoomIn,count,controls);wrap.append(previewControls);
      root.initCustomSelects?.(previewControls);
      panel=document.createElement('section');panel.className='local-markdown-preview';panel.setAttribute('aria-label','Markdown print pages');panel.tabIndex=0;wrap.append(toolbar);
      controlEvents=new AbortController();document.getElementById('editor').addEventListener('scroll',schedulePageIndicator,{passive:true,signal:controlEvents.signal});
      if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(()=>{const width=document.getElementById('editor')?.clientWidth;if(preview&&width!==lastWidth){lastWidth=width;queuePages();}});resizeObserver.observe(document.getElementById('editor'));}
    }
    if(currentId!==file.id){if(preview)setView(false);currentId=file.id;preview=false;}
    setView(preview);
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(sync,60);}
  document.addEventListener('input',event=>{if(event.target.closest?.('#editor')&&current())schedule();});
  for(const type of ['beforeinput','paste','drop'])document.addEventListener(type,event=>{
    if(preview&&event.target.closest?.('#editor')){event.preventDefault();event.stopImmediatePropagation();}
  },true);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&event.target.closest?.('.local-markdown-paper-controls .lm-custom-select'))return;if(preview&&(event.key==='Escape'||(event.ctrlKey||event.metaKey)&&['f','h'].includes(event.key.toLowerCase())))setView(false);},true);
  document.fonts?.addEventListener('loadingdone',queuePages);
  root.LmLocalMarkdown=Object.freeze({isMarkdown,isDocument,sourceText,sourceHTML:encodeSource,rememberSource,hasSource,captureSource,renderHTML,safePreview,schedule,sync,setView,paperRatio,
    beforeRender(){if(preview)setView(false);},previewText:()=>preview?sourceValue:undefined,previewHTML:()=>preview?sourceHTML:undefined});
})(window);
