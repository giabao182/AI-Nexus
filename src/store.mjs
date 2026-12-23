import { DatabaseSync } from 'node:sqlite';
import { randomUUID, createHash } from 'node:crypto';
import { PROVIDERS as AGENTS, mockReply } from './mock-adapters.mjs';
const LIMIT=8, QUOTA=20;
const now=()=>new Date().toISOString();
export class GateError extends Error {
  constructor(code,status=400){super(code);this.code=code;this.status=status;}
}
function deny(code,status){throw new GateError(code,status);}
export class NexusStore {
  constructor(file=':memory:', {seed=true}={}){
    this.db=new DatabaseSync(file);
    this.db.exec(`
      PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,title TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT,session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,role TEXT NOT NULL,provider TEXT NOT NULL,text TEXT NOT NULL,thread_id TEXT NOT NULL,handoff INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value INTEGER NOT NULL);
      INSERT OR IGNORE INTO settings VALUES('paused',0);
      CREATE TABLE IF NOT EXISTS usage(provider TEXT PRIMARY KEY, used INTEGER NOT NULL DEFAULT 0);
      INSERT OR IGNORE INTO usage VALUES('openai',0),('google',0);
      CREATE TABLE IF NOT EXISTS handoffs(
        id INTEGER PRIMARY KEY AUTOINCREMENT,session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
        source TEXT NOT NULL,target TEXT NOT NULL,message_count INTEGER NOT NULL,digest TEXT NOT NULL,created_at TEXT NOT NULL
      );
    `);
    if(seed&&!this.db.prepare('SELECT count(*) AS n FROM sessions').get().n){
      const s=this.create('Architecture lab');
      this.run(s.id,{mode:'mock',provider:'openai',text:'Lập kế hoạch thiết kế module xác thực cho dự án mẫu.',synthetic:true});
      this.run(s.id,{mode:'mock',provider:'google',text:'Review kế hoạch vừa tạo và đề xuất các kiểm thử.',synthetic:true,confirmTransfer:true,transferDigest:this.previewTransfer(s.id,'google').digest});
    }
  }
  close(){this.db.close();}
  create(title='Hội thoại mới'){
    let id=randomUUID(),t=now();
    this.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(id,this.validTitle(title),t,t);
    return this.get(id);
  }
  validTitle(title){if(typeof title!=='string'||!title.trim()||title.length>100)deny('INVALID_TITLE');return title.trim();}
  get(id){
    const session=this.db.prepare('SELECT * FROM sessions WHERE id=?').get(id);
    if(!session)deny('NOT_FOUND',404);
    const messages=this.db.prepare('SELECT * FROM messages WHERE session_id=? ORDER BY id').all(id).map(m=>({...m,handoff:!!m.handoff}));
    return {...session,messages,handoffs:this.db.prepare('SELECT * FROM handoffs WHERE session_id=? ORDER BY id').all(id)};
  }
  list(){return this.db.prepare(`SELECT s.*, (SELECT count(*) FROM messages WHERE session_id=s.id AND role='assistant') as turns, (SELECT provider FROM messages WHERE session_id=s.id AND role='assistant' ORDER BY id DESC LIMIT 1) AS last_provider FROM sessions s ORDER BY updated_at DESC, id`).all();}
  rename(id,title){this.get(id);this.db.prepare('UPDATE sessions SET title=?,updated_at=? WHERE id=?').run(this.validTitle(title),now(),id);return this.get(id);}
  remove(id){this.get(id);this.db.prepare('DELETE FROM sessions WHERE id=?').run(id);return {ok:true};}
  status(){
    const u=Object.fromEntries(this.db.prepare('SELECT * FROM usage').all().map(r=>[r.provider,{used:r.used,limit:QUOTA}]));
    return {mode:'mock',liveEnabled:false,paused:!!this.db.prepare("SELECT value FROM settings WHERE key='paused'").get().value,usage:u,maxTurns:LIMIT,
      approvals:{openai:'BLOCKED · Actual authorization and runtime not verified',google:'BLOCKED · Actual ACP runtime not verified'}};
  }
  pause(paused){if(typeof paused!=='boolean')deny('INVALID_PAUSE');this.db.prepare("UPDATE settings SET value=? WHERE key='paused'").run(Number(paused));return this.status();}
  previewTransfer(id,provider){
    if(!AGENTS.includes(provider))deny('UNKNOWN_PROVIDER');
    const s=this.get(id),last=s.messages.filter(m=>m.role==='assistant').at(-1);
    const required=Boolean(last&&last.provider!==provider);
    const messages=required?s.messages.filter(m=>m.provider!==provider).map(({id,role,provider,text})=>({id,role,provider,text})):[];
    // Tie consent to both destination and exact transcript revision; any intervening turn invalidates it.
    const digest=required?createHash('sha256').update(JSON.stringify([id,provider,s.messages.at(-1)?.id,messages])).digest('hex'):null;
    return {required,source:required?last.provider:null,target:provider,messages,digest};
  }
  run(id,input={}){
    if(!input||typeof input!=='object'||Array.isArray(input))deny('INVALID_MESSAGE');
    if(input.mode!=='mock')deny('LIVE_DISABLED',403);
    if(this.status().paused)deny('EMERGENCY_STOP',409);
    if(input.creditFallback!==undefined&&input.creditFallback!==false)deny('PAID_FALLBACK_DISABLED',403);
    if(input.background!==undefined&&input.background!==false)deny('BACKGROUND_DISABLED',403);
    if(input.synthetic!==true)deny('SYNTHETIC_ONLY',403);
    if(!AGENTS.includes(input.provider))deny('UNKNOWN_PROVIDER');
    if(typeof input.text!=='string'||!input.text.trim()||input.text.length>4000)deny('INVALID_MESSAGE');
    const {provider}=input; const text=input.text.trim();
    const s=this.get(id), replies=s.messages.filter(m=>m.role==='assistant');
    if(replies.length>=LIMIT)deny('STEP_LIMIT',409);
    if(this.status().usage[provider].used>=QUOTA)deny('QUOTA_EXHAUSTED',429);
    const handoff=this.previewTransfer(id,provider);
    const isHandoff=handoff.required;
    if(isHandoff&&(input.confirmTransfer!==true||input.transferDigest!==handoff.digest))deny('TRANSFER_CONSENT_REQUIRED',409);
    const thread=replies.find(m=>m.provider===provider)?.thread_id||randomUUID();
    const answer=mockReply({provider,ownHistory:s.messages.filter(m=>m.provider===provider),transfer:handoff.messages});
    const t=now();
    this.db.exec('BEGIN');
    try{
      const add=this.db.prepare('INSERT INTO messages(session_id,role,provider,text,thread_id,handoff,created_at) VALUES(?,?,?,?,?,?,?)');
      add.run(id,'user',provider,text,thread,0,t);
      add.run(id,'assistant',provider,answer,thread,Number(isHandoff),t);
      if(isHandoff)this.db.prepare('INSERT INTO handoffs(session_id,source,target,message_count,digest,created_at) VALUES(?,?,?,?,?,?)').run(id,handoff.source,provider,handoff.messages.length,handoff.digest,t);
      this.db.prepare('UPDATE usage SET used=used+1 WHERE provider=?').run(provider);
      this.db.prepare('UPDATE sessions SET updated_at=? WHERE id=?').run(t,id);
      this.db.exec('COMMIT');
    }catch(e){this.db.exec('ROLLBACK');throw e;}
    return this.get(id);
  }
}
