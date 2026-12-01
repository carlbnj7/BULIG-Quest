<?php
/* v222 New levels that look and work like Levels 2A to 7 (panel revision, Mr. Partos: a dynamic system).
   - Card activities: an activity the Administrator adds can hold its own cards (content_edits.cards = {"own":{...}}) and
     its own answer key (content_edits.answer_key). Pupils then get the same card screens, stars, Victory, Word Coach,
     answer checking and teacher results as Levels 2A to 7 (l2a_set → ce_own_set, views.php → l2a_activity_page).
   - Copy an activity: any activity of any level can be copied, cards, pictures and right answers included, into a lesson
     of Level 1 or of a new level, then changed there.
   - Level packages: a whole level is one ZIP file (level.json + pictures). "Download as a level package" makes one from
     any level (also a ready-made example); "Import a level package" turns one into a new hidden level.
   Needs 051_content_edits.sql and 047_studio_levels.sql (already on the live site). No new SQL. */

const CE_OWN_KINDS=['look'=>'Look and listen','read'=>'Read it aloud (Max listens)','chip'=>'Tap a choice','write'=>'Write the answer','tiles'=>'Type a word with letter keys','say'=>'Say it aloud (Word Coach)'];
const CE_PKG_FORMAT='bulig-level-1';

/** The Administrator's own cards of an added activity, as saved (or null). */
function ce_own_raw(int $aid):?array{$o=ce_edit($aid)['cards']['own']??null;return is_array($o)&&!empty($o['cards'])?$o:null;}
/** The card set pupils see for an activity with its own cards: same shape as the module card sets of Levels 2A to 7. */
function ce_own_set(array $a):?array{$o=ce_own_raw((int)($a['id']??0));return $o?ce_own_build($a,$o):null;}
/** Own cards as saved (or as typed, for the live preview) made into the card set pupils see. */
function ce_own_build(array $a,array $o):?array{
 $cards=[];
 foreach(array_values($o['cards']) as $i=>$c){if(!is_array($c))continue;
  $c+=['title'=>(string)($i+1),'text'=>'','images'=>[],'choices'=>[],'ui'=>[]];
  $c['images']=array_values(array_filter((array)$c['images'],fn($im)=>is_array($im)&&!empty($im['src'])));
  foreach($c['images'] as &$im)$im+=['alt'=>'Picture','label'=>'','say'=>''];unset($im);
  $c['choices']=array_values(array_map('strval',(array)$c['choices']));
  if(empty($c['ui']['answer']))$c['ui']['answer']=['look'];
  $k=ce_own_kind($c);
  if($k==='read'){$c['title']='Read';if(empty($c['ui']['wct']))$c['ui']['wct']=(string)$c['text'];}
  if(!isset($c['speak'])||$c['speak']==='')$c['speak']=trim($c['text'].($c['choices']&&$k==='chip'?' '.implode(' ',$c['choices']):''));
  if(!isset($c['narration'])||$c['narration']==='')$c['narration']=$c['speak'];
  $cards[]=$c;}
 if(!$cards)return null;
 $t=trim((string)($o['heading']??''))?:(string)$a['title'];
 return ['title'=>$t,'module_title'=>$t,'instruction'=>(string)($o['instruction']??$a['instructions']??''),'cards'=>$cards];
}
/** The one way a simple own card is answered (cards copied from a module may have more). */
function ce_own_kind(array $c):string{$k=$c['ui']['answer']??['look'];return count(array_unique($k))===1&&isset(CE_OWN_KINDS[$k[0]])?$k[0]:'other';}
/** True for an activity shown as cards: Levels 2A to 7, or any activity with its own cards. */
function ce_card_activity(array $a):bool{
 if(!isset($a['lesson_id']))return false;
 return in_array(lesson_level((int)$a['lesson_id']),[2,3,4,9,6,7,8],true)||ce_own_raw((int)($a['id']??0))!==null;
}
/** Lessons that take new activities: Level 1 and the new levels (Level 8 and later). */
function ce_target_lessons():array{
 $out=[];foreach(rows('SELECT l.id,l.position,l.title,l.subtitle,m.level_id,m.grade_level FROM lessons l JOIN modules m ON m.id=l.module_id ORDER BY m.level_id,m.grade_level,l.position') as $l)
  if(function_exists('studio_lessons_allowed')&&studio_lessons_allowed((int)$l['level_id']))$out[]=$l;
 return $out;
}
/** A new activity at the end of a part of a lesson, with its own cards and answer key. */
function ce_make_card_activity(int $lid,string $phase,string $title,string $instruction,array $own,array $keys,int $xp,int $uid,int $published=1):int{
 $pos=(int)val('SELECT COALESCE(MAX(position),0)+1 FROM activities WHERE lesson_id=? AND phase=?',[$lid,$phase]);
 $as=$phase==='learn'?null:val('SELECT assessment_id FROM activities WHERE lesson_id=? AND phase=? AND assessment_id IS NOT NULL LIMIT 1',[$lid,$phase]);
 $first=(string)($own['cards'][0]['text']??$title);
 q('INSERT INTO activities(lesson_id,assessment_id,phase,position,title,type,instructions,prompt,image_path,image_paths,narration,expected_text,xp_reward,published,revision,response_mode,source_page,source_excerpt) VALUES(?,?,?,?,?,?,?,?,NULL,?,?,NULL,?,?,1,?,0,?)',
  [$lid,$as?:null,$phase,$pos,mb_substr($title,0,255),'open',$instruction,$first,'[]',$first,max(0,min(100,$xp)),$published,'answer','Made in BULIG Quest by the Administrator ('.date('M j, Y').').']);
 $aid=(int)db()->lastInsertId();
 q('INSERT INTO content_edits(activity_id,cards,answer_key,added,updated_by) VALUES(?,?,?,1,?)',[$aid,json_encode(['own'=>$own],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),$keys?json_encode($keys,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES):null,$uid]);
 ce_all(true);return $aid;
}
/** An activity of any level as own cards: the card set and right answers pupils get now. */
function ce_as_own(array $a):?array{
 $set=function_exists('l2a_set')?l2a_set($a):null;if(!$set||empty($set['cards']))return null;
 $keys=activity_key($a)??[];$k2=[];foreach($keys as $n=>$k)$k2[(string)$n]=$k;
 return [['heading'=>(string)($set['module_title']??$set['title']??$a['title']),'instruction'=>(string)($set['instruction']??''),'cards'=>array_values($set['cards'])],$k2];
}

