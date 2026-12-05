<?php
/* Message safety for pupils (panel revision: "security measures on pupils' messages" and "word filtration").
 * A pupil's chat message or reply is checked before it is saved:
 *  - bad words in English, Filipino and Cebuano are blocked, even when written as f.u.c.k, fuuuck or fvck / 4 / @ for a;
 *  - links and phone numbers are blocked, so pupils do not share contact details or open unknown sites.
 * The message is not sent, the pupil sees a kind note, and the attempt is written to the activity log for the admin. */

const WORD_FILTER_BAD=[
 // English
 'fuck','fck','fuk','fucker','fucking','motherfucker','shit','bullshit','bitch','asshole','bastard','dick','dickhead','pussy','cunt','slut','whore','porn','sexy','nude','nudes','boobs','penis','vagina','retard','stupid','idiot','dumb','loser','kill yourself','kys',
 // Filipino
 'putangina','putang ina','tangina','tang ina','puta','gago','gaga','tanga','bobo','boba','ulol','olol','tarantado','tarantada','punyeta','pakyu','pakshet','kupal','tite','titi','puke','pekpek','siraulo','inutil','hayop ka','bwisit','lintik','hindot','kantot','jakol',
 // Cebuano (Bisaya)
 'yawa','pisti','piste','pisting yawa','buang','boang','atay','giatay','bilat','oten','otin','iyot','animal ka','bogo','unggoy ka','amaw','ulaga','lubot','pisot','bayot','bayut','yati','kayata','punyawa','shet','pakyas ka',
];
/* Bisaya adds parts to the front and end of a word: giatay, pisting, buanga, kayawaan. These parts are taken off before a
   word is checked again, only for words of 4 letters or more (so short words are not caught by mistake). Front parts are never put back,
   so patay (dead) is not read as pa + atay. */
const WORD_FILTER_FRONT=['gi','ka','na','pa','mag','mi','gina','pina'];
const WORD_FILTER_END=['ng','a','an','on','han','hon'];

/** Lower case, numbers and symbols that stand for letters, repeated letters squeezed, spaced-out letters joined. */
function word_filter_norm(string $s):string{
 $s=mb_strtolower($s);
 $s=preg_replace('/!(?=\pL)/u','i',$s);                        // "sh!t" is a word, "Atay!" ends with a mark
 $s=strtr($s,['0'=>'o','1'=>'i','3'=>'e','4'=>'a','@'=>'a','5'=>'s','$'=>'s','7'=>'t','8'=>'b','v'=>'u','ph'=>'f']);
 $s=preg_replace('/[^a-z]+/u',' ',$s);
 $s=preg_replace('/(?<=\b[a-z]) (?=[a-z]\b)/','',$s);          // "f u c k" -> "fuck"
 $s=preg_replace('/([a-z])\1+/','$1',$s);                       // "fuuuck" -> "fuck"
 return ' '.trim(preg_replace('/ +/',' ',$s)).' ';
}

/** The Administrator's own lists (Settings › Security › Message safety): more words to block, and words to allow. */
function word_filter_admin_list(string $key):array{
 static $c=[];if(isset($c[$key]))return $c[$key];
 try{$v=(string)(val('SELECT setting_value FROM settings WHERE setting_key=?',[$key])?:'');}catch(Throwable $e){$v='';}
 return $c[$key]=array_values(array_unique(array_filter(array_map(fn($w)=>trim(word_filter_norm($w)),preg_split('/[\r\n,]+/',$v)),'strlen')));
}
/** Every word to block, made plain (word_filter_norm), without the allowed words. */
function word_filter_words():array{
 static $bad=null;if($bad!==null)return $bad;
 $bad=array_unique(array_filter(array_map(fn($w)=>trim(word_filter_norm($w)),array_merge(WORD_FILTER_BAD,word_filter_admin_list('wf_add'))),'strlen'));
 return $bad=array_values(array_diff($bad,word_filter_admin_list('wf_allow')));
}
/** The blocked word in a message made plain, or null. Bisaya front and end parts are taken off and the word checked again. */
function word_filter_hit(string $n):?string{
 $bad=word_filter_words();$allow=word_filter_admin_list('wf_allow');
 foreach($bad as $w)if(str_contains($n,' '.$w.' '))return $w;
 $single=array_flip(array_filter($bad,fn($w)=>!str_contains($w,' ')&&strlen($w)>=4));
 foreach(explode(' ',trim($n)) as $t){if(strlen($t)<5||in_array($t,$allow,true))continue;
  foreach(array_merge([''],WORD_FILTER_FRONT) as $f){if($f!==''&&!str_starts_with($t,$f))continue;$x=substr($t,strlen($f));
   foreach(array_merge([''],WORD_FILTER_END) as $e){if($f===''&&$e==='')continue;if($e!==''&&!str_ends_with($x,$e))continue;$y=$e===''?$x:substr($x,0,-strlen($e));
    if(isset($single[$y]))return $y;
    if($e!==''&&strpbrk($e[0],'aeiou')&&isset($single[$y.$e[0]]))return $y.$e[0];   // kayawaan is squeezed to kayawan: yaw + a = yawa
   }}}
 return null;
}
/** The reason a message is blocked, or null when it is fine. */
function word_filter_problem(string $text,?string &$word=null):?string{
 if(trim($text)==='')return null;
 if(preg_match('~(https?://|www\.|\b[a-z0-9-]+\.(com|net|org|ph|io|me|xyz|link|ly|gg|tk)\b)~i',$text))return 'link';
 $digits=preg_replace('/\D+/','',$text);
 if(preg_match('/(\+?63|0)?9\d{9}/',$digits)&&strlen($digits)>=10)return 'phone';
 if(preg_match('/@[a-z0-9_.]{3,}|\b(fb|facebook|messenger|tiktok|insta|ig|telegram|whatsapp|viber)\s*[:=]?\s*[a-z0-9_.]{3,}/i',$text)&&preg_match('/\b(add|follow|chat|message|pm|dm)\b/i',$text))return 'contact';
 $word=word_filter_hit(word_filter_norm($text));
 return $word!==null?'word':null;
}

