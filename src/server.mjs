import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NexusStore, GateError } from './store.mjs';
import { ownerConfig, createOwner } from './owner.mjs';

const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const pub=path.join(base,'public');
const staticFiles=new Map([['/','index.html'],['/login','login.html'],['/login.js','login.js'],['/style.css','style.css'],['/app.js','app.js'],['/manifest.webmanifest','manifest.webmanifest'],['/sw.js','sw.js'],['/icon-192.png','icon-192.png'],['/icon-512.png','icon-512.png']]);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'};
const MAX=32768;
async function body(req){
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||'')))throw new GateError('JSON_REQUIRED',415);
  let size=0,chunks=[];
  for await(const c of req){size+=c.length;if(size>MAX)throw new GateError('BODY_TOO_LARGE',413);chunks.push(c);}
  try{const obj=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error();return obj;}catch{throw new GateError('INVALID_JSON',400);}
}
export function makeServer(store,{config=null,clock=Date.now}={}){
  const owner=config?createOwner(config,{clock}):null;
  return http.createServer({requestTimeout:15000,headersTimeout:10000,keepAliveTimeout:5000},async(req,res)=>{
    const headers={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'Cache-Control':'no-store','Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
    if(owner)headers['Strict-Transport-Security']='max-age=31536000';
    const json=(s,obj,extra={})=>{res.writeHead(s,{...headers,...extra,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj));};
    const redirect=location=>{res.writeHead(303,{...headers,Location:location});res.end();};
    try{
      // Only a dedicated local TLS proxy may forward to this loopback server.
      const host=req.headers.host||'';
      if(owner?host!==config.host:! /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host))return json(403,{error:'HOST_DENIED'});
      const origin=owner?config.origin:'http://'+host;
      const m=req.method,write=!['GET','HEAD'].includes(m);
      if((req.headers.origin&&req.headers.origin!==origin)||(owner&&write&&req.headers.origin!==origin)||req.headers['sec-fetch-site']==='cross-site'&&write)return json(403,{error:'ORIGIN_DENIED'});
      if(!req.url.startsWith('/')||req.url.startsWith('//'))return json(400,{error:'INVALID_PATH'});
      let p=new URL(req.url,origin).pathname;
      if(owner&&p==='/api/login'&&m==='POST'){
        const result=owner.login((await body(req)).key);
        return json(result.status,result.error?{error:result.error}:{ok:true},result.cookie?{'Set-Cookie':result.cookie}:{});
      }
      if(owner&&p==='/api/logout'&&m==='POST'){
        if(!owner.authenticated(req))return json(401,{error:'AUTH_REQUIRED'});
        return json(200,{ok:true},{'Set-Cookie':owner.logout(req)});
      }
      if(owner&&!owner.authenticated(req)){
        if(p==='/')return redirect('/login');
        if(p.startsWith('/api/'))return json(401,{error:'AUTH_REQUIRED'});
        if(!['/login','/login.js','/style.css','/icon-192.png','/icon-512.png'].includes(p))return json(401,{error:'AUTH_REQUIRED'});
      }
      if(p==='/api/status'&&m==='GET')return json(200,{...store.status(),ownerProtected:!!owner});
      if(p==='/api/sessions'&&m==='GET')return json(200,store.list());
      if(p==='/api/sessions'&&m==='POST'){const b=await body(req);return json(201,store.create(b.title??'Hội thoại mới'));}
      if(p==='/api/pause'&&m==='POST'){const b=await body(req);return json(200,store.pause(b.paused));}
      let match=p.match(/^\/api\/sessions\/([a-f0-9-]+)(\/(run|handoff))?$/);
      if(match){const id=match[1];
        if(match[3]==='run'&&m==='POST')return json(200,store.run(id,await body(req)));
        if(match[3]==='handoff'&&m==='POST')return json(200,store.previewTransfer(id,(await body(req)).provider));
        if(!match[2]&&m==='GET')return json(200,store.get(id));
        if(!match[2]&&m==='PATCH')return json(200,store.rename(id,(await body(req)).title));
        if(!match[2]&&m==='DELETE')return json(200,store.remove(id));}
      if(m==='GET'&&staticFiles.has(p)){
        if(!owner&&['/login','/login.js'].includes(p))return json(404,{error:'NOT_FOUND'});
        const f=staticFiles.get(p);res.writeHead(200,{...headers,'Content-Type':mime[path.extname(f)]});
        return res.end(fs.readFileSync(path.join(pub,f)));
      }
      return json(404,{error:'NOT_FOUND'});
    }catch(e){if(!res.headersSent)return json(e?.status||500,{error:e instanceof GateError?e.code:'INTERNAL_ERROR'});res.destroy();}
  });
}
// The service account owns a separate state directory; never store cloud data in the source tree.
export function prepareDataDirectory(env=process.env){
  const configured=env.NEXUS_DATA_DIR;
  const cloud=env.NEXUS_REQUIRE_OWNER==='1';
  if(cloud&&!configured)throw Error('NEXUS_DATA_DIR required for owner deployment');
  if(configured!==undefined&&(!configured||!path.isAbsolute(configured)))throw Error('NEXUS_DATA_DIR must be absolute');
  const directory=configured||path.join(base,'data');
  fs.mkdirSync(directory,{recursive:true,mode:0o700});
  if(cloud){
    const stat=fs.lstatSync(directory);
    if(!stat.isDirectory()||(stat.mode&0o077)!==0||(process.getuid&&stat.uid!==process.getuid()))throw Error('Owner state directory must be private and owned by the service user');
    const relative=path.relative(fs.realpathSync(base),fs.realpathSync(directory));
    if(relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw Error('Owner state directory must be outside the source tree');
    for(const name of ['nexus.sqlite','nexus.sqlite-wal','nexus.sqlite-shm','nexus.sqlite-journal']){
      const filename=path.join(directory,name);
      let file;
      try{file=fs.lstatSync(filename);}catch(err){if(err.code==='ENOENT')continue;throw err;}
      if(!file.isFile()||file.nlink!==1||(file.mode&0o077)!==0||(process.getuid&&file.uid!==process.getuid()))throw Error('Unsafe SQLite state file');
    }
  }
  return directory;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const config=ownerConfig();
  // The app never listens on a public address. Private HTTPS proxy configuration is separate.
  process.umask(0o077);
  const store=new NexusStore(path.join(prepareDataDirectory(),'nexus.sqlite'));
  const server=makeServer(store,{config});
  const port=8787;
  server.listen(port,'127.0.0.1',()=>console.log(config?'AI Nexus owner-protected mock runtime (loopback only)':'AI Nexus synthetic local preview: http://127.0.0.1:8787'));
  for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>server.close(()=>{store.close();process.exit(0);}));
}