/* ---------- the card editor for own cards ---------- */
function ce_own_fields(array $a,array $o,array $keys):void{
 foreach(array_values($o['cards']) as $i=>$c){$n=$i+1;$kind=ce_own_kind($c);$k=$keys[(string)$n]??$keys[$n]??null;
  echo '<section class="card rs-card ce-card ce-own" id="card-'.$n.'" data-ce-n="'.$n.'"><div class="ws-hd"><h2>Card '.$n.'</h2><span class="ce-card-tools"><label class="ce-check ce-del"><input type="checkbox" name="del'.$n.'" value="1">Remove this card</label></span></div>';
  if($kind==='other')echo '<p class="ce-note">'.icon('info').'This card came from a module ('.e(ce_kind_label($c)).'). Its words, choices and pictures can be changed; its answer layout stays as in the module.</p><input type="hidden" name="kind'.$n.'" value="other">';
  else{echo '<p class="ce-lab">How the pupil answers</p><div class="ce-kinds" role="radiogroup">';foreach(CE_OWN_KINDS as $kk=>$lab)echo '<label class="ce-kind'.($kk===$kind?' on':'').'"><input type="radio" name="kind'.$n.'" value="'.$kk.'"'.($kk===$kind?' checked':'').'>'.e($lab).'</label>';echo '</div>';}
  $text=(string)($c['text']??'');
  echo '<label>Words on the card<textarea name="t'.$n.'" rows="'.max(2,min(12,substr_count($text,"\n")+2)).'">'.e($text).'</textarea></label>';
  echo '<label>What BULIG reads aloud (leave empty to read the words on the card)<textarea name="s'.$n.'" rows="2">'.e((string)($c['speak']??'')).'</textarea></label>';
  $choices=array_values(array_map('strval',$c['choices']??[]));
  echo '<div class="ce-only" data-ce-card-for="chip other"'.($kind==='chip'||($kind==='other'&&$choices)?'':' hidden').'><label>Choices (one per line)<textarea name="ch'.$n.'" rows="'.max(3,count($choices)+1).'">'.e(implode("\n",$choices)).'</textarea></label></div>';
  /* pictures */
  echo '<div class="ce-pics">';foreach(array_values($c['images']??[]) as $j=>$im)echo '<figure class="ce-pic">'.ce_img((string)$im['src'],(string)($im['alt']??'Picture')).'<figcaption><label class="ce-file">Replace<input type="file" name="ci_'.$n.'_'.$j.'" accept="image/png,image/jpeg,image/webp"></label><label class="ce-check"><input type="checkbox" name="rm'.$n.'[]" value="'.$j.'">Remove</label></figcaption></figure>';
  echo '<figure class="ce-pic add"><span class="ce-noimg">'.icon('image').'New</span><figcaption><label class="ce-file">Add a picture<input type="file" name="ca_'.$n.'" accept="image/png,image/jpeg,image/webp"></label></figcaption></figure></div>';
  /* right answer */
  $t=$k['t']??'';
  echo '<div class="ce-key"><p class="ce-lab">'.icon('check').'Right answer</p>';
  if($kind==='other'&&$t&&!in_array($t,['choice','card'],true)){echo '<input type="hidden" name="kt'.$n.'" value="keep"><p class="ce-want">BULIG accepts: '.e(key_want($k)).'</p>';}
  else{
   $sel=null;if($t==='choice'){$ok=array_map('key_norm',array_merge([(string)$k['a']],array_map('strval',$k['alt']??[])));foreach($choices as $j=>$ch)if(in_array(key_norm($ch),$ok,true)){$sel=$j;break;}}
   echo '<div data-ce-card-for="chip"'.($kind==='chip'||($kind==='other'&&$choices)?'':' hidden').'><label>The right choice<select name="ka'.$n.'"><option value="">Any answer counts</option>';foreach($choices as $j=>$ch)echo '<option value="'.$j.'"'.($sel===$j?' selected':'').'>'.e($ch).'</option>';echo '</select></label><p class="muted">New choices? Save once, then pick the right one.</p></div>';
   $vals=$t==='card'&&ce_key_eq_only($k)?array_values(array_unique(array_map(fn($alt)=>(string)$alt[0]['v'],$k['alts']))):[];
   echo '<div data-ce-card-for="write tiles say"'.(in_array($kind,['write','tiles','say'],true)?'':' hidden').'><label>Right answers, one per line (empty: any answer counts)<textarea name="kc'.$n.'" rows="2">'.e(implode("\n",$vals)).'</textarea></label>'.($t==='card'&&!ce_key_eq_only($k)?'<p class="ce-want">Now: '.e(key_want($k)).' (type new answers to replace it)</p>':'').'</div>';
   echo '<p class="muted" data-ce-card-for="look read"'.(in_array($kind,['look','read'],true)?'':' hidden').'>Nothing to check: the pupil looks, listens'.($kind==='read'?' and reads it aloud to Max':'').'.</p>';
   echo '<input type="hidden" name="kt'.$n.'" value="own">';}
  echo '</div></section>';}
 echo '<div class="ce-addcard"><label class="ce-check"><input type="checkbox" name="addcard" value="1">'.icon('edit').'Add a new card at the end when I save</label></div>';
}
/** Saves the own cards and the answer key from the card editor. */
function ce_own_save(array $a,array $o,array $keys):array{
 $new=[];$nk=[];$m=0;
 foreach(array_values($o['cards']) as $i=>$c){$n=$i+1;if(!empty($_POST['del'.$n]))continue;$m++;
  $kind=(string)($_POST['kind'.$n]??ce_own_kind($c));
  if($kind!=='other'&&isset(CE_OWN_KINDS[$kind])){$c['ui']=['answer'=>[$kind]]+($kind==='read'?['wct'=>'']:[]);if($kind==='tiles')$c['ui']['tiles']=str_split('abcdefghijklmnopqrstuvwxyz');}
  $c['text']=ce_text($_POST['t'.$n]??$c['text']??'');if($kind==='read')$c['ui']['wct']=$c['text'];
  $sp=ce_text($_POST['s'.$n]??'');$c['speak']=$sp;$c['narration']=$sp;
  if(isset($_POST['ch'.$n])&&($kind==='chip'||$kind==='other'))$c['choices']=ce_lines($_POST['ch'.$n]);
  if($kind!=='chip'&&$kind!=='other')$c['choices']=[];
  $c['images']=ce_pics_after(array_values($c['images']??[]),'ci_'.$n.'_','rm'.$n,'ca_'.$n,true);
  unset($c['speak_auto']);
  $k=$keys[(string)$n]??$keys[$n]??null;$kt=(string)($_POST['kt'.$n]??'own');
  if($kt==='keep'&&$k)$nk[(string)$m]=$k;
  elseif($kind==='chip'||($kind==='other'&&$c['choices'])){$v=(string)($_POST['ka'.$n]??'');
   if($v!==''&&isset($c['choices'][(int)$v]))$nk[(string)$m]=['t'=>'choice','a'=>$c['choices'][(int)$v]];
   elseif($v===''&&($k['t']??'')==='choice'&&!isset($_POST['ka'.$n]))$nk[(string)$m]=$k;}
  elseif(in_array($kind,['write','tiles','say'],true)){$lines=ce_lines($_POST['kc'.$n]??'');if($lines)$nk[(string)$m]=ce_key_card($lines);elseif($k&&($k['t']??'')==='card'&&!ce_key_eq_only($k))$nk[(string)$m]=$k;}
  elseif($kind==='other'&&$k)$nk[(string)$m]=$k;
  $new[]=$c;}
 if(!empty($_POST['addcard'])){$new[]=['title'=>(string)(count($new)+1),'text'=>'','images'=>[],'choices'=>[],'ui'=>['answer'=>['look']]];}
 if(!$new)fail('An activity needs at least one card. Hide the activity instead of removing every card.');
 foreach($new as $i=>&$c)if(($c['title']??'')!=='Read')$c['title']=(string)($i+1);unset($c);
 $o['cards']=$new;$o['instruction']=ce_text($_POST['instruction']??$o['instruction']??'');
 if(isset($_POST['module_title'])&&trim((string)$_POST['module_title'])!=='')$o['heading']=trim((string)$_POST['module_title']);
 return [$o,$nk];
}

