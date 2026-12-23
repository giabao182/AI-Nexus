'use strict';
const $=id=>document.getElementById(id);
const names={openai:'GPT / Codex',google:'Gemini / AGY'};
const symbols={openai:'G',google:'✦'};
const errors={LIVE_DISABLED:'Kết nối thật đang bị khóa.',EMERGENCY_STOP:'Đang tạm dừng tất cả tác vụ.',STEP_LIMIT:'Đã đạt giới hạn 8 lượt mô phỏng của hội thoại.',QUOTA_EXHAUSTED:'Đã hết hạn mức mô phỏng.',TRANSFER_CONSENT_REQUIRED:'Cần xác nhận chuyển context.',SYNTHETIC_ONLY:'Chỉ được sử dụng dữ liệu giả lập.',NOT_FOUND:'Không tìm thấy hội thoại.',INVALID_MESSAGE:'Tin nhắn không hợp lệ.',INVALID_TITLE:'Tên hội thoại không hợp lệ.'};
let sessions=[],active=null,status=null,view='chat',busy=false,dialogResolve=null,toastTimer;
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
async function api(path,method='GET',data){
 const opts={method,cache:'no-store'};
 if(data!==undefined){opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(data);}
 let res;
 try{res=await fetch(path,opts);}catch{throw Error('Không kết nối được máy chủ local.');}
 const obj=await res.json();
 if(res.status===401&&obj.error==='AUTH_REQUIRED'){location.replace('/login');throw Error('Phiên đăng nhập đã hết hạn.');}
 if(!res.ok){const e=Error(errors[obj.error]||obj.error||'Thao tác thất bại');e.code=obj.error;throw e;}
 return obj;
}
function flash(text){$('toast').textContent=text;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3600);}
function setBusy(value){busy=value;updateComposer();}
function updateComposer(){
 const turns=active?.messages.filter(m=>m.role==='assistant').length||0;
 $('send').disabled=busy||!active||!$('message').value.trim()||!status||status.paused||turns>=status.maxTurns;
 $('message').disabled=busy||!active||status?.paused===true;
 $('provider').disabled=busy||!active;
 $('sessionMenu').disabled=!active||busy;
 $('newSession').disabled=busy;
 $('newMobile').disabled=busy;
 $('turnCount').textContent=active&&status?turns+'/'+status.maxTurns+' lượt':'';
 $('message').placeholder=status?.paused?'Tác vụ đang tạm dừng…':'Nhập tác vụ mô phỏng…';
}
function setSidebar(open){$('sidebar').classList.toggle('open',open);$('overlay').classList.toggle('visible',open);}
function showView(next){
 view=next;
 for(const v of ['chat','agents','settings'])$(v+'View').classList.toggle('hidden',v!==view);
 document.querySelectorAll('[data-view]').forEach(n=>n.classList.toggle('selected',n.dataset.view===view));
 $('pageTitle').textContent={chat:'Hội thoại',agents:'Agents',settings:'Cài đặt'}[view];
 setSidebar(false);
}
function setProvider(p){$('provider').value=p;$('providerSymbol').textContent=symbols[p];}
function icon(provider){return el('div','agent-icon '+provider,symbols[provider]);}
function refreshList(){
 $('sessions').replaceChildren();$('sessionCount').textContent=sessions.length;
 sessions.forEach(s=>{
  const b=el('button','session-item'+(active?.id===s.id?' active':''));
  b.append(el('span','','▤'),el('span','session-name',s.title),el('span','session-count',String(s.turns)));
  b.title=s.title;b.disabled=busy;
  b.addEventListener('click',()=>openSession(s.id));
  $('sessions').append(b);
 });
}
function markdownPlain(container,text){
 for(const line of text.split('\n')){
  if(!line.trim())continue;
  const p=el('p');
  line.split(/(\*\*[^*]+\*\*)/g).forEach(part=>{
   if(part.startsWith('**')&&part.endsWith('**'))p.append(el('strong','',part.slice(2,-2)));
   else p.append(document.createTextNode(part));
  });
  container.append(p);
 }
}
function renderChat(scroll=false){
 $('sessionTitle').textContent=active?.title||'Hội thoại mới';
 const turns=active?.messages.filter(m=>m.role==='assistant')||[];
 const unique=new Set(turns.map(m=>m.provider)).size;
 $('sessionMeta').textContent=active?unique+' agent đã chạy · '+turns.length+' lượt · Session riêng':'Chọn hội thoại hoặc tạo mới';
 const timeline=$('timeline');timeline.replaceChildren();
 if(!active||!active.messages.length){
  const empty=el('div','empty');empty.append(el('h3','','Bạn muốn bắt đầu việc gì?'),el('p','','Chọn GPT hoặc Gemini và gửi một tác vụ giả lập. Lịch sử sẽ được lưu trong cùng hội thoại.'));
  const b=el('button','suggest','Thử: Lập kế hoạch dự án mẫu');b.onclick=()=>{$('message').value='Lập kế hoạch triển khai một dự án mẫu.';updateComposer();$('message').focus();};empty.append(b);timeline.append(empty);
 }else for(const m of active.messages){
  if(m.role==='user'){
   const row=el('div','message user');row.append(el('div','user-card',m.text));timeline.append(row);continue;
  }
  const row=el('div','message assistant'),content=el('div','agent-message'),head=el('div','message-heading');
  head.append(el('strong','',names[m.provider]),el('span','sim-badge','MÔ PHỎNG'));
  content.append(head);
  if(m.handoff)content.append(el('div','handoff-line','⇄  Context handoff đã được xác nhận'));
  const txt=el('div','message-text');markdownPlain(txt,m.text);content.append(txt);row.append(icon(m.provider),content);timeline.append(row);
 }
 updateComposer();
 if(scroll)requestAnimationFrame(()=>$('chatScroll').scrollTop=$('chatScroll').scrollHeight);
 else $('chatScroll').scrollTop=0;
}
function renderStatus(){
 if(!status)return;
 $('agentCards').replaceChildren();
 for(const p of ['openai','google']){
  const c=el('article','agent-card'),head=el('div','agent-card-head'),des=el('div');
  des.append(el('h3','',names[p]),el('small','',p==='openai'?'ChatGPT Business Standard':'Google AI Pro'));
  head.append(icon(p),des);c.append(head);
  c.append(el('span','locked','LIVE LOCKED'),el('p','',p==='openai'?'OSS SIWC: chờ xác minh quyền và kiến trúc runtime.':'ACP được công bố; chưa cấu hình tài khoản thật.'));
  const u=status.usage[p],r=el('div','meter-row');r.append(el('span','','Lượt mô phỏng'),el('span','',u.used+'/'+u.limit));c.append(r);
  const meter=el('progress','usage-progress');meter.value=u.used;meter.max=u.limit;meter.setAttribute('aria-label','Lượt mô phỏng của '+names[p]);meter.classList.add(p);c.append(meter);
  $('agentCards').append(c);
 }
 $('logout').hidden=!status.ownerProtected;
 $('pause').textContent=status.paused?'Tiếp tục':'Dừng';
 $('pause').setAttribute('aria-label',status.paused?'Tiếp tục tác vụ mô phỏng':'Dừng tất cả tác vụ mô phỏng');
 updateComposer();
}
async function refresh(){
 [sessions,status]=await Promise.all([api('/api/sessions'),api('/api/status')]);refreshList();renderStatus();
}
async function openSession(id){
 if(busy)return;
 try{setBusy(true);active=await api('/api/sessions/'+id);localStorage.setItem('nexus-active',id);setProvider(active.messages.at(-1)?.provider||'openai');showView('chat');refreshList();renderChat();}catch(e){flash(e.message);}finally{setBusy(false);refreshList();}
}
async function createSession(){
 if(busy)return;setBusy(true);
 try{
  active=await api('/api/sessions','POST',{});localStorage.setItem('nexus-active',active.id);$('message').value='';setProvider('openai');await refresh();showView('chat');renderChat();flash('Đã tạo hội thoại mới.');
 }catch(e){flash(e.message);}finally{setBusy(false);refreshList();}
}
function closeDialog(result){
 if($('dialog').open)$('dialog').close();
 const resolve=dialogResolve;dialogResolve=null;if(resolve)resolve(result);
}
function ask({title,description,inputValue,actions,transfer}){
 if($('dialog').open)closeDialog(null);
 const b=$('dialogBody');b.replaceChildren(el('h3','',title),el('p','',description));
 if(transfer?.length)b.append(el('pre','handoff-preview',transfer.map(m=>names[m.provider]+' · '+(m.role==='user'?'Bạn':'Agent')+'\n'+m.text).join('\n\n')));
 let field;
 if(inputValue!==undefined){field=el('input');field.value=inputValue;field.maxLength=100;field.setAttribute('aria-label','Tên hội thoại');b.append(field);}
 const row=el('div','dialog-actions');
 const items=[['Hủy',null,'outline-button'],...actions];
 for(const [label,val,cls] of items){const button=el('button',cls,label);button.onclick=()=>closeDialog(val==='input'?field.value:val);row.append(button);}
 b.append(row);$('dialog').showModal();if(field){field.focus();field.select();}
 return new Promise(resolve=>{dialogResolve=resolve;});
}
$('dialog').addEventListener('cancel',e=>{e.preventDefault();closeDialog(null);});
async function send(e){
 e.preventDefault();if(busy||!active)return;
 const text=$('message').value.trim(),provider=$('provider').value;
 if(!text)return;
 setBusy(true);
 try{
  const transfer=await api('/api/sessions/'+active.id+'/handoff','POST',{provider});
  const action=await ask({transfer:transfer.messages,title:transfer.required?'Chuyển context sang '+names[provider]+'?':'Xác nhận tác vụ mô phỏng',description:transfer.required?'Xem nội dung giả lập bên dưới trước khi xác nhận chuyển context. Không có dữ liệu gửi đến nhà cung cấp.':'Chỉ gửi ví dụ giả lập, không nhập dữ liệu công ty, thông tin cá nhân hay bí mật. Không có AI thật.',actions:[['Xác nhận','yes','primary-button']]});
  if(action!=='yes')return;
  active=await api('/api/sessions/'+active.id+'/run','POST',{mode:'mock',provider,text,synthetic:true,confirmTransfer:transfer.required,transferDigest:transfer.digest,creditFallback:false,background:false});
  if(active.title==='Hội thoại mới'&&active.messages.length===2){try{active=await api('/api/sessions/'+active.id,'PATCH',{title:text.slice(0,50)});}catch{}}
  $('message').value='';await refresh();renderChat(true);
 }catch(e){flash(e.message);}finally{setBusy(false);refreshList();}
}
async function options(){
 if(!active||busy)return;
 const choice=await ask({title:'Quản lý hội thoại',description:active.title,actions:[['Đổi tên','rename','primary-button'],['Xóa','delete','danger-button']]});
 if(choice==='rename'){
  const name=await ask({title:'Đổi tên hội thoại',description:'Đặt tên riêng cho session.',inputValue:active.title,actions:[['Lưu','input','primary-button']]});
  if(name===null)return;
  try{active=await api('/api/sessions/'+active.id,'PATCH',{title:name});await refresh();renderChat();}catch(e){flash(e.message);}
 }else if(choice==='delete'){
  const confirm=await ask({title:'Xóa hội thoại?',description:'Xóa lịch sử mô phỏng đã lưu trong session này. Không hoàn tác.',actions:[['Xóa','yes','danger-button']]});
  if(confirm!=='yes')return;
  try{await api('/api/sessions/'+active.id,'DELETE');active=null;await refresh();if(sessions[0])await openSession(sessions[0].id);else await createSession();}catch(e){flash(e.message);}
 }
}
$('composer').addEventListener('submit',send);
$('message').addEventListener('input',updateComposer);
$('provider').addEventListener('change',()=>{$('providerSymbol').textContent=symbols[$('provider').value];});
$('sessionMenu').onclick=options;
$('newSession').onclick=createSession;$('newMobile').onclick=createSession;
$('menu').onclick=()=>setSidebar(true);$('closeSidebar').onclick=()=>setSidebar(false);$('overlay').onclick=()=>setSidebar(false);
document.querySelectorAll('[data-view]').forEach(n=>n.onclick=()=>showView(n.dataset.view));
$('pause').onclick=async()=>{
 if(!status)return;
 const next=!status.paused;
 if(!next&&await ask({title:'Tiếp tục mô phỏng?',description:'Chỉ mở lại mock agent; kết nối thật vẫn khóa.',actions:[['Tiếp tục','yes','primary-button']]})!=='yes')return;
 try{status=await api('/api/pause','POST',{paused:next});renderStatus();flash(next?'Đã dừng tất cả tác vụ mô phỏng.':'Đã tiếp tục chế độ mô phỏng.');}catch(e){flash(e.message);}
};
$('logout').onclick=async()=>{try{await api('/api/logout','POST',{});localStorage.removeItem('nexus-active');location.replace('/login');}catch(e){flash(e.message);}};
async function init(){
 try{
  await refresh();
  const saved=localStorage.getItem('nexus-active');const id=sessions.find(s=>s.id===saved)?.id||sessions[0]?.id;
  if(id)await openSession(id);else await createSession();
 }catch(e){flash(e.message);renderChat();}
}
window.addEventListener('pageshow',e=>{if(e.persisted&&status?.ownerProtected)location.reload();});
init();
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