const WORD_FILTER_MSG=[
 'word'=>'Please use kind words. This message was not sent.',
 'link'=>'Links cannot be sent in BULIG messages. This message was not sent.',
 'phone'=>'Phone numbers cannot be sent in BULIG messages. Keep your number safe. This message was not sent.',
 'contact'=>'Please do not share social media accounts in BULIG messages. This message was not sent.',
];
/** The short note shown under the message box while a pupil types. */
const WORD_FILTER_TIP=[
 'word'=>'Please use kind words. Change this word to send your message.',
 'link'=>'Links cannot be sent. Please take the link out.',
 'phone'=>'Phone numbers cannot be sent. Keep your number safe.',
 'contact'=>'Please do not share social media accounts here.',
];
/** Stops a pupil message that breaks the rules: logs it and shows a kind note on the same message page. Teachers and admins are not filtered. */
/* v225 Three warnings: each bad word sent is a warning (Claude the Protector pops up). On the 3rd warning the pupil loses
   WF_PENALTY_XP and cannot send messages for WF_LOCK_MIN minutes; then the warnings start again. Links and phone numbers are only blocked. */
const WF_STRIKES=3;const WF_PENALTY_XP=10;const WF_LOCK_MIN=5;
function wf_get(string $k):string{try{return (string)(val('SELECT setting_value FROM settings WHERE setting_key=?',[$k])??'');}catch(Throwable $e){return '';}}
function wf_set(string $k,string $v):void{try{q('INSERT INTO settings(setting_key,setting_value) VALUES(?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)',[$k,$v]);}catch(Throwable $e){}}
/** Seconds left before this pupil can send messages again (0 = can send). */
function wf_lock_left(int $pid):int{$t=(int)wf_get('wf_lock_'.$pid);return max(0,$t-time());}
/** Counts a warning; on the third one takes the XP and starts the 5-minute pause. Returns what the popup shows. */
function wf_strike(int $pid):array{
 $n=(int)wf_get('wf_strikes_'.$pid)+1;
 if($n<WF_STRIKES){wf_set('wf_strikes_'.$pid,(string)$n);return ['n'=>$n,'of'=>WF_STRIKES,'xp'=>0,'lock'=>0];}
 $took=0;
 try{$have=max(0,(int)val('SELECT total FROM pupil_xp WHERE pupil_id=?',[$pid]));$took=min(WF_PENALTY_XP,$have);if($took)q('UPDATE pupil_xp SET total=total-? WHERE pupil_id=?',[$took,$pid]);}catch(Throwable $e){}
 wf_set('wf_strikes_'.$pid,'0');wf_set('wf_lock_'.$pid,(string)(time()+WF_LOCK_MIN*60));
 try{audit('message_lock','3 warnings · -'.$took.' XP · '.WF_LOCK_MIN.' minutes');}catch(Throwable $e){}
 if(function_exists('notify'))try{notify($pid,'note','Chat paused for '.WF_LOCK_MIN.' minutes','You got 3 warnings for unkind words, so '.$took.' XP was taken. You can chat again after '.WF_LOCK_MIN.' minutes. Please use kind words.','?page=messages');}catch(Throwable $e){}
 return ['n'=>WF_STRIKES,'of'=>WF_STRIKES,'xp'=>$took,'lock'=>WF_LOCK_MIN*60];
}
function wf_lock_msg(int $left):string{$m=intdiv($left+59,60);return 'You cannot chat right now. Please wait '.($m<=1?'1 more minute':$m.' more minutes').', then use kind words.';}
function word_filter_check(array $u,string $text,string $where):void{
 if(($u['role']??'')!=='pupil')return;
 $json=!empty($_POST['ajax'])||str_contains($_SERVER['HTTP_ACCEPT']??'','application/json');
 $pid=(int)$u['id'];$left=wf_lock_left($pid);
 if($left>0){$msg=wf_lock_msg($left);
  if($json){http_response_code(429);header('Content-Type: application/json');echo json_encode(['ok'=>false,'error'=>$msg,'why'=>'lock','lock'=>$left]);exit;}
  $_SESSION['wf_draft']=mb_substr($text,0,2000);flash($msg);go('?page=messages');}
 $why=word_filter_problem($text);if($why===null)return;
 try{audit('message_blocked',$where.' · '.$why.' · '.mb_substr($text,0,120));}catch(Throwable $e){}
 $msg=WORD_FILTER_MSG[$why];$warn=$why==='word'?wf_strike($pid):null;
 if($warn&&$warn['lock'])$msg='That was your 3rd warning. '.($warn['xp']?$warn['xp'].' XP was taken, and y':'Y').'ou cannot chat for '.WF_LOCK_MIN.' minutes.';
 elseif($warn)$msg='This message was not sent. After '.WF_STRIKES.' warnings, XP is taken and chat is paused for '.WF_LOCK_MIN.' minutes.';
 if($json){http_response_code(400);header('Content-Type: application/json');echo json_encode(['ok'=>false,'error'=>$msg,'why'=>$why,'warn'=>$warn]);exit;}
 /* without JavaScript: back to the same message page, with the note and the typed text kept */
 $_SESSION['wf_draft']=mb_substr($text,0,2000);flash($msg);
 $ref=(string)($_SERVER['HTTP_REFERER']??'');$qs=(string)(parse_url($ref,PHP_URL_QUERY)??'');
 go($qs!==''&&str_contains($qs,'page=messages')?'?'.$qs.'#msg-end':'?page=messages');
}
/** The typed text of a blocked message, given back once to the message box. */
function word_filter_draft():string{$d=(string)($_SESSION['wf_draft']??'');unset($_SESSION['wf_draft']);return $d;}
/** Live check while typing (JSON). Pupils get the reason; the admin's "Try a message" also gets the word. */
function word_filter_live(array $u):never{
 header('Content-Type: application/json');header('Cache-Control: no-store');
 $t=mb_substr((string)($_POST['text']??''),0,2000);$w=null;$why=word_filter_problem($t,$w);
 $out=['ok'=>$why===null,'why'=>$why,'tip'=>$why?WORD_FILTER_TIP[$why]:''];if(($u['role']??'')==='pupil'){$out['lock']=wf_lock_left((int)$u['id']);$out['strikes']=(int)wf_get('wf_strikes_'.(int)$u['id']);}
 if(($u['role']??'')==='admin')$out['word']=$w;
 echo json_encode($out);exit;
}

