import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import http from 'node:http';
import {ownerConfig} from '../src/owner.mjs';
import {NexusStore} from '../src/store.mjs';
import {makeServer} from '../src/server.mjs';

const ORIGIN='https://nexus.example.test';
const KEY=randomBytes(32).toString('base64url');
const MOCK={mode:'mock',provider:'openai',text:'Synthetic test',synthetic:true};
const cfg=()=>ownerConfig({NEXUS_ORIGIN:ORIGIN,NEXUS_OWNER_KEY:KEY});
async function fixture(t){
 let now=Date.now();
 const store=new NexusStore(':memory:',{seed:false}),server=makeServer(store,{config:cfg(),clock:()=>now});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>server.close(r));store.close();});
 const url='http://127.0.0.1:'+server.address().port;
 const call=(p,{method='GET',data,origin=ORIGIN,cookie,host='nexus.example.test'}={})=>new Promise((resolve,reject)=>{
  const payload=data===undefined?undefined:JSON.stringify(data);
  const req=http.request(url+p,{method,headers:{Host:host,...(origin?{Origin:origin}:{}),...(cookie?{Cookie:cookie}:{}),...(payload!==undefined?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}:{})}},res=>{
    let raw='';res.setEncoding('utf8');res.on('data',c=>raw+=c);res.on('end',()=>resolve({status:res.statusCode,headers:{get:n=>Array.isArray(res.headers[n])?res.headers[n][0]:res.headers[n]},json:async()=>JSON.parse(raw)}));
  });req.on('error',reject);req.end(payload);
 });
 const login=async()=>{const r=await call('/api/login',{method:'POST',data:{key:KEY}});assert.equal(r.status,200);return r.headers.get('set-cookie');};
 return {store,call,login,advance:ms=>now+=ms};
}
test('owner mode rejects partial configs, HTTP origins and nonrandom-format keys',()=>{
 assert.equal(ownerConfig({}),null);
 for(const env of [{NEXUS_ORIGIN:ORIGIN},{NEXUS_OWNER_KEY:KEY},{NEXUS_ORIGIN:'http://nexus.example.test',NEXUS_OWNER_KEY:KEY},{NEXUS_ORIGIN:ORIGIN+'/extra',NEXUS_OWNER_KEY:KEY},{NEXUS_ORIGIN:ORIGIN,NEXUS_OWNER_KEY:'weak'}])assert.throws(()=>ownerConfig(env));
});
test('owner mode redirects unauthenticated app, protects API and nonlogin assets',async t=>{
 const {call}=await fixture(t);
 const index=await call('/');assert.equal(index.status,303);assert.equal(index.headers.get('location'),'/login');
 assert.equal((await call('/login')).status,200);
 for(const p of ['/api/status','/api/sessions','/app.js','/sw.js'])assert.equal((await call(p)).status,401);
});
test('owner login, secure session cookie, CSRF and host protection',async t=>{
 const {call,login}=await fixture(t);
 const set=await login();for(const flag of ['HttpOnly','Secure','SameSite=Strict','Path=/'])assert.ok(set.includes(flag));
 const cookie=set.split(';')[0];
 assert.equal((await call('/api/status',{cookie})).status,200);
 assert.equal((await call('/api/status',{cookie,host:'evil.example'})).status,403);
 assert.equal((await call('/api/sessions',{cookie,method:'POST',data:{},origin:'https://evil.example'})).status,403);
 assert.equal((await call('/api/sessions',{cookie,method:'POST',data:{},origin:''})).status,403);
 const good=await call('/api/sessions',{cookie,method:'POST',data:{}});assert.equal(good.status,201);
 const x=await good.json();
 assert.equal((await call('/api/sessions/'+x.id+'/run',{cookie,method:'POST',data:{...MOCK,mode:'live'}})).status,403);
 assert.equal((await call('/api/sessions/'+x.id+'/run',{cookie,method:'POST',data:MOCK})).status,200);
});
test('logout immediately revokes server-side session; expiry denies old cookies',async t=>{
 const {call,login,advance}=await fixture(t);
 const cookie=(await login()).split(';')[0];
 const r=await call('/api/logout',{cookie,method:'POST',data:{}});assert.equal(r.status,200);
 assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
 assert.equal((await call('/api/status',{cookie})).status,401);
 const other=(await login()).split(';')[0];advance(12*60*60*1000+1);
 assert.equal((await call('/api/status',{cookie:other})).status,401);
});
test('global owner login throttling and recovery',async t=>{
 const {call,login,advance}=await fixture(t);
 for(let i=0;i<5;i++)assert.equal((await call('/api/login',{method:'POST',data:{key:'bad'}})).status,401);
 assert.equal((await call('/api/login',{method:'POST',data:{key:KEY}})).status,429);
 advance(60001);assert.ok(await login());
});
test('handoff digest binds exact history, target and session; stale consent fails atomically',()=>{
 const store=new NexusStore(':memory:',{seed:false});
 try{
  const s=store.create('A'),other=store.create('B');
  store.run(s.id,MOCK);store.run(other.id,MOCK);
  const p=store.previewTransfer(s.id,'google');
  assert.equal(p.required,true);assert.equal(p.messages.length,2);assert.equal(p.messages[0].text,MOCK.text);
  assert.throws(()=>store.run(other.id,{...MOCK,provider:'google',confirmTransfer:true,transferDigest:p.digest}),{code:'TRANSFER_CONSENT_REQUIRED'});
  store.run(s.id,{...MOCK,text:'New synthetic instruction'});
  assert.throws(()=>store.run(s.id,{...MOCK,provider:'google',confirmTransfer:true,transferDigest:p.digest}),{code:'TRANSFER_CONSENT_REQUIRED'});
  assert.equal(store.get(s.id).messages.length,4);assert.equal(store.status().usage.google.used,0);
  const fresh=store.previewTransfer(s.id,'google');
  const done=store.run(s.id,{...MOCK,provider:'google',confirmTransfer:true,transferDigest:fresh.digest});
  assert.equal(done.handoffs.length,1);assert.equal(done.handoffs[0].message_count,4);
  assert.equal(done.handoffs[0].digest,fresh.digest);
  assert.ok(!JSON.stringify(done.handoffs).includes(MOCK.text));
  assert.match(done.messages.at(-1).text,/4 tin nhắn/);
  const returnPreview=store.previewTransfer(s.id,'openai');
  const returned=store.run(s.id,{...MOCK,confirmTransfer:true,transferDigest:returnPreview.digest});
  assert.equal(returned.messages[1].thread_id,returned.messages.at(-1).thread_id);
  assert.equal(returned.handoffs.length,2);
 } finally{store.close();}
});
test('owner mode rejects malformed JSON and nonboolean fallback opts',async t=>{
 const {call,login}=await fixture(t);const cookie=(await login()).split(';')[0];
 assert.equal((await call('/api/sessions',{cookie,method:'POST',data:null})).status,400);
 const x=await (await call('/api/sessions',{cookie,method:'POST',data:{}})).json();
 for(const extra of [{creditFallback:'true'},{background:1}])assert.equal((await call('/api/sessions/'+x.id+'/run',{cookie,method:'POST',data:{...MOCK,...extra}})).status,403);
});
