/* Map performance: keep exact geometry, but only compare nearby road samples. */
function buligRoadNearby(points){
 const bins=new Map(),size=128;
 for(const p of points){const key=Math.floor(p.y/size);if(!bins.has(key))bins.set(key,[]);bins.get(key).push(p);}
 return (x,y,r,inclusive=false)=>{
  for(let k=Math.floor((y-r)/size);k<=Math.floor((y+r)/size);k++){
   for(const p of bins.get(k)||[]){const d=Math.hypot(p.x-x,p.y-y);if(inclusive?d<=r:d<r)return true;}
  }
  return false;
 };
}
/* v205 speed: phones with few cores or little memory (or Data Saver on) keep the road maps still: no drifting clouds,
   birds, ripples or sparkles. Only the current stop's ring and Jeepy move. */
(()=>{try{const n=navigator,c=n.hardwareConcurrency||8,m=n.deviceMemory||8,sd=n.connection&&n.connection.saveData;if(c<=4||m<=4||sd)document.documentElement.classList.add('map-lite');}catch(e){}})();
/* Leave visible animation timing/styles alone; stop work beyond the viewport. */
const buligMapObservers=new WeakMap();
function buligMapAnimations(svg){
 const old=buligMapObservers.get(svg);if(old)old();
 if(!('IntersectionObserver' in window)||!svg.getAnimations)return;
 const targets=new Map();
 for(const a of svg.getAnimations({subtree:true})){
  if(!a.effect||a.effect.getTiming().iterations!==Infinity)continue;
  const el=a.effect.target;if(!el)continue;
  if(!targets.has(el))targets.set(el,{visible:true,animations:[],paused:new Set()});
  targets.get(el).animations.push(a);
 }
 if(!targets.size)return;
 function sync(s){for(const a of s.animations){
  if(document.hidden||!s.visible){if(a.playState==='running'){a.pause();s.paused.add(a);}}
  else if(s.paused.has(a)){if(a.playState==='paused')a.play();s.paused.delete(a);}
 }}
 const io=new IntersectionObserver(entries=>{for(const e of entries){const s=targets.get(e.target);if(s){s.visible=e.isIntersecting;sync(s);}}},{rootMargin:'150px'});
 const visibility=()=>targets.forEach(sync);document.addEventListener('visibilitychange',visibility);
 for(const el of targets.keys())io.observe(el);visibility();
 buligMapObservers.set(svg,()=>{io.disconnect();document.removeEventListener('visibilitychange',visibility);});
}

'use strict';
const $=(s)=>document.querySelector(s);
for(const button of document.querySelectorAll('[data-password]'))button.addEventListener('click',()=>{const input=document.getElementById(button.dataset.password);input.type=input.type==='password'?'text':'password';const shown=input.type==='text';if(button.classList.contains('lgn-eye')){button.setAttribute('aria-pressed',shown?'true':'false');button.setAttribute('aria-label',shown?'Hide password':'Show password');button.title=shown?'Hide password':'Show password';}else button.textContent=shown?'Hide':'Show';});
const narration=$('.narration');let muted=false;
if(narration){
 const synth=window.speechSynthesis,select=$('#voice-select'),info=$('#voice-info');
 function voices(){if(!synth)return;const list=synth.getVoices().filter(v=>v.lang.toLowerCase().startsWith('en'));select.replaceChildren();for(const v of list){const o=document.createElement('option');o.value=v.voiceURI;o.textContent=v.name;select.append(o);}const remembered=localStorage.getItem('bulig-voice');const preferred=list.find(v=>v.voiceURI===remembered)||list.find(v=>/female|samantha|zira|susan|karen|aria|jenny|ava|hazel/i.test(v.name));if(preferred)select.value=preferred.voiceURI;info.textContent=preferred?'Selected voice: '+preferred.name:'Choose a friendly female voice if your device provides one. Voice gender is not supplied by browsers.';}
 /* One big Listen button: Listen -> Pause -> Keep listening. Reads sentence by sentence so it can carry on where it stopped. */
 const big=narration.querySelector('[data-speech="toggle"]'),more=narration.querySelector('.narr-more');let chunks=[],at=0,state='idle',run=0;
 function setState(s){if(s==='idle'&&state!=='idle')document.dispatchEvent(new CustomEvent('bulig:speak',{detail:{type:'end'}}));state=s;if(!big)return;big.querySelector('span').textContent=s==='playing'?'Pause':s==='paused'?'Keep listening':'Listen';big.setAttribute('aria-pressed',s==='playing'?'true':'false');big.classList.toggle('is-playing',s==='playing');}
 function speakFrom(i){if(!synth){info.textContent='Narration is unavailable in this browser. Ask your teacher to read along.';return;}const my=++run;synth.cancel();if(muted){setState('idle');return;}
  const text=narration.dataset.text||'';chunks=text.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[text];at=Math.min(i,chunks.length-1);
  for(let k=at;k<chunks.length;k++){const utterance=new SpeechSynthesisUtterance(chunks[k]);utterance.voice=synth.getVoices().find(v=>v.voiceURI===select.value)||null;utterance.lang='en-US';utterance.rate=.85;utterance.pitch=1.05;
   utterance.onstart=()=>{if(my===run){at=k;document.dispatchEvent(new CustomEvent('bulig:speak',{detail:{type:'chunk',k}}));}};
   utterance.onboundary=e=>{if(my!==run||(e.name&&e.name!=='word'))return;const w=(chunks[k].slice(e.charIndex).match(/^[\p{L}\p{N}'’-]+/u)||[''])[0];if(w)document.dispatchEvent(new CustomEvent('bulig:speak',{detail:{type:'word',word:w}}));};if(k===chunks.length-1)utterance.onend=()=>{if(my===run&&state==='playing')setState('idle');};
   utterance.onerror=e=>{if(my!==run||e.error==='interrupted'||e.error==='canceled')return;info.textContent='The voice could not play. Choose another voice or ask your teacher.';setState('idle');};synth.speak(utterance);}
  setState('playing');document.dispatchEvent(new CustomEvent('bulig:speak',{detail:{type:'start',from:at}}));}
 function speak(){speakFrom(0);}
 function stop(){run++;synth?.cancel();setState('idle');}
 setInterval(()=>{if(state==='playing'&&synth&&!synth.speaking&&!synth.pending)setState('idle');},800);
 voices();if(synth)synth.addEventListener('voiceschanged',voices);select.addEventListener('change',()=>localStorage.setItem('bulig-voice',select.value));
 document.querySelectorAll('[data-speech]').forEach(b=>b.addEventListener('click',()=>{switch(b.dataset.speech){
  case 'toggle':if(state==='playing'){synth?.pause();setState('paused');setTimeout(()=>{if(state==='paused'&&synth&&!synth.paused){run++;synth.cancel();}},300);}
   else if(state==='paused'){if(synth?.paused&&synth.speaking){synth.resume();setState('playing');}else speakFrom(at);}else speak();break;
  case 'play':case 'replay':speak();break;
  case 'pause':if(synth?.paused)synth.resume();else synth?.pause();break;
  case 'stop':stop();break;
  case 'mute':muted=!muted;b.setAttribute('aria-pressed',String(muted));b.setAttribute('aria-label',muted?'Unmute narration':'Mute narration');const t=b.querySelector('span');if(t)t.textContent=muted?'Sound on':'Mute';if(muted)stop();break;}
  if(more&&b.closest('.narr-menu')&&b.dataset.speech!=='mute')more.open=false;}));
 document.addEventListener('click',e=>{if(more&&more.open&&!more.contains(e.target))more.open=false;});
 window.addEventListener('pagehide',()=>synth?.cancel());
}
const form=$('#activity-form');let draftTimer,submitting=false,drawingDirty=false;
/* Drafts: typed answers save 0.65 s after typing stops. Drawings send the whole picture, so they save at most every 15 s while drawing, and right away when the pupil leaves the page. */let draftSlow=false;function draft(slow){if(!form||form.dataset.draft!=='on'||submitting)return;if(slow&&draftTimer&&draftSlow)return;clearTimeout(draftTimer);draftSlow=!!slow;draftTimer=setTimeout(()=>{draftTimer=null;saveDraft();},slow?15000:650);}document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&draftTimer&&!submitting){clearTimeout(draftTimer);draftTimer=null;saveDraft();}});
async function saveDraft(){if(submitting||form.dataset.draft!=='on')return;const data=new FormData(form);data.set('action','draft');const status=$('#draft-status');status.textContent='Saving your draft…';try{const res=await fetch('index.php',{method:'POST',body:data,credentials:'same-origin'});const result=await res.json();if(!res.ok||!result.saved)throw new Error(result.error||'Could not save');status.textContent='Draft saved';}catch(error){status.textContent=navigator.onLine===false?'Offline · choose Submit to keep your answer on this device':'Draft not saved. Check your connection before leaving.';}}
if(form){
 /* v216 Roxanne the Timekeeper: count the seconds this activity is open in front of the pupil (stops while the page is hidden) */
 {let secs=0;const ti=document.createElement('input');ti.type='hidden';ti.name='time_secs';ti.value='0';form.append(ti);setInterval(()=>{if(document.visibilityState==='visible'&&secs<7200){secs++;ti.value=String(secs);}},1000);}
 form.addEventListener('input',()=>draft(false));
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(submitting)return;submitting=true;clearTimeout(draftTimer);
  const button=$('#submit-answer'),feedback=$('#answer-feedback'),next=$('#next-activity');const original=button?.innerHTML;
  if(button){button.disabled=true;button.textContent='Saving…';}
  const keepOffline=async()=>{const href=await window.buligOffline.queue(form);feedback.replaceChildren();feedback.className='answer-feedback success';const t=document.createElement('strong');t.textContent='Saved on this device!';const sp=document.createElement('span');sp.textContent=' It will upload when you are back online.';feedback.append(t,sp);form.dataset.draft='off';if(button)button.hidden=true;$('#draft-status').textContent='Kept on this device';next.href=href;next.hidden=false;next.focus();if(['none','perform'].includes(form.dataset.mode))location.href=href;};
  if(window.buligOffline&&navigator.onLine===false){try{await keepOffline();}catch(e){feedback.className='answer-feedback tryagain';feedback.textContent='This answer could not be kept on this device.';if(button){button.disabled=false;button.innerHTML=original;}}submitting=false;return;}
  try{
   let res;try{res=await fetch('index.php',{method:'POST',body:new FormData(form),credentials:'same-origin',headers:{Accept:'application/json'}});}catch(netError){if(window.buligOffline){await keepOffline();return;}throw netError;}
   const data=await res.json();if(!res.ok)throw new Error(data.error||'Your work could not be saved.');
   if(data.vx)setTimeout(()=>showVx(data.vx,next&&!next.hidden?next.href:(next?next.href:'')),data.saved?350:150);   /* v213 Victory / Try again */
   feedback.replaceChildren();feedback.className='answer-feedback '+(data.saved?'success':'tryagain');
   const title=document.createElement('strong');title.textContent=data.message;feedback.append(title);
   if(data.saved){
    form.dataset.draft='off';if(button)button.hidden=true;next.hidden=false;next.focus();
    $('#draft-status').textContent='Saved';
    if(data.check){feedback.innerHTML=data.check;feedback.classList.add('has-check');}/* BULIG's result card (v151): built and escaped by the server */
    else if(data.xp){const earned=document.createElement('span');earned.className='earned-xp';earned.textContent='+'+data.xp+' XP';feedback.append(earned);}
    if(['none','perform'].includes(form.dataset.mode))location.href=next.href;
   }else{if(button){button.disabled=false;button.innerHTML=original;}if(data.check){feedback.innerHTML=data.check;feedback.classList.add('has-check');feedback.scrollIntoView({block:'center',behavior:'smooth'});}else $('#response')?.focus();}   /* v181: below 2 stars, the stars and Try again */
  }catch(error){feedback.className='answer-feedback tryagain';feedback.textContent=error.message||'Check your connection and try again.';if(button){button.disabled=false;button.innerHTML=original;}}
  finally{submitting=false;}
 });
}
$('#type-answer')?.addEventListener('click',()=>{(document.querySelector('.native-card:not([hidden]) .native-answer')||$('#response'))?.focus();});
for(const select of document.querySelectorAll('[data-section-filter]'))select.addEventListener('change',()=>select.form.requestSubmit());
const canvas=$('#drawing-canvas');
/* Drawing kit (v2): crayon colours, three pen sizes, eraser, Undo (last line only), Clear and Full screen. */
if(canvas){const ctx=canvas.getContext('2d');ctx.lineCap='round';ctx.lineJoin='round';let drawing=false,erase=false,size=1;const output=$('#drawing-data'),pen=$('#pen-color'),panel=canvas.closest('.drawing-panel'),undo=[];
 if(output.value.startsWith('data:image/png')){const image=new Image();image.onload=()=>ctx.drawImage(image,0,0,canvas.width,canvas.height);image.src=output.value;}
 const scale=Math.max(1,canvas.width/600),SIZES=[3,6,12];
 function point(event){const r=canvas.getBoundingClientRect();return [(event.clientX-r.left)*canvas.width/r.width,(event.clientY-r.top)*canvas.height/r.height];}
 function save(){output.value=canvas.toDataURL('image/png');drawingDirty=true;draft(true);}
 canvas.addEventListener('pointerdown',event=>{if(form.dataset.draft!=='on')return;
  try{undo.push(ctx.getImageData(0,0,canvas.width,canvas.height));if(undo.length>15)undo.shift();}catch(e){}
  drawing=true;canvas.setPointerCapture(event.pointerId);ctx.globalCompositeOperation=erase?'destination-out':'source-over';ctx.strokeStyle=pen.value;ctx.lineWidth=SIZES[size]*scale*(erase?2.2:1);ctx.beginPath();ctx.moveTo(...point(event));ctx.lineTo(...point(event));ctx.stroke();});
 canvas.addEventListener('pointermove',event=>{if(!drawing)return;ctx.lineTo(...point(event));ctx.stroke();});
 function finish(){if(!drawing)return;drawing=false;ctx.globalCompositeOperation='source-over';save();}canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);
 $('#clear-drawing').addEventListener('click',()=>{if(form.dataset.draft!=='on')return;try{undo.push(ctx.getImageData(0,0,canvas.width,canvas.height));}catch(e){}ctx.clearRect(0,0,canvas.width,canvas.height);output.value='';draft();});
 const bar=panel&&panel.querySelector('.drawing-toolbar');
 if(bar&&form.dataset.draft==='on'){const kit=document.createElement('div');kit.className='draw-kit';
  const COLORS=[['#217c4b','Green'],['#e35d4a','Red'],['#2f6fd6','Blue'],['#f2b10c','Yellow'],['#8e5bd6','Purple'],['#2b2b2b','Black']];
  const mk=(cls,label,html)=>{const b=document.createElement('button');b.type='button';b.className=cls;b.setAttribute('aria-label',label);b.title=label;if(html)b.innerHTML=html;return b;};
  const crayons=document.createElement('div');crayons.className='dk-colors';crayons.setAttribute('role','radiogroup');crayons.setAttribute('aria-label','Crayon colour');
  const pick=b=>{crayons.querySelectorAll('.dk-c').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-checked',on?'true':'false');});};
  COLORS.forEach(([c,n],i)=>{const b=mk('dk-c',n);b.setAttribute('role','radio');b.style.setProperty('--c',c);b.addEventListener('click',()=>{pen.value=c;erase=false;er.classList.remove('on');er.setAttribute('aria-pressed','false');pick(b);});crayons.append(b);if(i===0)pick(b);});
  const sizes=document.createElement('div');sizes.className='dk-sizes';['Thin','Medium','Thick'].forEach((n,i)=>{const b=mk('dk-s'+(i===size?' on':''),n+' pen','<i></i>');b.style.setProperty('--s',(4+i*4)+'px');b.addEventListener('click',()=>{size=i;sizes.querySelectorAll('.dk-s').forEach(x=>x.classList.toggle('on',x===b));});sizes.append(b);});
  const er=mk('dk-t','Eraser','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 21h10M4 15l8-8 6 6-6 6H8z"/></svg><span>Eraser</span>');er.setAttribute('aria-pressed','false');er.addEventListener('click',()=>{erase=!erase;er.classList.toggle('on',erase);er.setAttribute('aria-pressed',String(erase));});
  const un=mk('dk-t','Undo','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg><span>Undo</span>');un.addEventListener('click',()=>{const last=undo.pop();if(!last)return;ctx.putImageData(last,0,0);save();});
  const fs=mk('dk-t','Full screen','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>Full screen</span>');
  fs.addEventListener('click',()=>{const on=!panel.classList.contains('dk-full');panel.classList.toggle('dk-full',on);document.body.classList.toggle('dk-lock',on);fs.querySelector('span').textContent=on?'Done':'Full screen';fs.setAttribute('aria-pressed',String(on));});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.classList.contains('dk-full'))fs.click();});
  kit.append(crayons,sizes,er,un,fs);bar.append(kit);bar.classList.add('has-kit');}
}
/* Drawing activities: draw in the app, or upload a photo of a paper drawing. The last one made is the answer. */
const choice=$('.draw-choice'),photoBox=$('.photo-panel');
if(choice&&photoBox){const out=$('#drawing-data'),drawPanel=$('.drawing-panel'),empty=photoBox.querySelector('.pp-empty'),done=photoBox.querySelector('.pp-done'),img=photoBox.querySelector('.pp-img'),status=photoBox.querySelector('.pp-status');
 const show=k=>{choice.querySelectorAll('.dc-tab').forEach(t=>{const on=t.dataset.dc===k;t.classList.toggle('on',on);t.setAttribute('aria-pressed',on?'true':'false');});if(drawPanel)drawPanel.hidden=k!=='draw';photoBox.hidden=k!=='photo';};
 choice.addEventListener('click',e=>{const t=e.target.closest('.dc-tab');if(t)show(t.dataset.dc);});
 const setPhoto=src=>{if(src)img.src=src;else img.removeAttribute('src');done.hidden=!src;empty.hidden=!!src;};
 /* make the photo smaller on the phone (longest side 1280 px, JPEG) so it uploads fast on mobile data */
 const shrink=file=>new Promise((ok,bad)=>{const r=new FileReader();r.onerror=bad;r.onload=()=>{const im=new Image();im.onerror=bad;im.onload=()=>{let q=.82,max=1280,url='';
   for(let i=0;i<4;i++){const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);url=c.toDataURL('image/jpeg',q);if(url.length<1400000)break;q-=.15;max=Math.round(max*.75);}
   ok(url);};im.src=r.result;};r.readAsDataURL(file);});
 photoBox.addEventListener('change',async e=>{const inp=e.target.closest('.pp-input');if(!inp||!inp.files||!inp.files[0]||form.dataset.draft!=='on')return;const f=inp.files[0];inp.value='';
  if(!/^image\//.test(f.type)){status.textContent='Please choose a photo.';return;}
  status.textContent='Getting your photo ready…';
  try{const url=await shrink(f);out.value=url;setPhoto(url);status.textContent=form.classList.contains('l1-form')?'Photo added. Check it, then send it.':'Photo added. Tell about your drawing, then submit.';
   if(canvas)canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);drawingDirty=true;draft();}
  catch(x){status.textContent='This photo could not be opened. Try another one.';}});
 if(canvas)canvas.addEventListener('pointerup',()=>{if(out.value.startsWith('data:image/png')){setPhoto('');status.textContent='';}});
}
/* Class Demo: "Lesson plan" side panel for the lesson on screen. */
const planOv=$('[data-plan]'),planBtn=$('[data-plan-open]');
if(planOv&&planBtn){const body=planOv.querySelector('.plan-body'),les=$('#demo-lesson'),tpls=[...document.querySelectorAll('.demo-template')];let back=null;
 const open=()=>{const t=tpls[+(les&&les.value)||0]||tpls[0],tpl=t&&document.querySelector('.plan-tpl[data-lesson="'+t.dataset.lesson+'"]');if(!tpl)return;
  body.replaceChildren(tpl.content.cloneNode(true));body.scrollTop=0;back=document.activeElement;planOv.hidden=false;requestAnimationFrame(()=>planOv.classList.add('on'));planOv.querySelector('.plan-x').focus({preventScroll:true});};
 const close=()=>{planOv.classList.remove('on');setTimeout(()=>{planOv.hidden=true;},220);if(back&&back.focus)back.focus({preventScroll:true});};
 planBtn.addEventListener('click',open);planOv.addEventListener('click',e=>{if(e.target===planOv||e.target.closest('[data-plan-close]'))close();});
 window.addEventListener('keydown',e=>{if(planOv.hidden)return;if(e.key==='Escape'){e.preventDefault();close();}e.stopPropagation();},true);}
const mic=$('#recognize');
if(mic){const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;const status=$('#speech-status');let recognition=null,active=false;if(!Recognition){mic.disabled=true;status.textContent='Speech recognition is unavailable here. Type your answer or ask your teacher.';}else{mic.addEventListener('click',()=>{if(active){recognition.stop();return;}recognition=new Recognition();recognition.lang='en-US';recognition.continuous=false;recognition.interimResults=true;const micEv=d=>document.dispatchEvent(new CustomEvent('bulig:mic',{detail:d}));recognition.onstart=()=>{active=true;mic.textContent='Stop listening';status.textContent='Listening…';window.speechSynthesis?.cancel();micEv({on:true});};recognition.onresult=event=>{const r=event.results[event.results.length-1];if(!r.isFinal){micEv({words:[...event.results].map(x=>x[0].transcript).join(' ')});return;}const heard=[...event.results].map(x=>x[0].transcript).join(' ').trim();micEv({heard});const target=document.querySelector('.native-card:not([hidden]) .native-answer')||$('#response');target.value=canvas&&$('.worksheet-panel')?[target.value,heard].filter(Boolean).join('\n'):heard;target.dispatchEvent(new Event('input',{bubbles:true}));$('#transcript').value=heard;status.textContent='Check the words — the microphone can mishear.';showWords($('#expected-text').value,heard);draft();};recognition.onerror=event=>{micEv({error:event.error});status.textContent=event.error==='not-allowed'?'Microphone permission was not granted. You can type your answer.':'We could not hear clearly. Try again or type your answer.';};recognition.onend=()=>{active=false;mic.textContent='Speak Answer';micEv({on:false});};try{recognition.start();}catch{status.textContent='Microphone could not start. Try typing your answer.';}});window.addEventListener('pagehide',()=>recognition?.abort());}}
function showWords(expected,heard){const el=$('#word-feedback');el.replaceChildren();if(!expected)return;const words=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean);const a=words(expected),b=words(heard),d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=0;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));const result=[];let i=a.length,j=b.length;while(i||j){if(i&&j&&d[i][j]===d[i-1][j-1]+(a[i-1]===b[j-1]?0:1)){result.push({word:a[i-1],ok:a[i-1]===b[j-1]});i--;j--;}else if(i&&d[i][j]===d[i-1][j]+1){result.push({word:a[i-1],ok:false});i--;}else{result.push({word:'+'+b[j-1],ok:false});j--;}}const p=document.createElement('p');p.textContent='Recognized word match: '+Math.round(Math.max(0,1-d[a.length][b.length]/Math.max(1,a.length))*100)+'% · Your teacher reviews pronunciation.';el.append(p);for(const item of result.reverse()){const span=document.createElement('span');span.className='word-chip'+(item.ok?'':' missed');span.textContent=item.word;el.append(span);}}

// Accessible mobile navigation drawer with focus containment and Escape dismissal.
{
 const toggle=document.querySelector('.mobile-menu-toggle'),panel=document.querySelector('.sidebar'),shade=document.querySelector('.sidebar-shade'),close=document.querySelector('.sidebar-close');
 if(toggle&&panel&&shade&&close){
  const mobile=window.matchMedia('(max-width:740px)');
  function setOpen(open,restore=true){document.body.classList.toggle('sidebar-open',open);toggle.setAttribute('aria-expanded',String(open));shade.hidden=!open;panel.inert=mobile.matches&&!open;if(open)requestAnimationFrame(()=>close.focus());else if(restore)toggle.focus();}
  toggle.addEventListener('click',()=>setOpen(true));close.addEventListener('click',()=>setOpen(false));shade.addEventListener('click',()=>setOpen(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('sidebar-open')){e.preventDefault();setOpen(false);}});
  panel.addEventListener('keydown',e=>{if(!mobile.matches||!document.body.classList.contains('sidebar-open'))return;if(e.key==='Escape'){e.preventDefault();setOpen(false);}if(e.key==='Tab'){const nodes=[...panel.querySelectorAll('a,button,input,select')].filter(x=>!x.disabled&&x.getClientRects().length);const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
  mobile.addEventListener('change',()=>setOpen(false,false));setOpen(false,false);
 }
}
function updateImageAudit(){const box=document.querySelector('.image-audit-results');if(!box)return;const imgs=[...document.querySelectorAll('[data-activity-image]')];const loaded=imgs.filter(i=>i.complete&&i.naturalWidth>0).length,failed=imgs.filter(i=>i.complete&&!i.naturalWidth).length;box.textContent=`${loaded} / ${imgs.length} pictures loaded · ${failed} failed`;}
for(const img of document.querySelectorAll('[data-activity-image]')){
 function failure(){const caption=img.closest('figure')?.querySelector('.image-load-error');if(caption)caption.hidden=false;updateImageAudit();}
 img.addEventListener('error',failure);img.addEventListener('load',updateImageAudit);if(img.complete&&!img.naturalWidth)failure();
}
updateImageAudit();

for(const grade of document.querySelectorAll('[data-grade-filter]'))grade.addEventListener('change',()=>{grade.form.querySelector('[name=section_id]').value='0';grade.form.requestSubmit();});

$('#worksheet-zoom')?.addEventListener('click',event=>{const panel=$('.worksheet-panel');const enlarged=panel.classList.toggle('enlarged');event.currentTarget.setAttribute('aria-pressed',String(enlarged));event.currentTarget.textContent=enlarged?'Fit sheet':'Enlarge sheet';});

$('#worksheet-pen')?.addEventListener('click',event=>{const pan=$('.worksheet-panel').classList.toggle('pan-mode');event.currentTarget.setAttribute('aria-pressed',String(!pan));event.currentTarget.textContent=pan?'Use pen':'Move sheet';});

// Teacher Class Demo: local slide navigation only; never submits learning actions.
const demo=document.querySelector('#class-demo');
if(demo){
 const slides=[...demo.querySelectorAll('.demo-template')],stage=$('#demo-stage'),jump=$('#demo-jump'),lesson=$('#demo-lesson');
 let current=Number(demo.dataset.start)||0;
 function showSlide(index){
  if(index<0||index>=slides.length)return;
  window.speechSynthesis?.cancel();current=index;
  const slide=slides[index];stage.replaceChildren(slide.content.cloneNode(true));stage.scrollTop=0;
  for(const img of stage.querySelectorAll('img[data-src]')){
   img.addEventListener('error',()=>{const note=img.closest('figure')?.querySelector('.image-load-error');if(note)note.hidden=false;});
   img.src=img.dataset.src;img.removeAttribute('data-src');
  }
  narration.dataset.text=slide.dataset.narration||'';
  jump.value=String(index);
  const first=slides.findIndex(s=>s.dataset.lesson===slide.dataset.lesson);lesson.value=String(first);
  $('#demo-counter').textContent='Slide '+(index+1)+' of '+slides.length;
  $('#demo-prev').disabled=index===0;$('#demo-next').disabled=index===slides.length-1;
  $('#demo-help').textContent=index===slides.length-1?'End of this level · Review any slide or exit demo':'Arrow keys move between slides · F for full screen';
  const url=new URL(location.href);url.searchParams.set('activity',slide.dataset.id);url.searchParams.set('card',slide.dataset.card||'0');history.replaceState(null,'',url);
 }
 $('#demo-prev').addEventListener('click',()=>showSlide(current-1));$('#demo-next').addEventListener('click',()=>showSlide(current+1));
 jump.addEventListener('change',()=>showSlide(Number(jump.value)));lesson.addEventListener('change',()=>showSlide(Number(lesson.value)));
 $('#demo-zoom').addEventListener('click',event=>{const enlarged=stage.classList.toggle('pictures-enlarged');event.currentTarget.setAttribute('aria-pressed',String(enlarged));event.currentTarget.textContent=enlarged?'Fit pictures':'Enlarge pictures';});
 async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(demo.requestFullscreen)await demo.requestFullscreen();else $('#demo-help').textContent='Full screen is unavailable here. Use your browser’s full-screen command.';}catch{$('#demo-help').textContent='Full screen could not open. Use your browser’s full-screen command.';}}
 $('#demo-fullscreen').addEventListener('click',fullscreen);
 document.addEventListener('fullscreenchange',()=>{$('#demo-fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
 document.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey||event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
  if(event.key==='ArrowRight'){event.preventDefault();showSlide(current+1);}else if(event.key==='ArrowLeft'){event.preventDefault();showSlide(current-1);}else if(event.key==='Home'){event.preventDefault();showSlide(0);}else if(event.key==='End'){event.preventDefault();showSlide(slides.length-1);}else if(event.key.toLowerCase()==='f'){event.preventDefault();fullscreen();}
 });
 showSlide(current);
}

// Individual picture/question cards. Stable parent activity IDs keep saved progress intact.
const nativeDeck=document.querySelector('[data-native-deck]');
if(nativeDeck){
 const cards=[...nativeDeck.querySelectorAll('.native-card')],prev=nativeDeck.querySelector('[data-native-prev]'),next=nativeDeck.querySelector('[data-native-next]'),all=document.querySelector('#response');let at=0;
 const original=nativeDeck.dataset.earlierAnswer||'';
 function collect(){if(nativeDeck.dataset.readonly==='yes'||!all)return;const lines=[...nativeDeck.querySelectorAll('.native-answer')].map(el=>'Card '+el.dataset.number+': '+el.value.trim());const hasAnswer=[...nativeDeck.querySelectorAll('.native-answer')].some(el=>el.value.trim());all.value=hasAnswer?'BULIG card answers\n'+lines.join('\n')+(original?'\nEarlier answer: '+original:''):original;all.dispatchEvent(new Event('input',{bubbles:true}));}
 for(const input of nativeDeck.querySelectorAll('.native-answer'))input.addEventListener('input',collect);
 /* Last card: Next becomes Submit (or Next / Done when nothing is written). Read-only decks stop at the last card. */
 const ro=nativeDeck.dataset.readonly==='yes',fm=form?form.dataset.mode:'',lastLabel=fm==='none'?'Next →':fm==='perform'?'Done ✓':'Submit activity ✓';
 function show(n,quiet){const from=at;at=Math.max(0,Math.min(cards.length-1,n));cards.forEach((c,i)=>{c.hidden=i!==at;});const last=at===cards.length-1;prev.disabled=at===0;prev.textContent='Back';
  next.disabled=last&&(ro||!form);next.classList.toggle('deck-submit',last&&!ro&&!!form);next.textContent=last?(ro||!form?'Last card':lastLabel):'Next card →';
  nativeDeck.querySelector('.native-counter').textContent='Card '+(at+1)+' of '+cards.length;if(narration)narration.dataset.text=cards[at].dataset.narration;window.speechSynthesis?.cancel();
  if(!quiet)document.dispatchEvent(new CustomEvent('bulig:card',{detail:{at,from,total:cards.length}}));}
 prev.addEventListener('click',()=>show(at-1));next.addEventListener('click',()=>{if(next.classList.contains('deck-submit')){form.requestSubmit();return;}show(at+1);});show(0,true);
 window.buligDeck={show:n=>show(n),get at(){return at;},cards};
}

// Level 4 fluency: time the read-aloud, listen continuously, and record words per minute with the answer.
const fluency=$('#fluency-timer');
if(fluency){const start=$('#fluency-start'),stop=$('#fluency-stop'),clock=$('#fluency-clock'),status=$('#fluency-status'),box=$('#response'),words=+fluency.dataset.words||0;const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;let began=0,tick=null,rec=null,heard=[],listening=false;
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const listen=()=>{if(!Recognition)return;rec=new Recognition();rec.lang='en-US';rec.continuous=true;rec.interimResults=false;rec.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)heard.push(e.results[i][0].transcript.trim());};rec.onerror=e=>{if(e.error==='not-allowed')status.textContent='Microphone permission was not granted. Keep reading — your time is still recorded.';};rec.onend=()=>{if(listening)try{rec.start();}catch{}};listening=true;try{rec.start();}catch{listening=false;}};
start.addEventListener('click',()=>{window.speechSynthesis?.cancel();heard=[];began=Date.now();clock.value=clock.textContent='0:00';tick=setInterval(()=>{clock.textContent=fmt((Date.now()-began)/1000);},250);start.hidden=true;stop.hidden=false;stop.focus();status.textContent=Recognition?'Listening… read the whole passage aloud.':'Timing… read the whole passage aloud.';listen();});
stop.addEventListener('click',()=>{const secs=Math.max(1,Math.round((Date.now()-began)/1000));clearInterval(tick);listening=false;rec?.stop();start.hidden=false;stop.hidden=true;start.lastChild.textContent='Read again';clock.textContent=fmt(secs);const wpm=words?Math.round(words/secs*60):0;const line='Reading time: '+fmt(secs)+' ('+secs+' seconds)'+(wpm?' · '+wpm+' words per minute':'');status.textContent=line+'.';
 setTimeout(()=>{const text=heard.join(' ');box.value=(text?text+'\n\n':'')+line;box.dispatchEvent(new Event('input',{bubbles:true}));$('#transcript').value=text;if(text)showWords($('#expected-text').value,text);draft();},400);});