/* ---------- level packages ---------- */
/** One picture in a package (the same file goes in once): its path inside the ZIP, or null. */
function ce_pkg_add(array &$pics,string $src):?string{$f=resolved_image_path($src);if(!$f)return null;$have=array_search($f,$pics,true);if($have!==false)return 'pictures/'.$have;
 $name='p'.(count($pics)+1).'.'.strtolower(pathinfo($f,PATHINFO_EXTENSION));$pics[$name]=$f;return 'pictures/'.$name;}
/** Every picture of a card set or activity, for a package. */
function ce_pkg_pics(array $own,array &$pics):array{
 /* any picture path anywhere in a card (images, choice pictures, picture answers) goes into the ZIP */
 $walk=function(&$v)use(&$walk,&$pics){if(is_array($v)){foreach($v as &$x)$walk($x);unset($x);return;}
  if(is_string($v)&&preg_match('~^assets/[A-Za-z0-9_./\-]+\.(png|jpe?g|webp)$~i',$v)&&($x=ce_pkg_add($pics,$v)))$v=$x;};
 $walk($own['cards']);return $own;
}
/** A level (or one grade of it) as a package: level.json and its pictures, in a ZIP. */
function content_export(array $u):never{
 if(!ce_can($u))fail('Only the Division Admin and the System Developer download level packages.',403);
 $lv=(int)($_GET['level']??0);$g=isset($_GET['grade'])?(int)$_GET['grade']:null;$tpl=!empty($_GET['template']);
 $root=__DIR__.'/../public/';$pics=[];
 if($tpl)$pkg=ce_pkg_template();
 else{
  $lev=one('SELECT * FROM bulig_levels WHERE id=?',[$lv]);if(!$lev)fail('Level not found.',404);
  $sl=function_exists('studio_level')?studio_level($lv):null;
  $mods=rows('SELECT * FROM modules WHERE level_id=?'.($g?' AND grade_level=?':'').' ORDER BY grade_level,id',$g?[$lv,$g]:[$lv]);
  $grades=array_values(array_filter(array_map(fn($m)=>$m['grade_level']===null?null:(int)$m['grade_level'],$mods)));
  $pkg=['format'=>CE_PKG_FORMAT,'name'=>$sl['name']??preg_replace('~\s*[–-]\s*Level\s+\w+$~u','',(string)$lev['title']),'short_name'=>$sl['short_name']??level_label($lv),'from'=>level_label($lv).($g?' · Grade '.$g:''),'modules'=>$grades?'grades':'one','grades'=>$grades,'lessons'=>[]];
  foreach($mods as $m)foreach(rows('SELECT * FROM lessons WHERE module_id=? ORDER BY position,id',[(int)$m['id']]) as $l){
   $L=['grade'=>$m['grade_level']===null?null:(int)$m['grade_level'],'title'=>$l['title'],'subtitle'=>$l['subtitle'],'objectives'=>$l['objectives'],'published'=>(int)$l['published'],'activities'=>[]];
   foreach(rows("SELECT * FROM activities WHERE lesson_id=? ORDER BY FIELD(phase,'pre','learn','post'),position,id",[(int)$l['id']]) as $a){
    $A=['phase'=>$a['phase'],'title'=>$a['title'],'xp'=>(int)$a['xp_reward'],'published'=>(int)$a['published']];
    if(($own=ce_as_own($a))){[$o,$k]=$own;$A['instruction']=$o['instruction'];$A['heading']=$o['heading'];$A['cards']=ce_pkg_pics($o,$pics)['cards'];$A['keys']=$k;}
    else{$q=one('SELECT * FROM questions WHERE activity_id=?',[(int)$a['id']]);
     $A+=['type'=>$a['type'],'mode'=>$a['response_mode'],'instruction'=>$a['instructions'],'prompt'=>$a['prompt'],'expected_text'=>$a['expected_text']];
     if($q)$A['question']=['content'=>$q['content'],'grading'=>$q['grading'],'answers'=>array_map(fn($r)=>['content'=>$r['content'],'correct'=>(int)$r['correct']],rows('SELECT content,correct FROM answers WHERE question_id=? ORDER BY id',[(int)$q['id']]))];
     $im=[];foreach(activity_images($a) as $src){if($x=ce_pkg_add($pics,(string)$src))$im[]=$x;}
     $A['pictures']=$im;}
    $L['activities'][]=$A;}
   $pkg['lessons'][]=$L;}
 }
 $tmp=tempnam(sys_get_temp_dir(),'blp');$z=new ZipArchive();$z->open($tmp,ZipArchive::OVERWRITE);
 $z->addFromString('level.json',json_encode($pkg,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES));
 $z->addFromString('README.txt',ce_pkg_readme());
 foreach($pics as $name=>$rel){$f=$root.$rel;if(is_file($f))$z->addFile($f,'pictures/'.$name);}
 $z->close();audit('content_export',$tpl?'Level package template':'Level package of '.level_label($lv).($g?' Grade '.$g:''));
 $fn=$tpl?'BULIG-level-package-template.zip':'BULIG-'.preg_replace('~[^A-Za-z0-9]+~','-',level_label($lv).($g?' Grade '.$g:'')).'-package.zip';
 header('Content-Type: application/zip');header('Content-Disposition: attachment; filename="'.$fn.'"');header('Content-Length: '.filesize($tmp));header('Cache-Control: no-store');readfile($tmp);@unlink($tmp);exit;
}
function ce_pkg_readme():string{return "BULIG Quest level package\r\n\r\nThis ZIP holds one reading level for BULIG Quest: level.json and the pictures folder.\r\nImport it in BULIG Quest: Content > Modules and Activities > Import a level package.\r\nThe new level is hidden until the Administrator checks it with Test as Pupil and publishes it.\r\n\r\nlevel.json\r\n- name, short_name: the level's name\r\n- modules: \"one\" (one module for every grade) or \"grades\" (one module per grade) with grades: [1,2,...]\r\n- lessons: each with grade (or null), title, subtitle, objectives, and activities\r\n- an activity: phase (pre, learn, post), title, xp, instruction, heading, and cards\r\n- a card: text, images [{\"src\":\"pictures/p1.webp\",\"alt\":\"...\"}], choices [...], ui {\"answer\":[\"chip\"]}\r\n  answer kinds: look (look and listen), read (read aloud to Max), chip (tap a choice), write (write the answer),\r\n  tiles (type a word with letter keys), say (say it aloud, Word Coach)\r\n- keys: the right answers by card number, for example {\"2\":{\"t\":\"choice\",\"a\":\"a. Stop\"}}\r\n  or {\"3\":{\"t\":\"card\",\"alts\":[[{\"k\":\"eq\",\"v\":\"stop\"}]],\"w\":\"stop\"}}\r\n\r\nTip: download any existing level as a package to see a full example.\r\nPictures: PNG, JPEG or WebP, each under 4 MB.\r\n";}
function ce_pkg_template():array{
 return ['format'=>CE_PKG_FORMAT,'name'=>'Reading for Information','short_name'=>'Information','modules'=>'one','grades'=>[],'lessons'=>[
  ['grade'=>null,'title'=>'Lesson 1','subtitle'=>'Reading signs in school','objectives'=>"Read common signs.\nTell what a sign asks us to do.",'published'=>1,'activities'=>[
   ['phase'=>'learn','title'=>'What does the sign say?','xp'=>10,'published'=>1,'heading'=>'Reading signs','instruction'=>'Read each card. Answer the question on each card.',
    'cards'=>[['text'=>'Signs tell us what to do. A red sign with the word STOP tells cars and people to stop.','images'=>[],'choices'=>[],'ui'=>['answer'=>['read']]],
     ['text'=>'What does a red sign that says STOP tell us to do?','images'=>[],'choices'=>['a. Stop','b. Go','c. Run'],'ui'=>['answer'=>['chip']]],
     ['text'=>'Type the word on the red sign.','images'=>[],'choices'=>[],'ui'=>['answer'=>['tiles']]],
     ['text'=>'Say: Stop, look, and listen.','images'=>[],'choices'=>[],'ui'=>['answer'=>['say']]]],
    'keys'=>['2'=>['t'=>'choice','a'=>'a. Stop'],'3'=>['t'=>'card','alts'=>[[['k'=>'eq','v'=>'stop']]],'w'=>'stop']]]]]]];
}
/** Import: a package becomes a new hidden level (Level 8 and later) with lessons and card activities. */
function ce_import(array $u):never{
 if(!function_exists('studio_levels_ready')||!studio_levels_ready())fail('Import database/migrations/047_studio_levels.sql first.');
 if(empty($_FILES['package'])||($_FILES['package']['error']??UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_OK)fail(($_FILES['package']['error']??0)===UPLOAD_ERR_INI_SIZE?'The package is bigger than the server allows. Ask Hostinger to raise upload_max_filesize, or split it by grade.':'Choose the level package (.zip) first.');
 $z=new ZipArchive();if($z->open($_FILES['package']['tmp_name'])!==true)fail('This file is not a ZIP level package.');
 $json=$z->getFromName('level.json');$p=$json?json_decode($json,true):null;
 if(!is_array($p)||($p['format']??'')!==CE_PKG_FORMAT||empty($p['lessons'])||!is_array($p['lessons']))fail('level.json is missing or not a BULIG Quest level package. Download the template to see the format.');
 $name=trim(mb_substr((string)($_POST['name']??'')?:(string)($p['name']??''),0,150));if(mb_strlen($name)<3)fail('The package needs a level name.');
 $short=trim(mb_substr((string)($p['short_name']??''),0,60))?:mb_substr($name,0,60);
 $grades=($p['modules']??'one')==='grades'?array_values(array_unique(array_filter(array_map('intval',(array)($p['grades']??[])),fn($g)=>$g>=1&&$g<=10))):[];
 /* pictures: copied once each, checked as real PNG/JPEG/WebP under 4 MB */
 $dir=__DIR__.'/../public/assets/uploads';if(!is_dir($dir))mkdir($dir,0755,true);$map=[];
 $pic=function(string $rel)use($z,$dir,&$map):?string{
  $rel=ltrim(str_replace('\\','/',$rel),'/');if(isset($map[$rel]))return $map[$rel];
  if(!preg_match('~^pictures/[A-Za-z0-9_.\- ]+\.(png|jpe?g|webp)$~i',$rel))return $map[$rel]=null;
  $st=$z->statName($rel);if(!$st||$st['size']>4*1024*1024)return $map[$rel]=null;
  $data=$z->getFromName($rel);if($data===false)return $map[$rel]=null;
  $info=@getimagesizefromstring($data);$ext=['image/png'=>'png','image/jpeg'=>'jpg','image/webp'=>'webp'][$info['mime']??'']??null;if(!$ext)return $map[$rel]=null;
  $fn=bin2hex(random_bytes(16)).'.'.$ext;file_put_contents($dir.'/'.$fn,$data);return $map[$rel]='assets/uploads/'.$fn;};
 $nA=0;$nL=0;$nP0=0;
 db()->beginTransaction();try{
  $id=max(10,(int)val('SELECT COALESCE(MAX(id),0)+1 FROM bulig_levels'));$mid=(int)val('SELECT COALESCE(MAX(id),0)+1 FROM modules');$mods=[];
  q('INSERT INTO bulig_levels(id,title,published) VALUES(?,?,0)',[$id,$name]);
  if($grades)foreach($grades as $i=>$g){q('INSERT INTO modules(id,level_id,title,grade_level) VALUES(?,?,?,?)',[$mid+$i,$id,$name.' · Grade '.$g,$g]);$mods[$g]=$mid+$i;}
  else{q('INSERT INTO modules(id,level_id,title,grade_level) VALUES(?,?,?,NULL)',[$mid,$id,$name]);$mods[0]=$mid;}
  $cover=null;if(!empty($p['cover']))$cover=$pic((string)$p['cover']);
  q("INSERT INTO studio_levels(level_id,name,short_name,cover_path,status,created_by) VALUES(?,?,?,?,'draft',?)",[$id,$name,$short,$cover,(int)$u['id']]);
  $posBy=[];
  foreach($p['lessons'] as $L){if(!is_array($L))continue;$g=$grades?(int)($L['grade']??0):0;$m=$mods[$g]??($grades?null:$mods[0]);if(!$m)continue;
   $posBy[$m]=($posBy[$m]??0)+1;
   q('INSERT INTO lessons(module_id,position,title,subtitle,objectives,teacher_guide,source_pages,image_path,published) VALUES(?,?,?,?,?,?,?,NULL,?)',[$m,$posBy[$m],mb_substr((string)($L['title']??'Lesson '.$posBy[$m]),0,255),($s=trim((string)($L['subtitle']??'')))!==''?mb_substr($s,0,255):null,(string)($L['objectives']??''),'','[]',isset($L['published'])?(int)!!$L['published']:1]);
   $lid=(int)db()->lastInsertId();$nL++;
   foreach((array)($L['activities']??[]) as $A){if(!is_array($A))continue;$ph=in_array($A['phase']??'',['pre','learn','post'],true)?$A['phase']:'learn';
    $title=mb_substr(trim((string)($A['title']??''))?:'Activity',0,255);$xp=(int)($A['xp']??10);$pub=isset($A['published'])?(int)!!$A['published']:1;
    if(!empty($A['cards'])&&is_array($A['cards'])){
     $cards=[];foreach($A['cards'] as $c){if(!is_array($c))continue;
      $walk=function(&$v)use(&$walk,$pic){if(is_array($v)){foreach($v as $k=>&$x)if($k!=='images')$walk($x);unset($x);return;}if(is_string($v)&&str_starts_with($v,'pictures/'))$v=$pic($v)??'';};foreach($c as $k=>&$x)if($k!=='images'&&$k!=='choice_images')$walk($x);unset($x);$c['images']=array_values(array_filter(array_map(function($im)use($pic){if(!is_array($im)||empty($im['src']))return null;$s=$pic((string)$im['src']);return $s?['src'=>$s,'alt'=>(string)($im['alt']??'Picture'),'label'=>(string)($im['label']??''),'say'=>(string)($im['say']??'')]:null;},(array)($c['images']??[]))));
      if(!empty($c['choice_images'])&&is_array($c['choice_images'])){$ci=[];foreach($c['choice_images'] as $Lt=>$src){$s=$pic((string)$src);if($s)$ci[$Lt]=$s;}$c['choice_images']=$ci;}
      $c['choices']=array_values(array_map('strval',(array)($c['choices']??[])));$c['text']=(string)($c['text']??'');if(empty($c['ui']['answer']))$c['ui']=['answer'=>['look']]+(array)($c['ui']??[]);
      $cards[]=$c;}
     if(!$cards)continue;$keys=[];foreach((array)($A['keys']??[]) as $n=>$k)if(is_array($k)&&isset($k['t']))$keys[(string)(int)$n]=$k;
     ce_make_card_activity($lid,$ph,$title,(string)($A['instruction']??''),['heading'=>(string)($A['heading']??$title),'instruction'=>(string)($A['instruction']??''),'cards'=>$cards],$keys,$xp,(int)$u['id'],$pub);$nA++;}
    else{/* a simple activity (Level 1 kind): question and answers */
     $type=in_array($A['type']??'',['open','sentence','reading','physical','group','drawing','choice','exact','reference'],true)?$A['type']:'open';$mode=in_array($A['mode']??'',['answer','none','perform','drawing'],true)?$A['mode']:'answer';
     $ims=array_values(array_filter(array_map(fn($r)=>$pic((string)$r),(array)($A['pictures']??[]))));$prompt=(string)($A['prompt']??$title);
     $pos=(int)val('SELECT COALESCE(MAX(position),0)+1 FROM activities WHERE lesson_id=? AND phase=?',[$lid,$ph]);
     q('INSERT INTO activities(lesson_id,assessment_id,phase,position,title,type,instructions,prompt,image_path,image_paths,narration,expected_text,xp_reward,published,revision,response_mode,source_page,source_excerpt) VALUES(?,NULL,?,?,?,?,?,?,?,?,?,?,?,?,1,?,0,?)',
      [$lid,$ph,$pos,$title,$type,(string)($A['instruction']??''),$prompt,$ims[0]??null,json_encode($ims,JSON_UNESCAPED_SLASHES),$prompt,($A['expected_text']??null)?:null,max(0,min(100,$xp)),$pub,$mode,'Imported from a BULIG Quest level package ('.date('M j, Y').').']);
     $aid=(int)db()->lastInsertId();
     if(!empty($A['question'])&&is_array($A['question'])){q('INSERT INTO questions(activity_id,content,grading) VALUES(?,?,?)',[$aid,(string)($A['question']['content']??$prompt),($A['question']['grading']??'')==='exact'?'exact':'teacher']);$qid=(int)db()->lastInsertId();
      foreach((array)($A['question']['answers']??[]) as $r)if(is_array($r))q('INSERT INTO answers(question_id,content,correct) VALUES(?,?,?)',[$qid,(string)($r['content']??''),(int)!!($r['correct']??0)]);}
     q('INSERT INTO content_edits(activity_id,added,updated_by) VALUES(?,1,?)',[$aid,(int)$u['id']]);$nA++;}
   }}
  if(!$nA)throw new RuntimeException('The package has no activities.');
  db()->commit();}catch(Throwable $e){if(db()->inTransaction())db()->rollBack();if($e instanceof RuntimeException)fail($e->getMessage());throw $e;}
 $z->close();$bad=count(array_filter($map,fn($v)=>$v===null));
 audit('content_import','Level #'.$id.' '.$name.' · '.$nL.' lessons, '.$nA.' activities from a level package');
 flash('Imported as a hidden level: '.$nL.' lesson'.($nL===1?'':'s').' and '.$nA.' activit'.($nA===1?'y':'ies').($bad?'. '.$bad.' picture'.($bad===1?' was':'s were').' skipped (not a PNG, JPEG or WebP under 4 MB)':'').'. Check it with Test as Pupil, then publish it.');
 go('?page=content&level='.$id.($grades?'&grade='.$grades[0]:'').'#ce-level');
}
/** Copy an activity of any level into a lesson of Level 1 or of a new level. */
function ce_copy(array $u):never{
 $src=one('SELECT * FROM activities WHERE id=?',[(int)($_POST['aid']??0)]);if(!$src)fail('Activity not found.',404);
 $lid=(int)($_POST['to_lesson']??0);$l=ce_lesson($lid);if(!$l||!studio_lessons_allowed((int)$l['level_id']))fail('Choose a lesson of Level 1 or of a new level.');
 $ph=in_array($_POST['phase']??'',['pre','learn','post'],true)?$_POST['phase']:'learn';
 if(($own=ce_as_own($src))){[$o,$k]=$own;$aid=ce_make_card_activity($lid,$ph,(string)$src['title'],$o['instruction'],$o,$k,(int)$src['xp_reward'],(int)$u['id']);}
 else{/* a simple activity: same fields, question and answers */
  $pos=(int)val('SELECT COALESCE(MAX(position),0)+1 FROM activities WHERE lesson_id=? AND phase=?',[$lid,$ph]);$ims=activity_images($src);
  q('INSERT INTO activities(lesson_id,assessment_id,phase,position,title,type,instructions,prompt,image_path,image_paths,narration,expected_text,xp_reward,published,revision,response_mode,source_page,source_excerpt) VALUES(?,NULL,?,?,?,?,?,?,?,?,?,?,?,1,1,?,0,?)',
   [$lid,$ph,$pos,$src['title'],$src['type'],$src['instructions'],$src['prompt'],$ims[0]??null,json_encode($ims,JSON_UNESCAPED_SLASHES),$src['narration'],$src['expected_text'],(int)$src['xp_reward'],$src['response_mode'],'Copied in BULIG Quest from activity #'.(int)$src['id'].'.']);
  $aid=(int)db()->lastInsertId();
  if($q=one('SELECT * FROM questions WHERE activity_id=?',[(int)$src['id']])){q('INSERT INTO questions(activity_id,content,grading) VALUES(?,?,?)',[$aid,$q['content'],$q['grading']]);$qid=(int)db()->lastInsertId();
   foreach(rows('SELECT content,correct FROM answers WHERE question_id=? ORDER BY id',[(int)$q['id']]) as $r)q('INSERT INTO answers(question_id,content,correct) VALUES(?,?,?)',[$qid,$r['content'],(int)$r['correct']]);}
  q('INSERT INTO content_edits(activity_id,added,updated_by) VALUES(?,1,?)',[$aid,(int)$u['id']]);}
 audit('content_copy','Activity #'.(int)$src['id'].' copied as #'.$aid.' into '.ce_lesson_name($l));
 flash('Copied. Change the words, pictures and right answers here, then save.');go('?page=content&activity='.$aid);
}
/** A blank card activity (cards like Levels 2A to 7). */
function ce_add_cards(array $u):never{
 $lid=(int)($_POST['lesson_id']??0);$l=ce_lesson($lid);if(!$l)fail('Lesson not found.',404);
 $ph=in_array($_POST['phase']??'',['pre','learn','post'],true)?$_POST['phase']:'learn';$title=mb_substr(trim((string)($_POST['title']??'')),0,255);if($title==='')fail('Type a title for the activity.');
 $n=max(1,min(20,(int)($_POST['cards']??3)));$cards=[];for($i=0;$i<$n;$i++)$cards[]=['title'=>(string)($i+1),'text'=>'','images'=>[],'choices'=>[],'ui'=>['answer'=>[$i===0?'read':'chip']]];
 $ins=ce_text($_POST['instructions']??'')?:'Read each card. Answer the question on each card.';
 $aid=ce_make_card_activity($lid,$ph,$title,$ins,['heading'=>$title,'instruction'=>$ins,'cards'=>$cards],[],(int)($_POST['xp']??10),(int)$u['id'],!empty($_POST['published'])?1:0);
 audit('content_add','Activity #'.$aid.' '.$title.' · '.$n.' cards · '.ce_lesson_name($l));
 flash('Made with '.$n.' empty card'.($n===1?'':'s').'. Fill in each card below, then save.');go('?page=content&activity='.$aid);
}
/** Card levels (2A to 7) or an activity with its own cards; safe before the content_edits SQL. */
function ce_card_activity_safe(array $a,int $lv):bool{if(in_array($lv,[2,3,4,9,6,7,8],true))return true;return function_exists('ce_ready')&&ce_ready()&&!empty($a['id'])&&ce_own_raw((int)$a['id'])!==null;}

/* ---------- live preview: the real pupil card screen beside the editor, as typed (nothing is saved) ---------- */
function ce_preview(array $u):never{
 $aid=(int)($_POST['aid']??0);$a=one('SELECT * FROM activities WHERE id=?',[$aid]);if(!$a)fail('Activity not found.',404);
 $set=ce_set($a);
 if($set){
  if(($own=ce_own_raw($aid))){unset($_POST['addcard']);$_FILES=[];[$o]=ce_own_save($a,$own,activity_key($a)??[]);$set=ce_own_build($a,$o)??$set;}
  else{
   if(isset($_POST['instruction']))$set['instruction']=ce_text($_POST['instruction']);
   if(!empty($_POST['module_title']))$set['module_title']=trim((string)$_POST['module_title']);
   foreach($set['cards'] as $i=>&$c){$n=$i+1;$m=isset($c['match'])&&is_array($c['match']);
    if(isset($_POST['t'.$n])){if($m)$c['match']['text']=ce_text($_POST['t'.$n]);else $c['text']=ce_text($_POST['t'.$n]);}
    if(!$m&&isset($_POST['s'.$n])&&ce_text($_POST['s'.$n])!==''){$c['speak']=ce_text($_POST['s'.$n]);$c['narration']=$c['speak'];}
    if(isset($_POST['ch'.$n])&&empty($c['ui']['opts'])&&($ch=ce_lines($_POST['ch'.$n]))){if($m)$c['match']['choices']=$ch;else $c['choices']=$ch;}
    $rm=array_map('intval',(array)($_POST['rm'.$n]??[]));if($rm){$k=$m?'match':null;$imgs=array_values(array_diff_key(array_values(($m?$c['match']['images']:$c['images'])??[]),array_flip($rm)));if($m)$c['match']['images']=$imgs;else $c['images']=$imgs;}
    if(in_array('read',$c['ui']['answer']??[],true))$c['ui']['wct']=$c['text'];}
   unset($c);}
 }
 $lesson=one('SELECT * FROM lessons WHERE id=?',[(int)$a['lesson_id']]);
 header('X-Frame-Options: SAMEORIGIN');
 foreach(headers_list() as $h)if(stripos($h,'Content-Security-Policy:')===0)header(str_ireplace("frame-ancestors 'none'","frame-ancestors 'self'",$h));
 if(!$set){echo '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="'.e(asset_url('content.css')).'"><p class="ce-pv-none">This activity has one screen. Open it with Test as Pupil to see it.</p>';exit;}
 $all=activities((int)$a['lesson_id'],(int)$u['id']);$me=null;foreach($all as $x)if((int)$x['id']===$aid)$me=$x;$me=($me??$a)+['status'=>null,'response'=>null,'feedback'=>null,'completion_id'=>null];
 foreach(['status','response','feedback','completion_id','score','max_score'] as $f)$me[$f]=null;
 $GLOBALS['ce_previewing']=1;ob_start();l2a_activity_page($u,$lesson,$all,$me,$set);$h=ob_get_clean();
 $add='<link rel="stylesheet" href="'.e(asset_url('content.css')).'"><script defer src="'.e(asset_url('content-preview.js')).'"></script>';
 $h=preg_replace('~</head>~i',$add.'</head>',$h,1);$h=preg_replace('~<body([^>]*)class="~i','<body$1class="ce-pv ',$h,1);
 echo $h;exit;
}
