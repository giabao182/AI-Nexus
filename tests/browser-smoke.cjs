// Optional local UI test; requires Playwright, Chromium and openssl. Test cert never deployed.
const {chromium}=require('playwright');
const {randomBytes}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const http=require('node:http'),https=require('node:https'),assert=require('node:assert/strict');

(async()=>{
 const {NexusStore}=await import('../src/store.mjs'),{makeServer}=await import('../src/server.mjs'),{ownerConfig}=await import('../src/owner.mjs');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-ui-'));
 let browser,proxy,server,store;
 try{
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',path.join(tmp,'local.key'),'-out',path.join(tmp,'local.crt'),'-subj','/CN=localhost','-days','1'],{stdio:'ignore'});
  proxy=https.createServer({key:fs.readFileSync(path.join(tmp,'local.key')),cert:fs.readFileSync(path.join(tmp,'local.crt'))},(req,res)=>{
    const backend=http.request({host:'127.0.0.1',port:server.address().port,path:req.url,method:req.method,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});
    backend.on('error',()=>{res.writeHead(502);res.end();});req.pipe(backend);
  });
  await new Promise(r=>proxy.listen(0,'127.0.0.1',r));
  const origin='https://127.0.0.1:'+proxy.address().port,key=randomBytes(32).toString('base64url');
  store=new NexusStore(':memory:',{seed:false});
  server=makeServer(store,{config:ownerConfig({NEXUS_ORIGIN:origin,NEXUS_OWNER_KEY:key})});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);
  await page.waitForURL('**/login');
  await page.locator('#ownerKey').fill(key);
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await page.waitForURL(origin+'/');
  await page.locator('#message').fill('Synthetic mobile prompt');
  await page.locator('#send').click();
  await page.getByRole('button',{name:'Xác nhận',exact:true}).click();
  await page.locator('.message.assistant').waitFor();
  await page.locator('#provider').selectOption('google');
  await page.locator('#message').fill('Review synthetic mobile prompt');
  await page.locator('#send').click();
  await page.locator('.handoff-preview').waitFor();
  assert.match(await page.locator('.handoff-preview').textContent(),/Synthetic mobile prompt/);
  await page.getByRole('button',{name:'Hủy',exact:true}).click();
  assert.equal(await page.locator('.message.assistant').count(),1);
  await page.locator('#send').click();
  await page.getByRole('button',{name:'Xác nhận',exact:true}).click();
  await page.locator('.handoff-line').waitFor();
  assert.equal(await page.locator('.message.assistant').count(),2);
  await page.locator('.mobile-nav [data-view="settings"]').click();
  await page.locator('#logout').click();
  await page.waitForURL('**/login');
  assert.equal((await page.request.get(origin+'/api/status')).status(),401);
  assert.deepEqual(errors,[]);
  console.log('PASS: 390×844 HTTPS browser smoke: login, mock turn, handoff preview/cancel/approve, logout, API denial.');
 }finally{
  if(browser)await browser.close();
  if(proxy)await new Promise(r=>proxy.close(r));
  if(server)await new Promise(r=>server.close(r));
  store?.close();fs.rmSync(tmp,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