window.addEventListener('pagehide',()=>{listening=false;rec?.abort();});}

// Class Demo scoring helper for fluency passages (Phil-IRI). Display only; nothing is saved.
document.addEventListener('input',event=>{const box=event.target.closest('.fluency-score');if(!box)return;const words=+box.dataset.words||0,get=k=>box.querySelector('[data-score="'+k+'"]');const m=get('miscues').value,s=+get('seconds').value;
 if(m!==''&&words){const p=Math.max(0,(words-+m)/words*100);get('percent').textContent=p.toFixed(1)+'%';get('level').textContent=p>=97?'Independent':p>=90?'Instructional':'Frustration';}else{get('percent').textContent=get('level').textContent='—';}
 get('wpm').textContent=s>0&&words?Math.round(words/s*60)+' words per minute':'—';});

// Matching cards: the letter chosen for each Column A item fills that card's answer ("1-b, 2-a").
document.addEventListener('change',event=>{const sel=event.target.closest('select[data-match]');if(!sel)return;const card=sel.closest('.native-card');const box=card&&card.querySelector('.native-answer');if(!box)return;box.value=[...card.querySelectorAll('select[data-match]')].filter(s=>s.value).map(s=>s.dataset.match+'-'+s.value).join(', ');box.dispatchEvent(new Event('input',{bubbles:true}));});

// Matching boards: tap a Column A item, then its Column B choice, to draw a connecting line.
(()=>{const NS='http://www.w3.org/2000/svg',COLORS=['#1b7a3a','#d80006','#001db5','#c77700','#7b2cbf','#0b8a8a','#b5179e','#5a5a00','#e85d04','#3a5a40','#9d0208','#023e8a','#6a4c93','#2b9348','#bc6c25'];
function setup(board){if(board.dataset.ready)return;board.dataset.ready='1';const svg=board.querySelector('.match-lines'),pairs=new Map();let pick=null;
 const card=board.closest('.native-card,.l2-match'),box=card&&card.querySelector('.native-answer'),readonly=board.dataset.answer!=='on'&&!!box;
 const item=n=>board.querySelector('.match-item[data-num="'+n+'"]'),choice=l=>board.querySelector('.match-choice[data-letter="'+l+'"]');
 function pt(el,side){const b=board.getBoundingClientRect(),r=el.getBoundingClientRect();return side==='r'?[r.right-b.left,r.top+r.height/2-b.top]:[r.left-b.left,r.top+r.height/2-b.top];}
 function draw(){const b=board.getBoundingClientRect();svg.setAttribute('width',b.width);svg.setAttribute('height',b.height);svg.replaceChildren();let i=0;
  for(const [n,l] of pairs){const a=item(n),c=choice(l);if(!a||!c)continue;const [x1,y1]=pt(a,'r'),[x2,y2]=pt(c,'l'),col=COLORS[i++%COLORS.length];
   const line=document.createElementNS(NS,'path');line.setAttribute('d',`M${x1} ${y1} C ${(x1+x2)/2} ${y1}, ${(x1+x2)/2} ${y2}, ${x2} ${y2}`);line.setAttribute('stroke',col);line.setAttribute('class','match-line');svg.append(line);
   for(const [x,y] of [[x1,y1],[x2,y2]]){const d=document.createElementNS(NS,'circle');d.setAttribute('cx',x);d.setAttribute('cy',y);d.setAttribute('r',7);d.setAttribute('fill',col);svg.append(d);}
   a.style.setProperty('--pair',col);c.style.setProperty('--pair',col);}
  board.querySelectorAll('.match-item,.match-choice').forEach(el=>el.classList.toggle('paired',[...pairs.keys()].includes(el.dataset.num)||[...pairs.values()].includes(el.dataset.letter)));
}
 function save(){if(box&&board.dataset.answer==='on'){box.value=[...pairs].sort((a,b)=>a[0]-b[0]).map(([n,l])=>n+'-'+l).join(', ');box.dispatchEvent(new Event('input',{bubbles:true}));board.querySelectorAll('select[data-match]').forEach(s=>{s.value=pairs.get(s.dataset.match)||'';});}}
 function connect(n,l){for(const [k,v] of pairs)if(v===l)pairs.delete(k);pairs.set(n,l);save();draw();}
 function clearPick(){pick=null;board.querySelectorAll('.picking').forEach(e=>e.classList.remove('picking'));}
 function tap(el){if(readonly)return;const isA=el.classList.contains('match-item'),key=isA?el.dataset.num:el.dataset.letter;
  if(!pick){if(isA&&pairs.has(key)){pairs.delete(key);save();draw();return;}if(!isA){for(const [k,v] of pairs)if(v===key){pairs.delete(k);save();draw();return;}}pick={isA,key};el.classList.add('picking');return;}
  if(pick.isA===isA){clearPick();pick={isA,key};el.classList.add('picking');return;}
  const n=isA?key:pick.key,l=isA?pick.key:key;clearPick();connect(n,l);}
 board.addEventListener('click',e=>{const el=e.target.closest('.match-item,.match-choice');if(el)tap(el);});
 board.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.closest('.match-item,.match-choice')){e.preventDefault();tap(e.target);}});
 /* v185: the answer lists (keyboard and screen readers) draw the same lines and save the answer, in every card */
 board.addEventListener('change',e=>{const s=e.target.closest('select[data-match]');if(!s||readonly)return;if(s.value)connect(s.dataset.match,s.value.toLowerCase());else{pairs.delete(s.dataset.match);save();draw();}});
 /* v177: tap only. Dragging was dropped: a long choice made the line miss, and scrolling past it on a phone cancelled the tap. */
 if(box&&box.value)for(const m of box.value.matchAll(/(\d+)\s*-\s*([a-z])/gi))pairs.set(m[1],m[2].toLowerCase());
 board.addEventListener('redraw',draw);board.addEventListener('dragstart',e=>e.preventDefault());board.querySelectorAll('img').forEach(i=>i.draggable=false);new ResizeObserver(draw).observe(board);board.querySelectorAll('img').forEach(i=>i.addEventListener('load',draw));draw();}
function scan(root){
 if(root.nodeType===1&&root.matches('[data-match-board]'))setup(root);
 root.querySelectorAll('[data-match-board]').forEach(setup);
}
scan(document);
// Inspect inserted subtrees only. Timers, word highlighting and SVG line redraws
// must not repeatedly search the entire activity DOM.
new MutationObserver(records=>{
 const added=new Set();
 for(const record of records)for(const node of record.addedNodes){
  if(node.nodeType!==1||!node.isConnected||node.closest('[data-match-board]'))continue;
  added.add(node);
 }
 for(const node of added){
  let parent=node.parentElement,covered=false;
  while(parent){if(added.has(parent)){covered=true;break;}parent=parent.parentElement;}
  if(!covered)scan(node);
 }
 // A newly inserted board itself also needs initialization (closest includes self).
 for(const record of records)for(const node of record.addedNodes)
  if(node.nodeType===1&&node.isConnected&&node.matches('[data-match-board]'))setup(node);
}).observe(document.body,{childList:true,subtree:true});
document.addEventListener('click',e=>{if(e.target.closest('[data-native-next],[data-native-prev],#demo-next,#demo-prev'))setTimeout(()=>document.querySelectorAll('[data-match-board]').forEach(b=>b.dispatchEvent(new Event('redraw'))),50);});})();

/* Level 5 letter puzzles: tap letters to mark the words you find */
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.letter-grid .grid-cell');if(!b||b.closest('[data-ws]'))return;b.classList.toggle('found');b.setAttribute('aria-pressed',b.classList.contains('found')?'true':'false');});

/* Level 6 reading for speed: time the reading, show words per minute, save it as the card's answer */
document.addEventListener('click',function(e){
 var start=e.target.closest&&e.target.closest('[data-speed-start]'),stop=e.target.closest&&e.target.closest('[data-speed-stop]');
 if(!start&&!stop)return;var box=(start||stop).closest('[data-speed-timer]'),clock=box.querySelector('.speed-clock'),res=box.querySelector('.speed-result'),words=+box.dataset.words||0;
 function fmt(s){return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');}
 if(start){box.dataset.began=Date.now();res.textContent='Reading…';start.hidden=true;box.querySelector('[data-speed-stop]').hidden=false;clearInterval(box._t);box._t=setInterval(function(){clock.textContent=fmt((Date.now()-box.dataset.began)/1000);},250);return;}
 clearInterval(box._t);var secs=Math.max(1,(Date.now()-box.dataset.began)/1000),wpm=Math.round(words/(secs/60));clock.textContent=fmt(secs);
 var msg='Reading time '+fmt(secs)+' · '+words+' words · '+wpm+' words per minute';res.textContent=msg;stop.hidden=true;var again=box.querySelector('[data-speed-start]');again.hidden=false;again.textContent='Read again';
 var card=box.closest('.native-card'),ans=card&&card.querySelector('.native-answer');if(ans){ans.value=msg;ans.dispatchEvent(new Event('input',{bubbles:true}));}
});
/* Admin PIN number pad (v19) */
(function(){const f=document.querySelector('[data-pin-form]');if(!f)return;const fields=[...f.querySelectorAll('[data-pin-field]')].map(w=>({input:w.querySelector('[data-pin-input]'),boxes:[...w.querySelectorAll('[data-pin-boxes] b')],wrap:w}));
 let active=fields[0];
 const draw=()=>{fields.forEach(x=>{const v=x.input.value.replace(/\D/g,'').slice(0,4);x.input.value=v;x.boxes.forEach((b,i)=>{b.textContent=i<v.length?'\u2022':'';b.classList.toggle('f',i<v.length);b.classList.toggle('cur',x===active&&i===v.length);});});};
 fields.forEach(x=>{x.input.addEventListener('input',()=>{active=x;draw();});x.input.addEventListener('focus',()=>{active=x;draw();});x.wrap.querySelector('[data-pin-boxes]').addEventListener('click',()=>{active=x;x.input.focus();draw();});});
 f.querySelectorAll('[data-pin-pad] button').forEach(b=>b.addEventListener('click',()=>{const d=b.dataset.digit,x=active;
  if(d==='back'){if(!x.input.value&&fields.indexOf(x)>0){active=fields[fields.indexOf(x)-1];}active.input.value=active.input.value.slice(0,-1);}
  else if(d==='clear'){fields.forEach(y=>y.input.value='');active=fields[0];}
  else if(x.input.value.length<4){x.input.value+=d;if(x.input.value.length===4&&fields.indexOf(x)<fields.length-1)active=fields[fields.indexOf(x)+1];}
  draw();if(fields.every(y=>y.input.value.length===4))f.requestSubmit();}));
 document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(fields.some(y=>y.input===e.target))return;const k=e.key;const btn=/^[0-9]$/.test(k)?f.querySelector('[data-digit="'+k+'"]'):k==='Backspace'?f.querySelector('[data-digit="back"]'):k==='Escape'?f.querySelector('[data-digit="clear"]'):null;if(btn){e.preventDefault();btn.click();}else if(k==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();f.requestSubmit();}});
 fields.forEach(x=>x.input.addEventListener('input',()=>{if(x.input.value.length===4){const i=fields.indexOf(x);if(i<fields.length-1){active=fields[i+1];active.input.focus();draw();}else if(fields.every(y=>y.input.value.length===4))f.requestSubmit();}}));
 draw();})();
/* Admin pages: confirm prompts, print button, filters that submit on change (v21) */
document.addEventListener('click',e=>{const c=e.target.closest('[data-confirm]');if(c&&!confirm(c.dataset.confirm)){e.preventDefault();e.stopImmediatePropagation();}
 if(e.target.closest('[data-print]'))window.print();},true);
document.addEventListener('change',e=>{const s=e.target.closest('[data-autosubmit]');if(s&&s.form){if(s.name==='grade'){const id=s.form.querySelector('[name=id]');if(id)id.disabled=true;}s.form.requestSubmit();}});
/* Admin tables: label each cell so phones can show rows as cards (v21) */
document.querySelectorAll('.ws-table').forEach(t=>{const h=[...t.querySelectorAll('thead th')].map(x=>x.textContent.trim());t.querySelectorAll('tbody tr').forEach(r=>[...r.children].forEach((c,i)=>{if(h[i]&&!c.hasAttribute('colspan'))c.dataset.label=h[i];}));});
/* Pupil welcome and celebration panels, shown one after another (v24); then "Meet your BULIG friends" once (friends.js, v163) */
(function(){const q=[...document.querySelectorAll('.pw-overlay')],friends=window.buligFriendsStart;if(!q.length&&!friends)return;let cur=null;
 const esc=e=>{if(e.key==='Escape'&&cur&&cur.nodeType)close();};
 function show(){cur=q.shift()||null;
  if(!cur&&window.buligFriendsStart){window.buligFriendsStart=null;cur={};friends(()=>{cur=null;show();});return;}
  if(!cur){document.removeEventListener('keydown',esc);document.dispatchEvent(new Event('pf:overlays-done'));return;}cur.hidden=false;const f=cur.querySelector('.pw-actions .btn');if(f)setTimeout(()=>f.focus(),600);}
 function close(){const w=cur;cur=null;w.classList.add('pw-out');setTimeout(()=>{w.remove();show();},320);}
 q.forEach(w=>{w.querySelectorAll('[data-welcome-close]').forEach(b=>b.addEventListener('click',()=>{if(cur===w)close();}));w.addEventListener('click',e=>{if(e.target===w&&cur===w)close();});});
 document.addEventListener('keydown',esc);window.pfOverlayOpen=()=>!!cur;show();})();
