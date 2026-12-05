/* Video at checkpoints (pupil). Shown only when the page has <meta name="bulig-cpv"> (the pupil's teacher turned it on).
   The pupil taps Start camera, reads, and the short video (up to 1 minute, small size) is sent with the answer.
   No camera or no permission: the pupil reads with the voice recorder as before. Offline: the video waits with the answer. */
/* v226d Test as Pupil: a yellow note says why the camera is off at this checkpoint */
(()=>{const off=document.querySelector('meta[name="bulig-cpv-off"]');if(!off)return;const form=[...document.querySelectorAll('form')].find(f=>f.querySelector('[name="activity_id"]'));if(!form)return;
 const n=document.createElement('p');n.className='cpv-why';n.setAttribute('role','note');n.textContent='ReadCam is not shown here. '+off.content;form.insertBefore(n,form.firstElementChild);})();
/* v227 Video-call style: at a checkpoint the camera opens by itself in a small window at the bottom left and records while
   the pupil answers (up to the time limit). The pupil cannot stop it, only make it smaller. The video is sent with the answer,
   so the teacher can see that the child is the one reading. No camera or not allowed: the pupil still answers, and a button
   stays in the corner to turn the camera on. */
(()=>{const meta=document.querySelector('meta[name="bulig-cpv"]');if(!meta)return;
 const form=[...document.querySelectorAll('form')].find(f=>f.querySelector('[name="activity_id"]'));if(!form)return;
 const MAX=Math.max(10,Math.min(300,+meta.content||150)),ios=/iPhone|iPad|iPod/.test(navigator.userAgent);
 const can=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
 const ICAM='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="14" height="12" rx="3"/><path d="M16 10l6-3v10l-6-3"/></svg>';
 const ILOCK='<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>';
 const IMIN='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg>';
 const IMAX='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 15v5h-5"/></svg>';
 const ICHK='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
 const pip=document.createElement('section');pip.className='cpv-pip';pip.setAttribute('aria-label','ReadCam');
 pip.innerHTML='<div class="cpv-pv"><video muted playsinline autoplay data-cpv-view></video><span class="cpv-wait" data-cpv-wait>'+ICAM+'</span>'
  +'<span class="cpv-rec" data-cpv-rec hidden><i></i><b data-cpv-time>0:00</b></span>'
  +'<button type="button" class="cpv-size" data-cpv-size aria-label="Make the camera smaller">'+IMIN+'</button></div>'
  +'<p class="cpv-msg" data-cpv-msg>Opening the camera…</p><button type="button" class="cpv-on" data-cpv-on hidden>'+ICAM+'Turn on camera</button>'
  +'<span class="cpv-priv">'+ILOCK+'Only your teacher sees this</span>';
 /* v227 Sofie the Stylist looks after the camera: she says hello when it starts, then steps aside */
 const sofie=document.createElement('div');sofie.className='cpv-sofie';sofie.hidden=true;sofie.setAttribute('role','status');
 sofie.innerHTML='<img src="assets/images/characters/sofie-mirror.webp" alt="" width="70" height="90"><p><b>Sofie the Stylist</b>ReadCam is on! Smile and read out loud. Only your teacher sees this video.</p>';
 document.body.append(pip);pip.append(sofie);
 const $=s=>pip.querySelector(s),view=$('[data-cpv-view]'),rec=$('[data-cpv-rec]'),time=$('[data-cpv-time]'),msg=$('[data-cpv-msg]'),on=$('[data-cpv-on]'),size=$('[data-cpv-size]'),wait=$('[data-cpv-wait]');
 /* stay above the Test as Pupil bar */
 const lift=()=>{const tb=document.querySelector('.st-testbar');let b=16;if(tb){const r=tb.getBoundingClientRect();if(r.height&&r.left<pip.getBoundingClientRect().right)b=Math.max(16,Math.round(innerHeight-r.top+12));}pip.style.bottom=b+'px';};
 lift();addEventListener('resize',lift);addEventListener('load',lift);setTimeout(lift,800);
 /* phones: start as the small round bubble so it does not cover the answers */
 if(matchMedia('(max-width:740px)').matches){pip.classList.add('cpv-mini');}
 const syncSize=()=>{const m=pip.classList.contains('cpv-mini');size.innerHTML=m?IMAX:IMIN;size.setAttribute('aria-label',m?'Make the camera bigger':'Make the camera smaller');};syncSize();
 size.addEventListener('click',()=>{const m=pip.classList.toggle('cpv-mini');size.innerHTML=m?IMAX:IMIN;size.setAttribute('aria-label',m?'Make the camera bigger':'Make the camera smaller');});
 const hid=(n)=>{let i=form.querySelector('input[name="'+n+'"]');if(!i){i=document.createElement('input');i.type='hidden';i.name=n;form.append(i);}return i;};
 let stream=null,mr=null,parts=[],t0=0,tick=null,done=null,busy=false;
 const end=()=>{clearInterval(tick);tick=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;};
 const off=(why,retry)=>{end();pip.classList.add('cpv-offl');pip.classList.remove('cpv-live');rec.hidden=true;msg.textContent=why;on.hidden=!retry;hid('cp_video_off').value='1';};
 const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 const toData=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result||''));f.onerror=()=>r('');f.readAsDataURL(b);});
 const finish=()=>new Promise(res=>{if(!mr||mr.state==='inactive'){res();return;}const r=mr,secs=Math.max(1,Math.round((Date.now()-t0)/1000));
  r.onstop=async()=>{const blob=new Blob(parts,{type:r.mimeType||'video/webm'});end();rec.hidden=true;pip.classList.remove('cpv-live');
   if(blob.size<1000||blob.size>11500000){msg.textContent='The video could not be saved. Keep reading out loud.';res();return;}
   const d=await toData(blob);hid('cp_video').value=d;hid('cp_video_secs').value=String(secs);hid('cp_video_off').value='';
   pip.classList.add('cpv-saved');wait.innerHTML=ICHK;msg.textContent='Video saved. It is sent with your answer.';res();};
  try{r.stop();}catch(e){res();}});
 const start=async()=>{if(busy||stream)return;busy=true;on.hidden=true;msg.textContent='Opening the camera…';pip.classList.remove('cpv-offl');
  if(!can){busy=false;off('This device cannot record video here.',false);return;}
  const v={facingMode:'user',width:{ideal:320},height:{ideal:240},frameRate:{ideal:12,max:15}};
  try{stream=await navigator.mediaDevices.getUserMedia({video:v,audio:!ios});}
  catch(e){try{stream=await navigator.mediaDevices.getUserMedia({video:v,audio:false});}catch(e2){busy=false;off(e2&&e2.name==='NotAllowedError'?'The camera is not allowed. Your teacher will see that there is no video.':'No camera found. Your teacher will see that there is no video.',!!(e2&&e2.name==='NotAllowedError'));return;}}
  const type=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp8,opus','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||'';
  try{mr=new MediaRecorder(stream,Object.assign({videoBitsPerSecond:180000,audioBitsPerSecond:24000},type?{mimeType:type}:{}));}catch(e){try{mr=new MediaRecorder(stream);}catch(e2){busy=false;off('This device cannot record video here.',false);return;}}
  parts=[];mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data);};
  view.srcObject=stream;pip.classList.add('cpv-live');rec.hidden=false;hid('cp_video').value='';hid('cp_video_off').value='';
  msg.textContent='ReadCam is recording while you answer.';
  sofie.hidden=false;clearTimeout(sofie._t);sofie._t=setTimeout(()=>{sofie.hidden=true;},7000);
  mr.start(1000);t0=Date.now();time.textContent='0:00';
  tick=setInterval(()=>{const s=Math.floor((Date.now()-t0)/1000);time.textContent=fmt(Math.min(s,MAX));if(s>=MAX)finish();},500);busy=false;};
 on.addEventListener('click',start);
 /* the camera opens by itself when the checkpoint starts */
 if(document.visibilityState==='visible')start();else document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')start();},{once:true});
 /* Sending while the camera still records: keep the video first, then send. */
 document.addEventListener('submit',e=>{if(e.target!==form||!mr||mr.state==='inactive'||done)return;e.preventDefault();e.stopImmediatePropagation();const sb=e.submitter;
  done=finish().then(()=>{done=null;if(form.requestSubmit)form.requestSubmit(sb&&sb.form===form?sb:undefined);else form.submit();});},true);
 addEventListener('pagehide',end);
})();
