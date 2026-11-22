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

/** Stops a pupil message that breaks the rules: logs it and shows a kind note. Teachers and admins are not filtered. */
function word_filter_check(array $u,string $text,string $where):void{
 if(($u['role']??'')!=='pupil')return;
 $why=word_filter_problem($text);if($why===null)return;
 try{audit('message_blocked',$where.' · '.$why.' · '.mb_substr($text,0,120));}catch(Throwable $e){}
 fail([
  'word'=>'Please use kind words. This message was not sent.',
  'link'=>'Links cannot be sent in BULIG messages. This message was not sent.',
  'phone'=>'Phone numbers cannot be sent in BULIG messages. Keep your number safe. This message was not sent.',
  'contact'=>'Please do not share social media accounts in BULIG messages. This message was not sent.',
 ][$why]);
}

/* ---------- Settings › Security › Message safety (Division Admin) ---------- */
function word_filter_can(array $u):bool{return ($u['role']??'')==='admin'&&empty($u['view_only'])&&in_array((string)($u['active_role']??''),['','central_admin'],true);}
function word_filter_settings(array $u):string{
 if(($u['role']??'')!=='admin')return '';$can=word_filter_can($u);
 $raw=fn($k)=>(string)(val('SELECT setting_value FROM settings WHERE setting_key=?',[$k])?:'');
 $h='<section class="card wf-card" id="message-safety"><div class="ws-hd"><h2>'.icon('shield').' Message safety</h2><small class="muted">Pupils’ chat messages and replies</small></div>';
 $h.='<p class="muted">Before a pupil’s message is sent, BULIG Quest checks it. Bad words in English, Filipino and Bisaya are blocked, also when written as y4wa, yawaaa, y a w a, giatay or pisting. Links, phone numbers and social media accounts are blocked too. The pupil sees a kind note, and the try is saved in the Activity log.</p>';
 $h.='<p class="muted">Built in: '.count(WORD_FILTER_BAD).' words and phrases. Teachers’ and administrators’ messages are not checked.</p>';
 if($can){
  $h.='<form method="post" class="stack">'.csrf_field().'<input type="hidden" name="action" value="wf_save">';
  $h.='<label>More words to block, one per line (Bisaya, Binukid or new words pupils use)<textarea name="wf_add" rows="4" maxlength="5000" placeholder="One word or phrase per line">'.e($raw('wf_add')).'</textarea></label>';
  $h.='<label>Words to allow, one per line (a word blocked by mistake, for example atay in a lesson about the body)<textarea name="wf_allow" rows="3" maxlength="2000">'.e($raw('wf_allow')).'</textarea></label>';
  $h.='<button class="btn primary">'.icon('check').'Save the word lists</button></form>';
  $h.='<form method="post" class="ws-formrow">'.csrf_field().'<input type="hidden" name="action" value="wf_try"><label>Try a message<input name="text" maxlength="300" required placeholder="Type a message to see if it would be sent"></label><button class="btn">'.icon('search').'Check</button></form>';
 }else $h.='<p class="muted">Only the Division Admin changes the word lists.</p>';
 try{$log=rows("SELECT l.details,l.created_at,u.name FROM audit_log l LEFT JOIN users u ON u.id=l.actor_id WHERE l.action='message_blocked' ORDER BY l.id DESC LIMIT 8");}catch(Throwable $e){$log=[];}
 if($log&&$can){$h.='<h3 class="wf-h">Last blocked messages</h3><ul class="wf-log">';foreach($log as $r)$h.='<li><b>'.e($r['name']?:'Pupil').'</b> <small>'.e(date('M j, g:i A',strtotime((string)$r['created_at']))).'</small><span>'.e($r['details']).'</span></li>';$h.='</ul>';}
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