/* Pupil dashboard animations (v24) */
(function(){const still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const store=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v);}catch(e){return null;}};
 function count(el){const n=+el.dataset.count;if(still||!n){el.textContent=n;return;}const t0=performance.now();el.textContent='0';(function f(t){const k=Math.min(1,(t-t0)/1200);el.textContent=Math.round(n*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f);})(t0);}
 function fill(p){const v=+p.getAttribute('value');if(still||!v)return;const t0=performance.now();p.value=0;(function f(t){const k=Math.min(1,(t-t0)/1400);p.value=v*(1-Math.pow(1-k,3));if(k<1)requestAnimationFrame(f);})(t0);}
 const cols=['#f6c02c','#2f8a4b','#d6452f','#3b82c4','#ff8fab','#9b7bff'];
 document.querySelectorAll('.pf-conf').forEach(c=>{c.style.left=Math.random()*100+'%';c.style.background=cols[Math.floor(Math.random()*cols.length)];c.style.setProperty('--d',(Math.random()*.9).toFixed(2)+'s');c.style.setProperty('--x',Math.round(Math.random()*80-40)+'px');});
 const start=()=>{document.querySelectorAll('[data-count]').forEach(e=>{const late=e.closest('.pf-celebrate');setTimeout(()=>count(e),late?1500:150);});document.querySelectorAll('progress[data-pf-fill]').forEach(fill);
  document.querySelectorAll('[data-pf-plus]').forEach(p=>{const k='pf-plus-'+p.dataset.pfPlus;if(!store(k)){p.hidden=false;store(k,'1');}});};
 if(window.pfOverlayOpen&&window.pfOverlayOpen())document.addEventListener('pf:overlays-done',start,{once:true});else start();
 document.querySelectorAll('[data-pf-wiggle]').forEach(c=>{const l=c.querySelector('.level-lock .icon');if(!l)return;const go=()=>{l.classList.remove('pf-wig');void l.getBoundingClientRect();l.classList.add('pf-wig');};c.addEventListener('click',e=>{if(!e.target.closest('a'))go();});});
 const h=document.querySelector('[data-pf-helper]');if(h){const b=h.parentNode.querySelector('.pf-bubble');let lines=[];try{lines=JSON.parse(h.dataset.lines);}catch(e){}let i=1+Math.floor(Math.random()*Math.max(1,lines.length-1)),t;
  /* George's first words on this device: "Hi! I am George the Explorer." */
  try{if(h.closest('.pf-buddy-george')&&!localStorage.getItem('bulig-george-hi')){i=0;localStorage.setItem('bulig-george-hi','1');}}catch(e){}
  const say=()=>{if(!lines.length)return;b.textContent=lines[i++%lines.length];b.classList.add('on');h.classList.remove('pf-wave-now');void h.getBoundingClientRect();h.classList.add('pf-wave-now');clearTimeout(t);t=setTimeout(()=>b.classList.remove('on'),3200);};
  h.addEventListener('click',say);const greet=()=>setTimeout(say,1800);if(window.pfOverlayOpen&&window.pfOverlayOpen())document.addEventListener('pf:overlays-done',greet,{once:true});else greet();}
})();
/* Teacher grade and section tabs: a highlight glides to the chosen tab (v25) */
(function(){const rows=document.querySelectorAll('.class-tabs .tab-row');if(!rows.length)return;const still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const store=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v);}catch(e){return null;}};
 rows.forEach((row,n)=>{const act=row.querySelector('.tab.active');if(!act)return;const key='tf-tab-'+n;const ind=document.createElement('span');ind.className='tf-ind';ind.setAttribute('aria-hidden','true');row.prepend(ind);row.classList.add('tf-glide');
  const place=(l,w)=>{ind.style.left=l+'px';ind.style.width=w+'px';ind.style.top=act.offsetTop+'px';ind.style.height=act.offsetHeight+'px';};
  let prev=null;try{prev=JSON.parse(store(key)||'null');}catch(e){}
  if(prev&&!still&&(prev.l!==act.offsetLeft)){ind.classList.add('tf-nomove');place(prev.l,prev.w);void ind.offsetWidth;ind.classList.remove('tf-nomove');requestAnimationFrame(()=>place(act.offsetLeft,act.offsetWidth));}else place(act.offsetLeft,act.offsetWidth);
  store(key,'');row.querySelectorAll('a.tab').forEach(a=>a.addEventListener('click',()=>store(key,JSON.stringify({l:act.offsetLeft,w:act.offsetWidth}))));
  window.addEventListener('resize',()=>place(act.offsetLeft,act.offsetWidth));});
})();
document.querySelectorAll('.tf-toast').forEach(t=>setTimeout(()=>t.remove(),4600));
/* Install BULIG as an app (v26) */
(function(){
 if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
 const standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;if(standalone)return;
 const get=k=>{try{return localStorage.getItem(k);}catch(e){return null;}},set=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
 if(+get('bulig-install-later')>Date.now())return;
 const ua=navigator.userAgent||'';const ios=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const icon='<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 21h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 function bar(text,action){const b=document.createElement('div');b.className='install-bar';b.setAttribute('role','region');b.setAttribute('aria-label','Install BULIG Quest');
  b.innerHTML='<img src="assets/brand/bulig-app-medium.png" alt="" width="40" height="40"><div><strong>Install BULIG</strong><span></span></div>'+(action?'<button type="button" class="btn primary install-go">'+icon+'Install</button>':'')+'<button type="button" class="install-later" aria-label="Not now">Not now</button>';
  b.querySelector('span').textContent=text;b.querySelector('.install-later').addEventListener('click',()=>{set('bulig-install-later',String(Date.now()+7*864e5));b.remove();});
  if(action)b.querySelector('.install-go').addEventListener('click',()=>action(b));document.body.appendChild(b);return b;}
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();const ev=e;if(document.querySelector('.install-bar'))return;
  bar('Add BULIG Quest to your home screen and open it like an app.',b=>{ev.prompt();ev.userChoice.finally(()=>b.remove());});});
 window.addEventListener('appinstalled',()=>{const b=document.querySelector('.install-bar');if(b)b.remove();});
 if(ios&&/safari/i.test(ua)&&!/crios|fxios|edgios/i.test(ua))setTimeout(()=>bar('Tap the Share button, then “Add to Home Screen”.',null),1500);
})();
/* Level road map (v30): draws a winding road with one stop per lesson. The plain list stays underneath as a fallback. */
(function(){const box=document.querySelector('[data-pf-map]');if(!box)return;let data;try{data=JSON.parse(box.dataset.pfMap);}catch(e){return;}const items=data.items||[];if(!items.length)return;
 const NS='http://www.w3.org/2000/svg';const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const card=document.createElement('div');card.className='pf-mapcard';box.prepend(card);box.classList.add('pf-has-map');
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('class','pf-mapsvg');svg.setAttribute('role','group');svg.setAttribute('aria-label',data.level+' road map');card.appendChild(svg);
 let lastWide=null,pop=null,walked=false;
 /* The pupil's character walks along the road from the last lesson it stood on to the newly opened one (once per new lesson). */
 function walk(k,P,CUR,pts){if(walked)return;walked=true;let key='',prev=null;
  try{const me=JSON.parse((document.querySelector('meta[name="bulig-tour"]')||{}).content||'null');if(!me)return;key='bulig-walk-'+me.id+'-'+data.level;prev=localStorage.getItem(key);localStorage.setItem(key,String(CUR));}catch(e){return;}
  prev=prev===null?null:+prev;if(prev===null||!(prev<CUR)||!P[prev]||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const near=p=>pts.reduce((b,q,i)=>Math.hypot(q.x-p.x,q.y-p.y)<Math.hypot(pts[b].x-p.x,pts[b].y-p.y)?i:b,0),a=near(P[prev]),b=near(P[CUR]);if(b<=a)return;
  const fx=+k.getAttribute('x'),fy=+k.getAttribute('y'),off=q=>({x:q.x-52,y:q.y-140}),set=o=>{k.setAttribute('x',o.x);k.setAttribute('y',o.y);};
  set(off(pts[a]));k.classList.add('pfm-walking');const dur=Math.min(4200,900+(b-a)*70),t0=performance.now()+700;
  const glide=()=>{const sx=+k.getAttribute('x'),sy=+k.getAttribute('y'),g0=performance.now(),g=t=>{const v=Math.min(1,(t-g0)/450);set({x:sx+(fx-sx)*v,y:sy+(fy-sy)*v});if(v<1)requestAnimationFrame(g);};requestAnimationFrame(g);};
  const step=t=>{const v=Math.max(0,Math.min(1,(t-t0)/dur)),e=v<.5?2*v*v:1-Math.pow(-2*v+2,2)/2,x=a+(b-a)*e,i=Math.floor(x),f=x-i,q1=pts[i],q2=pts[Math.min(i+1,pts.length-1)];set(off({x:q1.x+(q2.x-q1.x)*f,y:q1.y+(q2.y-q1.y)*f}));if(v<1)requestAnimationFrame(step);else{k.classList.remove('pfm-walking');glide();}};
  requestAnimationFrame(step);}
 /* Jeepy the Jeepney (v199): the pupil rides in Jeepy. Jeepy parks on the road just before the current stop (after the
    last stop when the level is finished), in a spot that covers no stop, star, flag or name; if the road has no free spot,
    Jeepy parks on the grass beside the stop. When a new lesson opens, Jeepy drives there from the last stop. */
 function jeepy(P,CUR,pts,wide,W,tag,show,cbox){const J=data.jy,N=items.length,allDone=items.every(it=>it.s==='done'),T=CUR>=0?CUR:(allDone?N:items.findIndex(it=>it.s!=='done'));if(T<0)return;
  const pose=CUR>=0?'stop':allDone?'done':'wait',jw=wide?150:124,jh=Math.round(jw*.8),Rof=i=>items[i].k?(items[i].s==='cur'?50:44):(items[i].s==='cur'?40:32);
  const obs=[];P.forEach((p,i)=>{const it=items[i],R=Rof(i);obs.push([p.x-R-30,p.y-R-34,2*R+60,2*R+44],[p.x-112,p.y+R+14,224,it.od?62:32]);if(it.s==='cur')obs.push([p.x-54,p.y-R-56-(it.so?30:0),108,44]);});
  obs.push([P[0].x-(wide?150:120)-58,P[0].y-104,116,104]);if(cbox)obs.push(cbox);   // never park on the Reading Castle
  const box2=q=>[q.x-jw/2,q.y-jh*.88,jw,jh],hit=b=>b[0]<6||b[0]+b[2]>W-6||obs.some(o=>b[0]<o[0]+o[2]&&o[0]<b[0]+b[2]&&b[1]<o[1]+o[3]&&o[1]<b[1]+b[3]);
  const near=p=>pts.reduce((b,q,i)=>Math.hypot(q.x-p.x,q.y-p.y)<Math.hypot(pts[b].x-p.x,pts[b].y-p.y)?i:b,0);
  let pk=-1,park=null;const to=T<N?near(P[T]):pts.length-1,from=T<N?(T>0?near(P[T-1]):0):near(P[N-1]);
  if(T<N){for(let i=to-1;i>from;i--)if(!hit(box2(pts[i]))){pk=i;break;}}else{for(let i=from+1;i<=to;i++)if(!hit(box2(pts[i]))){pk=i;break;}}
  if(pk>=0)park=pts[pk];else{const C=P[Math.min(T,N-1)],R=Rof(Math.min(T,N-1)),sides=C.x>W/2?[-1,1]:[1,-1];
   for(const dy of [jh*.4,jh*1.4,-jh*.5])for(const ex of [0,70,140])for(const sd of sides){const q={x:C.x+sd*(R+40+jw/2+ex),y:C.y+dy};if(!park&&!hit(box2(q)))park=q;}
   const E=pts[pts.length-1];if(!park)for(const dy of [jh*.95,jh*1.15])for(const dx of [0,-jw*.5,jw*.5])if(!park&&!hit(box2({x:E.x+dx,y:E.y+dy})))park={x:E.x+dx,y:E.y+dy};   // below the end of the road
   if(!park)park={x:C.x+sides[0]*(R+40+jw/2),y:C.y+jh*.4};}
  const g=document.createElementNS(NS,'g');g.setAttribute('class','pfm-jeep');g.setAttribute('transform',`translate(${park.x} ${park.y})`);g.setAttribute('role','img');g.setAttribute('aria-label','Jeepy the Jeepney'+(T<N?', next stop: '+tag(T):', level finished'));
  g.innerHTML=`<ellipse cx="0" cy="${jh*.1}" rx="${jw*.4}" ry="8" fill="#000" opacity=".2"/>`;const img=document.createElementNS(NS,'image');img.setAttribute('href',J[pose]);img.setAttribute('x',-jw/2);img.setAttribute('y',-jh*.88);img.setAttribute('width',jw);img.setAttribute('height',jh);img.setAttribute('preserveAspectRatio','xMidYMax meet');g.appendChild(img);svg.appendChild(g);
  if(T<N)g.addEventListener('click',e=>{e.stopPropagation();show(T,W);});
  drive(g,img,pose,pk,park,P,CUR,pts,near);}
 function drive(g,img,pose,pk,park,P,CUR,pts,near){if(walked)return;walked=true;let key='',prev=null;const J=data.jy;
  try{const me=JSON.parse((document.querySelector('meta[name="bulig-tour"]')||{}).content||'null');if(!me)return;key='bulig-walk-'+me.id+'-'+data.level;prev=localStorage.getItem(key);if(CUR>=0)localStorage.setItem(key,String(CUR));}catch(e){return;}
  prev=prev===null?null:+prev;if(CUR<0||prev===null||!(prev<CUR)||!P[prev]||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const a=near(P[prev]),b=pk>=0?pk:near(P[CUR]);if(b<=a)return;const set=q=>g.setAttribute('transform',`translate(${q.x} ${q.y})`);
  set(pts[a]);img.setAttribute('href',J.drive);img.classList.add('pfm-walking');const dur=Math.min(4200,900+(b-a)*70),t0=performance.now()+700;
  const glide=()=>{const s0=pts[b],g0=performance.now(),f=t=>{const v=Math.min(1,(t-g0)/450);set({x:s0.x+(park.x-s0.x)*v,y:s0.y+(park.y-s0.y)*v});if(v<1)requestAnimationFrame(f);};requestAnimationFrame(f);};
  const step=t=>{const v=Math.max(0,Math.min(1,(t-t0)/dur)),e=v<.5?2*v*v:1-Math.pow(-2*v+2,2)/2,x=a+(b-a)*e,i=Math.floor(x),f=x-i,q1=pts[i],q2=pts[Math.min(i+1,pts.length-1)];set({x:q1.x+(q2.x-q1.x)*f,y:q1.y+(q2.y-q1.y)*f});if(v<1)requestAnimationFrame(step);else{img.classList.remove('pfm-walking');img.setAttribute('href',J[pose]);if(pk<0)glide();}};
  requestAnimationFrame(step);}
 function build(){const wide=card.clientWidth>700;if(wide===lastWide&&svg.childNodes.length)return;lastWide=wide;if(pop){pop.remove();pop=null;}
  const W=wide?1000:420,STEP=150,TOP=wide?210:200,N=items.length,H=TOP+STEP*(N-1)+300,XS=wide?[500,760,500,240]:[210,320,210,100];
  const P=items.map((it,i)=>({x:XS[i%4],y:TOP+i*STEP}));let CUR=items.findIndex(it=>it.s==='cur');
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  let s=`<defs><linearGradient id="m-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe8ff"/><stop offset="1" stop-color="#eaf8ff"/></linearGradient><linearGradient id="m-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9f2c4"/><stop offset=".5" stop-color="#c8eab0"/><stop offset="1" stop-color="#b7e09c"/></linearGradient><linearGradient id="m-road" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f7e3b0"/><stop offset=".5" stop-color="#fff1cc"/><stop offset="1" stop-color="#f2d9a0"/></linearGradient><linearGradient id="m-done" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fdc86"/><stop offset="1" stop-color="#1d7a3c"/></linearGradient><linearGradient id="m-cur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff07a"/><stop offset="1" stop-color="#f29a0c"/></linearGradient><linearGradient id="m-open" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe9d4"/></linearGradient><linearGradient id="m-lock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f1"/><stop offset="1" stop-color="#b9c1b4"/></linearGradient><linearGradient id="m-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9adcff"/><stop offset="1" stop-color="#3f9be0"/></linearGradient><linearGradient id="m-mtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8d7a0"/><stop offset="1" stop-color="#cde9c0"/></linearGradient><linearGradient id="m-castle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8e8"/><stop offset="1" stop-color="#ead9b4"/></linearGradient><radialGradient id="m-shine" cx="50%" cy="30%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><pattern id="m-tuft" width="60" height="44" patternUnits="userSpaceOnUse"><path d="M10 30q2-8 4 0q2-10 4 0M40 12q2-7 4 0q2-9 4 0" stroke="#9fd284" stroke-width="2" fill="none" stroke-linecap="round"/></pattern></defs>`;
  s+=`<rect width="${W}" height="${H}" fill="url(#m-grass)"/><rect width="${W}" height="${H}" fill="url(#m-tuft)" opacity=".7"/><rect width="${W}" height="150" fill="url(#m-sky)"/>`;
  s+=`<g transform="translate(${W-90} 62)"><g class="pfm-sunr">${Array.from({length:12},(_,k)=>`<rect x="-3" y="-56" width="6" height="16" rx="3" fill="#ffd23f" transform="rotate(${k*30})"/>`).join('')}</g><circle r="32" fill="url(#pf-sun)"/></g>`;
  s+=`<path d="M0 150 L${W*.12} 70 L${W*.24} 130 L${W*.38} 56 L${W*.52} 140 L${W*.66} 80 L${W*.8} 132 L${W*.92} 76 L${W} 120 V170 H0Z" fill="url(#m-mtn)"/><path d="M${W*.38-18} 74 L${W*.38} 56 L${W*.38+18} 74Z M${W*.12-14} 84 L${W*.12} 70 L${W*.12+14} 84Z" fill="#fff"/><path d="M0 160 Q${W*.25} 120 ${W*.5} 150 T${W} 145 V200 H0Z" fill="#c8eab0"/>`;
  s+=`<g class="pfm-cloud">${[[W*.06,26,1.2],[W*.45,46,1],[W*.66,20,.8]].map(([x,y,k])=>`<path transform="translate(${x} ${y}) scale(${k})" d="M0 14a10 10 0 0 1 16-9 13 13 0 0 1 24 3 8 8 0 0 1 2 16H4a9 9 0 0 1-4-10z" fill="#fff"/>`).join('')}</g><g class="pfm-birds">${[[0,40],[22,30],[40,44]].map(([x,y])=>`<path class="pfm-bird" d="M${x} ${y}q5-5 10 0q5-5 10 0" stroke="#3b5d74" stroke-width="2" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
  const zone=f=>TOP+STEP*(Math.max(0,Math.round((N-1)*f))+.5);const riverY=N>2?zone(.3):-999,pondY=N>4?zone(.5):-999,townY=N>3?zone(.68):-999;
  if(riverY>0){s+=`<path d="M0 ${riverY-34} C${W*.25} ${riverY-62} ${W*.45} ${riverY-10} ${W*.7} ${riverY-38} S${W} ${riverY-30} ${W} ${riverY-30} V${riverY+40} C${W*.75} ${riverY+60} ${W*.5} ${riverY+14} ${W*.28} ${riverY+44} S0 ${riverY+34} 0 ${riverY+34}Z" fill="#e8d9a6"/><path d="M0 ${riverY-24} C${W*.25} ${riverY-52} ${W*.45} ${riverY} ${W*.7} ${riverY-28} S${W} ${riverY-20} ${W} ${riverY-20} V${riverY+30} C${W*.75} ${riverY+50} ${W*.5} ${riverY+4} ${W*.28} ${riverY+34} S0 ${riverY+24} 0 ${riverY+24}Z" fill="url(#m-river)"/><g class="pfm-ripple">${Array.from({length:Math.ceil(W/60)+2},(_,k)=>`<path d="M${k*60} ${riverY+2+(k%2)*10} q10 -6 20 0 t20 0" stroke="#fff" stroke-width="2.5" fill="none" opacity=".75"/>`).join('')}</g>`;}
  if(townY>0)s+=`<path d="M0 ${townY-70} Q${W/2} ${townY-110} ${W} ${townY-70} V${townY+80} Q${W/2} ${townY+120} 0 ${townY+80}Z" fill="#efe3c0" opacity=".7"/>`;
  const seg=(a,b)=>` C${a.x} ${a.y+STEP*.58} ${b.x} ${b.y-STEP*.58} ${b.x} ${b.y}`;let d=`M${P[0].x} ${P[0].y-110} L${P[0].x} ${P[0].y}`;for(let i=1;i<N;i++)d+=seg(P[i-1],P[i]);const end={x:P[N-1].x,y:P[N-1].y+120};d+=` L${end.x} ${end.y}`;
  let reach=CUR>=0?CUR:items.reduce((m,it,i)=>it.s==='done'?i:m,-1);let dd=`M${P[0].x} ${P[0].y-110} L${P[0].x} ${P[0].y}`;for(let i=1;i<=reach;i++)dd+=seg(P[i-1],P[i]);if(items.every(it=>it.s==='done'))dd=d;
  s+=`<path d="${d}" fill="none" stroke="#0e3b28" stroke-opacity=".18" stroke-width="64" stroke-linecap="round" transform="translate(0 7)"/><path d="${d}" fill="none" stroke="#e9ddb8" stroke-width="64" stroke-linecap="round"/>${reach>=0?`<path d="${dd}" fill="none" stroke="#ffd54a" stroke-width="64" stroke-linecap="round"/>`:''}<path d="${d}" fill="none" stroke="#fff" stroke-width="50" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#5f6570" stroke-width="45" stroke-linecap="round"/><path class="pfm-dash" d="${d}" fill="none" stroke="#ffd54a" stroke-width="4" stroke-linecap="round"/>`;   // v199: asphalt road like Jeepy's journey map
  svg.innerHTML='';
  /* v205 speed: the road's points are worked out from its curves (no getPointAtLength, which is very slow on phones) */
  const pts=[],dst=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),line=(a,b)=>{const n=Math.max(1,Math.round(dst(a,b)/20));for(let k=1;k<=n;k++)pts.push({x:a.x+(b.x-a.x)*k/n,y:a.y+(b.y-a.y)*k/n});};
  {const S0={x:P[0].x,y:P[0].y-110};pts.push(S0);line(S0,P[0]);for(let i=1;i<N;i++){const a=P[i-1],b=P[i],c1={x:a.x,y:a.y+STEP*.58},c2={x:b.x,y:b.y-STEP*.58},n=Math.max(4,Math.round((dst(a,c1)+dst(c1,c2)+dst(c2,b)+dst(a,b))/40));
   for(let k=1;k<=n;k++){const t=k/n,u=1-t;pts.push({x:u*u*u*a.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*c1.y+3*u*t*t*c2.y+t*t*t*b.y});}}line(P[N-1],end);}
  if(riverY>0){const c=pts.reduce((a,q)=>Math.abs(q.y-riverY)<Math.abs(a.y-riverY)?q:a,pts[0]);s+=`<g transform="translate(${c.x} ${riverY})"><rect x="-38" y="-44" width="76" height="88" rx="8" fill="#a9703a"/>${[-40,-28,-16,-4,8,20,32].map(y=>`<rect x="-36" y="${y}" width="72" height="9" rx="2" fill="#c48a4f"/>`).join('')}<rect x="-46" y="-50" width="9" height="100" rx="4" fill="#7a4a22"/><rect x="37" y="-50" width="9" height="100" rx="4" fill="#7a4a22"/></g>`;}
  const tree=(x,y,k,c1)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="4" cy="20" rx="26" ry="7" fill="#2a5a2a" opacity=".18"/><g class="pfm-sway"><rect x="-6" y="-8" width="12" height="28" rx="4" fill="#8a5527"/><circle cx="0" cy="-30" r="26" fill="#3e9a4a"/><circle cx="-16" cy="-16" r="18" fill="#3e9a4a"/><circle cx="16" cy="-16" r="18" fill="#3e9a4a"/><circle cx="-4" cy="-34" r="20" fill="${c1}"/><circle cx="-14" cy="-20" r="12" fill="${c1}"/><circle cx="-10" cy="-42" r="8" fill="#fff" opacity=".22"/></g></g>`;
  const pine=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="3" cy="16" rx="20" ry="6" fill="#2a5a2a" opacity=".18"/><g class="pfm-sway"><rect x="-4" y="2" width="8" height="14" fill="#7a4a22"/><path d="M0 -58 L-22 -20 H22Z" fill="#2f8a4b"/><path d="M0 -40 L-26 4 H26Z" fill="#267a40"/></g></g>`;
  const flower=(x,y,c)=>`<g transform="translate(${x} ${y})"><g class="pfm-sway"><path d="M0 0v-14" stroke="#3e9a4a" stroke-width="2.5"/>${[0,72,144,216,288].map(a=>`<circle cx="${(Math.cos(a*Math.PI/180)*5).toFixed(1)}" cy="${(-18+Math.sin(a*Math.PI/180)*5).toFixed(1)}" r="4.2" fill="${c}"/>`).join('')}<circle cx="0" cy="-18" r="3" fill="#ffd23f"/></g></g>`;
  const bush=(x,y)=>`<g transform="translate(${x} ${y})"><circle cx="-14" cy="0" r="13" fill="#3e9a4a"/><circle cx="6" cy="-5" r="16" fill="#4cae5e"/><circle cx="23" cy="2" r="11" fill="#3e9a4a"/><circle cx="2" cy="-8" r="3" fill="#e2463a"/><circle cx="14" cy="-2" r="3" fill="#e2463a"/></g>`;
  const palm=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="3" cy="2" rx="18" ry="5" fill="#2a5a2a" opacity=".18"/><g class="pfm-sway"><path d="M0 0C2-22 6-42 13-58" stroke="#8b5a2b" stroke-width="6" fill="none" stroke-linecap="round"/>${[-150,-100,-40,10,60].map(r=>`<path d="M13 -58q16-9 34 4q-18-2-34-4z" fill="#2f9e55" transform="rotate(${r} 13 -58)"/>`).join('')}<circle cx="12" cy="-56" r="4" fill="#6b4220"/><circle cx="17" cy="-55" r="3.6" fill="#6b4220"/></g></g>`;
  const hut=(x,y)=>`<g transform="translate(${x} ${y})"><ellipse cx="0" cy="3" rx="30" ry="6" fill="#2a5a2a" opacity=".16"/><path d="M-18 0v-12M18 0v-12M0 0v-12" stroke="#7a4e26" stroke-width="3.5"/><rect x="-23" y="-35" width="46" height="24" rx="2" fill="#e2b06a"/><path d="M-23 -27h46M-23 -19h46" stroke="#c48d45" stroke-width="1.5"/><rect x="-6" y="-30" width="12" height="19" fill="#8b5a2b"/><path d="M-32 -33L0 -58L32 -33Z" fill="#b8843f"/><path d="M-22 -39L0 -55M-9 -36L5 -52M7 -36L14 -46" stroke="#93652c" stroke-width="1.4"/></g>`;
  const rock=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-16 6q-2-14 10-16q12-4 20 6q4 10-4 10z" fill="#b8bfb3"/></g>`;
  const shroom=(x,y)=>`<g transform="translate(${x} ${y})"><rect x="-3" y="-8" width="6" height="10" rx="2" fill="#fff4dc"/><path d="M-11 -8q11-16 22 0z" fill="#e2463a"/><circle cx="-4" cy="-12" r="2" fill="#fff"/></g>`;
  const books=(x,y)=>`<g transform="translate(${x} ${y})"><rect x="-22" y="-8" width="44" height="10" rx="2" fill="#d6452f"/><rect x="-18" y="-18" width="40" height="10" rx="2" fill="#2a6cc0"/><rect x="-20" y="-28" width="38" height="10" rx="2" fill="#f6c02c"/></g>`;
  const house=(x,y,c)=>`<g transform="translate(${x} ${y})"><rect x="18" y="-66" width="10" height="20" fill="#9a6230"/><circle class="pfm-smoke" cx="23" cy="-72" r="6" fill="#fff"/><rect x="-30" y="-34" width="60" height="46" fill="#fff8e8" stroke="#d9c39a" stroke-width="2"/><path d="M-38 -30 L0 -64 L38 -30Z" fill="${c}"/><rect x="-8" y="-12" width="16" height="24" rx="2" fill="#8a5527"/><rect x="-24" y="-24" width="12" height="11" fill="#8fd3ff" stroke="#fff" stroke-width="2"/><rect x="12" y="-24" width="12" height="11" fill="#8fd3ff" stroke="#fff" stroke-width="2"/></g>`;
  const fence=(x,y,n)=>`<g transform="translate(${x} ${y})"><rect x="0" y="-14" width="${n*18}" height="4" fill="#c48a4f"/><rect x="0" y="-4" width="${n*18}" height="4" fill="#c48a4f"/>${Array.from({length:n+1},(_,k)=>`<rect x="${k*18-3}" y="-22" width="6" height="26" rx="2" fill="#a9703a"/>`).join('')}</g>`;
  const ct=box.querySelector('template.pf-map-castle'),castleArt=ct?ct.innerHTML.replace(/^<svg[^>]*>|<\/svg>$/g,''):'';   // the castle from the BULIG comic (app/castle.php)
  const castleOn=false,fx=end.x>W/2?end.x-(wide?230:150):end.x+(wide?230:150),cbox=castleOn?(wide?[fx-140,end.y-210,280,231]:[fx-96,end.y-144,192,158]):null;
  const roadNearby=buligRoadNearby(pts);
  const far=(x,y)=>!roadNearby(x,y,wide?70:56,true)&&P.every(q=>Math.hypot(q.x-x,q.y-y)>(wide?80:60)&&!(Math.abs(q.x-x)<(wide?120:95)&&y>q.y+20&&y<q.y+110))&&Math.abs(y-riverY)>70&&Math.abs(y-townY)>100&&Math.abs(y-pondY)>60&&(!castleOn||Math.hypot(x-fx,y-end.y)>(wide?170:110))&&y>220;
  const L=[];if(townY>0){L.push(house(W*.16,townY+10,'#d6452f'),house(W*.84,townY+20,'#2a6cc0'),fence(W*.06,townY+60,wide?5:3),fence(W*(wide?.76:.7),townY+70,wide?5:3));if(wide)L.push(house(W*.06,townY+40,'#ff8a2a'));}
  if(pondY>0){const px=P[Math.round((N-1)*.5)].x>W/2?W*.2:W*.8;L.push(`<g transform="translate(${px} ${pondY})"><ellipse rx="${wide?90:62}" ry="26" fill="#e8d9a6"/><ellipse rx="${wide?82:56}" ry="21" fill="url(#m-river)"/><g class="pfm-duck"><g transform="translate(-30 -6)"><ellipse rx="10" ry="6" fill="#ffd23f"/><circle cx="8" cy="-6" r="5" fill="#ffd23f"/><path d="M12 -6l5 1-5 2z" fill="#ff8a2a"/></g></g></g>`);}
  L.push(`<g transform="translate(${P[0].x-(wide?150:120)} ${P[0].y-96})"><rect x="-3" y="0" width="7" height="64" fill="#8a5527"/><rect x="-54" y="-6" width="110" height="36" rx="10" fill="#fff8e8" stroke="#b08a4e" stroke-width="3"/><text x="1" y="18" text-anchor="middle" font-weight="800" font-size="15" fill="#17633a">START HERE</text></g>`);
  /* The Reading Castle stands at the end of Level 7 only (v182): it rises up when the pupil scrolls to it, its windows glow,
     flags wave and sparkles twinkle around it. */
  if(castleOn)L.push(`<g transform="translate(${fx} ${end.y-40})"><circle class="pfm-c-halo" cx="0" cy="10" r="96" fill="url(#m-shine)"/><path d="M-80 70 Q0 30 80 70Z" fill="#9fd284"/><g class="pfm-castle">${castleArt?`<svg x="${wide?-140:-96}" y="${wide?-170:-104}" width="${wide?280:192}" height="${wide?231:158}" viewBox="0 0 400 330">${castleArt}</svg>`:''}</g>${[[-96,-60,1],[92,-50,.8],[-80,30,.7],[86,36,.9],[0,-112,.8],[-30,-96,.6],[34,-104,.6]].map(([x,y,k],j)=>`<path class="pfm-c-spark pfm-cs${j}" transform="translate(${x} ${y}) scale(${k})" d="M0 -12 Q2 -2 12 0 Q2 2 0 12 Q-2 2 -12 0 Q-2 -2 0 -12Z" fill="#ffd23f"/>`).join('')}</g>`);
  let seed=11+N;const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;const deco=[];const target=Math.round((wide?12:5)*N);
  for(let k=0;k<target*25&&deco.length<target;k++){const x=16+rnd()*(W-32),y=220+rnd()*(H-260);if(!far(x,y)||deco.some(o=>Math.hypot(o.x-x,o.y-y)<(wide?46:40)))continue;const r=rnd();
   deco.push({x,y,g:r<.18?tree(x,y,.8+rnd()*.5,rnd()<.5?'#6fcf7b':'#5cbf6a'):r<.24?pine(x,y,.8+rnd()*.4):r<.36?palm(x,y,.85+rnd()*.4):r<.4?hut(x,y):r<.56?flower(x,y,['#ff8fab','#9ad0ff','#ffd23f','#c3a2ff','#ff9f5a'][Math.floor(rnd()*5)]):r<.66?bush(x,y):r<.74?rock(x,y):r<.82?shroom(x,y):r<.88?books(x,y):flower(x,y,'#ffffff')});}
  deco.sort((a,b)=>a.y-b.y);s+=deco.map(o=>o.g).join('')+L.join('');
  const STAR=Array.from({length:10},(_,k)=>{const a=-Math.PI/2+k*Math.PI/5,r=k%2?5.6:13;return (k?'L':'M')+(Math.cos(a)*r).toFixed(1)+' '+(Math.sin(a)*r).toFixed(1);}).join('')+'Z';
  /* Pre-test and post-test stops (v182): no number, a bigger stop with an icon (clipboard / trophy); lessons are numbered from 1. */
  let nn=0;const NUM=items.map(it=>it.k?0:++nn),tag=j=>items[j].k?items[j].t:NUM[j]+'. '+items[j].t;
  const testIcon=(k,x,y,c,sc)=>`<g transform="translate(${x} ${y}) scale(${sc})">`+(k==='pre'?`<rect x="-9" y="-11" width="18" height="23" rx="3" fill="none" stroke="${c}" stroke-width="2.6"/><rect x="-5" y="-14" width="10" height="6" rx="2" fill="${c}"/><path d="M-5 -2h10M-5 3h10M-5 8h6" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`:`<path d="M-9 -12h18v6a9 9 0 0 1-18 0Z" fill="${c}"/><path d="M-9 -9h-5a5 5 0 0 0 6 7M9 -9h5a5 5 0 0 1-6 7" stroke="${c}" stroke-width="2.4" fill="none"/><rect x="-2" y="2" width="4" height="6" fill="${c}"/><rect x="-7" y="8" width="14" height="4" rx="1.5" fill="${c}"/>`)+'</g>';
  P.forEach((p,i)=>{const it=items[i],st=it.s,R=it.k?(st==='cur'?50:44):(st==='cur'?40:32),href=it.h;const fillId={done:'m-done',cur:'m-cur',open:'m-open',lock:'m-lock'}[st],base={done:'#13612f',cur:'#c97a00',open:'#8fbf98',lock:'#9aa395'}[st];
   let g=`<a class="pfm-node pfm-${st}" data-i="${i}" ${href?`href="${esc(href)}"`:'tabindex="0"'} role="button" aria-label="${esc(it.l+': '+it.t)} (${st==='done'?'completed':st==='cur'?'you are here':st==='open'?'open':'locked'})"><ellipse cx="${p.x}" cy="${p.y+R+4}" rx="${R}" ry="9" fill="#000" opacity=".16"/>`;
   if(st==='cur')g+=`<circle class="pfm-ring" cx="${p.x}" cy="${p.y}" r="${R+2}" fill="none" stroke="#ffd23f" stroke-width="6"/>`;
   g+=`<g class="pfm-disc"><circle cx="${p.x}" cy="${p.y+7}" r="${R}" fill="${base}"/><circle cx="${p.x}" cy="${p.y}" r="${R}" fill="url(#${fillId})" stroke="#fff" stroke-width="5"/><circle cx="${p.x}" cy="${p.y}" r="${R-9}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>`;
   if(st==='done'&&!it.k)g+=`<path class="pfm-check" d="M${p.x-13} ${p.y+1}l9 9 18-19" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;if(st==='done'&&it.c)g+=`<g class="pfm-inclass" transform="translate(${p.x} ${it.so?p.y+R+2:p.y-R-4})"><rect x="-34" y="-12" width="68" height="22" rx="11" fill="#2b55a8" stroke="#fff" stroke-width="2"/><text y="4" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">In class</text></g>`;
   if(st==='done'&&it.k)g+=testIcon(it.k,p.x,p.y+2,'#fff',1.55)+`<g transform="translate(${p.x+R*.68} ${p.y-R*.68})"><circle r="11" fill="#1d7a3c" stroke="#fff" stroke-width="3"/><path d="M-5 0l3.5 3.5 6.5-7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`;
   else if(st==='done');
   else if(st==='lock')g+=`<g transform="translate(${p.x-10} ${p.y-14})"><path d="M4 10V7a6 6 0 0 1 12 0v3" stroke="#7f887c" stroke-width="3" fill="none"/><rect x="0" y="10" width="20" height="15" rx="4" fill="#7f887c"/></g>`;
   else if(it.k)g+=testIcon(it.k,p.x,p.y+2,st==='cur'?'#fff':'#17633a',st==='cur'?1.75:1.55);
   else g+=`<text x="${p.x}" y="${p.y+(st==='cur'?11:9)}" text-anchor="middle" font-weight="800" font-size="${st==='cur'?(NUM[i]>99?22:30):(NUM[i]>99?18:24)}" fill="${st==='cur'?'#fff':'#17633a'}">${NUM[i]}</text>`;
   g+=`<ellipse cx="${p.x-10}" cy="${p.y-R*.45}" rx="${R*.5}" ry="${R*.28}" fill="url(#m-shine)"/></g>`;
   if(st==='cur'){const fy=it.so?30:0;g+=`<g transform="translate(0 ${-fy})"><g class="pfm-flag"><rect x="${p.x-50}" y="${p.y-R-50}" width="100" height="34" rx="17" fill="#0f5a2f" stroke="#fff" stroke-width="3"/><path d="M${p.x-8} ${p.y-R-17}l8 10 8-10z" fill="#0f5a2f"/><text x="${p.x}" y="${p.y-R-28}" text-anchor="middle" font-weight="800" font-size="14" fill="#fff">PLAY ▶</text></g></g>`;}
   if(it.mx)['pre','post'].forEach((k,q)=>{const v=it.mx[k];if(!v)return;const ok=v[0]>=v[1],bx=p.x+(q?1:-1)*(R+4),by=p.y+R*.55;g+=`<g class="pfm-mx${ok?' pfm-mx-ok':''}" transform="translate(${bx} ${by})"><circle r="16" fill="${ok?'#1d7a3c':'#fff'}" stroke="${ok?'#fff':'#c9d3c6'}" stroke-width="2.5"/>${testIcon(k,0,1,ok?'#fff':(st==='lock'?'#9aa395':'#17633a'),.68)}</g>`;});
   if(it.so){const n=it.so,ar=R+18,span=n>3?124:84,k=n>3?.85:1;let sg=`<g class="pfm-stars pfm-sd${i%4}${st==='lock'?' pfm-stars-lock':''}" aria-hidden="true">`;
    for(let j=0;j<n;j++){const o=j-(n-1)/2,an=(-90+o*span/(n-1))*Math.PI/180,x=p.x+Math.cos(an)*ar,y=p.y+Math.sin(an)*ar,on=j<it.sn,sc=(o===0?1.42:1.22)*k;   // v199: bigger stars; empty ones keep a clear outline so they show on the grass
     sg+=`<g transform="translate(${x} ${y}) scale(${sc})"><path d="${STAR}" fill="${on?'#ffc928':'#fff'}" stroke="${on?'#b97400':'#6f7d6c'}" stroke-width="2.6" stroke-linejoin="round"/>${on?'<path d="M-4 -6l3-4 2 3z" fill="#fff" opacity=".7"/>':''}</g>`;}
    g+=sg+'</g>';}
   const name=it.t.length>26?it.t.slice(0,25)+'…':it.t,lw=Math.max(110,(name.length+(it.k?0:String(NUM[i]).length+2))*(wide?7.4:8)+26);
   g+=`<g transform="translate(${p.x} ${p.y+R+30})"><rect x="${-lw/2}" y="-14" width="${lw}" height="26" rx="13" fill="#fff" stroke="${st==='done'?'#9fd8a8':st==='cur'?'#f6c02c':'#e2e6df'}" stroke-width="2"/><text y="4" text-anchor="middle" font-weight="700" font-size="${wide?12:13}" fill="${st==='lock'?'#8a958d':'#17633a'}">${it.k?'':NUM[i]+'. '}${esc(name)}</text></g>${it.od?`<g class="pfm-opens" transform="translate(${p.x} ${p.y+R+58})"><rect x="-58" y="-12" width="116" height="24" rx="12" fill="#fff4cc" stroke="#e0a91c" stroke-width="2"/><text y="5" text-anchor="middle" font-weight="800" font-size="12" fill="#7a5200">Opens ${esc(it.od)}</text></g>`:''}</a>`;s+=g;});
  svg.innerHTML=s;
  buligMapAnimations(svg);
  svg.querySelectorAll('.pfm-check').forEach((c,k)=>{c.style.animationDelay=(.2+k*.08)+'s';});
  const cas=svg.querySelector('.pfm-castle');if(cas){const cg=cas.parentNode;cg.classList.add('pfm-castle-tap');cg.setAttribute('role','button');cg.setAttribute('tabindex','0');cg.setAttribute('aria-label',data.cd?'Enter the Reading Castle':'Reading Castle (finish Level 7 to enter)');
   const go=e=>{e.preventDefault();e.stopPropagation();if(data.cd){location.href='?page=lessons&level=8&castle=1';return;}if(window.buligLockOverlay)window.buligLockOverlay({title:'The Reading Castle is waiting',text:'Finish every lesson of Level 7 and pass the post-test to open the castle gates.',go:null});};
   cg.addEventListener('click',go);cg.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')go(e);});const on=()=>svg.classList.add('pfm-castle-on');if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){on();io.disconnect();}},{threshold:.6});io.observe(cas);}else on();}
  const J=data.jy,tpl=box.querySelector('template.pf-map-kid');
  if(J)jeepy(P,CUR,pts,wide,W,tag,show,cbox);
  else if(CUR>=0&&tpl&&tpl.content.firstElementChild){const k=tpl.content.firstElementChild.cloneNode(true),C=P[CUR];k.setAttribute('x',C.x>W/2?C.x-(wide?175:150):C.x+(wide?60:48));k.setAttribute('y',C.y-132);k.setAttribute('width',104);k.setAttribute('height',148);svg.appendChild(k);walk(k,P,CUR,pts);}
  svg.querySelectorAll('.pfm-node').forEach(n=>n.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();show(+n.dataset.i,W);}));
  svg.querySelectorAll('.pfm-node').forEach(n=>n.addEventListener('keydown',e=>{if(e.key==='Enter'&&!n.hasAttribute('href')){e.preventDefault();show(+n.dataset.i,W);}}));
  if(CUR>=0){const C=P[CUR];requestAnimationFrame(()=>{const r=svg.getBoundingClientRect(),k=r.width/W,y=window.scrollY+r.top+C.y*k-window.innerHeight*.45;if(y>window.scrollY+80)window.scrollTo({top:y,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});}
  function stars(n,of){return `<span class="ac-stars st${of}" role="img" aria-label="${n} of ${of} stars">${'<i></i>'.repeat(n)}${'<i class="off"></i>'.repeat(of-n)}</span>`;}
  function show(i,W){if(pop)pop.remove();if(items[i].s==='lock'&&items[i].o&&window.buligLockOverlay){window.buligLockOverlay({title:tag(i)+' opens '+items[i].o,text:'This lesson is part of a cycle. Your class starts it together '+items[i].o+'. Keep practising the lessons before it!',go:null});return;}if(items[i].s==='lock'&&window.buligLockOverlay){const c=items.find(x=>x.s==='cur')||items.find(x=>x.s==='open');window.buligLockOverlay({title:'This lesson is still locked',text:c?'Finish '+tag(items.indexOf(c))+' first to unlock it.':'Finish the lesson before it first to unlock it.',go:c&&c.h?{label:'Go to '+tag(items.indexOf(c)),href:c.h}:null});return;}const it=items[i],p=P[i],k=svg.getBoundingClientRect().width/W;pop=document.createElement('div');pop.className='pfm-pop';pop.setAttribute('role','dialog');pop.setAttribute('aria-label',it.t);pop.style.left=Math.min(Math.max(p.x*k,140),card.clientWidth-140)+'px';pop.style.top=(p.y*k)+'px';if(p.y*k<250)pop.classList.add('pfm-below');
   const st=it.s;pop.innerHTML=`<small>${esc(it.l.toUpperCase())}${st==='cur'?' · YOU ARE HERE':''}</small><b>${esc(it.t)}</b>${st==='done'?'<span class="pfm-done">✓ Completed</span>':''}${it.so?`<div class="pfm-pstars">${stars(it.sn,it.so)}<span>${it.sn} of ${it.so} stars</span></div>`:''}${it.mx?`<ul class="pfm-mxlist">${['pre','post'].filter(k=>it.mx[k]).map(k=>{const v=it.mx[k];return `<li class="${v[0]>=v[1]?'ok':''}"><span>${k==='pre'?'Pre-assessment':'Post-assessment'}</span><b>${v[0]>=v[1]?'Done':v[0]+' of '+v[1]}</b></li>`;}).join('')}</ul>`:''}${(it.sa||[]).length?`<ul class="pfm-alist">${it.sa.map((a,j)=>`<li><span>${j+1}. ${esc(a[0])}</span>${stars(a[1],3)}</li>`).join('')}</ul>`:''}<p>${st==='done'?'Great job! You can review it anytime.':st==='cur'?'Ready for your next adventure?':st==='open'?'You can try this one anytime.':'Finish the lesson before this to unlock it.'}</p>${it.h?`<a class="btn primary" href="${esc(it.h)}">${st==='done'?'Review':'Start'} <span aria-hidden="true">›</span></a>`:''}`;card.appendChild(pop);const a=pop.querySelector('a');if(a)a.focus({preventScroll:true});}
 }
 build();document.addEventListener('click',e=>{if(pop&&!pop.contains(e.target)){pop.remove();pop=null;}});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pop){pop.remove();pop=null;}});
 let rt;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(build,200);});
})();
/* Streak calendar (v30) */
(function(){const ov=document.querySelector('[data-pf-cal]'),open=document.querySelector('[data-pf-cal-open]');if(!ov)return;const inline=ov.hasAttribute('data-inline');
 let learn,sign;try{learn=new Set(JSON.parse(ov.dataset.learn));sign=new Set(JSON.parse(ov.dataset.sign));}catch(e){return;}
 const today=ov.dataset.today,[ty,tm]=today.split('-').map(Number),[fy,fm]=(ov.dataset.first||today.slice(0,7)).split('-').map(Number);let y=ty,m=tm;const minY=Math.max(fy*12+fm-1,ty*12+tm-13);
 const grid=ov.querySelector('[data-pf-cal-grid]'),mon=ov.querySelector('[data-pf-cal-month]'),cnt=ov.querySelector('[data-pf-cal-count]'),cntl=ov.querySelector('[data-pf-cal-countlabel]'),prev=ov.querySelector('[data-pf-cal-prev]'),next=ov.querySelector('[data-pf-cal-next]');
 const MN=['January','February','March','April','May','June','July','August','September','October','November','December'];const pad=n=>String(n).padStart(2,'0');let last=null;
 function render(){const first=new Date(y,m-1,1).getDay(),days=new Date(y,m,0).getDate();mon.textContent=MN[m-1]+' '+y;grid.textContent='';let c=0;
  for(let i=0;i<first;i++){const e=document.createElement('span');e.className='pf-cd pf-empty';grid.appendChild(e);}
  for(let d=1;d<=days;d++){const key=`${y}-${pad(m)}-${pad(d)}`,wd=(first+d-1)%7,L=learn.has(key),S=sign.has(key),fut=key>today;if(L)c++;
   const e=document.createElement('span');e.className='pf-cd';e.setAttribute('role','gridcell');e.style.animationDelay=(d*12)+'ms';
   if(L){const pv=learn.has(`${y}-${pad(m)}-${pad(d-1)}`)&&wd!==0&&d>1,nx=learn.has(`${y}-${pad(m)}-${pad(d+1)}`)&&wd!==6&&d<days;e.classList.add('pf-learn',pv&&nx?'pf-mid':pv?'pf-end':nx?'pf-start':'pf-solo');}
   else if(S)e.classList.add('pf-sign');if(key===today)e.classList.add('pf-today');if(fut)e.classList.add('pf-future');
   e.setAttribute('aria-label',`${MN[m-1]} ${d}: ${L?'learned':S?'signed in':fut?'not yet':'no activity'}${key===today?', today':''}`);
   const b=document.createElement('b');b.textContent=d;e.appendChild(b);if(L){e.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 30" class="pf-cd-flame" aria-hidden="true"><path d="M12 1c3 7-6 7-3 13 1-1 2-2 2-4 6 4 6 15-1 15S1 21 6 14c0 3 2 4 3 4-2-5 3-8 3-17z" fill="url(#pf-fo)"/></svg>');}grid.appendChild(e);}
  cnt.textContent=c;cntl.textContent='Days learned in '+MN[m-1];prev.disabled=(y*12+m-1)<=minY;next.disabled=y===ty&&m===tm;}
 const show=()=>{y=ty;m=tm;render();ov.hidden=false;last=document.activeElement;setTimeout(()=>ov.querySelector('[data-pf-cal-close]').focus(),50);document.addEventListener('keydown',esc);};
 const hide=()=>{ov.classList.add('pf-cal-out');setTimeout(()=>{ov.hidden=true;ov.classList.remove('pf-cal-out');if(last)last.focus();},250);document.removeEventListener('keydown',esc);};
 const esc=e=>{if(e.key==='Escape')hide();};
 if(open){open.addEventListener('click',show);open.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show();}});}
 if(inline){render();}else{ov.querySelector('[data-pf-cal-close]').addEventListener('click',hide);ov.addEventListener('click',e=>{if(e.target===ov)hide();});}
 prev.addEventListener('click',()=>{m--;if(m<1){m=12;y--;}render();});next.addEventListener('click',()=>{m++;if(m>12){m=1;y++;}render();});
})();
/* Dashboard and login effects: cards rise, XP sparkles, floating letters, flame sparks (v35) */
(function(){const still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const words=['A','b','c','ma','sa','E','i','o','u','ba','la','R','ka','m','s','pa','Aa','d'];
 const letters=(box,n,cols,o)=>{if(!box||still)return;for(let i=0;i<n;i++){const s=document.createElement('span');s.className='pfx-l';s.textContent=words[i%words.length];
  s.style.left=(3+Math.random()*92)+'%';s.style.fontSize=(14+Math.random()*22)+'px';s.style.animationDuration=(9+Math.random()*8)+'s';s.style.animationDelay=(-Math.random()*14)+'s';
  s.style.setProperty('--o',o);s.style.setProperty('--h',-(box.offsetHeight+60)+'px');if(cols)s.style.color=cols[i%cols.length];box.appendChild(s);}};
 letters(document.querySelector('[data-lfx-letters]'),10,null,.22);
 letters(document.querySelector('[data-pfx-letters]'),12,['#5db585','#f0b400','#9ed2b3','#ffc629'],.3);
 const main=document.querySelector('.pupil-stats');if(!main)return;const root=document.body;
 const burst=(host,x,y,n,cls,cols,spread)=>{for(let i=0;i<n;i++){const e=document.createElement('span');e.className=cls;const a=Math.random()*Math.PI*2,r=spread*(.5+Math.random()*.6);
  e.style.left=x+'px';e.style.top=y+'px';e.style.setProperty('--dx',Math.cos(a)*r+'px');e.style.setProperty('--dy',Math.sin(a)*r-spread*.35+'px');if(cols)e.style.background=cols[i%cols.length];host.appendChild(e);setTimeout(()=>e.remove(),1100);}};
 if(!still){root.classList.add('pfx-rise');}
 const xp=document.querySelector('[data-pfx-xp]');
 const go=()=>{if(!still){root.classList.add('pfx-go');setTimeout(()=>root.classList.remove('pfx-rise','pfx-go'),1500);}
  if(!xp)return;const p=xp.querySelector('progress'),sh=xp.querySelector('.pfx-shine'),pct=Math.min(100,100*(+p.getAttribute('value'))/(+p.getAttribute('max')||1));
  sh.style.width=pct+'%';const key='pfx-xp-'+xp.dataset.pfxXp,now=+xp.dataset.xp;let old=null;try{old=localStorage.getItem(key);localStorage.setItem(key,now);}catch(e){}
  if(old!==null&&now>+old&&!still)setTimeout(()=>{const x=xp.offsetWidth*pct/100;const t=document.createElement('span');t.className='pfx-plus';t.textContent='+'+(now-old)+' XP';t.style.left=Math.max(x+40,xp.offsetWidth-34)+'px';xp.appendChild(t);setTimeout(()=>t.remove(),1900);
   burst(xp,x,xp.offsetHeight/2,10,'pfx-star',null,34);},1700);};
 if(window.pfOverlayOpen&&window.pfOverlayOpen())document.addEventListener('pf:overlays-done',go,{once:true});else go();
 const fl=main.querySelector('.pf-flame');if(fl)fl.addEventListener('click',e=>{e.stopPropagation();const card=fl.closest('.pupil-stat'),cr=card.getBoundingClientRect(),fr=fl.getBoundingClientRect();
  if(!still)burst(card,fr.left-cr.left+fr.width/2,fr.top-cr.top+fr.height*.45,14,'pfx-ember',['#ffb300','#ff7a1a','#ffd966','#e0491d'],70);
  [fl,card.querySelector('[data-count]')].forEach(el=>{if(!el)return;const c=el===fl?'pfx-puff':'pfx-bounce';el.classList.remove(c);void el.getBoundingClientRect();el.classList.add(c);});});
})();

