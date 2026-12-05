/* v222 inside the live preview: a click on a card opens its box in the editor */
(function(){
  document.addEventListener('click',function(e){var c=e.target.closest('.l2-card');if(!c||e.target.closest('button,input,textarea,a'))return;
    try{if(window.parent&&window.parent.ceJump)window.parent.ceJump(c.dataset.n);}catch(x){}});
  document.addEventListener('submit',function(e){e.preventDefault();},true);
})();
