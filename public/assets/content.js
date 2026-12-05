/* Content › Modules and activities: show the choice fields only for a multiple-choice activity, and show the picture
   chosen for "Replace" or "Add a picture" before it is saved. */
(function(){
  var kind=document.querySelector('[data-ce-kind]');
  if(kind){
    var sync=function(){document.querySelectorAll('[data-ce-for]').forEach(function(el){
      el.hidden=(' '+el.getAttribute('data-ce-for')+' ').indexOf(' '+kind.value+' ')<0;
      var ch=el.querySelector('textarea[name=choices]');if(ch)ch.closest('label').hidden=kind.value!=='choice';
      var r=el.querySelector('input[name=right]');if(r)r.previousSibling.textContent=kind.value==='exact'?'The right answer':'The right answer (type it the same as the choice)';
    });};
    kind.addEventListener('change',sync);sync();
  }
  document.querySelectorAll('.ce-file input[type=file]').forEach(function(inp){
    inp.addEventListener('change',function(){
      var lab=inp.closest('.ce-file'),fig=inp.closest('.ce-pic'),f=inp.files&&inp.files[0];
      if(!lab)return;lab.classList.toggle('has',!!f);
      if(!f||!fig)return;
      if(f.size>4*1024*1024){alert('This picture is bigger than 4 MB. Choose a smaller one.');inp.value='';lab.classList.remove('has');return;}
      var img=fig.querySelector('img');
      if(!img){img=document.createElement('img');img.alt='New picture';var ph=fig.querySelector('.ce-noimg');if(ph)ph.replaceWith(img);else fig.prepend(img);}
      var rd=new FileReader();rd.onload=function(){img.src=rd.result;};rd.readAsDataURL(f);
    });
  });
})();
/* v222 the card editor: show the fields for the way each card is answered; show the chosen package's name */
(function(){
  document.querySelectorAll('.ce-own').forEach(function(card){
    var sync=function(){var r=card.querySelector('input[type=radio][name^=kind]:checked');if(!r)return;var k=r.value;
      card.querySelectorAll('.ce-kind').forEach(function(l){l.classList.toggle('on',l.contains(r));});
      card.querySelectorAll('[data-ce-card-for]').forEach(function(el){el.hidden=(' '+el.getAttribute('data-ce-card-for')+' ').indexOf(' '+k+' ')<0;});};
    card.addEventListener('change',function(ev){if(ev.target.name&&ev.target.name.indexOf('kind')===0)sync();});sync();
  });
  document.querySelectorAll('.ce-file-big input[type=file]').forEach(function(inp){inp.addEventListener('change',function(){var s=inp.parentNode.querySelector('[data-ce-fname]');if(s&&inp.files[0])s.textContent=inp.files[0].name;});});
})();
/* v222 live preview: the real pupil card screen beside the editor, redrawn as the Administrator types */
(function(){
  var side=document.querySelector('[data-ce-pv]'),form=document.getElementById('ce-edit');if(!side||!form)return;
  var frame=side.querySelector('iframe'),cur=1,timer=null;
  function send(){var f=document.createElement('form');f.method='post';f.action='index.php';f.target='cepv';f.hidden=true;
    new FormData(form).forEach(function(v,k){if(v instanceof File)return;var i=document.createElement('input');i.type='hidden';i.name=k;i.value=k==='action'?'ce_preview':v;f.appendChild(i);});
    document.body.appendChild(f);f.submit();f.remove();side.classList.add('busy');}
  function later(){clearTimeout(timer);timer=setTimeout(send,700);}
  function goTo(n){try{var d=frame.contentDocument;if(!d)return;var cards=[].slice.call(d.querySelectorAll('.l2-card'));var i=cards.findIndex(function(c){return c.dataset.n==String(n);});
    var deck=d.querySelector('[data-l2-deck]');var dots=deck&&deck.previousElementSibling?deck.previousElementSibling.querySelectorAll('button'):[];if(i>=0&&dots[i])dots[i].click();}catch(e){}}
  frame.addEventListener('load',function(){side.classList.remove('busy');goTo(cur);});
  form.addEventListener('input',later);form.addEventListener('change',function(e){if(e.target.type!=='file')later();});
  form.addEventListener('focusin',function(e){var c=e.target.closest('[data-ce-n]');if(c&&c.dataset.ceN!=cur){cur=c.dataset.ceN;goTo(cur);}});
  window.ceJump=function(n){var c=document.getElementById('card-'+n);if(c){cur=n;c.scrollIntoView({behavior:'smooth',block:'start'});c.classList.add('ce-flash');setTimeout(function(){c.classList.remove('ce-flash');},1200);}};
  send();
})();