/* Done in class: Class Demo panel and pupil learning path (v36) */
(function(){
 document.querySelectorAll('.cd-bar i[data-w],.mon-bar b[data-w]').forEach(i=>{i.style.width=i.dataset.w+'%';});
 const ov=document.getElementById('cd-panel'),openB=document.querySelector('[data-cd-open]');if(!ov||!openB)return;
 const f=ov.querySelector('form'),btn=f.querySelector('[data-cd-submit] span');
 const count=()=>{const n=f.querySelectorAll('input[name="pupils[]"]:checked').length;btn.textContent=n?'Mark done for '+n+' '+(n===1?'pupil':'pupils'):'Choose pupils first';f.querySelector('[data-cd-submit]').disabled=!n;
  f.querySelectorAll('[data-cd-group]').forEach(g=>{const all=[...g.querySelectorAll('input')];g.querySelector('[data-cd-all]').textContent=all.length&&all.every(i=>i.checked)?'Clear all':'Select all';});};
 const sync=()=>{const jump=document.getElementById('demo-jump');const t=document.querySelectorAll('.demo-template')[jump?+jump.value:0];if(!t)return;
  f.querySelector('[data-cd-aid]').value=t.dataset.id;const bk=f.querySelector('input[name=back]');bk.value=bk.dataset.base+'&activity='+t.dataset.id+'&card='+(t.dataset.card||0);f.querySelector('[data-cd-lid]').value=t.dataset.lesson;
  const c=t.content,meta=(c.querySelector('.demo-slide-meta')||{}).textContent||'',title=(c.querySelector('h1')||{}).textContent||'';const lesson=meta.split(' · ').slice(0,2).join(' · ');
  f.querySelector('[data-cd-act]').textContent=lesson+' · '+title;f.querySelector('[data-cd-les]').textContent=lesson+' · every activity';};
 let last=null;const close=()=>{ov.hidden=true;document.body.classList.remove('cd-lock');if(last)last.focus();};
 openB.addEventListener('click',()=>{last=document.activeElement;sync();count();ov.hidden=false;document.body.classList.add('cd-lock');const r=f.querySelector('input[name=scope]:checked');if(r)r.focus();});
 ov.querySelectorAll('[data-cd-close]').forEach(b=>b.addEventListener('click',close));
 ov.addEventListener('click',e=>{if(e.target===ov)close();});
 ov.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();}else e.stopPropagation();});
 f.addEventListener('change',count);
 f.querySelectorAll('[data-cd-all]').forEach(b=>b.addEventListener('click',()=>{const g=b.closest('[data-cd-group]'),all=[...g.querySelectorAll('input')],on=!all.every(i=>i.checked);all.forEach(i=>i.checked=on);count();}));
 f.addEventListener('submit',e=>{const sc=f.querySelector('input[name=scope]:checked');if(sc&&sc.value==='level'&&!confirm('Mark the whole level as done in class for the chosen pupils?'))e.preventDefault();});
})();
/* Manage pupils: search, section filter and "select all" (v37) */
(function(){const list=document.querySelector('.mp-list');if(!list)return;
 const q=list.querySelector('[data-mp-search]'),sec=list.querySelector('[data-mp-section]'),empty=list.querySelector('[data-mp-empty]');
 const run=()=>{const t=(q.value||'').trim().toLowerCase(),s=sec.value;let shown=0;
  list.querySelectorAll('[data-mp-group]').forEach(g=>{let n=0;const okG=!s||g.dataset.mpGroup===s;g.querySelectorAll('.mp-item').forEach(i=>{const ok=okG&&(!t||i.dataset.mpName.includes(t));i.hidden=!ok;if(ok)n++;});g.hidden=!n;shown+=n;});empty.hidden=!!shown;};
 q.addEventListener('input',run);sec.addEventListener('change',run);
 list.querySelectorAll('[data-mp-all]').forEach(b=>b.addEventListener('click',()=>{const boxes=[...b.closest('[data-mp-group]').querySelectorAll('.mp-item:not([hidden]) input')],on=!boxes.every(x=>x.checked);boxes.forEach(x=>x.checked=on);b.textContent=on?'Clear all':'Select all';}));
})();

/* Tap a choice to answer (v40): the choice fills the card's answer box. Typing and Speak Answer still work. */
(()=>{
 const lists=document.querySelectorAll('.native-choices');if(!lists.length)return;
 const boxOf=li=>{const card=li.closest('.native-card');return card&&card.querySelector('.native-answer');};
 const locked=li=>{const box=boxOf(li),deck=li.closest('[data-native-deck]');return (box&&box.readOnly)||(deck&&deck.dataset.readonly==='yes');};
 const mark=(list,pick)=>list.querySelectorAll('li').forEach(x=>{const on=x===pick;x.classList.toggle('picked',on);x.setAttribute('aria-pressed',on?'true':'false');});
 const norm=t=>t.trim().toLowerCase().replace(/\s+/g,' ');let picking=false;
 lists.forEach(list=>{const items=[...list.querySelectorAll('li')];if(locked(items[0]||list))return;list.classList.add('tap-choices');
  items.forEach(li=>{li.setAttribute('role','button');li.tabIndex=0;li.setAttribute('aria-pressed','false');});
  const box=items[0]&&boxOf(items[0]);
  const sync=()=>{if(!box)return;const v=norm(box.value);mark(list,items.find(li=>norm(li.textContent)===v)||null);};
  sync();if(box)box.addEventListener('input',()=>{if(!picking)sync();});});
 function pick(li){if(locked(li))return;const list=li.parentNode,was=li.classList.contains('picked'),box=boxOf(li);mark(list,was?null:li);
  if(box){box.value=was?'':li.textContent.trim();picking=true;box.dispatchEvent(new Event('input',{bubbles:true}));picking=false;}
  if(!was&&navigator.vibrate)try{navigator.vibrate(12);}catch(e){}}
 document.addEventListener('click',e=>{const li=e.target.closest('.tap-choices li');if(li)pick(li);});
 document.addEventListener('keydown',e=>{const li=e.target.closest&&e.target.closest('.tap-choices li');if(li&&(e.key==='Enter'||e.key===' ')){e.preventDefault();pick(li);}});
})();

/* Activity history: tap a ready-made phrase to add it to the feedback (v40). */
document.addEventListener('click',e=>{const b=e.target.closest('[data-phrase]');if(!b)return;const f=b.closest('form'),t=f&&f.querySelector('textarea[name=feedback]');if(!t)return;
 const p=b.dataset.phrase,v=t.value.trim();if(v.includes(p)){t.value=v.replace(p,'').replace(/\s{2,}/g,' ').trim();b.classList.remove('on');}else{t.value=(v?v+' ':'')+p;b.classList.add('on');}t.dispatchEvent(new Event('input',{bubbles:true}));t.focus();});
document.querySelectorAll('.rv-item form').forEach(f=>{const t=f.querySelector('textarea[name=feedback]');if(!t)return;f.querySelectorAll('[data-phrase]').forEach(b=>b.classList.toggle('on',t.value.includes(b.dataset.phrase)));});

/* Notifications: the bell opens a small panel right under it (the full page is still at ?page=notifications). */
(()=>{const pop=document.getElementById('notif-pop');if(!pop)return;let bell=null;
 const place=()=>{if(!bell)return;const r=bell.getBoundingClientRect();
  if(innerWidth<=740){pop.style.top=(r.bottom+10)+'px';pop.style.left='12px';pop.style.right='12px';pop.style.setProperty('--np-tip',(r.left+r.width/2-12)+'px');}
  else{pop.style.top=(r.bottom+12)+'px';pop.style.left='auto';pop.style.right=Math.max(12,innerWidth-r.right-8)+'px';pop.style.setProperty('--np-tip',(Math.min(innerWidth-12,r.right+8)-r.left-r.width/2)+'px');}};
 const close=()=>{if(pop.hidden)return;pop.classList.remove('open');setTimeout(()=>{if(!pop.classList.contains('open'))pop.hidden=true;},160);document.querySelectorAll('[data-notif]').forEach(b=>b.setAttribute('aria-expanded','false'));};
 const open=b=>{bell=b;pop.hidden=false;place();requestAnimationFrame(()=>pop.classList.add('open'));b.setAttribute('aria-expanded','true');};
 document.addEventListener('click',e=>{const b=e.target.closest('[data-notif]');
  if(b){e.preventDefault();if(!pop.hidden&&bell===b)close();else open(b);return;}
  if(!pop.hidden&&!pop.contains(e.target))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){close();bell&&bell.focus();}});
 addEventListener('resize',()=>{if(!pop.hidden){const vis=[...document.querySelectorAll('[data-notif]')].find(b=>b.offsetParent);if(vis){bell=vis;place();}else close();}});
 addEventListener('scroll',()=>{if(!pop.hidden)place();},{passive:true});
})();

