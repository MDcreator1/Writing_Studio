'use strict';
const { spawn } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const http = require('node:http');
async function serveFixture(req,res){
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname.split('/').some(part=>part==='..')||!/^\/(?:tmp\/storage-browser-test\.html|[a-z-]+\.html|assets\/[a-zA-Z0-9_./-]+)$/.test(pathname)){res.writeHead(404).end();return;}
  try{
    const content=await fs.promises.readFile(path.join(__dirname,'..',pathname));
    const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'}[path.extname(pathname)];
    res.writeHead(200,{'Content-Type':type||'application/octet-stream'}).end(content);
  }catch{res.writeHead(404).end();}
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const fixture=http.createServer(serveFixture);
  await new Promise((resolve,reject)=>fixture.once('error',reject).listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+fixture.address().port;
  let apiServer,engine;
  let apiPort;
  if((process.argv.includes('--database')||process.argv.includes('--stability'))){
    const {PGlite}=require('../server/node_modules/@electric-sql/pglite');
    const {migrate}=await import('../server/src/db.js');
    const {createApi,tokenDigest}=await import('../server/src/http.js');
    engine=new PGlite();let queue=Promise.resolve();
    const database={withClient(action){const task=queue.then(()=>action({query:(sql,params)=>!params&&sql.includes(';')?engine.exec(sql):engine.query(sql,params)}));queue=task.catch(()=>{});return task;}};
    await migrate(database);
    apiServer=createApi({database,instanceId:randomUUID(),tokens:new Map([[tokenDigest('browser-synthetic-token'),randomUUID()]]),allowedOrigins:[origin],rateLimit:3000});
    await new Promise(resolve=>apiServer.listen(0,'127.0.0.1',resolve));apiPort=apiServer.address().port;
  }
  const browser = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--no-first-run', '--disable-gpu', '--remote-debugging-port=9238',
    `--user-data-dir=${path.join(os.tmpdir(), 'lekhak-m2-cdp-' + Date.now())}`, 'about:blank'
  ], { windowsHide: true, stdio: 'ignore' });
  let socket;
  try {
    let pages;
    for (let i = 0; i < 40; i++) {
      try { pages = await (await fetch('http://127.0.0.1:9238/json')).json(); break; } catch { await sleep(250); }
    }
    if (!pages) throw new Error('Test Chrome did not start');
    socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let id = 0;
    const requests = new Map();
    socket.onmessage = event => { const response = JSON.parse(event.data); if(response.method==='Runtime.exceptionThrown')console.error(JSON.stringify(response.params.exceptionDetails)); if (requests.has(response.id)) { requests.get(response.id)(response); requests.delete(response.id); } };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const requestId = ++id;
      const timer = setTimeout(() => { requests.delete(requestId); reject(new Error('CDP timeout')); }, 15000);
      requests.set(requestId, response => { clearTimeout(timer); response.error ? reject(new Error(JSON.stringify(response.error))) : resolve(response.result); });
      socket.send(JSON.stringify({ id: requestId, method, params }));
    });
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride',{width:process.argv.includes('--mobile')?390:1280,height:900,deviceScaleFactor:1,mobile:process.argv.includes('--mobile')});
    const query=new URLSearchParams();if(process.argv.includes('--legacy'))query.set('legacy','1');if(apiPort)query.set(process.argv.includes('--stability')?'stabilityPort':'apiPort',String(apiPort));
    if(process.argv.includes('--preview-smoke'))query.set('previewSmoke','1');
    await send('Page.navigate', { url: origin+'/tmp/storage-browser-test.html?' + query });
    let result = '',lastStage;
    for (let i = 0; i < 600; i++) {
      await sleep(200);
      const response = await send('Runtime.evaluate', { expression: '({text:document.getElementById("result")?.textContent,stage:window.__testStage,previewClick:window.__previewClickRequested,keyboard:Boolean(window.__databaseKeyboardSaveRequested),screenshot:window.__databaseScreenshotRequested})', returnByValue: true });
      const observed=response.result.value || {};
      if(process.argv.includes('--progress')&&observed.stage!==lastStage){lastStage=observed.stage;console.log('STAGE '+lastStage);}
      result=observed.text || '';
      if(observed.previewClick){
        const {x,y}=observed.previewClick;
        for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
        await send('Runtime.evaluate',{expression:'window.__previewClickRequested=null'});
      }
      if(observed.screenshot==='database-editor'){
        const screenshot=await send('Page.captureScreenshot',{format:'png'});
        fs.writeFileSync(path.join(__dirname,'../tmp/database-editor.png'),Buffer.from(screenshot.data,'base64'));
        await send('Runtime.evaluate',{expression:'window.__databaseScreenshotRequested=false'});
      }
      if(observed.keyboard){
        await send('Runtime.evaluate',{expression:'window.__databaseKeyboardSaveRequested=false'});
        await send('Input.dispatchKeyEvent',{type:'keyDown',modifiers:2,windowsVirtualKeyCode:83,nativeVirtualKeyCode:83,key:'s',code:'KeyS'});
        await send('Input.dispatchKeyEvent',{type:'keyUp',modifiers:0,windowsVirtualKeyCode:83,nativeVirtualKeyCode:83,key:'s',code:'KeyS'});
      }
      if (/BROWSER_PASS|BROWSER_FAIL/.test(result)) break;
    }
    console.log(result);
    if(!result.includes('BROWSER_PASS')){
      const state=await send('Runtime.evaluate',{expression:'({stage:window.__testStage,frames:[...document.querySelectorAll("iframe")].map(f=>({dialogs:[...f.contentDocument.querySelectorAll("dialog[open],.lm-app-panel")].map(n=>n.innerText.slice(0,1000)),db:f.contentWindow.LmDatabaseEditor?.current(),errors:f.contentWindow.__testErrors}))})',returnByValue:true});
      console.log(JSON.stringify(state.result?.value));
    }
    if (!result.includes('BROWSER_PASS')) process.exitCode = 1;
    await send('Browser.close');
  } finally {
    socket?.close();
    browser.kill();
    fixture.close();
    if(apiServer)await new Promise(resolve=>apiServer.close(resolve));
    if(engine)await engine.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