/* ---------- Settings › Security › Message safety (Division Admin) ---------- */
function word_filter_can(array $u):bool{return ($u['role']??'')==='admin'&&empty($u['view_only'])&&in_array((string)($u['active_role']??''),['','central_admin'],true);}
function word_filter_settings(array $u):string{
 if(($u['role']??'')!=='admin')return '';$can=word_filter_can($u);
 $raw=fn($k)=>(string)(val('SELECT setting_value FROM settings WHERE setting_key=?',[$k])?:'');
 $list=fn($k)=>array_values(array_filter(array_map('trim',preg_split('/[\r\n,]+/',$raw($k))),'strlen'));
 $h='<section class="card wf-card" id="message-safety"><div class="ws-hd"><h2>'.icon('shield').' Message safety</h2><small class="muted">Pupils’ chat messages and replies</small></div>';
 $h.='<p class="muted wf-intro">Pupils’ messages are checked while they type. A message with a bad word (English, Filipino or Bisaya, also written as y4wa or y a w a), a link, a phone number or a social media account is not sent. The pupil stays on the message page and sees a kind note.</p>';
 $h.='<div class="wf-stats"><span class="wf-stat"><b>'.count(WORD_FILTER_BAD).'</b>built-in words</span><span class="wf-stat"><b data-wf-n="add">'.count($list('wf_add')).'</b>added by you</span><span class="wf-stat"><b data-wf-n="allow">'.count($list('wf_allow')).'</b>allowed</span></div>';
 if($can){
  $chips=function(string $k,string $title,string $hint,string $ph)use($list,$raw):string{
   $c='';foreach($list($k) as $w)$c.='<span class="wf-chip">'.e($w).'<button type="button" aria-label="Remove '.e($w).'" data-wf-x>'.icon('close').'</button></span>';
   return '<div class="wf-box" data-wf-list="'.$k.'"><h3>'.$title.'</h3><p class="muted">'.$hint.'</p><div class="wf-chips" data-wf-chips>'.$c.'<span class="wf-none muted"'.($c?' hidden':'').'>None yet</span></div>'
    .'<div class="wf-add"><input type="text" maxlength="60" placeholder="'.$ph.'" aria-label="'.$title.'" data-wf-in><button type="button" class="btn" data-wf-plus>Add</button></div>'
    .'<textarea name="'.$k.'" hidden data-wf-raw>'.e($raw($k)).'</textarea></div>';};
  $h.='<form method="post" class="wf-form" data-wf-form>'.csrf_field().'<input type="hidden" name="action" value="wf_save"><div class="wf-grid">'
   .$chips('wf_add','Words to block','New words pupils use, in any language. Press Enter after each one.','Type a word, then Enter')
   .$chips('wf_allow','Words to allow','A word blocked by mistake, for example atay in a lesson about the body.','Type a word, then Enter')
   .'</div><div class="wf-save"><span class="muted" data-wf-dirty hidden>You have changes that are not saved yet.</span><button class="btn primary">'.icon('check').'Save the word lists</button></div></form>';
  $h.='<div class="wf-try"><h3>Try a message</h3><div class="wf-add"><input type="text" maxlength="300" placeholder="Type a message to see if a pupil could send it" aria-label="Try a message" data-wf-try></div><p class="wf-res" data-wf-res aria-live="polite"></p></div>';
 }else $h.='<p class="muted">Only the Division Admin changes the word lists.</p>';
 try{$log=rows("SELECT l.details,l.created_at,u.name FROM audit_log l LEFT JOIN users u ON u.id=l.actor_id WHERE l.action='message_blocked' ORDER BY l.id DESC LIMIT 8");}catch(Throwable $e){$log=[];}
 if($log&&$can){$why=['word'=>'Bad word','link'=>'Link','phone'=>'Phone number','contact'=>'Social media'];$where=['chat'=>'Chat','reply'=>'Reply'];
  $h.='<h3 class="wf-h">Last blocked messages</h3><div class="wf-tbl"><table><thead><tr><th>Pupil</th><th>When</th><th>Reason</th><th>Message</th></tr></thead><tbody>';
  foreach($log as $r){$p=explode(' · ',(string)$r['details'],3);
   $h.='<tr><td><b>'.e($r['name']?:'Pupil').'</b><small>'.e($where[$p[0]]??$p[0]).'</small></td><td>'.e(date('M j, g:i A',strtotime((string)$r['created_at']))).'</td><td><span class="wf-tag wf-'.e($p[1]??'').'">'.e($why[$p[1]??'']??($p[1]??'')).'</span></td><td class="wf-msg">'.e($p[2]??'').'</td></tr>';}
  $h.='</tbody></table></div>';}
 return $h.'</section>';
}
function word_filter_action(string $action):never{
 $u=require_role('admin');if(!empty($_SESSION['pin_pending']))fail('Verify your admin PIN first.',403);if(!word_filter_can($u))fail('Only the Division Admin changes the word lists.',403);
 if($action==='wf_save'){
  foreach(['wf_add'=>5000,'wf_allow'=>2000] as $k=>$max){$v=implode("\n",array_values(array_unique(array_filter(array_map(fn($w)=>mb_substr(trim($w),0,60),preg_split('/[\r\n,]+/',(string)($_POST[$k]??''))),'strlen'))));
   q('INSERT INTO settings(setting_key,setting_value) VALUES(?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)',[$k,mb_substr($v,0,$max)]);}
  audit('word_filter_save','Message safety word lists saved');flash('Saved. Pupils’ next messages are checked with these lists.');go('?page=settings&tab=security#message-safety');}
 if($action==='wf_try'){$t=trim((string)($_POST['text']??''));$w=null;$why=word_filter_problem($t,$w);
  flash($why===null?'This message would be sent.':'This message would be blocked: '.['word'=>'the word “'.$w.'”','link'=>'it has a link','phone'=>'it has a phone number','contact'=>'it shares a social media account'][$why].'.');go('?page=settings&tab=security#message-safety');}
 fail('Unknown action.');
}