/* "I need help" sheet on lesson screens. My month card: the X hides it until next month on this device. */
(()=>{const rc=document.querySelector('[data-recap]');if(rc){const k='bulig-recap-'+rc.dataset.recap;let off=false;try{off=localStorage.getItem(k)==='1';}catch(e){}
  if(off)rc.remove();else rc.querySelector('[data-recap-close]')?.addEventListener('click',()=>{try{localStorage.setItem(k,'1');}catch(e){}rc.classList.add('mr-out');setTimeout(()=>rc.remove(),300);});}
 const dlg=document.querySelector('.hp-sheet');if(!dlg)return;
 document.querySelector('[data-help-open]')?.addEventListener('click',()=>{const off=!navigator.onLine;dlg.querySelector('[data-help-off]').hidden=!off;dlg.querySelector('.hp-send').disabled=off;if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');});
 dlg.querySelector('[data-help-close]')?.addEventListener('click',()=>dlg.close?dlg.close():dlg.removeAttribute('open'));
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
 /* "Something is not working" goes to the BULIG team, not the teacher: show the box for what happened (v176) */
 dlg.addEventListener('change',()=>{const bug=!!dlg.querySelector('input[name="reason"][value="bug"]:checked'),w=dlg.querySelector('[data-bug-what]'),b=dlg.querySelector('.hp-send');if(w)w.hidden=!bug;if(b)b.textContent=bug?'Tell the BULIG Quest team':'Tell my teacher';});
 const t=document.querySelector('.hp-toast');if(t)setTimeout(()=>t.classList.add('hp-gone'),8000);
})();

/* Level schedule (admin Settings): fill each level's opening date from Week 1, one level after another. */
(()=>{const f=document.querySelector('[data-sch-form]');if(!f)return;
 f.querySelector('[data-sch-fillbtn]')?.addEventListener('click',()=>{const s=f.querySelector('[data-sch-start]').value;if(!s)return;const w=+f.querySelector('[data-sch-weeks]').value||1;
  const d=new Date(s+'T00:00:00');f.querySelectorAll('[data-sch-date]').forEach((inp,i)=>{const x=new Date(d);x.setDate(d.getDate()+i*7*w);inp.value=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');inp.classList.add('sch-flash');setTimeout(()=>inp.classList.remove('sch-flash'),900);});});
})();

/* Liquid Glass (v130): the pupil tab bar shrinks to icons while scrolling down and grows back when scrolling up. */
(function(){const bar=document.querySelector('.pupil-tabbar');if(!bar||!window.matchMedia)return;const mq=matchMedia('(max-width:740px)'),d=document.documentElement;let last=scrollY,busy=false;
 const tick=()=>{busy=false;const y=scrollY,dy=y-last;if(!mq.matches||d.classList.contains('lg-lite')){bar.classList.remove('lg-mini');last=y;return;}
  if(y<80||dy<-8)bar.classList.remove('lg-mini');else if(dy>8&&y>140)bar.classList.add('lg-mini');if(Math.abs(dy)>8)last=y;};
 addEventListener('scroll',()=>{if(!busy){busy=true;requestAnimationFrame(tick);}},{passive:true});
 bar.addEventListener('focusin',()=>bar.classList.remove('lg-mini'));})();
/* Settings: Glass look switch (v130). Saved on this device. */
(function(){const sw=document.querySelector('[data-glass-switch]');if(!sw)return;const d=document.documentElement;sw.checked=!d.classList.contains('lg-lite');
 sw.addEventListener('change',()=>{d.classList.toggle('lg-lite',!sw.checked);try{localStorage.setItem('bulig-glass',sw.checked?'on':'off');}catch(e){}document.dispatchEvent(new Event('lg:change'));});})();

/* Liquid Glass, more like the real thing (v131). Nothing here runs on Class Demo pages or when the solid look is on.
   1. Shine that follows the mouse (computer) or the tilt of an Android phone.  2. Glow where a finger taps.
   3. Glass bubble that slides from the last tab or menu item to the new one.  4. Soft blur at the top of the phone screen.
   5. Lens: in Chrome-based browsers the glass edges bend what is behind them (an SVG displacement map per size). */
(function(){const d=document.documentElement,b=document.body;if(!b||!b.classList.contains('workspace')||b.classList.contains('demo-page'))return;
 const still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches,lite=()=>d.classList.contains('lg-lite'),phone=()=>innerWidth<=740;
 /* Glass parts: [selector, blur used with the lens, phone only / computer only] */
 const PARTS=[['.pupil-tabbar','blur(7px) saturate(180%)','p'],['.notif-m,.mode-mobile,.mobile-signout button,.mobile-menu-toggle','blur(3px) saturate(185%)','p'],
  ['.mainwrap>.topbar','blur(12px) saturate(185%)','c'],['.topbar .notif-bell,.topbar .mode-btn,.topbar .rolepill','blur(3px) saturate(185%)','c'],['.sidebar','blur(16px) saturate(170%)','c'],
  ['.tour-help','blur(3px) saturate(180%)',''],['.pupil-tabbar .tab-play-btn','',''],['.notif-pop','blur(20px) saturate(190%)',''],['.pw-panel','blur(22px) saturate(190%)','']];
 const all=[];PARTS.forEach(([sel,blur,where])=>document.querySelectorAll(sel).forEach(el=>{el.classList.add('lg-g');all.push({el,blur,where});}));
 /* 1. Shine */
 let sx=26,sy=0,queued=false;const paint=()=>{queued=false;const dx=50-sx,dy=50-sy,l=Math.hypot(dx,dy)||1,rx=(dx/l).toFixed(2),ry=(dy/l).toFixed(2);/* the bright rim faces the light (v150) */
  all.forEach(({el})=>{el.style.setProperty('--lg-sx',sx.toFixed(1)+'%');el.style.setProperty('--lg-sy',sy.toFixed(1)+'%');el.style.setProperty('--lg-rx',rx);el.style.setProperty('--lg-ry',ry);});};
 const move=(x,y)=>{x=Math.max(0,Math.min(100,x));y=Math.max(-10,Math.min(100,y));if(Math.abs(x-sx)<.8&&Math.abs(y-sy)<.8)return;sx=x;sy=y;if(!queued){queued=true;requestAnimationFrame(paint);}};
 if(!still){addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!lite())move(e.clientX/innerWidth*100,e.clientY/innerHeight*100);},{passive:true});
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(!ios&&'DeviceOrientationEvent' in window)addEventListener('deviceorientation',e=>{if(e.gamma==null||lite())return;move(50+e.gamma*1.5,(e.beta-20)*1.2);},{passive:true});}
 /* 2. Tap glow */
 addEventListener('pointerdown',e=>{if(lite())return;const g=e.target.closest&&e.target.closest('.lg-g');if(!g)return;const r=g.getBoundingClientRect();
  g.style.setProperty('--lg-tx',Math.round(e.clientX-r.left)+'px');g.style.setProperty('--lg-ty',Math.round(e.clientY-r.top)+'px');g.classList.remove('lg-tap');void g.offsetWidth;g.classList.add('lg-tap');},{passive:true});
 /* 3. Sliding bubble */
 const bubble=(wrap,items,v,key,isOn)=>{const on=items.findIndex(isOn);if(on<0)return;const bb=document.createElement('span');bb.className='lg-bubble lg-g'+(v?' lg-v':'');bb.setAttribute('aria-hidden','true');wrap.prepend(bb);wrap.classList.add('lg-has-bubble');all.push({el:bb,blur:'',where:''});
  const place=(i,anim)=>{const a=items[i];if(!a)return;if(!anim)bb.style.transition='none';
   if(v){bb.style.setProperty('--lg-by',a.offsetTop+'px');bb.style.height=a.offsetHeight+'px';}else{bb.style.setProperty('--lg-bx',a.offsetLeft+'px');bb.style.width=a.offsetWidth+'px';if(wrap.classList.contains('pupil-tabs')){bb.style.top=a.offsetTop+'px';bb.style.height=a.offsetHeight+'px';}}   /* v208: tabs that wrap onto two rows on a phone: the pill covers only its own tab */
   bb.classList.toggle('lg-play',!v&&a.classList.contains('tab-play'));if(!anim){void bb.offsetWidth;bb.style.removeProperty('transition');}};
  let from=-1;try{const s=JSON.parse(sessionStorage.getItem(key)||'null');if(s&&Date.now()-s.t<8000)from=s.i;sessionStorage.removeItem(key);}catch(e){}
  if(from>=0&&from!==on&&from<items.length&&!still&&!lite()){place(from,false);requestAnimationFrame(()=>requestAnimationFrame(()=>{bb.classList.add('lg-stretch');place(on,true);setTimeout(()=>bb.classList.remove('lg-stretch'),280);}));}else place(on,false);
  items.forEach(a=>a.addEventListener('click',()=>{try{sessionStorage.setItem(key,JSON.stringify({i:on,t:Date.now()}));}catch(e){}}));
  setTimeout(()=>{if(window.ResizeObserver)new ResizeObserver(()=>place(on,false)).observe(wrap);},800);};
 const tb=document.querySelector('.pupil-tabbar');if(tb){const it=[...tb.querySelectorAll(':scope>a')];bubble(tb,it,false,'lg-tab',a=>a.classList.contains('on'));}
 const nav=document.querySelector('.sidebar nav');if(nav){const it=[...nav.querySelectorAll(':scope>a.navitem')];bubble(nav,it,true,'lg-nav',a=>a.classList.contains('selected'));}
 /* Segmented tabs (v150): the green pill slides from the last tab to the one just opened */
 document.querySelectorAll('.pupil-tabs').forEach((w,k)=>{const it=[...w.querySelectorAll(':scope>a.pt-tab')];if(it.length>1)bubble(w,it,false,'lg-seg:'+(w.getAttribute('aria-label')||k),a=>a.classList.contains('on'));});
 /* 4. Top blur while scrolling (not on lesson or certificate pages) */
 if(!b.matches('.view-lesson,.view-certificate,.l1-page')){const edge=document.createElement('div');edge.className='lg-edge';edge.setAttribute('aria-hidden','true');b.appendChild(edge);
  let on=false;const chk=()=>{const s=scrollY>24;if(s!==on){on=s;d.classList.toggle('lg-scrolled',s);}};addEventListener('scroll',chk,{passive:true});chk();}
 /* Soft blur under the pupil tab bar on phones (v150) */
 if(tb&&!b.matches('.view-lesson,.view-certificate,.l1-page')){const eb=document.createElement('div');eb.className='lg-edge-b';eb.setAttribute('aria-hidden','true');b.appendChild(eb);}
 /* 5. Lens */
 const ua=navigator.userAgent,lensOK=/\bChrome\/\d+/.test(ua)&&!/CriOS|EdgiOS|FxiOS|iPhone|iPad/.test(ua)&&window.CSS&&CSS.supports('backdrop-filter','url(#a) blur(1px)')&&!!document.createElement('canvas').getContext;
 if(!lensOK)return;const NS='http://www.w3.org/2000/svg';let svg=null;const made=new Map();
 const lens=(w,h,r)=>{w=Math.round(w);h=Math.round(h);if(w<12||h<12||w*h>700000)return null;r=Math.round(Math.min(r,h/2,w/2));const band=Math.max(6,Math.min(18,r,Math.floor(h/2)-1)),k=w+'x'+h+'x'+r;
  if(!made.has(k)){if(made.size>40){made.clear();if(svg)svg.textContent='';}
   if(!svg){svg=document.createElementNS(NS,'svg');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');svg.style.position='absolute';svg.style.pointerEvents='none';b.appendChild(svg);}
   const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),im=x.createImageData(w,h),p=im.data;
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){const px=i+.5,py=j+.5,dx=px<r?px-r:px>w-r?px-(w-r):0,dy=py<r?py-r:py>h-r?py-(h-r):0,L=Math.hypot(dx,dy),o=(j*w+i)*4;let R=128,G=128;
    if(L>0){const dist=r-L;if(dist>=0&&dist<band){const t=1-dist/band,m=t*t*(3-2*t);R=128-dx/L*m*127;G=128-dy/L*m*127;}}p[o]=R;p[o+1]=G;p[o+2]=128;p[o+3]=255;}
   x.putImageData(im,0,0);const id='lg-lens-'+k,f=document.createElementNS(NS,'filter');
   [['id',id],['x','0'],['y','0'],['width',w],['height',h],['filterUnits','userSpaceOnUse'],['color-interpolation-filters','sRGB']].forEach(([a,v])=>f.setAttribute(a,v));
   const fi=document.createElementNS(NS,'feImage');[['href',c.toDataURL()],['x','0'],['y','0'],['width',w],['height',h],['preserveAspectRatio','none'],['result','m']].forEach(([a,v])=>fi.setAttribute(a,v));
   const dm=document.createElementNS(NS,'feDisplacementMap');[['in','SourceGraphic'],['in2','m'],['scale',String(Math.min(36,band*2))],['xChannelSelector','R'],['yChannelSelector','G']].forEach(([a,v])=>dm.setAttribute(a,v));
   f.append(fi,dm);svg.appendChild(f);made.set(k,id);}
  return 'url(#'+made.get(k)+')';};
 const apply=part=>{const el=part.el;if(!part.blur)return;const off=lite()||(part.where==='p'&&!phone())||(part.where==='c'&&phone());
  if(off||!el.offsetWidth){el.style.removeProperty('backdrop-filter');return;}const u=lens(el.offsetWidth,el.offsetHeight,parseFloat(getComputedStyle(el).borderTopLeftRadius)||0);
  if(u)el.style.setProperty('backdrop-filter',u+' '+part.blur,'important');else el.style.removeProperty('backdrop-filter');};
 const timers=new Map();const later=part=>{part.el.style.removeProperty('backdrop-filter');clearTimeout(timers.get(part.el));timers.set(part.el,setTimeout(()=>apply(part),180));};
 all.forEach(part=>{if(!part.blur)return;apply(part);if(window.ResizeObserver)new ResizeObserver(()=>later(part)).observe(part.el);});
 document.addEventListener('lg:change',()=>all.forEach(apply));})();

/* My BULIG journey (v199, app/jeepy.php): one stop for each level on a winding road through the barrio, with Jeepy the
   Jeepney and the pupil at their level. Wide screens get a road across, phones a road up the page. Jeepy parks on the
   current stop under a "You are here" pin; the stop's name card with Continue sits beside it, never under Jeepy. */
(function(){const box=document.querySelector('[data-jy-map]');if(!box)return;let D;try{D=JSON.parse(box.dataset.jyMap);}catch(e){return;}const items=D.items||[],N=items.length;if(N<2)return;
 const NS='http://www.w3.org/2000/svg',esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));let lastWide=null;
 const cloud=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="8" rx="46" ry="14" fill="#fff"/><circle cx="-18" cy="0" r="16" fill="#fff"/><circle cx="6" cy="-8" r="21" fill="#fff"/><circle cx="28" cy="2" r="14" fill="#fff"/></g>`;
 const palm=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="2" cy="1" rx="16" ry="4" fill="#000" opacity=".12"/><g class="pfm-sway"><path d="M0 0C2-20 6-38 12-52" stroke="#8b5a2b" stroke-width="5" fill="none" stroke-linecap="round"/>${[-150,-100,-40,10,60].map(r=>`<path d="M12 -52q14-8 30 4q-16-2-30-4z" fill="#2f9e55" transform="rotate(${r} 12 -52)"/>`).join('')}<circle cx="11" cy="-50" r="3.5" fill="#6b4220"/><circle cx="15" cy="-49" r="3.2" fill="#6b4220"/></g></g>`;
 const bush=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="2" rx="20" ry="5" fill="#000" opacity=".12"/><rect x="-3" y="-16" width="6" height="18" rx="2" fill="#7a4e26"/><circle cx="-10" cy="-20" r="12" fill="#3aa45f"/><circle cx="10" cy="-21" r="12" fill="#2f9152"/><circle cx="0" cy="-32" r="14" fill="#46b46b"/></g>`;
 const hut=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="2" rx="26" ry="5" fill="#000" opacity=".12"/><path d="M-16 0v-10M16 0v-10M0 0v-10" stroke="#7a4e26" stroke-width="3"/><rect x="-20" y="-30" width="40" height="21" rx="2" fill="#e2b06a"/><path d="M-20 -23h40M-20 -16h40" stroke="#c48d45" stroke-width="1.4"/><rect x="-5" y="-25" width="10" height="16" fill="#8b5a2b"/><path d="M-28 -29L0 -50L28 -29Z" fill="#b8843f"/></g>`;
 const flowers=(x,y)=>`<g transform="translate(${x} ${y})"><circle r="2.6" fill="#ffd84d"/><circle cx="7" cy="3" r="2.4" fill="#ff8fb1"/><circle cx="-6" cy="4" r="2.2" fill="#fff"/></g>`;
 const school=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="3" rx="54" ry="7" fill="#000" opacity=".13"/><rect x="-46" y="-40" width="92" height="42" rx="3" fill="#fff6e0" stroke="#e0cfa3"/><path d="M-54 -38L0 -64L54 -38Z" fill="#c8453a"/><rect x="-10" y="-22" width="20" height="24" fill="#176444"/>${[-36,-24,16,28].map(v=>`<rect x="${v}" y="-30" width="9" height="9" fill="#9fd4f5" stroke="#e0cfa3"/>`).join('')}<path d="M0 -64v-26" stroke="#555" stroke-width="2"/><path class="pfm-flagwave" d="M0 -90l18 5-18 5z" fill="#2f5fd0"/><rect x="-22" y="-54" width="44" height="11" rx="2" fill="#ffc629"/><text x="0" y="-45.5" text-anchor="middle" font-size="8" font-weight="700" fill="#0e3b28">SCHOOL</text></g>`;
 const check='<path d="M-7 0l5 5 9-10" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',skipI='<path d="M-7 -6l6 6-6 6M1 -6l6 6-6 6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',lock='<g fill="#8c958d"><rect x="-6" y="-2" width="12" height="9" rx="2"/><path d="M-3.6 -2v-3a3.6 3.6 0 0 1 7.2 0v3" stroke="#8c958d" stroke-width="2.2" fill="none"/></g>';
 /* v200: tapping a stop opens that level's card: its picture, progress, Continue and Save for offline */
 const shade=document.querySelector('.jy-pops');let lastFocus=null;
 /* the card stays on the map, beside the stop that was tapped (no dark screen) */
 function jyPop(p,at){if(!shade)return;lastFocus=document.activeElement;shade.hidden=false;shade.querySelectorAll('.jy-pop').forEach(x=>x.hidden=x!==p);
  const card=shade.parentNode,cr=card.getBoundingClientRect(),r=(at||box).getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight,cx=r.left+r.width/2-cr.left,cy=r.top+r.height/2-cr.top;
  const gap=r.height/2+14,top=box.offsetTop+4,bot=box.offsetTop+box.offsetHeight-4,cw=card.clientWidth;let x=cx-w/2,y=cy-gap-h,side='up';
  if(y<top){y=cy+gap;side='down';}
  if(side==='down'&&y+h>bot){if(cx+gap+w<cw-8){side='right';x=cx+gap;}else if(cx-gap-w>8){side='left';x=cx-gap-w;}if(side==='right'||side==='left')y=Math.max(top,Math.min(bot-h,cy-h/2));}
  if(side==='up'||side==='down')x=Math.max(8,Math.min(cw-w-8,x));
  shade.style.left=x+'px';shade.style.top=y+'px';shade.dataset.side=side;   // the arrow points at the stop on the road
  let ar=shade.querySelector('.jy-arrow');if(!ar){ar=document.createElement('span');ar.className='jy-arrow';shade.append(ar);}
  if(side==='up'||side==='down'){ar.style.left=Math.max(18,Math.min(w-18,cx-x))+'px';ar.style.top='';}else{ar.style.top=Math.max(18,Math.min(h-18,cy-y))+'px';ar.style.left='';}const f=p.querySelector('a.btn');if(f)f.focus({preventScroll:true});}
 function jyClose(){if(!shade||shade.hidden)return;shade.hidden=true;}
 if(shade){shade.addEventListener('click',e=>{if(e.target.closest('[data-jy-x]'))jyClose();});document.addEventListener('click',e=>{if(!shade.hidden&&!e.target.closest('.jy-pops,.jy-stop,.jy-jeep'))jyClose();});document.addEventListener('keydown',e=>{if(e.key==='Escape')jyClose();});}
 const ctp=box.querySelector('template.jy-castle'),castleArt=ctp?ctp.innerHTML.replace(/^<svg[^>]*>|<\/svg>$/g,''):'';
 function build(){const phone=box.clientWidth<=700;if(phone===lastWide&&box.querySelector('svg.jy-svg'))return;lastWide=phone;
  /* v216 PC: a taller map and a longer road with deeper curves, so the level stops have more room between them */
  const W=phone?340:1200,H=phone?1080:720,Z=phone?1:1.3,d=phone?'M60,1016 C200,1016 290,934 280,852 S70,770 70,677 S280,595 280,501 S70,419 70,326 S240,256 290,185':'M60,650 C230,650 160,300 320,300 S470,650 610,640 S740,290 880,300 S1080,650 1110,520',sky=phone?H*.13:H*.3;
  let seed=5;const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;
  box.innerHTML=`<svg class="jy-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="My BULIG Quest journey"><defs><linearGradient id="jy-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd3ff"/><stop offset="1" stop-color="#e8f8ff"/></linearGradient><linearGradient id="jy-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b6e48f"/><stop offset="1" stop-color="#86c96a"/></linearGradient><pattern id="jy-rice" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)"><rect width="10" height="10" fill="#c7ec8f"/><path d="M0 5h10" stroke="#9fd16b" stroke-width="2"/></pattern><linearGradient id="jy-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9f2c4"/><stop offset=".5" stop-color="#c8eab0"/><stop offset="1" stop-color="#b7e09c"/></linearGradient><linearGradient id="jy-sky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe8ff"/><stop offset="1" stop-color="#eaf8ff"/></linearGradient><linearGradient id="jy-mtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8d7a0"/><stop offset="1" stop-color="#cde9c0"/></linearGradient><radialGradient id="jy-sun" cx="40%" cy="35%" r="65%"><stop offset="0" stop-color="#fff6b8"/><stop offset=".6" stop-color="#ffd23f"/><stop offset="1" stop-color="#f6a609"/></radialGradient><linearGradient id="jy-done" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fdc86"/><stop offset="1" stop-color="#1d7a3c"/></linearGradient><linearGradient id="jy-cur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff07a"/><stop offset="1" stop-color="#f29a0c"/></linearGradient><linearGradient id="jy-open" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe9d4"/></linearGradient><linearGradient id="jy-lock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f1"/><stop offset="1" stop-color="#cfd5cb"/></linearGradient><radialGradient id="jy-shine" cx="50%" cy="30%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><pattern id="jy-tuft" width="60" height="44" patternUnits="userSpaceOnUse"><path d="M10 30q2-8 4 0q2-10 4 0M40 12q2-7 4 0q2-9 4 0" stroke="#9fd284" stroke-width="2" fill="none" stroke-linecap="round"/></pattern><filter id="jy-sh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0e3b28" flood-opacity=".22"/></filter></defs><rect width="${W}" height="${H}" fill="url(#jy-sky)"/><g class="jy-bg"></g><g class="jy-road"></g><g class="jy-deco"></g><g class="jy-stops"></g><g class="jy-top"></g></svg>`;
  const svg=box.firstChild,q=c=>svg.querySelector('.jy-'+c);
  /* v205: the same scenery as each level's road map: meadow with grass tufts, sky band, sun with rays, green mountains, clouds and birds */
  const mt=sky*.42;let b=`<rect width="${W}" height="${H}" fill="url(#jy-grass)"/><rect width="${W}" height="${H}" fill="url(#jy-tuft)" opacity=".7"/><rect width="${W}" height="${sky}" fill="url(#jy-sky2)"/>`;
  b+=`<g transform="translate(${phone?62:W-110} ${phone?52:74}) scale(${phone?.75:1.1})"><g class="pfm-sunr">${Array.from({length:12},(_,k)=>`<rect x="-3" y="-56" width="6" height="16" rx="3" fill="#ffd23f" transform="rotate(${k*30})"/>`).join('')}</g><circle r="32" fill="url(#jy-sun)"/></g>`;
  b+=`<path d="M0 ${sky} L${W*.12} ${mt+sky*.15} L${W*.24} ${sky*.85} L${W*.38} ${mt} L${W*.52} ${sky*.92} L${W*.66} ${mt+sky*.2} L${W*.8} ${sky*.86} L${W*.92} ${mt+sky*.12} L${W} ${sky*.8} V${sky+20} H0Z" fill="url(#jy-mtn)"/><path d="M${W*.38-18} ${mt+18} L${W*.38} ${mt} L${W*.38+18} ${mt+18}Z M${W*.12-14} ${mt+sky*.15+14} L${W*.12} ${mt+sky*.15} L${W*.12+14} ${mt+sky*.15+14}Z" fill="#fff"/><path d="M0 ${sky+8} Q${W*.25} ${sky-28} ${W*.5} ${sky} T${W} ${sky-6} V${sky+50} H0Z" fill="#c8eab0"/>`;
  b+=`<g class="pfm-cloud">${(phone?[[W*.08,22,.9],[W*.5,40,.7]]:[[W*.06,26,1.2],[W*.42,46,1],[W*.64,20,.8]]).map(([x,y,k])=>`<path transform="translate(${x} ${y}) scale(${k})" d="M0 14a10 10 0 0 1 16-9 13 13 0 0 1 24 3 8 8 0 0 1 2 16H4a9 9 0 0 1-4-10z" fill="#fff"/>`).join('')}</g><g class="pfm-birds" transform="translate(${W*.3} 6)">${[[0,40],[22,30],[40,44]].map(([x,y])=>`<path class="pfm-bird" d="M${x} ${y}q5-5 10 0q5-5 10 0" stroke="#3b5d74" stroke-width="2" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
  q('bg').innerHTML=b;
  q('road').innerHTML=`<path d="${d}" fill="none" stroke="#0e3b28" stroke-opacity=".16" stroke-width="58" stroke-linecap="round" transform="translate(0 7)"/><path d="${d}" fill="none" stroke="#e9ddb8" stroke-width="58" stroke-linecap="round"/><path class="jy-trail" d="${d}" fill="none" stroke="#ffd54a" stroke-width="58" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="44" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#5f6570" stroke-width="40" stroke-linecap="round"/><path class="jy-r pfm-dash" d="${d}" fill="none" stroke="#ffd54a" stroke-width="3" stroke-linecap="round"/>`;
  const path=q('r'),L=path.getTotalLength(),at=t=>path.getPointAtLength(Math.max(0,Math.min(L,t))),CP=window.__cp||D.cp||'b',pos=items.map((_,i)=>L*(.04+i*.92/Math.max(1,N-1))),pts=pos.map(at);
  const CUR=items.findIndex(it=>it.s==='cur'),allDone=items.every(it=>it.s==='done'||it.s==='skip'),J=CUR>=0?CUR:allDone?-1:items.findIndex(it=>it.s!=='done'&&it.s!=='skip');
  const reach=CUR>=0?CUR:allDone?N-1:items.reduce((m,it,i)=>it.s==='done'||it.s==='skip'?i:m,-1);q('trail').setAttribute('stroke-dasharray',reach<0?`0 ${L*2}`:allDone?`${L} ${L}`:`${pos[reach]} ${L*2}`);
  /* v216 Jeepy drives on the road a little behind the stop of the pupil's level; the gold level stop stays on the road like the others */
  const jw=phone?84:132,sp=J>=0?pts[J]:null,jp=J>=0?at(pos[J]-(phone?62:96)):at(L*.995),jh=jw*.78,jy=jp.y-jh*.86,py=sp?sp.y:0,boxes=[],keep=[[jp.x-jw/2,jy,jw,jh]];if(J>=0)keep.push([sp.x-30*Z,sp.y-90*Z,60*Z,120*Z]);
  const hit=(a,c)=>a[0]<c[0]+c[2]&&c[0]<a[0]+a[2]&&a[1]<c[1]+c[3]&&c[1]<a[1]+a[3];
  const end=at(L),cw=phone?150:230,ch=cw*.825,sx=D.l8?(CP==='b'?(phone?end.x-cw-30:end.x+30):phone?end.x-cw-34-(CP==='c'?8:0):end.x-cw*.62):phone?end.x-cw*.62:end.x-cw*.58,sy=D.l8?(CP==='b'?(phone?end.y-ch-230:end.y-ch*.95-70):phone?end.y-ch*.62-(CP==='c'?40:0):end.y-ch-30-(CP==='c'?46:0)):end.y-ch*(phone?.98:.9);   /* v216 no Reading Castle: the space goes to the level cards */   // the Reading Castle at the end of the road
  const pref=phone?(i,p)=>p.x>W/2?'l':'r':i=>['b','b','t','t','b','t','b','t','b'][i%9];
  const order=items.map((_,i)=>i);if(CUR>=0){order.splice(CUR,1);order.unshift(CUR);}   // the current level's card is placed first: the others move out of its way
  order.forEach(i=>{const it=items[i],p=pts[i],cur=i===CUR,F=phone?1:(N>10?1.12:1.4),w=(cur?150:124)*F,h=(cur?54:34)*F,dn=it.s==='done',sk=it.s==='skip',lk=it.s==='lock';
   const place=sd=>{const off=cur&&(sd==='r'||sd==='l')?jw/2+16:34*Z;let lx,ly;if(sd==='r'){lx=p.x+off;ly=p.y-h/2}else if(sd==='l'){lx=p.x-off-w;ly=p.y-h/2}else if(sd==='b'){lx=p.x-w/2;ly=p.y+36*Z}else{lx=p.x-w/2;ly=p.y-36*Z-h}return [Math.max(6,Math.min(W-w-6,lx)),ly];};
   let lx,ly,ps=cur&&!phone?'l':pref(i,p);for(const sd of [ps,'b','t','l','r']){[lx,ly]=place(sd);const bx=[lx,ly,w,h];if(ly>4&&ly+h<H-4&&!keep.some(k=>hit(k,bx))&&!boxes.some(k=>hit(k,bx))&&!pts.some((d,j)=>j!==i&&j!==J&&hit([d.x-22*Z,d.y-22*Z,44*Z,44*Z],bx)))break;[lx,ly]=place(ps);}
   boxes.push([lx,ly,w,h]);
   const a=document.createElementNS(NS,'a');a.setAttribute('class','jy-stop jy-'+it.s);if(it.h)a.setAttribute('href',it.h);else{a.setAttribute('tabindex','0');a.setAttribute('role','button');}
   a.setAttribute('aria-label','Level '+it.n+', '+it.t+' ('+(dn?'completed':sk?'skipped':cur?'you are here':lk?'locked':'open')+')');
   a.innerHTML=(cur?'':`<g transform="translate(${p.x} ${p.y}) scale(${Z})"><ellipse cx="0" cy="24" rx="20" ry="6" fill="#000" opacity=".16"/><circle cy="5" r="20" fill="${dn||sk?'#13612f':lk?'#9aa395':'#8fbf98'}"/><circle r="20" fill="url(#jy-${dn||sk?'done':lk?'lock':'open'})" stroke="#fff" stroke-width="4"/><circle r="14" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.6"/>${dn?check:sk?skipI:lk?lock:`<text y="5" text-anchor="middle" font-size="14" font-weight="800" fill="#17633a">${esc(it.n)}</text>`}<ellipse cx="-6" cy="-9" rx="10" ry="5.6" fill="url(#jy-shine)"/></g>`)
    +`<g filter="url(#jy-sh)"><rect x="${lx}" y="${ly}" width="${w}" height="${h}" rx="${Math.min(h/2,cur?22:17*F)}" fill="#fff" stroke="${cur?'#f6c02c':dn||sk?'#9fd8a8':'#e2e6df'}" stroke-width="${cur?3:2}"/></g><text x="${lx+w/2}" y="${ly+(cur?18:15)*F}" text-anchor="middle" font-size="${(cur?12.5:10.5)*F}" font-weight="800" fill="${lk?'#8a958d':'#17633a'}">Level ${esc(it.n)}${sk?' · skipped':''}</text><text x="${lx+w/2}" y="${ly+(cur?31:27)*F}" text-anchor="middle" font-size="${8.6*F}" fill="#5d6f63">${esc(it.t)}</text>`
    +(cur?`<rect x="${lx+w/2-40*F}" y="${ly+36*F}" width="${80*F}" height="${14*F}" rx="${7*F}" fill="#2a9461"/><text x="${lx+w/2}" y="${ly+46*F}" text-anchor="middle" font-size="${8.5*F}" font-weight="800" fill="#fff">Continue ›</text>`:'');
   const pop=document.querySelector('[data-jy-pop="'+i+'"]');if(pop){a.removeAttribute('href');a.setAttribute('tabindex','0');a.setAttribute('role','button');const dot=()=>a.querySelector('g')||a;a.addEventListener('click',e=>{e.preventDefault();jyPop(pop,cur?svg.querySelector('.jy-jeep image'):dot());});a.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();jyPop(pop,dot());}});}
   else if(lk)a.addEventListener('click',e=>{e.preventDefault();if(window.buligLockOverlay){const c=items[CUR];window.buligLockOverlay({title:'Level '+it.n+' is still locked',text:c?'Finish Level '+c.n+' first, then Jeepy drives you here.':'Your teacher opens this level for you.',go:c&&c.h?{label:'Go to Level '+c.n,href:c.h}:null});}});
   (cur?q('top'):q('stops')).appendChild(a);});
  boxes.push(...keep);
  // Sample the unchanged road once per build, not again for every decoration candidate.
  const roadSamples=[];for(let t=0;t<L;t+=28)roadSamples.push(at(t));   // v205: fewer samples (much faster on phones)
  const roadNearby=buligRoadNearby(roadSamples);
  const near=(x,y,r)=>{if(roadNearby(x,y,r))return true;return boxes.some(([bx,by,bw,bh])=>x>bx-r*.6&&x<bx+bw+r*.6&&y>by-r*.3&&y<by+bh+r*1.7)};
  let dc=phone?'':`<path d="M${W*.03} ${H*.97}L${W*.05} ${H*.84}L${W*.2} ${H*.84}L${W*.22} ${H*.97}Z" fill="url(#jy-rice)" opacity=".9"/>`,n=0;dc+='';   /* v216 the Reading Castle is removed */const tree=(x,y,k,c1)=>`<g transform="translate(${x} ${y}) scale(${k*.8})"><ellipse cx="4" cy="20" rx="26" ry="7" fill="#2a5a2a" opacity=".18"/><g class="pfm-sway"><rect x="-6" y="-8" width="12" height="28" rx="4" fill="#8a5527"/><circle cx="0" cy="-30" r="26" fill="#3e9a4a"/><circle cx="-16" cy="-16" r="18" fill="#3e9a4a"/><circle cx="16" cy="-16" r="18" fill="#3e9a4a"/><circle cx="-4" cy="-34" r="20" fill="${c1}"/><circle cx="-14" cy="-20" r="12" fill="${c1}"/><circle cx="-10" cy="-42" r="8" fill="#fff" opacity=".22"/></g></g>`;
  const pine=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k*.8})"><ellipse cx="3" cy="16" rx="20" ry="6" fill="#2a5a2a" opacity=".18"/><g class="pfm-sway"><rect x="-4" y="2" width="8" height="14" fill="#7a4a22"/><path d="M0 -58 L-22 -20 H22Z" fill="#2f8a4b"/><path d="M0 -40 L-26 4 H26Z" fill="#267a40"/></g></g>`;
  const books=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k*.8})"><rect x="-22" y="-8" width="44" height="10" rx="2" fill="#d6452f"/><rect x="-18" y="-18" width="40" height="10" rx="2" fill="#2a6cc0"/><rect x="-20" y="-28" width="38" height="10" rx="2" fill="#f6c02c"/></g>`;
  const rock=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-16 6q-2-14 10-16q12-4 20 6q4 10-4 10z" fill="#b8bfb3"/></g>`;
  const kinds=[(x,y,k)=>tree(x,y,k,'#6fcf7b'),palm,pine,hut,bush,books,(x,y,k)=>tree(x,y,k,'#5cbf6a'),palm,rock];
  for(let k=0;k<900&&n<(phone?16:26);k++){const x=20+rnd()*(W-40),y=sky+30+rnd()*(H-sky-40),s=(phone?.55:.7)+((y-sky)/(H-sky))*.45;if(near(x,y,phone?46:50))continue;dc+=kinds[n%kinds.length](x,y,s);boxes.push([x-20,y-50*s,40,50*s]);n++;}
  for(let k=0;k<300&&n<(phone?26:44);k++){const x=rnd()*W,y=sky+30+rnd()*(H-sky-30);if(!near(x,y,24)){dc+=flowers(x,y);n++;}}q('deco').innerHTML=dc;
  const pose=CUR>=0?'stop':allDone?'done':'wait',g=document.createElementNS(NS,'g');g.setAttribute('class','jy-jeep');g.setAttribute('role','img');g.setAttribute('aria-label','Jeepy the Jeepney'+(J>=0?' at Level '+items[J].n:', every level finished'));
  g.innerHTML=(J>=0&&CUR>=0?`<ellipse class="jy-glow" cx="${sp.x}" cy="${sp.y+8}" rx="${36*Z}" ry="13" fill="#2a9461" opacity=".3"/>`:'')+`<ellipse cx="${jp.x}" cy="${jp.y+6}" rx="${jw*.38}" ry="7" fill="#000" opacity=".22"/><image href="${esc(D.jy[pose])}" x="${jp.x-jw/2}" y="${jy}" width="${jw}" height="${jh}" preserveAspectRatio="xMidYMax meet"/>`
   +(J>=0?`<g class="jy-pin" transform="translate(${sp.x} ${py}) scale(${Z})"><circle class="pfm-ring" r="24" fill="none" stroke="#ffd23f" stroke-width="5"/><circle cy="5" r="22" fill="${CUR>=0?'#c97a00':'#9aa395'}"/><circle r="22" fill="url(#jy-${CUR>=0?'cur':'lock'})" stroke="#fff" stroke-width="4"/><text y="7" text-anchor="middle" font-size="19" font-weight="800" fill="#fff">${esc(items[J].n)}</text><ellipse cx="-6" cy="-10" rx="11" ry="6" fill="url(#jy-shine)"/><g class="pfm-flag"><rect x="-48" y="-60" width="96" height="26" rx="13" fill="#0f5a2f" stroke="#fff" stroke-width="2.5"/><path d="M-7 -35l7 8 7-8z" fill="#0f5a2f"/><text y="-42.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="#fff">${CUR>=0?'YOU ARE HERE':'NEXT STOP'}</text></g></g>`:'');
  q('top').prepend(g);
  /* v208 Level 8, still being built: past the Reading Castle a sky island with Level 8, joined by a broken bridge that
     Bob the Worker is building (cones and an Under Construction sign). Tapping it shows "coming soon". */
  if(D.l8){const EX=phone?0:(CP==='b'?640:440),EY=phone?(CP==='b'?440:300):0,BO=!phone&&CP==='b'?200:0;svg.setAttribute('viewBox',`0 ${-EY} ${W+EX} ${H+EY}`);
   const tg=at(L-8),tdx=end.x-tg.x,tdy=end.y-tg.y,tn=Math.hypot(tdx,tdy)||1,c1=(k)=>`${end.x+tdx/tn*k} ${end.y+tdy/tn*k}`;   /* the road goes on in the direction it was going */
   const top=-EY,RW=40,rd=(dd)=>`<path d="${dd}" fill="none" stroke="#0e3b28" stroke-opacity=".14" stroke-width="${RW+18}" stroke-linecap="round" transform="translate(0 6)"/><path d="${dd}" fill="none" stroke="#fff" stroke-width="${RW+6}" stroke-linecap="round"/><path d="${dd}" fill="none" stroke="#5f6570" stroke-width="${RW}" stroke-linecap="round"/><path d="${dd}" fill="none" stroke="#ffd54a" stroke-width="3" stroke-dasharray="14 12"/>`;
   const cone=(x,y)=>`<g transform="translate(${x} ${y})"><ellipse cy="1" rx="9" ry="3" fill="#000" opacity=".15"/><path d="M-7 0L-2 -18H2L7 0Z" fill="#ff7a1a"/><rect x="-4" y="-12" width="8" height="3" fill="#fff"/><rect x="-9" y="-1" width="18" height="4" rx="1" fill="#e2611a"/></g>`;
   const barrier=(x,y)=>`<g transform="translate(${x} ${y})"><rect x="-1" y="-4" width="3" height="16" fill="#555"/><rect x="-21" y="-4" width="3" height="16" fill="#555"/><rect x="-24" y="-12" width="30" height="10" rx="2" fill="#fff" stroke="#c62828" stroke-width="1.5"/><path d="M-20 -12l-6 10M-12 -12l-8 10M-4 -12l-8 10M4 -12l-8 10" stroke="#e53935" stroke-width="3.2"/></g>`;
   const sign=(x,y)=>`<g transform="translate(${x} ${y})"><rect x="-2" y="-4" width="4" height="28" fill="#7a4e26"/><rect x="-46" y="-36" width="92" height="34" rx="5" fill="#ffc629" stroke="#1d1d1b" stroke-width="2.5"/><text y="-22" text-anchor="middle" font-size="9.5" font-weight="800" fill="#1d1d1b">UNDER</text><text y="-11" text-anchor="middle" font-size="9.5" font-weight="800" fill="#1d1d1b">CONSTRUCTION</text></g>`;
   /* v208 a natural river: a smooth band along a centre line that gets wider downstream, sandy banks, deeper water in
      the middle, ripples, reeds and rocks. pts: [x, y, width] from the source to the mouth. */
   const smooth=a=>{let d=`M${a[0][0]} ${a[0][1]}`;for(let k=1;k<a.length-1;k++){const mx=(a[k][0]+a[k+1][0])/2,my=(a[k][1]+a[k+1][1])/2;d+=` Q${a[k][0]} ${a[k][1]} ${mx} ${my}`;}const z=a[a.length-1];return d+` L${z[0]} ${z[1]}`;};
   const band=(pts,grow)=>{const L=[],R=[];pts.forEach((p,k)=>{const q=pts[Math.min(k+1,pts.length-1)],o=pts[Math.max(k-1,0)],dx=q[0]-o[0],dy=q[1]-o[1],n=Math.hypot(dx,dy)||1,w=(p[2]+grow)/2;L.push([p[0]-dy/n*w,p[1]+dx/n*w]);R.push([p[0]+dy/n*w,p[1]-dx/n*w]);});
    return smooth(L)+' L'+R[R.length-1].join(' ')+smooth(R.reverse()).replace(/^M/,' L')+'Z';};
   const river=(pts)=>{let r=`<defs><linearGradient id="jy-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd0f2"/><stop offset="1" stop-color="#3a9fdc"/></linearGradient><linearGradient id="jy-deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5dbdea"/><stop offset="1" stop-color="#2486c9"/></linearGradient></defs>`;
    r+=`<path d="${band(pts,26)}" fill="#e9d9a6"/><path d="${band(pts,16)}" fill="#cfe9b8" opacity=".55"/><path d="${band(pts,8)}" fill="#d8c48a"/><path d="${band(pts,0)}" fill="url(#jy-water)"/><path d="${band(pts.map(p=>[p[0],p[1],p[2]*.45]),0)}" fill="url(#jy-deep)" opacity=".55"/>`;
    for(let k=1;k<pts.length-1;k++){const [x,y,w]=pts[k];if(w<30)continue;r+=`<path d="M${x-w*.22} ${y}q${w*.06} -4 ${w*.12} 0q${w*.06} 4 ${w*.12} 0" stroke="#fff" stroke-width="2" fill="none" opacity=".75" stroke-linecap="round"/>`;if(k%2)r+=`<circle cx="${x+w*.2}" cy="${y+8}" r="1.6" fill="#fff" opacity=".8"/>`;}
    pts.forEach((p,k)=>{if(k%2||p[2]<40)return;const q=pts[Math.min(k+1,pts.length-1)],o=pts[Math.max(k-1,0)],dx=q[0]-o[0],dy=q[1]-o[1],n=Math.hypot(dx,dy)||1,w=p[2]/2+11;
     [[p[0]-dy/n*w,p[1]+dx/n*w],[p[0]+dy/n*w,p[1]-dx/n*w]].forEach(([x,y],s2)=>{r+=(k+s2)%3===0?`<ellipse cx="${x}" cy="${y}" rx="7" ry="4.5" fill="#b8bfb3"/><ellipse cx="${x-1}" cy="${y-1.5}" rx="4" ry="2" fill="#d5dad0"/>`:`<path d="M${x} ${y}q-2-10 -5-14M${x+3} ${y}q1-12 4-16M${x+6} ${y}q2-8 7-10" stroke="#3f9a4e" stroke-width="2" fill="none" stroke-linecap="round"/>`;});});
    return r;};
   const foam=(x,y,w)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="4" fill="#fff" opacity=".85"/><ellipse cx="${x}" cy="${y+3}" rx="${w*1.5}" ry="3" fill="none" stroke="#fff" stroke-width="1.5" opacity=".6"/>`;
   const mtns=(x0,x1,y)=>`<path d="M${x0} ${y} L${x0+(x1-x0)*.18} ${y-60} L${x0+(x1-x0)*.34} ${y-22} L${x0+(x1-x0)*.55} ${y-86} L${x0+(x1-x0)*.76} ${y-30} L${x0+(x1-x0)*.9} ${y-58} L${x1} ${y-20} V${y+14} H${x0}Z" fill="url(#jy-mtn)"/><path d="M${x0+(x1-x0)*.55-16} ${y-70} L${x0+(x1-x0)*.55} ${y-86} L${x0+(x1-x0)*.55+16} ${y-70}Z" fill="#fff"/>`;
   /* a steel truss bridge seen from the side, on two pillars over the river: the left half is finished, the right half
      is still being built (no deck in the middle, only the first bars of its frame) */
   const bridge=(x0,x1,RY,riverBot)=>{const SY=window.__l8||D.l8s||'a',m=(x0+x1)/2,TH=phone?46:60,st={a:'#c8453a',b:'#e6d6c6',c:'#2f8f4e'}[SY],dk=SY==='b'?'#7d7270':'#8d949c',dd=SY==='b'?'#655b58':'#6f767d',g0=m-10,g1=m+16;let b='';
    b+=`<rect x="${x0+30}" y="${RY+14}" width="14" height="${riverBot-RY-14}" fill="${dd}"/><rect x="${x1-44}" y="${RY+14}" width="14" height="${riverBot-RY-14}" fill="${dd}"/>${foam(x0+37,riverBot,12)}${foam(x1-37,riverBot,12)}${SY==='b'?`<path d="M${x0+22} ${RY+14} L${x0+37} ${RY+34} L${x0+52} ${RY+14} M${x1-52} ${RY+14} L${x1-37} ${RY+34} L${x1-22} ${RY+14}" stroke="${dd}" stroke-width="5" fill="none"/>`:''}<path d="M${x0+20} ${RY+14}h34l-10 10h-14z M${x1-54} ${RY+14}h34l-10 10h-14z" fill="${dk}"/>`;
    b+=`<path d="M${x0} ${RY-6} H${g0} l-5 7 l5 6 l-4 7 H${x0}Z" fill="${dk}"/><path d="M${g1} ${RY-6} H${x1} V${RY+14} H${g1} l4 -6 l-5 -7 l5 -7Z" fill="${dk}"/>`;
    b+=`<path d="M${x0} ${RY-6} H${g0-2} M${g1+2} ${RY-6} H${x1}" stroke="#5f6570" stroke-width="5"/><path d="M${x0+6} ${RY-6} H${g0-8} M${g1+8} ${RY-6} H${x1-6}" stroke="#ffd54a" stroke-width="1.6" stroke-dasharray="8 7"/>`;
    const n=4,sw=(m-x0)/n;let tr=`M${x0+4} ${RY-8} L${x0+sw*.6} ${RY-8-TH} H${m-4} L${m-4} ${RY-8}`;for(let k=0;k<n;k++){const a=x0+sw*k,c=a+sw;tr+=` M${Math.max(a,x0+sw*.6)} ${RY-8-TH} L${Math.min(c,m-4)} ${RY-8} M${c} ${RY-8} V${RY-8-TH}`;}
    b+=`<path d="${tr}" stroke="${st}" stroke-width="6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
    b+=`<path d="M${x1-4} ${RY-8} L${x1-sw*.6} ${RY-8-TH} H${x1-sw*1.4} M${x1-sw} ${RY-8} V${RY-8-TH} M${x1-sw} ${RY-8-TH} L${x1-sw*1.5} ${RY-8}" stroke="${st}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M${x1-sw*1.4} ${RY-8-TH} H${g1+6} M${g1+6} ${RY-8-TH} V${RY-8}" stroke="${st}" stroke-width="2" stroke-dasharray="5 5" opacity=".7" fill="none"/>`;
    b+=`<rect x="${g0+2}" y="${RY+24}" width="8" height="16" rx="2" fill="${dk}" transform="rotate(25 ${g0+6} ${RY+32})"/>`;
    if(SY==='c'){const cx=g1+40,cb=RY-6,ch2=TH+70;b+=`<g class="jy-l8-crane"><rect x="${cx-3}" y="${cb-ch2}" width="6" height="${ch2}" fill="#f6b400"/><path d="M${cx-3} ${cb-ch2} ${Array.from({length:6},(_,k)=>`L${cx+3} ${cb-ch2+k*ch2/6+ch2/12} L${cx-3} ${cb-ch2+(k+1)*ch2/6}`).join(' ')}" stroke="#c98a00" stroke-width="1.4" fill="none"/><rect x="${cx-60}" y="${cb-ch2-6}" width="78" height="6" fill="#f6b400"/><rect x="${cx+8}" y="${cb-ch2-2}" width="12" height="10" fill="#555"/><rect x="${cx-8}" y="${cb-ch2+4}" width="14" height="10" rx="2" fill="#f6b400"/><path d="M${cx-48} ${cb-ch2} V${cb-TH-28}" stroke="#333" stroke-width="1.4"/><rect x="${cx-66}" y="${cb-TH-28}" width="36" height="6" rx="1" fill="${st}"/><rect x="${cx-10}" y="${cb-6}" width="20" height="6" fill="#555"/></g>`;}
    return {svg:b,g0,g1};};
   let bg='',fg='',CONT=null,NEXT='';if(CP==='c'){const gx=sx+cw/2,gy=sy+ch*.93,rp=at(L*.985);bg+=`<ellipse cx="${gx}" cy="${gy+6}" rx="${cw*.62}" ry="${ch*.2}" fill="#a9d98a"/><ellipse cx="${gx}" cy="${gy}" rx="${cw*.56}" ry="${ch*.15}" fill="#bfe6a0"/><path d="M${rp.x} ${rp.y} Q${(rp.x+gx)/2+(phone?-20:30)} ${(rp.y+gy)/2} ${gx} ${gy}" fill="none" stroke="#d8c48a" stroke-width="${phone?14:18}" stroke-linecap="round"/><path d="M${rp.x} ${rp.y} Q${(rp.x+gx)/2+(phone?-20:30)} ${(rp.y+gy)/2} ${gx} ${gy}" fill="none" stroke="#efe2b6" stroke-width="${phone?10:13}" stroke-linecap="round" stroke-dasharray="1 0"/>`;}const bobW=phone?40:56,bobH=bobW*600/276;let L8x,L8y;
   if(!phone){
    const RY=end.y-20,rx0=W+90+BO,rx1=W+320+BO,L8=W+EX-120;L8x=L8;L8y=RY;
    bg+=`<rect x="${W}" y="0" width="${EX}" height="${H}" fill="url(#jy-grass)"/><rect x="${W}" y="0" width="${EX}" height="${H}" fill="url(#jy-tuft)" opacity=".7"/><rect x="${W-1}" y="0" width="${EX+1}" height="${sky}" fill="url(#jy-sky2)"/><path d="M${W-1} ${sky+8} Q${W+EX*.5} ${sky-30} ${W+EX} ${sky+4} V${sky+50} H${W-1}Z" fill="#c8eab0"/>`;
    bg+=`<path d="M${W-1} ${sky*.8} L${W+EX*.22} ${sky*.42+10} L${W+EX*.4} ${sky*.7} L${W+EX*.62} ${sky*.36} L${W+EX*.8} ${sky*.66} L${W+EX} ${sky*.5} V${sky+20} H${W-1}Z" fill="url(#jy-mtn)"/><path d="M${W+EX*.62-16} ${sky*.36+16} L${W+EX*.62} ${sky*.36} L${W+EX*.62+16} ${sky*.36+16}Z" fill="#fff"/><path d="M${W-1} ${sky-6} Q${W+EX*.5} ${sky-24} ${W+EX} ${sky+2} V${sky+50} H${W-1}Z" fill="#c8eab0"/>`+`<ellipse cx="${W+BO+300}" cy="${sky+30}" rx="30" ry="11" fill="#e9d9a6"/><ellipse cx="${W+BO+300}" cy="${sky+30}" rx="24" ry="8" fill="#7fd0f2"/><path d="M${W+BO+284} ${sky+28}q6-3 12 0" stroke="#fff" stroke-width="1.6" fill="none"/>`+river([[W+BO+300,sky+32,14],[W+BO+282,sky+70,40],[W+BO+232,RY-90,110],[W+BO+205,RY,190],[W+BO+215,RY+70,205],[W+BO+260,H-60,215],[W+BO+250,H+20,225]]);
    bg+=rd(`M${end.x} ${end.y} C${c1(80)} ${rx0-90} ${RY} ${rx0-12} ${RY}`)+rd(`M${rx1+12} ${RY} H${L8x} C${L8x+60} ${RY} ${W+EX-50} ${RY-20} ${W+EX-34} ${RY-80} S${W+EX+6} ${Math.max(sky+40,RY-150)} ${W+EX+70} ${Math.max(sky+30,RY-160)}`);CONT=[W+EX-20,Math.max(sky+40,RY-150),W+EX+20,Math.max(sky+30,RY-160)];NEXT=`M${L8x} ${RY} C${L8x+60} ${RY} ${W+EX-50} ${RY-20} ${W+EX-34} ${RY-80} S${W+EX+6} ${Math.max(sky+40,RY-150)} ${W+EX+70} ${Math.max(sky+30,RY-160)}`;
    const br=bridge(rx0-16,rx1+16,RY,RY+64);fg+=`<g class="jy-l8-bridge">${br.svg}</g>`;
    fg+=barrier(br.g0-4,RY-10)+barrier(br.g1+26,RY-10)+cone(rx0-40,RY+32)+cone(rx0-24,RY+36)+sign(rx0-70,RY+92);
    fg+=`<g class="jy-l8-bob"><ellipse cx="${rx0-56}" cy="${RY+30}" rx="${bobW*.4}" ry="4" fill="#000" opacity=".18"/><image href="assets/images/characters/bob-blueprint.webp" x="${rx0-56-bobW/2}" y="${RY+30-bobH}" width="${bobW}" height="${bobH}"/></g>`;
   }else{
    const RY=top+190,rx0=96,rx1=226;L8x=44;L8y=RY;
    bg+=`<rect x="0" y="${top}" width="${W}" height="${EY+sky+12}" fill="url(#jy-grass)"/><rect x="0" y="${top}" width="${W}" height="${EY+sky+12}" fill="url(#jy-tuft)" opacity=".7"/><rect x="0" y="${top}" width="${W}" height="70" fill="url(#jy-sky2)"/>`;
    bg+=mtns(-10,W+10,top+74)+`<ellipse cx="200" cy="${top+86}" rx="24" ry="9" fill="#e9d9a6"/><ellipse cx="200" cy="${top+86}" rx="19" ry="6.5" fill="#7fd0f2"/>`+river([[200,top+88,12],[188,top+120,40],[164,RY-40,110],[160,RY,140],[150,RY+50,150],[80,top+300,165],[-40,top+330,175]]);
    bg+=rd(`M${end.x} ${end.y} C${c1(90)} ${rx1+80} ${RY+6} ${rx1+10} ${RY}`)+rd(`M${rx0-10} ${RY} H${L8x} C${L8x-14} ${RY} ${L8x-6} ${top+128} ${-70} ${top+112}`);CONT=[-40,top+112,-20,top+112];NEXT=`M${L8x} ${RY} C${L8x-14} ${RY} ${L8x-6} ${top+128} ${-70} ${top+112}`;
    const br=bridge(rx0-14,rx1+14,RY,RY+56);fg+=`<g class="jy-l8-bridge">${br.svg}</g>`;
    fg+=barrier(br.g0-4,RY-10)+barrier(br.g1+26,RY-10)+cone(rx1+34,RY+30)+cone(rx1+50,RY+33)+sign(end.x-92,RY+80);
    fg+=`<g class="jy-l8-bob"><ellipse cx="${rx1+66}" cy="${RY-22}" rx="${bobW*.4}" ry="4" fill="#000" opacity=".18"/><image href="assets/images/characters/bob-blueprint.webp" x="${rx1+66-bobW/2}" y="${RY-22-bobH}" width="${bobW}" height="${bobH}"/></g>`;
   }
   /* past Level 8 the road goes on (Level 8 is not the end): A into the mountains, B into a soft mist with a sign, C to a faded "?" stop */
   const CS=window.__l8c||D.l8c||'a';if(CONT){const [cx1,cy1,cx2,cy2]=CONT;
    if(CS==='b')fg+=`<defs><radialGradient id="jy-mist"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".6" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="${cx2}" cy="${cy2}" rx="${phone?90:110}" ry="${phone?46:60}" fill="url(#jy-mist)"/><ellipse cx="${cx2-30}" cy="${cy2+16}" rx="${phone?60:80}" ry="${phone?26:34}" fill="url(#jy-mist)"/><g transform="translate(${cx1-(phone?6:30)} ${cy1+(phone?34:44)})"><rect x="-2" y="-4" width="4" height="26" fill="#7a4e26"/><path d="M-44 -30 H34 L44 -19 L34 -8 H-44Z" fill="#c8924f" stroke="#7a4e26" stroke-width="2"/><text x="-4" y="-16" text-anchor="middle" font-size="8.6" font-weight="800" fill="#fff">MORE LEVELS AHEAD</text></g>`;
    if(CS==='c')fg+=`<g opacity=".55"><g transform="translate(${cx2-(phone?24:40)} ${cy2+(phone?8:14)})"><circle r="16" fill="#e8ecea" stroke="#fff" stroke-width="3" stroke-dasharray="5 4"/><text y="6" text-anchor="middle" font-size="16" font-weight="800" fill="#9aa395">?</text></g></g>`;
    if(CS==='a')fg+=`<g class="pfm-birds" transform="translate(${cx2-60} ${cy2-40})"><path class="pfm-bird" d="M0 10q5-5 10 0q5-5 10 0M24 2q4-4 8 0q4-4 8 0" stroke="#3b5d74" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;}
   /* the Level 8 stop (grey, with a dashed yellow "Coming soon" label) */
   const lw=phone?96:150,lh=phone?38:46,lx8=Math.max(4,Math.min(W+EX-lw-4,L8x-lw/2)),ly8=L8y+(phone?30:34);
   fg+=`<a class="jy-stop jy-lock jy-l8" tabindex="0" role="button" aria-label="${esc(D.l8n||'Level 8')}, under construction"><g transform="translate(${L8x} ${L8y}) scale(${Z})"><ellipse cx="0" cy="24" rx="20" ry="6" fill="#000" opacity=".16"/><circle cy="5" r="20" fill="#9aa395"/><circle r="20" fill="url(#jy-lock)" stroke="#fff" stroke-width="4"/><text y="6" text-anchor="middle" font-size="16" font-weight="800" fill="#6b746c">8</text></g><g filter="url(#jy-sh)"><rect x="${lx8}" y="${ly8}" width="${lw}" height="${lh}" rx="${lh/2}" fill="#fff" stroke="#f6c02c" stroke-width="2" stroke-dasharray="6 4"/></g><text x="${lx8+lw/2}" y="${ly8+17}" text-anchor="middle" font-size="${phone?11:12.5}" font-weight="800" fill="#8a958d">${esc(D.l8n||'Level 8')}</text><text x="${lx8+lw/2}" y="${ly8+(phone?30:35)}" text-anchor="middle" font-size="${phone?8.6:9.5}" fill="#b07a00" font-weight="700">Coming soon</text></a>`;
   /* v212 Levels 9 to 14 ahead, on the road after Level 8: the same circle as Level 8, each one fainter, fading away */
   if(NEXT){const tp=document.createElementNS(NS,'path');tp.setAttribute('d',NEXT);q('bg').appendChild(tp);const TL=tp.getTotalLength();let t=phone?48:62,st=phone?40:50;
    fg+=`<g class="jy-more" tabindex="0" role="button" aria-label="More levels are coming">`;let lab=null,pts=[];
    for(let k=0;k<6&&t<TL-6;k++){const P=tp.getPointAtLength(t),op=(.85*Math.pow(.74,k)).toFixed(2),sc=(Z*(1-(phone?.12:.08)*k)).toFixed(2);pts.push(P);if(!lab)lab=P;
     fg+=`<g opacity="${op}" transform="translate(${P.x.toFixed(1)} ${P.y.toFixed(1)}) scale(${sc})"><ellipse cx="0" cy="24" rx="20" ry="6" fill="#000" opacity=".16"/><circle cy="5" r="20" fill="#9aa395"/><circle r="20" fill="url(#jy-lock)" stroke="#fff" stroke-width="4"/><text y="6" text-anchor="middle" font-size="16" font-weight="800" fill="#6b746c">${9+k}</text></g>`;
     t+=st;st*=phone?.82:.86;}
    tp.remove();
    if(pts[phone?0:2])lab=pts[phone?0:2];
    if(lab)fg+=`<text x="${(lab.x+(phone?-14:-34)).toFixed(1)}" y="${(lab.y+(phone?-50:6)).toFixed(1)}" text-anchor="${phone?'start':'end'}" font-size="${phone?11:13}" font-weight="800" fill="#2f5d43" stroke="#fff" stroke-width="3" paint-order="stroke">More levels coming</text>`;
    fg+=`</g>`;}
   q('bg').insertAdjacentHTML('beforeend',bg);
   const gx8=document.createElementNS(NS,'g');gx8.setAttribute('class','jy-l8-g');gx8.innerHTML=fg;q('top').appendChild(gx8);
   const go=ev=>{ev.preventDefault();if(window.buligSoonOverlay)window.buligSoonOverlay({title:'Level 8 is under construction',text:'Bob the Worker is still building the bridge to Level 8. It is not ready yet. Keep reading, and you will be one of the first to cross when it opens!',img:'assets/images/characters/bob-blueprint.webp'});};
   const more=ev=>{ev.preventDefault();if(window.buligSoonOverlay)window.buligSoonOverlay({title:'More levels are coming',text:'Levels 9 to 14 are on the way. Keep reading and finishing your levels: new adventures are being built for you!',img:'assets/images/characters/bob-blueprint.webp'});};
   gx8.querySelectorAll('.jy-more').forEach(x=>{x.style.cursor='pointer';x.addEventListener('click',more);x.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' ')more(ev);});});
   gx8.querySelectorAll('.jy-l8,.jy-l8-bob,.jy-l8-bridge').forEach(x=>{x.style.cursor='pointer';x.addEventListener('click',go);x.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' ')go(ev);});});}
  buligMapAnimations(svg);if(J>=0){const pj=document.querySelector('[data-jy-pop="'+J+'"]');if(pj)g.addEventListener('click',()=>jyPop(pj,g.querySelector('image')));else if(items[J].h)g.addEventListener('click',()=>{location.href=items[J].h;});}}
 build();let rt;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(build,200);});
})();
/* My reading board (app/reading_board.php): the school's Reading Progress Board as a staircase in the road map's meadow.
   Each level is a step (number block in the board's colour + a sign with the level's name; Level 2 has 2a and 2b), the
   pupil's character stands on the step they are on now, and every finished level has a ribbon. Signs link to the level. */
(function(){const box=document.querySelector('[data-lb]');if(!box)return;let data;try{data=JSON.parse(box.dataset.lb);}catch(e){return;}if(!data.tiers||!data.tiers.length)return;
 const NS='http://www.w3.org/2000/svg';const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const card=document.createElement('div');card.className='lb-card';box.prepend(card);box.classList.add('lb-has-board');
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('class','lb-svg');svg.setAttribute('role','group');svg.setAttribute('aria-label','My reading progress board');card.appendChild(svg);
 const COL={1:['#f6c02c','#c99400','#a77a00'],2:['#f28c28','#c4650f','#d9690f'],3:['#e2457a','#b3275a','#c92a62'],4:['#3d9be0','#2470b0','#1f78c8'],5:['#7a4bc0','#55308f','#6a3cb0'],6:['#19a7a0','#0f7a75','#0f8f88'],7:['#2fa04f','#1d7a3c','#1d8a40']};
 const wrap=(t,n)=>{const w=t.split(' '),L=[];let c='';for(const x of w){if((c+' '+x).trim().length>n&&c){L.push(c);c=x;}else c=(c+' '+x).trim();}if(c)L.push(c);return L;};
 let last=null;
 function build(){const cw=card.clientWidth,wide=cw>520;
  /* v227 tablets and small laptops: the wide staircase is drawn at a size close to the card, so it is not huge and the words stay readable */
  const W=wide?Math.max(760,Math.min(1300,Math.round(cw*1.28/20)*20)):420,mid=wide&&W<1100;if(W===last&&svg.childNodes.length)return;last=W;
  const T=data.tiers,N=T.length,TOP=wide?200:210,TH=wide?(mid?84:66):136,X0=wide?70:66,SW=wide?(mid?Math.round(36+(W-760)/340*30):66):8,BW=wide?88:50,XR=W-(wide?22:8),BASE=TOP+N*TH,H=BASE+(wide?110:130);
  const X=i=>X0+i*SW,Yt=i=>BASE-(i+1)*TH;
  let s=`<defs><linearGradient id="lb-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe8ff"/><stop offset="1" stop-color="#eaf8ff"/></linearGradient><linearGradient id="lb-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9f2c4"/><stop offset=".5" stop-color="#c8eab0"/><stop offset="1" stop-color="#b7e09c"/></linearGradient><linearGradient id="lb-stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1cc"/><stop offset="1" stop-color="#f2d9a0"/></linearGradient><linearGradient id="lb-done" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fdc86"/><stop offset="1" stop-color="#1d7a3c"/></linearGradient><linearGradient id="lb-cur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff07a"/><stop offset="1" stop-color="#f29a0c"/></linearGradient><linearGradient id="lb-lock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f1"/><stop offset="1" stop-color="#b9c1b4"/></linearGradient><linearGradient id="lb-mtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8d7a0"/><stop offset="1" stop-color="#cde9c0"/></linearGradient><linearGradient id="lb-castle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8e8"/><stop offset="1" stop-color="#ead9b4"/></linearGradient><radialGradient id="lb-shine" cx="50%" cy="30%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="lb-sun" cx="40%" cy="35%" r="65%"><stop offset="0" stop-color="#fff6b0"/><stop offset=".6" stop-color="#ffd23f"/><stop offset="1" stop-color="#f6a700"/></radialGradient><pattern id="lb-tuft" width="60" height="44" patternUnits="userSpaceOnUse"><path d="M10 30q2-8 4 0q2-10 4 0M40 12q2-7 4 0q2-9 4 0" stroke="#9fd284" stroke-width="2" fill="none" stroke-linecap="round"/></pattern></defs>`;
  /* meadow, sky, sun, mountains, clouds, birds: the road map's scenery */
  s+=`<rect width="${W}" height="${H}" fill="url(#lb-grass)"/><rect width="${W}" height="${H}" fill="url(#lb-tuft)" opacity=".7"/><rect width="${W}" height="160" fill="url(#lb-sky)"/>`;
  const sx=wide?92:56,sy=wide?72:58,sk=wide?1:.78;s+=`<g transform="translate(${sx} ${sy}) scale(${sk})"><g class="pfm-sunr">${Array.from({length:12},(_,k)=>`<rect x="-3" y="-56" width="6" height="16" rx="3" fill="#ffd23f" transform="rotate(${k*30})"/>`).join('')}</g><circle r="32" fill="url(#lb-sun)"/><circle cx="-10" cy="-4" r="3.4" fill="#5a3a12"/><circle cx="10" cy="-4" r="3.4" fill="#5a3a12"/><path d="M-11 8q11 10 22 0" stroke="#5a3a12" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="-18" cy="6" r="5" fill="#ff8fab" opacity=".6"/><circle cx="18" cy="6" r="5" fill="#ff8fab" opacity=".6"/></g>`;
  s+=`<path d="M0 160 L${W*.12} 80 L${W*.24} 140 L${W*.38} 66 L${W*.52} 150 L${W*.66} 90 L${W*.8} 142 L${W*.92} 86 L${W} 130 V180 H0Z" fill="url(#lb-mtn)"/><path d="M${W*.38-18} 84 L${W*.38} 66 L${W*.38+18} 84Z M${W*.66-14} 104 L${W*.66} 90 L${W*.66+14} 104Z" fill="#fff"/><path d="M0 170 Q${W*.25} 130 ${W*.5} 160 T${W} 155 V210 H0Z" fill="#c8eab0"/>`;
  s+=`<g class="pfm-cloud">${[[W*.24,26,1.1],[W*.5,50,.9],[W*.72,18,.75]].map(([x,y,k])=>`<path transform="translate(${x} ${y}) scale(${k})" d="M0 14a10 10 0 0 1 16-9 13 13 0 0 1 24 3 8 8 0 0 1 2 16H4a9 9 0 0 1-4-10z" fill="#fff"/>`).join('')}</g><g class="pfm-birds" transform="translate(${W*.34} 10)">${[[0,40],[22,30],[40,44]].map(([x,y])=>`<path class="pfm-bird" d="M${x} ${y}q5-5 10 0q5-5 10 0" stroke="#3b5d74" stroke-width="2" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
  /* scenery helpers (the same trees, flowers and bushes as the road map) */
  const tree=(x,y,k,c1)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="4" cy="20" rx="26" ry="7" fill="#2a5a2a" opacity=".18"/><g class="pfm-sway"><rect x="-6" y="-8" width="12" height="28" rx="4" fill="#8a5527"/><circle cx="0" cy="-30" r="26" fill="#3e9a4a"/><circle cx="-16" cy="-16" r="18" fill="#3e9a4a"/><circle cx="16" cy="-16" r="18" fill="#3e9a4a"/><circle cx="-4" cy="-34" r="20" fill="${c1}"/><circle cx="-14" cy="-20" r="12" fill="${c1}"/><circle cx="-10" cy="-42" r="8" fill="#fff" opacity=".22"/></g></g>`;
  const pine=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="3" cy="16" rx="20" ry="6" fill="#2a5a2a" opacity=".18"/><g class="pfm-sway"><rect x="-4" y="2" width="8" height="14" fill="#7a4a22"/><path d="M0 -58 L-22 -20 H22Z" fill="#2f8a4b"/><path d="M0 -40 L-26 4 H26Z" fill="#267a40"/></g></g>`;
  const flower=(x,y,c)=>`<g transform="translate(${x} ${y})"><g class="pfm-sway"><path d="M0 0v-14" stroke="#3e9a4a" stroke-width="2.5"/>${[0,72,144,216,288].map(a=>`<circle cx="${(Math.cos(a*Math.PI/180)*5).toFixed(1)}" cy="${(-18+Math.sin(a*Math.PI/180)*5).toFixed(1)}" r="4.2" fill="${c}"/>`).join('')}<circle cx="0" cy="-18" r="3" fill="#ffd23f"/></g></g>`;
  const bush=(x,y)=>`<g transform="translate(${x} ${y})"><circle cx="-14" cy="0" r="13" fill="#3e9a4a"/><circle cx="6" cy="-5" r="16" fill="#4cae5e"/><circle cx="23" cy="2" r="11" fill="#3e9a4a"/><circle cx="2" cy="-8" r="3" fill="#e2463a"/><circle cx="14" cy="-2" r="3" fill="#e2463a"/></g>`;
  const books=(x,y)=>`<g transform="translate(${x} ${y})"><rect x="-22" y="-8" width="44" height="10" rx="2" fill="#d6452f"/><rect x="-18" y="-18" width="40" height="10" rx="2" fill="#2a6cc0"/><rect x="-20" y="-28" width="38" height="10" rx="2" fill="#f6c02c"/></g>`;
  const shroom=(x,y)=>`<g transform="translate(${x} ${y})"><rect x="-3" y="-8" width="6" height="10" rx="2" fill="#fff4dc"/><path d="M-11 -8q11-16 22 0z" fill="#e2463a"/><circle cx="-4" cy="-12" r="2" fill="#fff"/></g>`;
  /* scenery above the staircase (top-left) and on the ground below it */
  const topAt=x=>{const i=Math.min(N-1,Math.floor((x-X0)/SW));return x<X0?BASE:Yt(i);};
  const cur=T.findIndex(t=>t.parts.some(p=>p.s==='cur'));
  const castle={x:wide?XR-150:XR-74,y:TOP-(wide?40:28),k:wide?1:.62};
  let seed=7;const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;const deco=[];
  for(let k=0;k<4000&&deco.length<(wide?26:9);k++){const x=20+rnd()*(W-40),y=200+rnd()*(BASE-220);if(y>topAt(x+30)-26||y>topAt(x-30)-26)continue;
   if(cur>=0&&Math.abs(x-(X(cur)+(wide?52:0)))<(wide?90:50)&&y>Yt(cur)-(wide?190:130))continue;if(Math.hypot(x-castle.x,y-castle.y)<(wide?190:110))continue;
   if(deco.some(o=>Math.hypot(o.x-x,o.y-y)<(wide?50:36)))continue;const r=rnd();
   deco.push({x,y,g:r<.3?tree(x,y,(wide?.8:.6)+rnd()*.4,rnd()<.5?'#6fcf7b':'#5cbf6a'):r<.45?pine(x,y,(wide?.8:.6)+rnd()*.3):r<.75?flower(x,y,['#ff8fab','#9ad0ff','#ffd23f','#c3a2ff','#ff9f5a'][Math.floor(rnd()*5)]):r<.88?bush(x,y):books(x,y)});}
  for(let k=0;k<(wide?16:7);k++){const x=24+k*((W-48)/((wide?16:7)-1)),y=BASE+40+((k*37)%3)*22;deco.push({x,y,g:k%4===0?bush(x,y):k%5===2?shroom(x,y):flower(x,y,['#ff8fab','#9ad0ff','#ffd23f','#c3a2ff','#ff9f5a'][k%5])});}
  deco.sort((a,b)=>a.y-b.y);s+=deco.map(o=>o.g).join('');
  /* the castle at the top: the goal */
  /* v205: the Reading Castle from the BULIG comic (app/castle.php), the same one as on the road maps */
  if(false){const ct=null,art='',k=castle.k,cw=200*k,ch=cw*.825;   /* v216 the Reading Castle is removed */
   s+=`<g transform="translate(${castle.x} ${castle.y})"><path d="M${-100*k} ${70*k} Q0 ${30*k} ${100*k} ${70*k}Z" fill="#9fd284"/>${art?`<svg x="${-cw/2}" y="${78*k-ch}" width="${cw}" height="${ch}" viewBox="0 0 400 330">${art}</svg>`:''}</g>`;}
  /* START HERE sign on the ground */
  s+=`<g transform="translate(${wide?X0+18:X0-14} ${BASE+(wide?30:26)}) scale(${wide?1:.8})"><rect x="-3" y="0" width="7" height="48" fill="#8a5527"/><rect x="-50" y="-6" width="104" height="32" rx="10" fill="#fff8e8" stroke="#b08a4e" stroke-width="3"/><text x="2" y="16" text-anchor="middle" font-weight="800" font-size="14" fill="#17633a">START HERE</text></g>`;
  /* the staircase body (sandy, like the road) */
  for(let i=0;i<N;i++){const x=X(i),y=Yt(i);s+=`<rect x="${x}" y="${y}" width="${XR-x}" height="${TH}" fill="url(#lb-stone)" stroke="#b08a4e" stroke-width="2"/><path d="M${x} ${y+TH-5}H${XR}" stroke="#d9bd84" stroke-width="4" stroke-dasharray="2 12"/>`;}
  s+=`<path d="M${X0-6} ${BASE+6}H${XR+6}" stroke="#7a5a2a" stroke-opacity=".18" stroke-width="10" stroke-linecap="round"/>`;
  /* the steps */
  const disc=(cx,cy,R,st,label)=>{const fill={done:'lb-done',cur:'lb-cur',lock:'lb-lock',skip:'lb-done'}[st],base={done:'#13612f',cur:'#c97a00',lock:'#9aa395',skip:'#13612f'}[st];
   let g=`<ellipse cx="${cx}" cy="${cy+R+3}" rx="${R*.9}" ry="${R*.24}" fill="#000" opacity=".14"/>${st==='cur'?`<circle class="pfm-ring" cx="${cx}" cy="${cy}" r="${R+2}" fill="none" stroke="#ffd23f" stroke-width="5"/>`:''}<circle cx="${cx}" cy="${cy+5}" r="${R}" fill="${base}"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${fill})" stroke="#fff" stroke-width="${wide?4:3}"/>`;
   if(st==='done'||st==='skip')g+=`<path class="pfm-check" d="M${cx-R*.4} ${cy+1}l${R*.28} ${R*.28} ${R*.56}-${R*.58}" fill="none" stroke="#fff" stroke-width="${wide?5:4}" stroke-linecap="round" stroke-linejoin="round"/>`;
   else if(st==='lock')g+=`<g transform="translate(${cx-R*.32} ${cy-R*.45}) scale(${R/30})"><path d="M4 10V7a6 6 0 0 1 12 0v3" stroke="#7f887c" stroke-width="3" fill="none"/><rect x="0" y="10" width="20" height="15" rx="4" fill="#7f887c"/></g>`;
   else g+=`<text x="${cx}" y="${cy+R*.36}" text-anchor="middle" font-weight="800" font-size="${R*.95}" fill="#fff">${esc(label)}</text>`;
   return g+`<ellipse cx="${cx-R*.25}" cy="${cy-R*.45}" rx="${R*.5}" ry="${R*.28}" fill="url(#lb-shine)"/>`;};
  const ribbon=(cx,cy,k,col,st,date)=>{if(st==='lock')return `<circle cx="${cx}" cy="${cy}" r="${22*k}" fill="none" stroke="#cfd5cb" stroke-width="2.5" stroke-dasharray="5 5"/>`;
   if(st==='cur')return `<g class="lb-wait"><circle cx="${cx}" cy="${cy}" r="${22*k}" fill="#fffaf0" stroke="${col[0]}" stroke-width="2.5" stroke-dasharray="5 5"/><text x="${cx}" y="${cy+6*k}" text-anchor="middle" font-weight="800" font-size="${18*k}" fill="${col[0]}">?</text></g>${k>=1&&!wide?`<text x="${cx}" y="${cy+40*k}" text-anchor="middle" font-weight="700" font-size="11" fill="${col[2]}">Next ribbon!</text>`:''}`;
   const sc=['#ffd23f','#c99400'];let pts='';for(let a=0;a<32;a++){const r=(a%2?20:24)*k,t=a*Math.PI/16;pts+=`${(cx+r*Math.cos(t)).toFixed(1)},${(cy+r*Math.sin(t)).toFixed(1)} `;}
   return `<g class="lb-ribbon"><path d="M${cx-12*k} ${cy+10*k}l-8 ${26*k} 8-5 6 8 6-${28*k}z" fill="${col[1]}"/><path d="M${cx+12*k} ${cy+10*k}l8 ${26*k}-8-5-6 8-6-${28*k}z" fill="${col[0]}"/><polygon points="${pts}" fill="${sc[0]}" stroke="${sc[1]}" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="${15*k}" fill="${col[0]}" stroke="#fff" stroke-width="2"/><path d="M${cx} ${cy-9*k}l${2.6*k} ${5.6*k} ${6*k} ${.7*k}-${4.5*k} ${4.1*k} ${1.2*k} ${6*k}-${5.3*k}-${3*k}-${5.3*k} ${3*k} ${1.2*k}-${6*k}-${4.5*k}-${4.1*k} ${6*k}-${.7*k}z" fill="#fff"/></g>${date?`<text x="${cx}" y="${cy+46*k}" text-anchor="middle" font-weight="700" font-size="${10.5*k+.5}" fill="#6b5a45">${esc(date)}</text>`:''}`;};
  T.forEach((t,i)=>{const x=X(i),y=Yt(i),col=COL[t.n];const st=t.parts.every(p=>p.s==='lock')?'lock':'';
   /* the number block (3D) */
   s+=`<g class="lb-block${st?' lb-dim':''}"><path d="M${x} ${y}L${x+12} ${y-10}H${x+BW+12}L${x+BW} ${y}Z" fill="${col[0]}" opacity=".75"/><rect x="${x}" y="${y}" width="${BW}" height="${TH}" fill="${col[0]}"/><path d="M${x+BW} ${y}L${x+BW+12} ${y-10}V${y+TH-10}L${x+BW} ${y+TH}Z" fill="${col[1]}"/><rect x="${x}" y="${y}" width="${BW}" height="${TH*.18}" fill="#fff" opacity=".18"/>`
    +`<text x="${x+BW/2}" y="${y+TH*.5}" text-anchor="middle" font-weight="900" font-size="${wide?40:28}" fill="#fff" stroke="${col[1]}" stroke-width="1">${t.n}</text><text x="${x+BW/2}" y="${y+TH*.5+(wide?22:17)}" text-anchor="middle" font-weight="800" font-size="${wide?13:10}" letter-spacing="1" fill="#fff">LEVEL</text></g>`;
   /* the sign(s) on the step */
   const px=x+BW+(wide?18:16),pw=XR-px-(wide?10:6),parts=t.parts,np=parts.length;
   parts.forEach((p,j)=>{let bx,by,bw,bh;if(wide||np===1){bw=(pw-(np-1)*12)/np;bx=px+j*(bw+12);by=y+8;bh=TH-16;}else{bw=pw;bx=px;bh=(TH-20)/2;by=y+8+j*(bh+4);}
    const half=!wide&&np>1,R=wide?(np>1?22:26):(half?14:19),dcx=bx+R+(wide?14:9),dcy=by+bh/2-(half?0:(wide?4:6));
    const tight=mid&&np>1,rk=tight?.72:wide?1:(half?.62:.78),rx=bx+bw-(tight?26:wide?40:(half?20:26)),ry=by+bh/2-(wide?8:(half?2:8));
    const tx=dcx+R+(tight?10:wide?14:8),room=rx-(tight?20:wide?34:(half?18:20))-tx,full=(p.k?p.k+' · ':'')+p.t,maxL=half?2:(wide?(mid?2:1):4),base=wide?(np>1?17:19):(half?13:15);let fs=base,lines=wrap(full,Math.floor(room/(fs*.56)));while(lines.length>maxL&&fs>(wide?(mid?11:12):11)){fs-=.5;lines=wrap(full,Math.floor(room/(fs*.56)));}
    const sub=p.s==='done'?(wide?(p.note||'Finished'):(p.short||'Finished')):p.s==='cur'?(p.sub?(wide?p.sub:(p.subshort||p.sub)):(wide?`You are here · ${p.pct}% done`:`${p.pct}% done`)):p.s==='skip'?(wide?(p.note||'Started higher'):(p.short||'Started higher')):'Locked';
    const tl=lines.slice(0,maxL),lh=fs*1.18,ty=by+bh/2-((tl.length-1)*lh)/2+(half?fs*.35:(wide?-2:-4));
    const lab=`Level ${p.k||t.n}: ${p.t}. ${p.s==='done'?(p.note||'Finished'):p.s==='cur'?'You are here, '+p.pct+'% done':p.s==='skip'?(p.note||'Started higher'):'Locked'}`;
    s+=`<a class="lb-sign lb-${p.s}"${p.h?` href="${esc(p.h)}"`:' tabindex="0" role="button"'} aria-label="${esc(lab)}"><rect x="${bx}" y="${by+3}" width="${bw}" height="${bh}" rx="${wide?16:12}" fill="#000" opacity=".08"/><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${wide?16:12}" fill="#fff" stroke="${p.s==='cur'?'#f6c02c':p.s==='lock'?'#e2e6df':col[0]}" stroke-width="${p.s==='cur'?3:2}"/>`
     +disc(dcx,dcy,R,p.s,p.k||String(t.n))
     +tl.map((l,k)=>`<text x="${tx}" y="${ty+k*lh}" font-weight="800" font-size="${fs}" fill="${p.s==='lock'?'#8a958d':col[2]}">${esc(l)}</text>`).join('')
     +(half?'':`<text x="${tx}" y="${ty+tl.length*lh+(wide?2:1)}" font-weight="700" font-size="${wide?12.5:11}" fill="${p.s==='cur'?'#c97a00':p.s==='lock'?'#a3aca0':'#5f6f63'}">${esc(sub)}</text>`)
     +ribbon(rx,ry,rk,col,p.s,p.s==='done'&&!half?p.date:'')+`</a>`;});});
  /* the pupil's character on the step they are on now */
  if(cur>=0&&data.kid){const x=X(cur),y=wide?Yt(cur):Yt(cur)+TH-6,kw=wide?92:58,kh=wide?132:84,kx=wide?x-30:x-62;
   s+=`<g class="lb-kid">${wide?'':`<rect x="${x-64}" y="${y-2}" width="66" height="9" rx="3" fill="#a9703a"/><rect x="${x-64}" y="${y-2}" width="66" height="3" fill="#c48a4f"/><path d="M${x-50} ${y+7}l14 18M${x-14} ${y+7}l-2 18" stroke="#7a4a22" stroke-width="3"/>`}<ellipse cx="${kx+kw/2}" cy="${y-6}" rx="${kw*.32}" ry="${wide?7:5}" fill="#000" opacity=".16"/><image href="${esc(data.kid)}" x="${kx}" y="${y-kh-4}" width="${kw}" height="${kh}" preserveAspectRatio="xMidYMax meet"/>`
    +`<g class="pfm-flag"><rect x="${kx+kw/2-(wide?58:44)}" y="${y-kh-(wide?44:34)}" width="${wide?116:88}" height="${wide?30:24}" rx="${wide?15:12}" fill="#0f5a2f" stroke="#fff" stroke-width="3"/><path d="M${kx+kw/2-7} ${y-kh-(wide?15:11)}l7 8 7-8z" fill="#0f5a2f"/><text x="${kx+kw/2}" y="${y-kh-(wide?24:18)}" text-anchor="middle" font-weight="800" font-size="${wide?13:10.5}" fill="#fff">YOU ARE HERE</text></g></g>`;}
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=s;
  /* a locked sign explains what opens it */
  svg.querySelectorAll('.lb-lock').forEach(a=>{const go=e=>{if(e.type==='keydown'&&e.key!=='Enter')return;e.preventDefault();const c=T.flatMap(t=>t.parts.map(p=>Object.assign({n:t.n},p))).find(p=>p.s==='cur');
   if(window.buligLockOverlay)window.buligLockOverlay({title:'This level is still locked',text:c?'Finish Level '+(c.k||c.n)+' · '+c.t+' first to open it.':'Finish the level before it first to open it.',go:c&&c.h?{label:'Go to Level '+(c.k||c.n),href:c.h}:null});};a.addEventListener('click',go);a.addEventListener('keydown',go);});
 }
 build();let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(build,120);});
})();

