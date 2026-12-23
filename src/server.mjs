import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NexusStore, GateError } from './store.mjs';

const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const pub=path.join(base,'public');
const staticFiles=new Map([['/','index.html'],['/style.css','style.css'],['/app.js','app.js'],['/manifest.webmanifest','manifest.webmanifest'],['/sw.js','sw.js'],['/icon-192.png','icon-192.png'],['/icon-512.png','icon-512.png']]);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'};
const MAX=32768;
async function body(req){
  if(!String(req.headers['content-type']||'').startsWith('application/json'))throw new GateError('JSON_REQUIRED',415);
  let size=0,chunks=[];
  for await(const c of req){size+=c.length;if(size>MAX)throw new GateError('BODY_TOO_LARGE',413);chunks.push(c);}
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new GateError('INVALID_JSON',400);}
}
export function makeServer(store){
  return http.createServer(async(req,res)=>{
    const headers={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'Cache-Control':'no-store'};
    const json=(s,obj)=>{res.writeHead(s,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj));};
    try{
      // The preview is intentionally loopback only, not an authenticated production host.
      if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||''))return json(403,{error:'LOCAL_ONLY'});
      if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return json(403,{error:'ORIGIN_DENIED'});
      let url=new URL(req.url,'http://'+req.headers.host),p=url.pathname,m=req.method;
      if(p==='/api/status'&&m==='GET')return json(200,store.status());
      if(p==='/api/sessions'&&m==='GET')return json(200,store.list());
      if(p==='/api/sessions'&&m==='POST'){const b=await body(req);return json(201,store.create(b.title||'Hội thoại mới'));}
      if(p==='/api/pause'&&m==='POST'){const b=await body(req);return json(200,store.pause(b.paused));}
      let match=p.match(/^\/api\/sessions\/([a-f0-9-]+)(\/run)?$/);
      if(match){const id=match[1];if(match[2]&&m==='POST')return json(200,store.run(id,await body(req)));
        if(!match[2]&&m==='GET')return json(200,store.get(id));
        if(!match[2]&&m==='PATCH')return json(200,store.rename(id,(await body(req)).title));
        if(!match[2]&&m==='DELETE')return json(200,store.remove(id));}
      if(m==='GET'&&staticFiles.has(p)){
        const f=staticFiles.get(p);res.writeHead(200,{...headers,'Content-Type':mime[path.extname(f)]});
        return res.end(fs.readFileSync(path.join(pub,f)));
      }
      return json(404,{error:'NOT_FOUND'});
    }catch(e){return json(e?.status||500,{error:e instanceof GateError?e.code:'INTERNAL_ERROR'});}
  });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  fs.mkdirSync(path.join(base,'data'),{recursive:true,mode:0o700});
  const store=new NexusStore(path.join(base,'data/nexus.sqlite'));
  const server=makeServer(store);
  server.listen(8787,'127.0.0.1',()=>console.log('AI Nexus mock preview: http://127.0.0.1:8787'));
  for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>server.close(()=>{store.close();process.exit(0);}));
}
