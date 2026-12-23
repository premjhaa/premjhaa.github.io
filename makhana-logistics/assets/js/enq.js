(function(){
  'use strict';
  var KEY='mk_enq_v1', UKEY='mk_trade_v1';
  function read(k,d){try{return JSON.parse(localStorage.getItem(k))||d;}catch(e){return d;}}
  function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
  var list=read(KEY,[]), user=read(UKEY,null);
  var drawer=document.getElementById('enq-drawer'), scrim=document.getElementById('enq-scrim'), modal=document.getElementById('acct-modal');
  function paint(){
    document.querySelectorAll('.cart-count').forEach(function(e){e.textContent=list.length;});
    var b=document.getElementById('enq-items');
    if(b) b.innerHTML=list.length?list.map(function(x,i){
      return '<div class="enq-line"><b>'+x+'</b><button type="button" data-i="'+i+'" aria-label="Remove '+x+'">&times;</button></div>';
    }).join(''):'<p class="enq-note">Nothing on the list yet. Add a flavour to start an enquiry.</p>';
    write(KEY,list);
  }
  function openDrawer(){if(!drawer)return;drawer.hidden=false;scrim.hidden=false;document.body.classList.add('enq-lock');}
  function closeAll(){if(drawer)drawer.hidden=true;if(modal)modal.hidden=true;if(scrim)scrim.hidden=true;document.body.classList.remove('enq-lock');}
  function paintUser(){
    var s=document.getElementById('trade-signed'), f=document.getElementById('trade-form');
    if(!s||!f)return;
    if(user){s.hidden=false;f.hidden=true;document.getElementById('trade-name').textContent=user.company+' ('+user.email+')';}
    else{s.hidden=true;f.hidden=false;}
  }
  document.addEventListener('click',function(e){
    var a=e.target.closest('[data-enq]');
    if(a){var nm=a.getAttribute('data-name');if(list.indexOf(nm)<0)list.push(nm);paint();openDrawer();return;}
    if(e.target.closest('#enq-open')){openDrawer();return;}
    if(e.target.closest('#acct-open')){if(modal){modal.hidden=false;scrim.hidden=false;document.body.classList.add('enq-lock');paintUser();}return;}
    if(e.target.closest('[data-enq-close]')||e.target===scrim){closeAll();return;}
    var rm=e.target.closest('[data-i]');
    if(rm){list.splice(+rm.getAttribute('data-i'),1);paint();}
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape')closeAll();});
  var f=document.getElementById('trade-form');
  if(f)f.addEventListener('submit',function(e){
    e.preventDefault();
    var d=new FormData(f), err=document.getElementById('trade-err');
    var em=(d.get('email')||'').trim(), pw=d.get('password')||'', co=(d.get('company')||'').trim();
    if(co.length<2){err.textContent='Add your business name.';err.hidden=false;return;}
    if(!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(em)){err.textContent='That email does not look right.';err.hidden=false;return;}
    if(pw.length<8){err.textContent='Use at least 8 characters.';err.hidden=false;return;}
    err.hidden=true;user={company:co,email:em};write(UKEY,user);paintUser();
  });
  var out=document.getElementById('trade-out');
  if(out)out.addEventListener('click',function(){user=null;write(UKEY,null);paintUser();});
  paint();paintUser();
})();