// v178: Bob the Worker's "There's a new update" popup: close with the button, the shade or Escape.
(()=>{const box=document.querySelector('[data-wn]');if(!box)return;const close=()=>{box.hidden=true;};
 box.addEventListener('click',e=>{if(e.target===box||e.target.closest('[data-wn-close]'))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)close();});
 const b=box.querySelector('[data-wn-close]'),open=()=>{box.hidden=false;if(b)setTimeout(()=>b.focus({preventScroll:true}),300);};
 /* a pupil's welcome sheet comes first; Bob waits until it is closed */
 if(window.pfOverlayOpen&&window.pfOverlayOpen()){box.hidden=true;document.addEventListener('pf:overlays-done',open,{once:true});}else open();})();
// v209 Messages: send a photo or a voice message (tap the mic, tap the arrow to send, the trash to cancel). Photos are made smaller first.
(()=>{const f=document.querySelector('form.mc-send');if(!f||!f.querySelector('[data-mc-photo]'))return;
 const $=s=>f.querySelector(s),ta=$('#mc-body'),file=$('[data-mc-file]'),chip=$('[data-mc-chip]'),thumb=$('[data-mc-thumb]'),what=$('[data-mc-what]'),rec=$('[data-mc-rec]'),time=$('[data-mc-time]'),err=$('[data-mc-err]'),go=$('.mc-go'),mic=$('[data-mc-mic]'),pic=$('[data-mc-photo]');
 let photo=null,voice=null,secs=0,mr=null,stream=null,tick=null,t0=0,parts=[],busy=false;
 const say=t=>{err.textContent=t||'';};
 const mode=()=>{const r=!!mr;rec.hidden=!r;ta.hidden=r;mic.hidden=r||!!photo;pic.hidden=r||!!voice;chip.hidden=!photo;f.classList.toggle('mc-recording',r);ta.required=!photo&&!voice&&!r;};
 const clear=()=>{photo=null;voice=null;secs=0;thumb.removeAttribute('src');file.value='';mode();};
 const dataUrl=b=>new Promise(res=>{const r=new FileReader();r.onload=()=>res(String(r.result||''));r.onerror=()=>res('');r.readAsDataURL(b);});   // the page allows data: pictures, not blob:
 const small=src=>new Promise(res=>{const im=new Image();im.onload=()=>{const k=Math.min(1,1600/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);c.toBlob(b=>res(b),'image/jpeg',.85);};im.onerror=()=>res(null);im.src=src;});
 pic.addEventListener('click',()=>file.click());
 file.addEventListener('change',async()=>{const x=file.files&&file.files[0];if(!x)return;say('');if(x.size>25*1024*1024){say('This photo is too big. Please choose a smaller one.');file.value='';return;}const b=await small(await dataUrl(x));if(!b){say('This photo could not be opened. Please choose another one.');file.value='';return;}photo=b;thumb.src=await dataUrl(b);what.textContent='1 photo ready to send';mode();});
 $('[data-mc-clear]').addEventListener('click',clear);
 const stopAll=()=>{clearInterval(tick);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;};
 mic.addEventListener('click',async()=>{say('');if(!navigator.mediaDevices||!window.MediaRecorder){say('Voice messages do not work in this browser. Please type your reply.');return;}
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true});}catch(e){say('BULIG Quest cannot use the microphone. Allow the microphone for this site, then try again.');return;}
  const type=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg'].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||'';
  parts=[];mr=new MediaRecorder(stream,type?{mimeType:type}:undefined);mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data);};mr.start(250);t0=Date.now();time.textContent='0:00';
  tick=setInterval(()=>{const s=Math.floor((Date.now()-t0)/1000);time.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(s>=120)go.click();},250);mode();});
 const finish=()=>new Promise(res=>{if(!mr)return res(null);const r=mr;r.onstop=()=>{const b=new Blob(parts,{type:r.mimeType||'audio/webm'});res(b.size?b:null);};secs=Math.max(1,Math.round((Date.now()-t0)/1000));try{r.stop();}catch(e){res(null);}mr=null;stopAll();});
 $('[data-mc-cancel]').addEventListener('click',async()=>{await finish();voice=null;mode();});
 f.addEventListener('submit',async e=>{if(!mr&&!photo)return;e.preventDefault();if(busy)return;
  if(mr){voice=await finish();if(!voice){say('Nothing was recorded. Please try again.');mode();return;}}
  busy=true;go.disabled=true;say('Sending…');const d=new FormData(f);d.set('ajax','1');if(photo)d.set('photo',photo,'photo.jpg');if(voice){d.set('voice',voice,'voice.'+(voice.type.includes('mp4')?'m4a':voice.type.includes('ogg')?'ogg':'webm'));d.set('voice_secs',String(secs));}
  try{const r=await fetch('index.php',{method:'POST',body:d,credentials:'same-origin',headers:{Accept:'application/json'}});const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw new Error(j.error||'');
   const u=new URL(location.href);u.searchParams.set('t',Date.now());u.hash='msg-end';location.replace(u.toString());}
  catch(x){say(x.message||'It could not be sent. Please check the internet and try again.');busy=false;go.disabled=false;voice=null;mode();}});
 mode();})();
