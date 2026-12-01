<?php
/* What's new (v178, list v181): Bob the Worker's popup. Each account sees it once, on the first page after signing in, after
   BULIG is updated: a construction sign with Bob and the new things for their role. Closing it keeps a copy on the
   bell (Notifications), and ?whatsnew=1 opens it again. Seen is kept in settings (whatsnew_<update>_<id>), no SQL.
   For a new update: change WHATS_NEW_ID and the lists below. */
const WHATS_NEW_ID='v225';
/* v225: only this update is shown. The older updates were removed from the popup. */
const WHATS_NEW_PREV=[];
const WHATS_NEW=[
 'guest'=>[
  ['camera','Video at checkpoints','At the Pre-Assessment and Post-Assessment, a pupil can read with the camera on, so the teacher sees the reading. Only when the teacher turns it on and the parent agreed. Videos are deleted after 30 days.'],
  ['shield','Kind words only','Messages are checked before they are sent: no bad words in English, Filipino or Bisaya, no links and no phone numbers.'],
  ['star','Faster and clearer','Pages open faster on phones, and lessons have a brighter sky so the pictures and words are easier to see.'],
 ],
 'pupil'=>[
  ['camera','Read with the camera','At some Pre-Assessments and Post-Assessments, your teacher may ask you to read with the camera on. Tap Start camera, read out loud, then send your answer. Only your teacher sees the video. No camera? Read with your voice like before.'],
  ['shield','Kind words only','Your messages are checked before they are sent. If a word is not kind, BULIG Quest tells you which one, and your message stays so you can fix it.'],
  ['star','A brighter lesson sky','Your lessons now have a sunny sky with hills, and the question cards are easier to see.'],
 ],
 'teacher'=>[
  ['camera','Video at checkpoints','Verify Readings › Video at checkpoints: turn it on and tick the pupils whose parent agreed. The Pre-Assessment and Post-Assessment readings then record a short video (up to 1 minute). Watch it on the Verify Readings page. Only you and the administrator can see it, and it is deleted after 30 days. Daily lessons stay voice only.'],
  ['shield','Message safety','Pupils’ messages are checked: bad words in English, Filipino and Bisaya, links and phone numbers are not sent. The pupil sees which word to change.'],
  ['star','Faster pages','Pages are faster on low-cost phones, and the layouts are the same on PC and phone.'],
 ],
 'admin'=>[
  ['camera','Video at checkpoints','Teachers can record a short video at the Pre-Assessment and Post-Assessment readings (parent consent and the teacher’s switch needed). Import 052_checkpoint_video.sql first. Videos are deleted after 30 days.'],
  ['shield','Word filter','Settings › Security: add words to block or allow as chips, and try a message to see what pupils will see.'],
  ['star','Faster pages','Pages are faster on low-cost phones, and the layouts are the same on PC and phone.'],
 ],
];
function wn_key(int $uid):string{return 'whatsnew_'.WHATS_NEW_ID.'_'.$uid;}
function wn_seen(int $uid):bool{try{return (bool)val('SELECT 1 FROM settings WHERE setting_key=?',[wn_key($uid)]);}catch(Throwable $e){return true;}}
function wn_icon(string $k):string{
 $d=['school'=>'<path d="M3 21h18M5 21V10l7-5 7 5v11"/><path d="M10 21v-5h4v5"/>','user'=>'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>','swap'=>'<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>','print'=>'<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>','key'=>'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9m-4 4 3 3"/>','jeep'=>'<rect x="3" y="6" width="18" height="10" rx="2"/><path d="M3 11h18M8 6V4h8v2"/><circle cx="7.5" cy="18" r="1.8"/><circle cx="16.5" cy="18" r="1.8"/>','ladder'=>'<path d="M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10"/>','match'=>'<circle cx="5" cy="7" r="2"/><circle cx="19" cy="17" r="2"/><path d="M7 7c6 0 4 10 10 10"/>',
  'edit'=>'<path d="M4 20h4L19 9l-4-4L4 16z"/>','comic'=>'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 12h18M12 4v8"/>','book'=>'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  'check'=>'<path d="M5 12l4 4 10-10"/>','camera'=>'<rect x="2" y="6" width="14" height="12" rx="3"/><path d="M16 10l6-3v10l-6-3"/>','play'=>'<path d="M7 4v16l13-8z"/>','shield'=>'<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>','mic'=>'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>','search'=>'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>','alert'=>'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>','phone'=>'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>','star'=>'<path d="M12 3l2.7 5.6 6.2.9-4.5 4.3 1.1 6.1L12 17l-5.5 2.9 1.1-6.1L3 9.5l6.2-.9z"/>'][$k]??'';
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'.$d.'</svg>';
}
/** The popup, or '' when this account has seen it (or another first-time screen is showing). */
function whats_new_pop(?array $u):string{
 if(!$u||empty(WHATS_NEW[$u['role']]))return '';$prev=WHATS_NEW_PREV[$u['role']]??[];
 $again=($_GET['whatsnew']??'')==='1';
 if(!$again){
  if(wn_seen((int)$u['id']))return '';
  $guestSaw=($_COOKIE['bulig_wn']??'')===WHATS_NEW_ID;
  if(function_exists('teacher_must_change')&&teacher_must_change($u))return '';
  if($u['role']==='pupil'&&function_exists('friends_meta')&&friends_meta($u)!=='')return '';   // the friends say hello first; Bob comes next time
  try{q('INSERT IGNORE INTO settings(setting_key,setting_value) VALUES(?,?)',[wn_key((int)$u['id']),date('Y-m-d H:i:s')]);}catch(Throwable $e){}
  if(function_exists('notify'))notify((int)$u['id'],'update','BULIG Quest has a new update!','Bob the Worker made new things for you. Tap to see them again.','?page=dashboard&whatsnew=1');
  if($guestSaw)return '';   // seen on the login page of this device: Bob does not come twice
 }
 $first=explode(' ',trim((string)$u['name']))[0];
 $li='';foreach(WHATS_NEW[$u['role']] as [$ic,$t,$d])$li.='<li><span class="wn-ic">'.wn_icon($ic).'</span><span><b>'.e($t).'</b><small>'.e($d).'</small></span></li>';
 return '<div class="wn-shade" data-wn role="dialog" aria-modal="true" aria-labelledby="wn-title"><div class="wn-box">'
  .'<div class="wn-tape" aria-hidden="true"></div>'
  .'<img class="wn-bob" src="'.e(friend_img('bob','blueprint')).'" alt="Bob the Worker" width="150" height="326">'
  .'<div class="wn-body"><span class="wn-badge">'.wn_icon('star').'NEW UPDATE</span><h2 id="wn-title">There’s a new update, '.e($first).'!</h2>'
  .'<p class="wn-say"><b>Bob the Worker:</b> I made new things in BULIG Quest for you. Here is what is new!</p><ul class="wn-list">'.$li.'</ul>'.wn_prev_html($prev)
  .'<button type="button" class="btn primary wn-ok" data-wn-close>'.icon('check').'Got it, Bob!</button></div>'
  .'<div class="wn-tape wn-tape-b" aria-hidden="true"></div></div></div>';
}

/** v203: the update on the login page (before signing in). Hidden until the opening screen is gone; login.js shows it
    once on each device (and remembers it in a cookie, so Bob does not come again right after signing in). */
function whats_new_guest():string{
 if(empty(WHATS_NEW['guest']))return '';
 $li='';foreach(WHATS_NEW['guest'] as [$ic,$t,$d])$li.='<li><span class="wn-ic">'.wn_icon($ic).'</span><span><b>'.e($t).'</b><small>'.e($d).'</small></span></li>';$li.='</ul>'.wn_prev_html(WHATS_NEW_PREV['guest']??[]).'<ul class="wn-list" hidden>';
 return '<div class="wn-shade" data-wn-guest="'.e(WHATS_NEW_ID).'" hidden role="dialog" aria-modal="true" aria-labelledby="wn-guest-title"><div class="wn-box">'
  .'<div class="wn-tape" aria-hidden="true"></div>'
  .'<img class="wn-bob" src="'.e(friend_img('bob','blueprint')).'" alt="Bob the Worker" width="150" height="326">'
  .'<div class="wn-body"><span class="wn-badge">'.wn_icon('star').'NEW UPDATE</span><h2 id="wn-guest-title">BULIG Quest has a new update!</h2>'
  .'<p class="wn-say"><b>Bob the Worker:</b> I made new things in BULIG Quest. Here is what is new!</p><ul class="wn-list">'.$li.'</ul>'
  .'<button type="button" class="btn primary wn-ok" data-wn-close>'.icon('check').'Got it, Bob!</button></div>'
  .'<div class="wn-tape wn-tape-b" aria-hidden="true"></div></div></div>';
}

/** v216 The earlier update, folded under the new one (tap to open). */
function wn_prev_html(array $prev):string{if(!$prev)return '';$li='';foreach($prev as [$ic,$t,$d])$li.='<li><span class="wn-ic">'.wn_icon($ic).'</span><span><b>'.e($t).'</b><small>'.e($d).'</small></span></li>';
 return '<details class="wn-prev"><summary>Earlier update</summary><ul class="wn-list">'.$li.'</ul></details>';}
