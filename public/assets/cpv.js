/* Video at checkpoints (pupil). Shown only when the page has <meta name="bulig-cpv"> (teacher turned it on and the parent agreed).
   The pupil taps Start camera, reads, and the short video (up to 1 minute, small size) is sent with the answer.
   No camera or no permission: the pupil reads with the voice recorder as before. Offline: the video waits with the answer. */
/* v226d Test as Pupil: a yellow note says why the camera is off at this checkpoint */
(()=>{const off=document.querySelector('meta[name="bulig-cpv-off"]');if(!off)return;const form=[...document.querySelectorAll('form')].find(f=>f.querySelector('[name="activity_id"]'));if(!form)return;
 const n=document.createElement('p');n.className='cpv-why';n.setAttribute('role','note');n.textContent='Video at checkpoints is not shown here. '+off.content;form.insertBefore(n,form.firstElementChild);})();
(()=>{const meta=document.querySelector('meta[name="bulig-cpv"]');if(!meta)return;
 const form=[...document.querySelectorAll('form')].find(f=>f.querySelector('[name="activity_id"]'));if(!form)return;
 const MAX=Math.max(10,Math.min(120,+meta.content||60)),ios=/iPhone|iPad|iPod/.test(navigator.userAgent);
 const can=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
 const ICAM='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="14" height="12" rx="3"/><path d="M16 10l6-3v10l-6-3"/></svg>';
 const ILOCK='<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>';
 const box=document.createElement('section');box.className='cpv-box';box.setAttribute('aria-label','Checkpoint video');
 box.innerHTML='<div class="cpv-top"><span class="cpv-chip">'+ICAM+'Checkpoint reading with camera</span></div>'
  +'<p class="cpv-say" data-cpv-say>Your teacher will watch you read. Only your teacher sees this video.</p>'
  +'<div class="cpv-cam" hidden data-cpv-cam><video muted playsinline autoplay data-cpv-view></video><span class="cpv-rec" hidden data-cpv-rec><i></i><b data-cpv-time>0:00</b> / '+Math.floor(MAX/60)+':'+String(MAX%60).padStart(2,'0')+'</span><span class="cpv-priv">'+ILOCK+'Only your teacher sees this</span></div>'
  +'<div class="cpv-btns"><button type="button" class="cpv-go" data-cpv-go>'+ICAM+'Start camera</button><button type="button" class="cpv-stop" hidden data-cpv-stop>Stop video</button><button type="button" class="cpv-again" hidden data-cpv-again>Record again</button></div>'
  +'<p class="cpv-note" data-cpv-note>No camera? You can read with your voice.</p>';
 form.insertBefore(box,form.firstElementChild&&form.firstElementChild.matches('input[type=hidden]')?[...form.children].find(c=>!c.matches('input[type=hidden]'))||null:form.firstElementChild);
 const $=s=>box.querySelector(s),cam=$('[data-cpv-cam]'),view=$('[data-cpv-view]'),rec=$('[data-cpv-rec]'),time=$('[data-cpv-time]'),go=$('[data-cpv-go]'),stop=$('[data-cpv-stop]'),again=$('[data-cpv-again]'),note=$('[data-cpv-note]'),say=$('[data-cpv-say]');
 const hid=(n)=>{let i=form.querySelector('input[name="'+n+'"]');if(!i){i=document.createElement('input');i.type='hidden';i.name=n;form.append(i);}return i;};
 let stream=null,mr=null,parts=[],t0=0,tick=null,done=null,busy=false;
 const end=()=>{clearInterval(tick);tick=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;};
 const voiceOnly=(why)=>{end();cam.hidden=true;go.hidden=true;stop.hidden=true;again.hidden=true;note.textContent=why;box.classList.add('cpv-off');};
 const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 const toData=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result||''));f.onerror=()=>r('');f.readAsDataURL(b);});
 const finish=()=>new Promise(res=>{if(!mr||mr.state==='inactive'){res();return;}const r=mr,secs=Math.max(1,Math.round((Date.now()-t0)/1000));
  r.onstop=async()=>{const blob=new Blob(parts,{type:r.mimeType||'video/webm'});end();rec.hidden=true;stop.hidden=true;
   if(blob.size<1000){note.textContent='The video was empty. Your voice is still recorded.';again.hidden=false;res();return;}
   if(blob.size>11500000){note.textContent='The video is too long. Please record a shorter one.';again.hidden=false;res();return;}
   const d=await toData(blob);hid('cp_video').value=d;hid('cp_video_secs').value=String(secs);
   cam.hidden=true;again.hidden=false;note.textContent='Video ready ('+fmt(secs)+'). It is sent with your answer.';box.classList.add('cpv-done');res();};
  try{r.stop();}catch(e){res();}});
 go.addEventListener('click',async()=>{if(busy)return;busy=true;note.textContent='Opening the camera…';
  if(!can){busy=false;voiceOnly('This phone cannot record video here. Read with your voice.');return;}
  const v={facingMode:'user',width:{ideal:480},height:{ideal:360},frameRate:{ideal:15,max:24}};
  try{stream=await navigator.mediaDevices.getUserMedia({video:v,audio:!ios});}
  catch(e){try{stream=await navigator.mediaDevices.getUserMedia({video:v,audio:false});}catch(e2){busy=false;voiceOnly(e2&&e2.name==='NotAllowedError'?'The camera is not allowed. Read with your voice.':'No camera found. Read with your voice.');return;}}
  const type=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp8,opus','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||'';
  try{mr=new MediaRecorder(stream,Object.assign({videoBitsPerSecond:250000,audioBitsPerSecond:32000},type?{mimeType:type}:{}));}catch(e){try{mr=new MediaRecorder(stream);}catch(e2){busy=false;voiceOnly('This phone cannot record video here. Read with your voice.');return;}}
  parts=[];mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data);};
  view.srcObject=stream;cam.hidden=false;rec.hidden=false;go.hidden=true;stop.hidden=false;again.hidden=true;box.classList.remove('cpv-done');hid('cp_video').value='';
  note.textContent='Recording. Read out loud, then send your answer.';say.hidden=true;
  mr.start(1000);t0=Date.now();time.textContent='0:00';
  tick=setInterval(()=>{const s=Math.floor((Date.now()-t0)/1000);time.textContent=fmt(Math.min(s,MAX));if(s>=MAX)finish();},500);busy=false;});
 stop.addEventListener('click',()=>{finish();});
 again.addEventListener('click',()=>{hid('cp_video').value='';again.hidden=true;go.hidden=false;go.click();});
 /* Sending while the camera still records: keep the video first, then send. */
 document.addEventListener('submit',e=>{if(e.target!==form||!mr||mr.state==='inactive'||done)return;e.preventDefault();e.stopImmediatePropagation();const sb=e.submitter;
  done=finish().then(()=>{done=null;if(form.requestSubmit)form.requestSubmit(sb&&sb.form===form?sb:undefined);else form.submit();});},true);
 addEventListener('pagehide',end);
})();