// Message safety: a pupil's message is checked while typing and sent without leaving the page. A blocked message stays in the box with a kind note.
(()=>{const uid=+(document.querySelector('meta[name="bulig-uid"]')||{}).content||0;if(!uid)return;
 const csrf=(document.querySelector('meta[name="csrf"]')||{}).content||'';
 document.querySelectorAll('form.mc-send').forEach(f=>{const ta=f.querySelector('textarea[name="body"]'),go=f.querySelector('.mc-go'),err=f.querySelector('[data-mc-err]');if(!ta)return;
  let t=null,seq=0,bad=false;
  /* v225 the note stays, but Send works: an unkind word sent counts as a warning (3 warnings: XP taken and a 5-minute pause) */
  let lockT=null;
  const show=(m)=>{bad=!!m;f.classList.toggle('wf-bad',bad);ta.setAttribute('aria-invalid',bad?'true':'false');if(err){err.textContent=m||'';err.classList.toggle('wf-warn',bad);}};
  const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  const lock=(secs)=>{clearInterval(lockT);if(!(secs>0)){f.classList.remove('wf-locked');ta.disabled=false;if(go)go.disabled=false;return;}
   const end=Date.now()+secs*1000;f.classList.add('wf-locked');ta.disabled=true;if(go)go.disabled=true;
   const tick=()=>{const l=Math.max(0,Math.round((end-Date.now())/1000));if(err){err.textContent='Chat is paused. You can send again in '+fmt(l)+'.';err.classList.add('wf-warn');}const c=document.querySelector('[data-wf-count]');if(c)c.textContent=fmt(l);if(!l){clearInterval(lockT);lock(0);if(err)err.textContent='';}};tick();lockT=setInterval(tick,1000);};
  const pop=(w,msg,secs)=>{const old=document.querySelector('.wf-pop');if(old)old.remove();
   const third=w&&w.lock>0||secs>0;const img='assets/images/characters/claude-'+(third?'sad':'worried')+'.webp';
   const el=document.createElement('div');el.className='wf-pop'+(third?' wf-pop-lock':'');el.setAttribute('role','alertdialog');el.setAttribute('aria-modal','true');
   const dots=w?Array.from({length:w.of},(_,i)=>'<i class="'+(i<w.n?'on':'')+'"></i>').join(''):'';
   el.innerHTML='<div class="wf-pop-box"><img src="'+img+'" alt="Claude the Protector" width="120" height="150"><div class="wf-pop-tx"><b class="wf-pop-k">'+(third?'CHAT PAUSED':'WARNING '+(w?w.n+' OF '+w.of:''))+'</b><h3>'+(third?'Let’s take a short break':'Please use kind words')+'</h3><p></p>'+(dots?'<span class="wf-dots" aria-hidden="true">'+dots+'</span>':'')+(third?'<span class="wf-pop-time">You can chat again in <b data-wf-count>5:00</b></span>':'')+'<button type="button" class="btn primary">Okay, I understand</button></div></div>';
   el.querySelector('p').textContent=msg||'';document.body.append(el);const b=el.querySelector('button');b.focus();b.addEventListener('click',()=>el.remove());};
  const check=async()=>{const v=ta.value;if(!v.trim()){show('');return;}const n=++seq;const d=new FormData();d.set('action','wf_check');d.set('csrf',csrf);d.set('text',v);
   try{const r=await fetch('index.php',{method:'POST',body:d,credentials:'same-origin',headers:{Accept:'application/json'}});const j=await r.json();if(n!==seq)return;show(j.ok?'':j.tip);}catch(e){}};
  ta.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(check,350);});
  if(ta.value.trim())check();
  /* a pause that is still running when the page opens */
  (async()=>{try{const d=new FormData();d.set('action','wf_check');d.set('csrf',csrf);d.set('text','');const r=await fetch('index.php',{method:'POST',body:d,credentials:'same-origin',headers:{Accept:'application/json'}});const j=await r.json();if(j.lock>0)lock(j.lock);}catch(e){}})();
  f.addEventListener('submit',async e=>{if(e.defaultPrevented)return;e.preventDefault();if(f.dataset.busy||f.classList.contains('wf-locked'))return;f.dataset.busy='1';if(go)go.disabled=true;
   const d=new FormData(f);d.set('ajax','1');
   try{const r=await fetch('index.php',{method:'POST',body:d,credentials:'same-origin',headers:{Accept:'application/json'}});const j=await r.json().catch(()=>({}));
    if(!r.ok||!j.ok){delete f.dataset.busy;if(go)go.disabled=false;
     if(j.warn||j.why==='lock'){const secs=j.why==='lock'?j.lock:(j.warn&&j.warn.lock)||0;pop(j.warn,j.error,secs);if(secs>0)lock(secs);else show(j.error);return;}
     show(j.error||'It could not be sent. Please try again.');return;}
    const u=new URL(location.href);u.searchParams.set('t',Date.now());u.hash='msg-end';location.replace(u.toString());}
   catch(x){delete f.dataset.busy;if(go)go.disabled=false;if(err)err.textContent='It could not be sent. Please check the internet and try again.';}});
 });})();
// Message safety (admin): word lists as chips, and "Try a message" checks while typing
(()=>{const c=document.getElementById('message-safety');if(!c)return;const csrf=(document.querySelector('meta[name="csrf"]')||{}).content||'';
 const form=c.querySelector('[data-wf-form]'),dirty=c.querySelector('[data-wf-dirty]');
 const esc=s=>s.replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
 c.querySelectorAll('[data-wf-list]').forEach(box=>{const k=box.dataset.wfList,chips=box.querySelector('[data-wf-chips]'),inp=box.querySelector('[data-wf-in]'),raw=box.querySelector('[data-wf-raw]'),none=box.querySelector('.wf-none'),n=c.querySelector('[data-wf-n="'+(k==='wf_add'?'add':'allow')+'"]');
  const words=()=>[...chips.querySelectorAll('.wf-chip')].map(x=>x.firstChild.textContent);
  const sync=()=>{const w=words();raw.value=w.join('\n');none.hidden=w.length>0;if(n)n.textContent=w.length;if(dirty)dirty.hidden=false;};
  const add=()=>{const vals=inp.value.split(',').map(v=>v.trim()).filter(Boolean);const have=words().map(w=>w.toLowerCase());
   vals.forEach(v=>{v=v.slice(0,60);if(have.includes(v.toLowerCase())){const o=[...chips.querySelectorAll('.wf-chip')].find(x=>x.firstChild.textContent.toLowerCase()===v.toLowerCase());if(o){o.classList.remove('wf-flash');void o.offsetWidth;o.classList.add('wf-flash');}return;}
    const s=document.createElement('span');s.className='wf-chip wf-new';s.innerHTML=esc(v)+'<button type="button" aria-label="Remove '+esc(v)+'" data-wf-x>×</button>';chips.insertBefore(s,none);have.push(v.toLowerCase());});
   inp.value='';inp.focus();sync();};
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();add();}else if(e.key==='Backspace'&&!inp.value){const l=[...chips.querySelectorAll('.wf-chip')].pop();if(l){l.remove();sync();}}});
  box.querySelector('[data-wf-plus]').addEventListener('click',add);
  chips.addEventListener('click',e=>{const x=e.target.closest('[data-wf-x]');if(!x)return;const ch=x.closest('.wf-chip');ch.classList.add('wf-out');setTimeout(()=>{ch.remove();sync();},160);});
 });
 if(form)form.addEventListener('submit',()=>{form.querySelectorAll('[data-wf-in]').forEach(i=>{if(i.value.trim())i.closest('[data-wf-list]').querySelector('[data-wf-plus]').click();});});
 const t=c.querySelector('[data-wf-try]'),res=c.querySelector('[data-wf-res]');if(!t)return;let tm=null,seq=0;
 const why={word:w=>'Blocked: the word “'+w+'”.',link:()=>'Blocked: it has a link.',phone:()=>'Blocked: it has a phone number.',contact:()=>'Blocked: it shares a social media account.'};
 t.addEventListener('input',()=>{clearTimeout(tm);if(!t.value.trim()){res.textContent='';res.className='wf-res';return;}
  tm=setTimeout(async()=>{const n=++seq,d=new FormData();d.set('action','wf_check');d.set('csrf',csrf);d.set('text',t.value);
   try{const r=await fetch('index.php',{method:'POST',body:d,credentials:'same-origin',headers:{Accept:'application/json'}});const j=await r.json();if(n!==seq)return;
    res.className='wf-res '+(j.ok?'ok':'no');res.textContent=j.ok?'A pupil can send this message.':why[j.why](j.word||'');}catch(e){}},300);});
})();
// v209 an open chat fits the screen: its header stays in view and the newest message is at the bottom of the chat
(()=>{const c=document.querySelector('.mz-chat');if(!c)return;const fit=()=>{if(innerWidth<900){const y=c.getBoundingClientRect().top+scrollY-84;scrollTo(0,Math.max(0,y));}else scrollTo(0,0);const l=c.querySelector('.mz-log');if(l)l.scrollTop=l.scrollHeight;};
 requestAnimationFrame(fit);addEventListener('load',()=>setTimeout(fit,60),{once:true});const l=c.querySelector('.mz-log');c.querySelectorAll('.mz-log img').forEach(i=>i.addEventListener('load',()=>{if(l)l.scrollTop=l.scrollHeight;},{once:true}));})();
// v209 school form: the district list follows the municipality
document.querySelectorAll('[data-muni]').forEach(m=>{const d=m.closest('form').querySelector('[data-muni-d]');if(!d)return;m.addEventListener('change',()=>{let L=[];try{L=JSON.parse(m.selectedOptions[0].dataset.d||'[]');}catch(e){}d.replaceChildren(new Option('Choose a district',''),...L.map(x=>new Option(x,x)));});});
document.querySelectorAll('[data-muni-f]').forEach(m=>{const d=m.form.querySelector('[data-muni-fd]');m.addEventListener('change',()=>{let L=[];try{L=JSON.parse((m.selectedOptions[0].dataset.d)||'[]');}catch(e){}d.replaceChildren(new Option('All districts',''),...L.map(x=>new Option(x,x)));});});
// v209 Verify All Readings: a tick opens only after that card's recording was played; the button counts the ticks
(()=>{const f=document.querySelector('[data-rv-batch]');if(!f)return;const go=f.querySelector('[data-rv-go]'),n=f.querySelector('[data-rv-n]'),picks=[...document.querySelectorAll('[data-rv-pick]')];
 const sync=()=>{const k=picks.filter(p=>p.checked).length;n.textContent=k;go.disabled=!k;};
 picks.forEach(p=>{const card=p.closest('.rv-review');card&&card.querySelectorAll('audio,video').forEach(a=>a.addEventListener('play',()=>{p.disabled=false;card.classList.add('rv-heard');const h=card.querySelector('[data-rv-hint]');if(h)h.textContent='I listened. Include this reading in Verify selected readings';},{once:true}));p.addEventListener('change',sync);});
 f.querySelector('[data-rv-all]').addEventListener('click',()=>{const open=picks.filter(p=>!p.disabled);if(!open.length){alert('Play the recordings first. Only readings you listened to can be ticked.');return;}open.forEach(p=>p.checked=true);sync();});
 f.addEventListener('submit',e=>{const k=picks.filter(p=>p.checked).length;if(!k||!confirm('Verify '+k+' reading'+(k===1?'':'s')+' you listened to? The pupils will be notified.')){e.preventDefault();return;}go.disabled=true;});sync();})();
// v209 Messages search: type a name and only the matching chats and faces stay
(()=>{const q=document.querySelector('[data-mz-search]');if(!q)return;const box=q.closest('.mz-inbox'),none=box.querySelector('[data-mz-none]');
 q.addEventListener('input',()=>{const t=q.value.trim().toLowerCase();let n=0;box.querySelectorAll('.mz-row').forEach(r=>{const ok=!t||(r.dataset.name||r.textContent.toLowerCase()).includes(t);r.hidden=!ok;if(ok)n++;});
  box.querySelectorAll('.mz-face').forEach(f=>{f.hidden=!!t&&!f.textContent.toLowerCase().includes(t);});box.querySelectorAll('.mz-sec').forEach(s=>{s.hidden=!!t;});if(none)none.hidden=n>0;});})();
// v209 a voice message in a chat bubble: play or pause, the bars fill while it plays, the time counts down
document.addEventListener('click',e=>{const b=e.target.closest('.mc-play');if(!b)return;const v=b.closest('[data-mc-voice]'),a=v&&v.querySelector('audio');if(!a)return;
 document.querySelectorAll('[data-mc-voice] audio').forEach(o=>{if(o!==a&&!o.paused)o.pause();});
 if(!v.dataset.ready){v.dataset.ready='1';const d=v.querySelector('[data-mc-dur]'),full=d.textContent,bars=[...v.querySelectorAll('.mc-wave i')];
  const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  a.addEventListener('timeupdate',()=>{const dur=isFinite(a.duration)&&a.duration>0?a.duration:0;if(dur)d.textContent=fmt(Math.max(0,dur-a.currentTime));const k=dur?a.currentTime/dur:0;bars.forEach((x,i)=>x.classList.toggle('on',i/bars.length<k));});
  a.addEventListener('play',()=>v.classList.add('playing'));a.addEventListener('pause',()=>v.classList.remove('playing'));a.addEventListener('ended',()=>{v.classList.remove('playing');d.textContent=full;bars.forEach(x=>x.classList.remove('on'));});
  a.addEventListener('error',()=>{d.textContent='Cannot play';});}
 if(a.paused)a.play().catch(()=>{});else a.pause();});
// v209 Bug reports: a ready reply for the chosen status (Fixed, Processing …). Typing your own words keeps them; changing the status again only replaces a ready message.
(()=>{const t=document.querySelector('[data-bug-auto]'),sel=document.getElementById('bug-status');if(!t||!sel)return;let M={};try{M=JSON.parse(t.dataset.bugAuto)||{};}catch(e){return;}
 const note=document.querySelector('[data-bug-auto-note]'),reset=document.querySelector('[data-bug-auto-reset]');let auto='';
 const put=()=>{auto=M[sel.value]||'';t.value=auto;if(note)note.hidden=!auto;};
 sel.addEventListener('change',()=>{if(t.value.trim()===''||t.value===auto)put();});reset?.addEventListener('click',()=>{put();t.focus();});
 if(t.value.trim()==='')put();
 /* the XP deduction and its check box only for Rejected; the XP reward note only for Fixed */
 const parts=[...document.querySelectorAll('[data-bug-for]')],show=()=>parts.forEach(p=>{p.hidden=p.dataset.bugFor!==sel.value;});sel.addEventListener('change',show);show();
 const form=sel.form,box=form&&form.querySelector('[name=confirm_false]');
 form?.addEventListener('submit',e=>{if(sel.value!=='rejected')return;if(box&&!box.checked){e.preventDefault();box.focus();box.closest('label')?.classList.add('ck-shake');return;}if(!confirm('Reject this report? The reporter will be told why.'))e.preventDefault();});})();
// v209 Claude the Guard's privacy popup: the I Agree button opens when the box is ticked. A pupil's welcome sheet comes first.
(()=>{const box=document.querySelector('[data-pv]');if(!box)return;const t=box.querySelector('[data-pv-tick]'),b=box.querySelector('[data-pv-ok]');
 const sync=()=>{b.disabled=!t.checked;};t.addEventListener('change',sync);sync();
 /* the Privacy Notice opens inside the popup (a link would open the same page with this popup again) */
 const full=box.querySelector('[data-pv-full]'),main=[...box.querySelectorAll('.wn-body>:not([data-pv-full]):not(input)')];
 const view=on=>{if(!full)return;full.hidden=!on;main.forEach(x=>x.hidden=on);box.querySelector('.wn-box').scrollTop=0;(on?full.querySelector('[data-pv-back]'):box.querySelector('[data-pv-more]'))?.focus({preventScroll:true});};
 box.querySelectorAll('[data-pv-more]').forEach(a=>a.addEventListener('click',e=>{if(!full)return;e.preventDefault();e.stopPropagation();view(true);}));
 full?.querySelector('[data-pv-back]')?.addEventListener('click',()=>view(false));
 const open=()=>{box.hidden=false;setTimeout(()=>t.focus({preventScroll:true}),300);};
 if(window.pfOverlayOpen&&window.pfOverlayOpen()){box.hidden=true;document.addEventListener('pf:overlays-done',open,{once:true});}else open();})();
/* The Reading Castle (app/castle.php): after Level 7, the castle scene. "Open the gates" swings the doors open, light pours
   out, the pupil's character walks in, fireworks and confetti burst, and a friendly voice welcomes them. */
(()=>{const box=document.querySelector('[data-rc]');if(!box)return;const fx=box.querySelector('[data-rc-fx]'),calm=matchMedia('(prefers-reduced-motion: reduce)').matches;let timer=null,last=document.activeElement;
 const say=t=>{try{const s=window.speechSynthesis;if(!s||!t)return;s.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='en-US';u.rate=.92;u.pitch=1.15;s.speak(u);}catch(e){}};
 const cols=['#ffd23f','#ff6b6b','#4dabf7','#69db7c','#da77f2','#ffa94d','#fff'];
 const firework=()=>{if(calm||box.hidden)return;const r=box.getBoundingClientRect(),x=r.width*(.12+Math.random()*.76),y=r.height*(.08+Math.random()*.32),c=cols[Math.floor(Math.random()*cols.length)];
  for(let i=0;i<18;i++){const d=document.createElement('i');d.className='rc-spark';const a=i/18*Math.PI*2,dist=50+Math.random()*40;d.style.left=x+'px';d.style.top=y+'px';d.style.background=c;d.style.setProperty('--c',c);d.style.setProperty('--dx',Math.cos(a)*dist+'px');d.style.setProperty('--dy',Math.sin(a)*dist+'px');fx.appendChild(d);setTimeout(()=>d.remove(),1300);}};
 const confetti=()=>{if(calm)return;const w=box.clientWidth;for(let i=0;i<90;i++){const d=document.createElement('i');d.className='rc-conf';d.style.left=Math.random()*w+'px';d.style.background=cols[i%cols.length];d.style.animationDelay=(Math.random()*.9)+'s';d.style.animationDuration=(2.4+Math.random()*1.8)+'s';d.style.setProperty('--rot',(Math.random()*720-360)+'deg');d.style.setProperty('--sway',(Math.random()*120-60)+'px');fx.appendChild(d);setTimeout(()=>d.remove(),5200);}};
 const close=()=>{box.hidden=true;clearInterval(timer);try{window.speechSynthesis&&speechSynthesis.cancel();}catch(e){}document.documentElement.classList.remove('rc-lock');if(last&&last.focus)last.focus({preventScroll:true});if(/[?&]castle=1/.test(location.search))history.replaceState(null,'',location.href.replace(/([?&])castle=1&?/,'$1').replace(/[?&]$/,''));};
 const open=()=>{box.classList.add('rc-opened');box.querySelector('.rc-text1').hidden=true;box.querySelector('.rc-text2').hidden=false;box.querySelector('.rc-act1').hidden=true;
  setTimeout(()=>{box.querySelector('.rc-kid-a').hidden=true;box.querySelector('.rc-kid-b').hidden=false;box.querySelectorAll('.rc-pal').forEach(x=>x.hidden=false);box.querySelector('.rc-act2').hidden=false;const a=box.querySelector('.rc-act2 a');if(a)a.focus({preventScroll:true});},calm?0:1900);
  confetti();for(let k=0;k<4;k++)setTimeout(firework,300+k*260);clearInterval(timer);timer=setInterval(firework,900);say(box.dataset.rcSay2);};
 box.addEventListener('click',e=>{if(e.target.closest('[data-rc-close]'))close();else if(e.target.closest('[data-rc-open]'))open();else if(e.target.closest('[data-rc-say]'))say(box.dataset.rcSay2);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)close();});
 document.documentElement.classList.add('rc-lock');requestAnimationFrame(()=>box.classList.add('rc-in'));timer=setInterval(firework,1400);setTimeout(firework,600);
 setTimeout(()=>{const b=box.querySelector('[data-rc-open]');if(b)b.focus({preventScroll:true});},400);say(box.dataset.rcSay1);
})();

/* Cycles (admin Settings › Schedule & cycles, app/cycles.php): fill the cycles from the lesson count, or clear them. */
(()=>{const f=document.querySelector('[data-cyc-form]');if(!f)return;const size=+f.dataset.cycSize||0,rows=[...f.querySelectorAll('[data-cyc-row]')];
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const flash=el=>{el.classList.add('sch-flash');setTimeout(()=>el.classList.remove('sch-flash'),900);};
 f.querySelector('[data-cyc-fill]')?.addEventListener('click',()=>{const per=Math.max(1,+f.querySelector('[data-cyc-per]').value||1),s=f.querySelector('[data-cyc-start]').value,w=+f.querySelector('[data-cyc-weeks]').value||1;if(!s||!size)return;const d0=new Date(s+'T00:00:00');
  rows.forEach((r,i)=>{const [a,b,c]=r.querySelectorAll('input'),from=i*per+1;if(from>size){a.value=b.value=c.value='';return;}const d=new Date(d0);d.setDate(d0.getDate()+i*7*w);a.value=from;b.value=Math.min(size,from+per-1);c.value=iso(d);[a,b,c].forEach(flash);});
  if(Math.ceil(size/per)>rows.length)alert('That makes more than '+rows.length+' cycles. Put more lessons in each cycle.');});
 f.querySelector('[data-cyc-clear]')?.addEventListener('click',()=>{rows.forEach(r=>r.querySelectorAll('input').forEach(x=>{x.value='';}));});
})();
/* v183: keep the microphone just under the lesson header when it sticks to the top of the screen */
(()=>{if(!document.querySelector('.rec-top,.spd-top'))return;const set=()=>{let b=0;document.querySelectorAll('.activity-header,.l1-top,.l1-dots').forEach(h=>{const s=getComputedStyle(h);if(s.position==='sticky'||s.position==='fixed'){const r=h.getBoundingClientRect();if(r.height)b=Math.max(b,Math.round(r.height+(parseFloat(s.top)||0)));}});document.documentElement.style.setProperty('--rec-top',(b+8)+'px');};set();addEventListener('resize',set);})();
/* Word Hunt letters (v183): tap a letter to circle it while looking for the hidden words */
document.addEventListener('click',e=>{const b=e.target.closest('.wh-l');if(b)b.classList.toggle('on');});
/* Install BULIG from Settings (v183): works after the install pop-up was closed. Android/PC: the browser's install box;
   iPhone/iPad: the Share › "Add to Home Screen" steps; other browsers: where to find "Install app" in the menu. */
