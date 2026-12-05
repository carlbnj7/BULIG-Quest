/* Page flags: CSS used html:has(...) and body:has(...), which make the phone re-check the whole page on every change (lag).
   This sets the same flags as classes on <html> and <body> once, then again only when the page changes. */
(()=>{if(window.__hf)return;window.__hf=1;const F=[["hf-install-bar",".install-bar"],["hf-sidebar",".sidebar"],["hf-lc-sheet",".lc-sheet"],["hf-deck-bar",".deck-bar"],["hf-tk-sheet",".tk-sheet"],["hf-body-np-printing","body.np-printing"],["hf-body-l1-page","body.l1-page"],["hf-l1-start-app",".l1-start-app"],["hf-hp-open",".hp-open"],["hf-body-view-report-card","body.view-report_card"],["hf-data-hello","[data-hello]"],["hf-sd-wrap",".sd-wrap"],["hf-pupil-tabbar",".pupil-tabbar"],["hf-body-activity-page","body.activity-page"],["hf-tour-help-dock",".tour-help-dock"],["hf-body-login-page-lsky-m","body.login-page.lsky-m"],["hf-body-login-page-lsky-a","body.login-page.lsky-a"],["hf-body-login-page-lsky-e","body.login-page.lsky-e"],["hf-body-login-page-class-lsky","body.login-page[class*=\"lsky-\"]"],["hf-body-demo-page","body.demo-page"]],h=document.documentElement,b=document.body;let q=0;
const run=()=>{q=0;for(const[c,s]of F){let on=false;try{on=!!document.querySelector(s);}catch(e){}if(h.classList.contains(c)!==on){h.classList.toggle(c,on);b.classList.toggle(c,on);}}};
run();new MutationObserver(()=>{if(!q)q=requestAnimationFrame(run);}).observe(b,{childList:true,subtree:true,attributes:true,attributeFilter:['class','data-hello']});})();
/* Smooth on school phones: decorative loops (floating friends, twinkles, glowing buttons) play 3 times, then rest.
   Loops that show something is happening (loading, recording, spinners, the mic) keep going. */
(()=>{if(window.__hfa||!document.getAnimations)return;window.__hfa=1;
const KEEP=/spin|rec|mic|load|boot|dot|bar|tick|wave|meter|tour|pulse-rec|l1-pulse|mc-pulse|rsPulse|wcPulse|typing/i;let t=0;
const cap=()=>{t=0;try{for(const a of document.getAnimations()){if(!a.animationName||KEEP.test(a.animationName))continue;const g=a.effect&&a.effect.getTiming();if(g&&g.iterations===Infinity)a.effect.updateTiming({iterations:3});}}catch(e){}};
const later=()=>{if(!t)t=setTimeout(cap,800);};
addEventListener('load',cap);setTimeout(cap,3000);new MutationObserver(later).observe(document.body,{childList:true,subtree:true});})();
