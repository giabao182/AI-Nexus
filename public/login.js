'use strict';
const form=document.getElementById('loginForm');
form.addEventListener('submit',async e=>{
 e.preventDefault();
 const field=document.getElementById('ownerKey'),msg=document.getElementById('loginError'),button=form.querySelector('button');
 button.disabled=true;msg.textContent='';
 try{
  const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:field.value}),cache:'no-store'});
  field.value='';
  if(r.ok){location.replace('/');return;}
  msg.textContent=r.status===429?'Quá nhiều lần thử. Vui lòng đợi một phút.':'Không thể đăng nhập. Kiểm tra khóa truy cập.';
 }catch{field.value='';msg.textContent='Không kết nối được máy chủ.';}finally{button.disabled=false;}
});