(()=>{const standalone=()=>(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
 const rows=()=>document.querySelectorAll('[data-install-open]'),cards=()=>document.querySelectorAll('[data-install-card]');
 const show=on=>{rows().forEach(r=>r.hidden=!on);cards().forEach(c=>c.hidden=!on);};
 if(standalone()){show(false);return;}show(true);
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.buligInstallEvt=e;show(true);});
 window.addEventListener('appinstalled',()=>{window.buligInstallEvt=null;show(false);});
 const ua=navigator.userAgent||'',ios=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const help=(title,steps)=>{const d=document.createElement('dialog');d.className='ins-dialog';d.setAttribute('aria-label',title);
  d.innerHTML='<img src="assets/brand/bulig-app-medium.png" alt="" width="64" height="64"><h2></h2><ol></ol><form method="dialog"><button class="btn primary">Okay</button></form>';
  d.querySelector('h2').textContent=title;const ol=d.querySelector('ol');steps.forEach(s=>{const li=document.createElement('li');li.textContent=s;ol.appendChild(li);});
  d.addEventListener('close',()=>d.remove());document.body.appendChild(d);d.showModal?d.showModal():d.setAttribute('open','');};
 document.addEventListener('click',e=>{if(!e.target.closest('[data-install-open]'))return;e.preventDefault();
  const ev=window.buligInstallEvt;if(ev){ev.prompt();ev.userChoice.then(r=>{if(r&&r.outcome==='accepted')show(false);}).finally(()=>{window.buligInstallEvt=null;});return;}
  if(ios)help('Install BULIG Quest on this iPhone or iPad',['Open BULIG Quest in Safari.','Tap the Share button (the square with an arrow).','Scroll down and tap “Add to Home Screen”.','Tap “Add”. BULIG Quest is now on your home screen.']);
  else help('Install BULIG Quest on this device',['Open the browser menu (the ⋮ dots at the top).','Tap “Install app” or “Add to Home screen”.','Tap “Install”. BULIG Quest is now on your home screen.']);});
})();
/* Admin › Teachers (v183): before a section's grade changes, say that its pupils move to the new grade too */
document.addEventListener('submit',e=>{const f=e.target.closest&&e.target.closest('.as-row');if(!f)return;const s=f.querySelector('[data-as-grade]');if(!s)return;
 const n=+s.dataset.n||0;if(n&&s.value!==s.dataset.was&&!confirm('Change this section to Grade '+s.value+'? Its '+n+' '+(n===1?'pupil moves':'pupils move')+' to Grade '+s.value+' too, and they see the Grade '+s.value+' lessons.')){e.preventDefault();e.stopImmediatePropagation();}},true);
/* v188: tidy buttons. Teachers page: "Manage" opens the teacher's panel under the row. Menus ("More", "Print"): one open
   at a time, closed by a tap outside or Esc. My pupils: the ticked-pupils bar shows its actions once pupils are ticked. */
(function(){
 document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('.tm-toggle');
  if(t){const p=document.getElementById('tm-'+t.dataset.tm);if(!p)return;const open=p.hidden;p.hidden=!open;t.setAttribute('aria-expanded',open?'true':'false');t.classList.toggle('on',open);return;}
  document.querySelectorAll('details.act-menu[open]').forEach(d=>{if(!d.contains(e.target))d.open=false;});
 });
 document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.classList.contains('act-menu')||!d.open)return;
  document.querySelectorAll('details.act-menu[open]').forEach(x=>{if(x!==d&&!x.contains(d))x.open=false;});
  const p=d.querySelector('.act-pop');if(p){d.classList.remove('flip');const r=p.getBoundingClientRect();if(r.left<8)d.classList.add('flip');}},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('details.act-menu[open]').forEach(d=>{d.open=false;const s=d.querySelector('summary');if(s)s.focus();});});
 const bar=document.querySelector('[data-mp-bulk]');if(!bar)return;const form=bar.closest('form'),cnt=bar.querySelector('[data-mp-count]');
 const sync=()=>{const n=form.querySelectorAll('input[name="pupils[]"]:checked').length;bar.classList.toggle('idle',!n);cnt.textContent=n+(n===1?' pupil ticked':' pupils ticked');};
 form.addEventListener('change',sync);form.addEventListener('click',()=>setTimeout(sync,0));sync();
})();



/* v203 Messages chat: open at the newest message, the reply box grows as you type, Enter sends on a computer (Shift+Enter for a new line). */
(()=>{const log=document.querySelector('.mc-log');if(log)log.scrollTop=log.scrollHeight;
 const f=document.querySelector('.mc-send');if(!f)return;const t=f.querySelector('textarea');const fit=()=>{t.style.height='auto';t.style.height=Math.min(140,t.scrollHeight)+'px';};t.addEventListener('input',fit);
 const touch=matchMedia('(pointer:coarse)').matches;t.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!touch&&!e.isComposing){e.preventDefault();if(t.value.trim())f.requestSubmit();}});
 f.addEventListener('submit',()=>{const b=f.querySelector('.mc-go');setTimeout(()=>{b.disabled=true;},0);});})();

/* v203 school dropdown: choosing a school opens it straight away (the Show button stays for keyboards without scripts). */
document.querySelectorAll('.sc-pick select').forEach(s=>{const f=s.form,b=f&&f.querySelector('.sc-pick-go');if(b)b.hidden=true;s.addEventListener('change',()=>f&&f.submit());});

/* v205 rank up: when the pupil's frame changes (a new rank), a popup shows the old frame flying away and the new one
   popping in, with light rays and sparkles. Shown once on each device; ?rankup=1 shows it again. */
(()=>{const rf=document.querySelector('.identity-photo .rf,.me-av .rf');if(!rf)return;
 const uid=(document.querySelector('meta[name="bulig-uid"]')||{}).content||'';const key='bulig-rf-'+uid,cur=+rf.dataset.rfTier||0;
 let was=null;try{was=localStorage.getItem(key);}catch(e){}const force=new URLSearchParams(location.search).get('rankup')==='1';
 try{localStorage.setItem(key,String(cur));}catch(e){}
 if(!force&&(was===null||!(+was<cur)))return;
 const busy=()=>document.documentElement.classList.contains('bulig-boot')||document.querySelector('[data-hello]:not(.out),.wn-shade:not([hidden]),[data-welcome]:not([hidden]),.fr-ov:not([hidden])');
 let tries=0;const go=()=>{if(busy()&&tries++<40){setTimeout(go,500);return;}show();};setTimeout(go,900);
 function show(){const ov=document.createElement('div');ov.className='rf-up';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','Rank up');
  const nw=rf.cloneNode(true);nw.classList.add('rf-new');nw.querySelectorAll('.photo-edit,template').forEach(x=>x.remove());
  const tp=rf.querySelector('template.rf-prev'),od=rf.cloneNode(true);od.classList.add('rf-old');od.querySelectorAll('.photo-edit,template').forEach(x=>x.remove());
  if(tp){const sv=od.querySelector('.rf-svg');if(sv)sv.outerHTML=tp.innerHTML;}

  ov.innerHTML=`<div class="rf-up-rays"></div><div class="rf-up-box"><div class="rf-up-stage"></div><h2>RANK UP!</h2><p>You are now ${(rf.dataset.rfName||'').replace(/[<>&"]/g,'')}! Here is your new frame.</p><button type="button" class="btn primary">Awesome!</button></div>`;
  const st=ov.querySelector('.rf-up-stage');if(tp)st.append(od);st.append(nw);st.insertAdjacentHTML('beforeend','<span class="rf-up-flash"></span>');
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2,r=130+Math.random()*90,e=document.createElement('i');e.className='sp';e.style.setProperty('--x',Math.round(Math.cos(a)*r)+'px');e.style.setProperty('--y',Math.round(Math.sin(a)*r)+'px');e.style.animationDelay=(.8+Math.random()*.5).toFixed(2)+'s';st.append(e);}
  document.body.append(ov);const b=ov.querySelector('.btn');const close=()=>{ov.remove();};b.addEventListener('click',close);ov.addEventListener('keydown',e=>{if(e.key==='Escape')close();});setTimeout(()=>b.focus({preventScroll:true}),2000);
  try{window.buligSfx&&window.buligSfx.play('win');}catch(e){}}
})();

/* v205: the "More" tab (teachers and administrators) opens the full menu */
document.querySelectorAll('[data-tab-more]').forEach(b=>b.addEventListener('click',()=>{const t=document.querySelector('.mobile-menu-toggle');if(t)t.click();}));

/* v204: Bigger text and Easy-read letters (Settings, My profile) */
(function(){const sw=[...document.querySelectorAll('[data-a11y-switch]')];if(!sw.length)return;const d=document.documentElement;
 const save=()=>{const v=['big','easy','soft','still','noconf'].filter(k=>d.classList.contains('a11y-'+k)).join(' ');try{localStorage.setItem('bulig-a11y',v);}catch(e){}};
 sw.forEach(s=>{const k=s.dataset.a11ySwitch;s.checked=d.classList.contains('a11y-'+k);s.addEventListener('change',()=>{d.classList.toggle('a11y-'+k,s.checked);sw.forEach(o=>{if(o!==s&&o.dataset.a11ySwitch===k)o.checked=s.checked;});save();});});})();

/* v211 Organization: the "For" list shows only places that fit the chosen role (municipality, district or school) */
(function(){document.querySelectorAll('[data-org-role]').forEach(function(r){var f=r.form&&r.form.querySelector('[data-org-scope]');if(!f)return;
 function sync(){var lv=(r.selectedOptions[0]||{}).dataset||{};var first=null;[].forEach.call(f.options,function(o){var ok=o.dataset.level===lv.level;o.hidden=!ok;o.disabled=!ok;if(ok&&!first)first=o});if(f.selectedOptions[0]&&f.selectedOptions[0].disabled&&first)first.selected=true;}
 r.addEventListener('change',sync);sync();});})();
/* v211 Choose Your Role popup: close with the button or Escape (the role stays as it is) */
/* v229 the role popup (Claude): opens after signing in, and from every "Switch role" link; closes with the button, the shade or Escape */
(function(){var p=document.querySelector('[data-role-pop]');if(!p)return;var last=null;
 function k(e){if(e.key==='Escape')close()}
 function close(){p.hidden=true;document.removeEventListener('keydown',k);if(last)try{last.focus()}catch(e){}}
 function open(){p.hidden=false;document.addEventListener('keydown',k);var b=p.querySelector('.role-card.on')||p.querySelector('.role-card');if(b)b.focus()}
 p.addEventListener('click',function(e){if(e.target===p||e.target.closest('[data-role-pop-close]'))close()});
 document.addEventListener('click',function(e){var a=e.target.closest('[data-role-open]');if(!a)return;e.preventDefault();last=a;open()});
 if(!p.hidden)open();})();
/* v211 Organization: type an ID or a name and choose the person (picture, name, ID, role) */
(function(){var inp=document.querySelector('[data-org-lookup]');if(!inp)return;var box=document.getElementById('org-lk'),t=null,items=[],cur=-1,seq=0;
 function close(){box.hidden=true;inp.setAttribute('aria-expanded','false');cur=-1}
 function pick(i){var p=items[i];if(!p)return;inp.value=p.id;close();var n=inp.form&&inp.form.querySelector('.org-lk-chosen');if(!n){n=document.createElement('div');n.className='org-lk-chosen';box.parentNode.insertBefore(n,box)}n.textContent='';var im=document.createElement('img');im.src=p.pic;im.alt='';var s=document.createElement('span');var b=document.createElement('b');b.textContent=p.name;var sm=document.createElement('small');sm.textContent=p.id+' · '+p.what;s.appendChild(b);s.appendChild(sm);n.appendChild(im);n.appendChild(s)}
 function draw(){box.textContent='';if(!items.length){var e=document.createElement('p');e.className='org-lk-none';e.textContent='No one found. Check the ID, or choose A new person.';box.appendChild(e)}
  items.forEach(function(p,i){var o=document.createElement('button');o.type='button';o.className='org-lk-o'+(i===cur?' on':'');o.setAttribute('role','option');var im=document.createElement('img');im.src=p.pic;im.alt='';var s=document.createElement('span');var b=document.createElement('b');b.textContent=p.name;var sm=document.createElement('small');sm.textContent=p.id+' · '+p.what;s.appendChild(b);s.appendChild(sm);o.appendChild(im);o.appendChild(s);o.addEventListener('mousedown',function(ev){ev.preventDefault();pick(i)});box.appendChild(o)});
  box.hidden=false;inp.setAttribute('aria-expanded','true')}
 inp.addEventListener('input',function(){clearTimeout(t);var q=inp.value.trim();var n=inp.form&&inp.form.querySelector('.org-lk-chosen');if(n)n.remove();if(q.length<2){close();return}
  t=setTimeout(function(){var my=++seq;fetch('?page=org_lookup&q='+encodeURIComponent(q),{credentials:'same-origin',headers:{Accept:'application/json'}}).then(function(r){return r.json()}).then(function(j){if(my!==seq)return;items=j||[];cur=-1;draw()}).catch(function(){})},220)});
 inp.addEventListener('keydown',function(e){if(box.hidden)return;if(e.key==='ArrowDown'){cur=Math.min(items.length-1,cur+1);draw();e.preventDefault()}else if(e.key==='ArrowUp'){cur=Math.max(0,cur-1);draw();e.preventDefault()}else if(e.key==='Enter'&&cur>=0){pick(cur);e.preventDefault()}else if(e.key==='Escape')close()});
 inp.addEventListener('blur',function(){setTimeout(close,150)});})();
/* v212 Elementary / Junior High first, then the grade: a grade list with both groups gets a "School level" choice before it. */
(function(){
 function stage(sel){
  if(sel.dataset.stageDone)return;var gs=sel.querySelectorAll('optgroup');if(gs.length!==2||gs[0].label!=='Elementary'||gs[1].label!=='Junior High School')return;   /* grade lists only */if(sel.querySelector('option[value="0"]'))return;
  sel.dataset.stageDone='1';var all=Array.prototype.map.call(gs,function(g){return {label:g.label,opts:Array.prototype.slice.call(g.children)};});
  var st=document.createElement('select');st.className='grade-stage';st.setAttribute('aria-label','School level');
  all.forEach(function(g,i){var o=document.createElement('option');o.value=String(i);o.textContent=g.label;st.appendChild(o);});
  var lab=document.createElement('label');lab.className='grade-stage-l';lab.appendChild(document.createTextNode('School level'));lab.appendChild(st);
  var host=sel.closest('label')||sel;host.parentNode.insertBefore(lab,host);
  var cur=sel.value;var pick=0;all.forEach(function(g,i){g.opts.forEach(function(o){if(o.value===cur&&o.selected)pick=i;});});
  function fill(i,keep){var v=sel.value;sel.innerHTML='';var blank=sel.dataset.blank;if(blank!==undefined){var b=document.createElement('option');b.value='';b.textContent=blank;sel.appendChild(b);}
   all[i].opts.forEach(function(o){sel.appendChild(o);});if(keep&&all[i].opts.some(function(o){return o.value===v;}))sel.value=v;else if(blank===undefined)sel.selectedIndex=0;else sel.value='';
   if(!keep)sel.dispatchEvent(new Event('change',{bubbles:true}));}
  var blankOpt=sel.querySelector(':scope > option[value=""]');if(blankOpt)sel.dataset.blank=blankOpt.textContent;
  st.value=String(pick);fill(pick,true);st.addEventListener('change',function(){fill(+st.value,false);});
 }
 function run(root){(root||document).querySelectorAll('select').forEach(stage);}
 if(document.readyState!=='loading')run();else document.addEventListener('DOMContentLoaded',function(){run();});
 new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType===1)run(n);});});}).observe(document.documentElement,{childList:true,subtree:true});
})();

/* v213 Victory / Try again: after a lesson activity, 2 or 3 stars (80%) is a victory; 0 or 1 star, try again. */
function showVx(v,nextHref){
 document.querySelectorAll('.vx').forEach(x=>x.remove());
 const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e;};
 const STAR='M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z';
 const star=(on,i)=>{const ns='http://www.w3.org/2000/svg';const s=document.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','vx-star'+(on?' on':'')+(i===1?' mid':''));s.style.setProperty('--d',(0.25+i*0.28)+'s');const p=document.createElementNS(ns,'path');p.setAttribute('d',STAR);s.append(p);return s;};
 const win=!!v.win,ov=el('div','vx '+(win?'vx-win':'vx-lose'));ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label',win?'Victory':'Try again');
 ov.append(el('div','vx-bg'));if(win){ov.append(el('div','vx-rays'));const cf=el('div','vx-conf');for(let i=0;i<26;i++){const c=el('i');c.style.setProperty('--x',(Math.random()*100)+'%');c.style.setProperty('--d',(Math.random()*1.2)+'s');c.style.setProperty('--r',(Math.random()*360)+'deg');c.className='c'+(i%5);cf.append(c);}ov.append(cf);}
 const K=v.kind||'',lvlDone=!!v.level&&win&&!K,ride=win&&!K&&!lvlDone&&!!v.lesson&&!!v.next_url;   /* v216 Jeepy drives to the next lesson */
 const card=el('div','vx-card'+(K?' vx-'+K:'')+(lvlDone?' vx-level':''));if(ride)card.classList.add('vx-ride');card.append(el('div','vx-banner',ride?'LESSON DONE!':lvlDone?(v.level.toUpperCase()+' DONE!'):K==='best'?'NEW BEST!':K==='practice'?'PRACTICE!':K==='keep'?'KEEP TRYING!':(win?'VICTORY!':'TRY AGAIN!')));
 if(ride){const rd=el('div','jr-road');rd.setAttribute('aria-hidden','true');const ns='http://www.w3.org/2000/svg',sv=document.createElementNS(ns,'svg');sv.setAttribute('viewBox','0 0 400 112');sv.setAttribute('preserveAspectRatio','none');sv.setAttribute('class','rd');
   const D='M0 70 C80 40 140 92 200 66 S320 40 400 64';[['#0e3b28','30','.15'],['#5f6570','28',''],['#ffd54a','3','']].forEach(([c,w,o],i)=>{const pa=document.createElementNS(ns,'path');pa.setAttribute('d',D);pa.setAttribute('fill','none');pa.setAttribute('stroke',c);pa.setAttribute('stroke-width',w);if(o)pa.setAttribute('stroke-opacity',o);if(i===0)pa.setAttribute('transform','translate(0 5)');if(i===1)pa.setAttribute('stroke-linecap','round');if(i===2)pa.setAttribute('stroke-dasharray','12 10');sv.append(pa);});
   const stop=(cls,txt,lab)=>{const s=el('div','jr-stop '+cls);s.append(el('i','',txt),el('small','',lab));return s;};
   const jp=el('img','jr-jeep');jp.src='assets/images/characters/jeepy-boy-driving.webp';jp.alt='';
   const sm=el('div','jr-smoke');sm.append(el('b'),el('b'),el('b'));
   rd.append(sv,stop('done','✓','Lesson '+(v.this_n||'')+' done'),sm,jp,stop('next',String(v.next_n||''),'Next: Lesson '+(v.next_n||'')));card.append(rd);
   const mini=el('div','jr-mini');for(let i=0;i<3;i++)mini.append(star(i<v.stars,i));card.append(mini);}
 else{const st=el('div','vx-stars');for(let i=0;i<3;i++)st.append(star(i<v.stars,i));card.append(st);}
 const kid=(src,cls)=>{const k=el('img','vx-kid '+cls);k.src='assets/images/characters/'+src;k.alt='';return k;};
 const fr=/^(max|mia|dracs)$/.test(v.friend||'')?v.friend:'mia';   /* v216 the friend of the activity's skill; Zion keeps the stars; Jeepy drives to the next level */
 if(ride){}else if(lvlDone)card.append(kid('jeepy-cheer.webp?v=2','l jeepy'));else if(K==='best')card.append(kid('zion-cheer.webp?v=2','l'),kid('zion-emblem.webp?v=2','r'));else if(K==='practice')card.append(kid('zion-thumbs.webp?v=2','l'));
 else if(win){card.append(kid('toby-cheer.webp?v=2','l'),kid(fr+'-cheer.webp?v=2','r'));}else card.append(kid('bruno-tryagain.webp?v=2','l'));
 const nm=v.name?', '+v.name:'';
 card.append(el('h2','',lvlDone||ride?('Beep beep'+nm+'!'):K==='best'?(v.stars+' stars now'+nm+'!'):K==='practice'?'Still 3 stars!':K==='keep'?('Your best stays '+v.best+' stars'):win?(v.stars>=3?'Perfect'+nm+'!':'Great job'+nm+'!'):'So close'+nm+'!'));
 const p=el('p');const b=el('b','vx-pct',v.pct+'%');
 if(ride){p.append('Jeepy is driving you to ',el('b','',v.next_title),'.');}
 else if(lvlDone){p.append('You finished ',el('b','',v.level),'.');if(v.next_level)p.append(' Hop in, next stop: ',el('b','',v.next_level),'!');}
 else if(K==='best'){p.append('You went from ',el('b','',v.from+' stars'),' to ',el('b','',v.stars+' stars'),'. Zion put it in your jar.');}
 else if(K==='practice'){p.append('Great practice! Your best score stays.');}
 else if(K==='keep'){p.append('You got ',b,' this time. Playing again never lowers your stars.');}
 else if(win&&v.lesson){p.append('You finished this lesson and earned ',el('b','',v.lesson_stars+' of '+v.of+' stars'),'!');}
 else if(win){p.append('You got ',b,' and earned ',el('b','',v.stars+' stars'),'.');}
 else if(v.lesson){p.append('You finished this lesson with ',el('b','',v.lesson_stars+' of '+v.of+' stars'),'. Play again the activities with 1 or 2 stars to get more!');}
 else{p.append('You got ',b,'. You need ',el('b','vx-need','2 stars ('+v.pass+'%)'),' to pass.');}
 card.append(p);
 const jar=v.jar&&v.jar.of?el('span','vx-chip jar','★ Star Jar '+v.jar.n+' / '+v.jar.of):null;
 if(win){const ch=el('div','vx-chips');if(ride)ch.append(el('span','vx-chip ok',v.lesson_stars+' of '+v.of+' stars'));if(v.xp)ch.append(el('span','vx-chip xp','+'+v.xp+' XP'));if(K==='practice'&&v.left!=null)ch.append(el('span','vx-chip ok',v.left+' practice XP left today'));else if(!K&&!ride)ch.append(el('span','vx-chip ok',v.lesson?'Lesson complete':'Activity passed'));if(jar)ch.append(jar);card.append(ch);if(v.again&&!K&&!lvlDone)card.append(el('p','vx-sub','One more star is waiting!'));}
 else if(K==='keep'){const ch=el('div','vx-chips');if(jar)ch.append(jar);card.append(ch);}
 else{const bar=el('div','vx-bar');const f=el('i');f.style.width=Math.max(4,Math.min(100,v.pct))+'%';const m=el('b');m.style.left=v.pass+'%';const sm=el('small','',v.pass+'% to pass');sm.style.left=v.pass+'%';bar.append(f,m,sm);card.append(bar);}
 const btns=el('div','vx-btns');const close=()=>{ov.classList.add('out');setTimeout(()=>ov.remove(),250);document.removeEventListener('keydown',esc);};
 const esc=e=>{if(e.key==='Escape')close();};document.addEventListener('keydown',esc);
 if(ride){const a=el('a','vx-btn go','Ride to Lesson '+v.next_n+' →');a.href=v.next_url;const s2=el('button','vx-btn ghost','Stay here');s2.type='button';s2.addEventListener('click',close);btns.append(a,s2);}
 else if(lvlDone&&v.next_url){const a=el('a','vx-btn go','Go to '+v.next_level+' →');a.href=v.next_url;const s2=el('a','vx-btn ghost','Stay here');s2.href=nextHref||'?page=lessons';btns.append(a,s2);}
 else if(win){const a=el('a','vx-btn go','Next activity →');a.href=nextHref||'?page=lessons';btns.append(a);
  if(v.again&&!K){const g=el('a','vx-btn gold','↻ Play again for 3 stars');g.href=v.again;btns.append(g);}
  else{const s2=el('button','vx-btn ghost','Stay here');s2.type='button';s2.addEventListener('click',close);btns.append(s2);}}
 else if(K==='keep'){const a=el('a','vx-btn again','↻ Try again');a.href=v.again||v.retry;const s2=el('a','vx-btn ghost','Next activity →');s2.href=nextHref||'?page=lessons';btns.append(a,s2);}
 else{const a=el('a','vx-btn again','↻ Try again');a.href=v.retry;const s2=el('button','vx-btn ghost','Close');s2.type='button';s2.addEventListener('click',close);btns.append(a,s2);}
 card.append(btns);ov.append(card);document.body.append(ov);
 setTimeout(()=>{const f=btns.querySelector('.vx-btn');if(f)f.focus();},400);
 if(win)setTimeout(()=>{try{window.buligSfx&&window.buligSfx.play('level');}catch(e){}},700);
}

/* v216 Star Jar popup: the shade, the X and "Keep going" close it, and so does Esc */
document.addEventListener('click',e=>{const c=e.target.closest('[data-sj-close]');if(!c)return;const d=c.closest('details.sjar')||c.closest('.sj-pop')?._sj;if(d){e.preventDefault();d.open=false;}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('details.sjar[open]').forEach(d=>{d.open=false;});});
/* v216 Choose the answer (Level 1 and new levels): tapping a choice checks it right away, no button needed */
document.addEventListener('change',e=>{const r=e.target.closest('.l1-choice input[type=radio]');if(!r)return;const f=r.form;if(!f||!f.dataset.open)return;
 document.querySelectorAll('.l1-choice').forEach(x=>x.classList.remove('ck-red'));const b=f.querySelector('#submit-answer');if(b)b.hidden=true;setTimeout(()=>f.requestSubmit(),200);});

/* v216 PC: the Star Jar sits in the top bar, beside the bell, not in a corner of the page; on a phone it floats */
(()=>{const place=()=>{const j=document.querySelector('details.sjar');if(!j)return;const bell=document.querySelector('.jy-links>a')||document.querySelector('.notif-bell.notif-top');   /* beside My reading board on the road map, else beside the bell */
 if(innerWidth>=900&&bell&&bell.offsetParent){if(j.nextElementSibling!==bell){bell.before(j);}j.classList.add('sj-top');}
 else if(j.classList.contains('sj-top')){j.classList.remove('sj-top');document.body.append(j);}};
 /* the top bar is see-through glass, so its popup is shown from the page itself, over everything */
 const j0=document.querySelector('details.sjar');if(j0){const pop=j0.querySelector('.sj-pop');if(pop){pop._sj=j0;j0.addEventListener('toggle',()=>{if(j0.open&&j0.classList.contains('sj-top'))document.body.append(pop);else if(!j0.open&&pop.parentNode!==j0)j0.append(pop);});}}
 place();addEventListener('load',place);addEventListener('resize',place);})();

/* v216 answering hours: Roxanne's "not yet" sheet can be closed to just look at the lesson */
document.addEventListener('click',e=>{if(e.target.closest('[data-qx-ov-close]')){const o=document.querySelector('[data-qx-ov]');if(o)o.remove();}});

/* v216 Read aloud: a speaker beside the headings of the pupil's cards. Tap it to hear the heading and its sentence. */
(function(){if(!document.querySelector('.pupil-tabbar:not(.staff-tabbar)')||!('speechSynthesis' in window))return;
 const sel='main .qx-card h2, main .goal-card h2, main .nx-card h2, main .rs-chp .rs-chh b, main .next-adventure h1, main .jy-head h2';
 const say=t=>{try{const s=window.speechSynthesis;s.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='en-US';u.rate=.9;const v=s.getVoices().find(x=>/^en(-|_)(US|PH|GB)/i.test(x.lang));if(v)u.voice=v;s.speak(u);}catch(e){}};
 document.querySelectorAll(sel).forEach(h=>{if(h.querySelector('.ra-spk'))return;const card=h.closest('.card,section')||h.parentElement;
  const b=document.createElement('button');b.type='button';b.className='ra-spk';b.setAttribute('aria-label','Read this aloud');b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const p=card.querySelector('p:not(.qx-chips),small');say((h.textContent+'. '+(p?p.textContent:'')).replace(/\s+/g,' ').trim());});h.append(b);});})();
/* v216 Phone: the floating friends step aside while the pupil scrolls, and come back when the page stops */
(function(){let t=0;addEventListener('scroll',()=>{if(innerWidth>600)return;document.documentElement.classList.add('is-scrolling');clearTimeout(t);t=setTimeout(()=>document.documentElement.classList.remove('is-scrolling'),700);},{passive:true});})();

/* v216 Teacher Home: the parts below the green panel become tabs, so Home stays short. Only parts that are on the page get a tab. */
(function(){const hero=document.querySelector('main .th-hero');if(!hero)return;
 const parts=[['Today','main .ah-bento'],['May need you','main #qx-help'],['Readers','main .rs-cols'],['Waiting to upload','main #rs-offline']].map(([l,s])=>[l,document.querySelector(s)]).filter(x=>x[1]&&x[1].textContent.trim()!=='');
 if(parts.length<2)return;let key='today';try{key=sessionStorage.getItem('bulig-th-tab')||'today';}catch(e){}
 const nav=document.createElement('nav');nav.className='pupil-tabs th-tabs';nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Home');
 const show=k=>{parts.forEach(([l,el],i)=>{const on=l.toLowerCase()===k;el.hidden=!on;nav.children[i].classList.toggle('on',on);nav.children[i].setAttribute('aria-selected',on?'true':'false');});try{sessionStorage.setItem('bulig-th-tab',k);}catch(e){}};
 parts.forEach(([l,el],i)=>{const b=document.createElement('button');b.type='button';b.className='pt-tab';b.setAttribute('role','tab');b.textContent=l;const n=el.querySelectorAll('.ah-li.hot,.qx-hrow,.rs-row').length;if(n&&l!=='Today'){const c=document.createElement('b');c.textContent=n;b.append(c);}b.addEventListener('click',()=>show(l.toLowerCase()));nav.append(b);});
 hero.after(nav);if(!parts.some(([l])=>l.toLowerCase()===key))key=parts[0][0].toLowerCase();show(key);})();

/* v230 Verify readings: a quick reason chip fills the note (the teacher can still change it) */
document.addEventListener('click',e=>{const c=e.target.closest('[data-rv-reason]');if(!c)return;const t=c.closest('form').querySelector('textarea[name=reason]');if(t){t.value=c.dataset.rvReason;t.focus();}});

/* v230 Class heatmap: an orange or red box opens "Send practice words" for that pupil and lesson */
(()=>{const pop=document.querySelector('[data-tp-pop]');if(!pop)return;const $=s=>pop.querySelector(s);let last=null;
 const close=()=>{pop.hidden=true;if(last)last.focus();};
 document.addEventListener('click',e=>{const b=e.target.closest('[data-tp]');if(b){let d;try{d=JSON.parse(b.dataset.tp);}catch(x){return;}last=b;
   $('[data-tp-title]').textContent='Send practice words to '+d.n.split(' ')[0];$('[data-tp-sub]').innerHTML='';const s=document.createElement('span');s.innerHTML='<b>Max the Listener:</b> ';$('[data-tp-sub]').append(s,document.createTextNode(d.n+' got '+d.v+'% on '+d.t+'. '+(d.w.length?'Here are the words to practise. You can change them.':'Type the words to practise.')));
   $('[data-tp-pupil]').value=d.p;$('[data-tp-lesson]').value=d.l;$('[data-tp-words]').value=d.w.join(', ');$('[data-tp-q]').href=d.q;$('[data-tp-send]').textContent='Send to '+d.n.split(' ')[0];
   pop.hidden=false;$('[data-tp-words]').focus();return;}
  if(!pop.hidden&&(e.target===pop||e.target.closest('[data-tp-close]')))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden)close();});})();
