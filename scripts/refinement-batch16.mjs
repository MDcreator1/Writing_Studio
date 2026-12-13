import { createServer } from 'node:http';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(root, '.' + path);
  try {
    if (!file.startsWith(root + sep) || !/^\/(?:[a-z-]+\.html|assets\/)/.test(path)) throw Error();
    const body = await readFile(file);
    res.setHeader('Content-Type', ({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(file)] || 'application/octet-stream');
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const profile = await mkdtemp(join(tmpdir(), 'lekhak-css-'));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'], { windowsHide:true, stdio:'ignore' });
let socket;
try {
  let port;
  for(let i=0;i<40&&!port;i++){
    try { port = Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]); } catch { await delay(150); }
  }
  if(!port) throw Error('Chrome DevTools unavailable');
  const [page] = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((yes,no)=>{socket.onopen=yes;socket.onerror=no;});
  let id=0;
  function send(method,params={}){
    return new Promise((yes,no)=>{
      const own=++id;
      const listener=event=>{const r=JSON.parse(event.data);if(r.id!==own)return;clearTimeout(timer);socket.removeEventListener('message',listener);r.error?no(Error(r.error.message)):yes(r.result);};
      const timer=setTimeout(()=>{socket.removeEventListener('message',listener);no(Error(method+' timed out'));},10000);
      socket.addEventListener('message',listener);socket.send(JSON.stringify({id:own,method,params}));
    });
  }
  const evaluate=async expression=>{
    const result=await send('Runtime.evaluate',{expression,returnByValue:true});
    if(result.exceptionDetails)throw Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const rows=[];
  for(const pageName of ['home','story-novel-project-editor','project-details','news-article-editor','ai-agents','story-novel-focus-editor','local-file-editor']){
    for(const [width,height,theme,motion] of [[1280,800,'light','no-preference'],[768,850,'dark','no-preference'],[360,420,'dark','reduce']]){
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===360});
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:motion},{name:'prefers-color-scheme',value:theme}]});
      await send('Page.enable');
      await send('Page.addScriptToEvaluateOnNewDocument',{source:'try{localStorage.setItem("lm_theme",'+JSON.stringify(theme)+');localStorage.setItem("lm_dark",'+JSON.stringify(String(theme==='dark'))+')}catch{}'}).then(async ({identifier})=>{
        await send('Page.navigate',{url:origin+'/'+pageName+'.html'});
        await delay(450);
        await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
      });
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
      rows.push({pageName,width,height,theme,motion,...await evaluate(`(()=>{
        const active=document.activeElement, vv=visualViewport;
        return { page:location.pathname, classes:document.body.className, viewport:innerWidth,
          visualHeight:vv?.height, homeHeight:document.body.style.getPropertyValue('--home-visible-height'),
          scrollWidth:document.documentElement.scrollWidth, background:getComputedStyle(document.body).backgroundColor,
          storedTheme:localStorage.getItem('lm_theme'), reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
          focus:{tag:active?.tagName,id:active?.id,visible:active?.matches(':focus-visible'),outline:getComputedStyle(active).outlineStyle},
          dialogs:[...document.querySelectorAll('dialog[open]')].map(x=>({id:x.id,modal:x.matches(':modal'),height:Math.round(x.getBoundingClientRect().height)})),
          animations:document.getAnimations().filter(a=>a.playState==='running').length };
      })()`)});
    }
  }
  await send('Page.navigate',{url:origin+'/home.html'});
  await delay(650);
  const overlayState=`(()=>{const d=document.querySelector('dialog[open]');return {open:!!d,modal:d?.matches(':modal')||false,focusInside:!!d?.contains(document.activeElement),focus:document.activeElement?.id,viewport:visualViewport.height,panelHeight:Math.round(d?.getBoundingClientRect().height||0)};})()`;
  await evaluate('document.getElementById("homeProfileButton").focus()');
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await delay(250);
  const keyboardOpened=await evaluate(overlayState);
  if(!keyboardOpened.open)await evaluate('document.getElementById("homeProfileButton").click()');
  await delay(150);
  const opened=await evaluate(overlayState);
  await send('Emulation.setDeviceMetricsOverride',{width:360,height:280,deviceScaleFactor:1,mobile:true});
  await delay(250);
  const resized=await evaluate(overlayState);
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await delay(100);
  rows.push({probe:'Home sign-in keyboard and shortened viewport',keyboardOpened,opened,resized,afterEscape:await evaluate(overlayState)});
  await writeFile(resolve(root,'docs/refinement/BATCH_16_EVIDENCE.json'),JSON.stringify(rows,null,2)+'\n');
  console.log(JSON.stringify({rows:rows.length,expanded:rows.filter(r=>r.viewport>r.width).map(r=>[r.pageName,r.width,r.viewport]),last:rows.at(-1)}));
  await send('Browser.close').catch(()=>{});
} finally { socket?.close();chrome.kill();server.close(); }
