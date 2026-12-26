const menuToggle = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('#main-nav');

menuToggle?.addEventListener('click', () => {
  const isOpen = mainNav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(isOpen));
  menuToggle.setAttribute('aria-label', isOpen ? '메뉴 닫기' : '메뉴 열기');
});

mainNav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  mainNav.classList.remove('open');
  menuToggle?.setAttribute('aria-expanded', 'false');
  menuToggle?.setAttribute('aria-label', '메뉴 열기');
}));

document.querySelectorAll('.inquiry-form').forEach(form=>{
 let last=null;
 form.addEventListener('submit',async event=>{
 event.preventDefault();const status=form.querySelector('.form-status'),button=form.querySelector('button[type="submit"]');
 const body=JSON.stringify({...Object.fromEntries(new FormData(form).entries()),source:'omogari',category:form.dataset.category});
 if(!last||last.body!==body)last={body,id:crypto.randomUUID()};
 button.disabled=true;status.className='form-status';status.textContent='접수 중…';
 try{const response=await fetch('/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...JSON.parse(body),requestId:last.id})});
 const result=await response.json();if(!response.ok||result.ok!==true||!result.id)throw Error('failed');
 status.className='form-status success';status.textContent='접수 완료 · 상담번호 '+result.id;form.reset();last=null;
 }catch(e){status.className='form-status error';status.textContent='접수 확인 실패. 잠시 후 동일 내용으로 다시 시도해 주세요.';}finally{button.disabled=false;}
 });
});
