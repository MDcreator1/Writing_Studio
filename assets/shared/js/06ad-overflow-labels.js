'use strict';
(function(){
  const selector='.naming-chapter-empty.naming-existing-toggle-row > span, #chapter-panel .chap-title';
  const running=new Map();
  const detachObserver = new MutationObserver(() => {
    for (const label of running.keys()) if (!label.isConnected) stop(label);
  });
  function stop(label){
    running.get(label)?.cancel();running.delete(label);label?.classList.remove('is-overflow-reading');
    if (!running.size) detachObserver.disconnect();
  }
  function start(label){
    stop(label);
    if(!label||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    let copy=label.querySelector(':scope > .overflow-label-copy');
    if(!copy){
      // Preserve the existing title markup and listeners rather than rebuild it.
      copy=document.createElement('span');copy.className='overflow-label-copy';
      while(label.firstChild)copy.append(label.firstChild);
      label.append(copy);
    }
    const distance=copy.scrollWidth-label.clientWidth;
    if(distance<=1)return;
    label.title=copy.textContent;label.classList.add('is-overflow-reading');
    const duration=Math.max(1800,distance*35);
    running.set(label,copy.animate([
      {transform:'translateX(0)',offset:0},
      {transform:'translateX(0)',offset:.15},
      {transform:`translateX(-${distance}px)`,offset:.85},
      {transform:`translateX(-${distance}px)`,offset:1}
    ],{duration:duration+1000,iterations:Infinity,direction:'alternate',easing:'linear'}));
    if (running.size === 1) detachObserver.observe(document.body, { childList: true, subtree: true });
  }
  document.addEventListener('pointerover',event=>{
    const label=event.target.closest(selector);if(label&&!label.contains(event.relatedTarget))start(label);
  });
  document.addEventListener('pointerout',event=>{
    const label=event.target.closest(selector);if(label&&!label.contains(event.relatedTarget))stop(label);
  });
  window.addEventListener('blur',()=>{for(const label of running.keys())stop(label);});
  window.addEventListener('resize',()=>{for(const label of running.keys())stop(label);},{passive:true});
})();
