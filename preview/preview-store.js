// Owner-only static preview. All records stay in this browser, no provider traffic.
(() => {
const KEY='ai-nexus-private-preview-v1',LIMIT=8,QUOTA=20;
const id=()=>crypto.randomUUID(),now=()=>new Date().toISOString();
const blank=()=>({sessions:[],usage:{openai:0,google:0},paused:false});
let state;
try {state=JSON.parse(localStorage.getItem(KEY)||'null')||blank();}catch{state=blank();}
const save=()=>localStorage.setItem(KEY,JSON.stringify(state));
const err=code=>{const e=Error(code);e.code=code;throw e;};
const copy=x=>JSON.parse(JSON.stringify(x));
const create=title=>{const t=now(),s={id:id(),title:title||'Hội thoại mới',created_at:t,updated_at:t,messages:[]};state.sessions.unshift(s);save();return s;};
function get(sid){const s=state.sessions.find(x=>x.id===sid);if(!s)err('NOT_FOUND');return s;}
function run(s,b){
 if(b.mode!=='mock')err('LIVE_DISABLED');
 if(state.paused)err('EMERGENCY_STOP');
 if(b.creditFallback===true)err('PAID_FALLBACK_DISABLED');
 if(b.background===true)err('BACKGROUND_DISABLED');
 if(b.synthetic!==true)err('SYNTHETIC_ONLY');
 if(!['openai','google'].includes(b.provider))err('UNKNOWN_PROVIDER');
 if(typeof b.text!=='string'||!b.text.trim()||b.text.length>4000)err('INVALID_MESSAGE');
 const r=s.messages.filter(x=>x.role==='assistant'),last=r.at(-1),handoff=!!last&&last.provider!==b.provider;
 if(r.length>=LIMIT)err('STEP_LIMIT');
 if(state.usage[b.provider]>=QUOTA)err('QUOTA_EXHAUSTED');
 if(handoff&&b.confirmTransfer!==true)err('TRANSFER_CONSENT_REQUIRED');
 const thread=r.find(x=>x.provider===b.provider)?.thread_id||id(),t=now();
 let text=b.provider==='openai'?'**Kế hoạch thực thi mẫu**\n\n1. Xác định phạm vi và tiêu chí hoàn thành.\n2. Chia công việc thành các bước có thể kiểm thử.\n3. Tạo checklist và bàn giao cho agent review.\n\n**Bước tiếp theo:** xác nhận kế hoạch.':'**Review mô phỏng**\n\n1. Kiểm tra phạm vi và tiêu chí nghiệm thu.\n2. Bổ sung các tình huống thất bại và kiểm thử biên.\n3. Đối chiếu checklist trước khi triển khai.\n\n**Kết luận:** cần kiểm chứng khi tích hợp thật được phê duyệt.';
 if(handoff)text='Đã nhận context mô phỏng từ '+(last.provider==='openai'?'GPT / Codex':'Gemini / AGY')+'.\n\n'+text;
 s.messages.push({id:id(),role:'user',provider:b.provider,text:b.text.trim(),thread_id:thread,handoff:false,created_at:t},{id:id(),role:'assistant',provider:b.provider,text,thread_id:thread,handoff,created_at:t});
 s.updated_at=t;state.usage[b.provider]++;save();return s;
}
if(!localStorage.getItem(KEY)){const s=create('Architecture lab');run(s,{mode:'mock',provider:'openai',synthetic:true,text:'Lập kế hoạch module xác thực cho dự án giả lập.'});run(s,{mode:'mock',provider:'google',synthetic:true,text:'Review kế hoạch vừa tạo và đề xuất kiểm thử.',confirmTransfer:true});}
function status(){return {mode:'mock',liveEnabled:false,paused:state.paused,usage:Object.fromEntries(['openai','google'].map(p=>[p,{used:state.usage[p],limit:QUOTA}])),maxTurns:LIMIT};}
window.nexusPreviewAPI=async(p,m='GET',b={})=>{
 if(p==='/api/status'&&m==='GET')return copy(status());
 if(p==='/api/sessions'&&m==='GET')return copy(state.sessions.map(s=>({...s,turns:s.messages.filter(x=>x.role==='assistant').length,messages:undefined})).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)));
 if(p==='/api/sessions'&&m==='POST')return copy(create(b.title));
 if(p==='/api/pause'&&m==='POST'){if(typeof b.paused!=='boolean')err('INVALID_PAUSE');state.paused=b.paused;save();return copy(status());}
 const x=p.match(/^\/api\/sessions\/([a-f0-9-]+)(\/run)?$/);
 if(x){const s=get(x[1]);if(x[2]&&m==='POST')return copy(run(s,b));if(m==='GET')return copy(s);
  if(m==='PATCH'){if(typeof b.title!=='string'||!b.title.trim()||b.title.length>100)err('INVALID_TITLE');s.title=b.title.trim();s.updated_at=now();save();return copy(s);}
  if(m==='DELETE'){state.sessions=state.sessions.filter(t=>t.id!==s.id);save();return {ok:true};}}
 err('NOT_FOUND');
};
})();
