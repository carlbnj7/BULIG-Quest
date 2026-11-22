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
