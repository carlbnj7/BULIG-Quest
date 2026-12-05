<?php
/* Panel revision (Mr. Partos): BULIG Quest is dynamic. The Administrator (Division Admin) changes the modules and
   activities inside the system, without new files: Home menu › CONTENT › Modules and activities.
   - Pick a level, a grade (Levels 4 to 7), a lesson and an activity.
   - Activity details are saved in the activities table: title, directions, text on the screen, question, words to read
     aloud (Word Coach), XP, show or hide, pictures, and the answer key of a question.
   - The cards of Levels 2A to 7 come from the module files (database/*.json). A changed card (text, read-aloud words,
     choices, pictures) and its answer key are saved in content_edits and laid over the module file each time the card is
     shown or scored (l2a_set and activity_key call ce_apply_set and ce_key_override).
   - "Reset to original" removes the changes. New activities can be added to a lesson; activities are hidden, not deleted,
     so pupils' saved answers stay.
   Needs 051_content_edits.sql. Without it the page asks for the SQL and nothing else changes. */

const CE_CARD_LEVELS=[2,3,4,9,6,7,8];
const CE_KINDS=['chip'=>'Tap one answer','chips'=>'Tap answers','say'=>'Say it aloud','tiles'=>'Type with letter keys','pick'=>'Tap a picture','picks'=>'Tap pictures','pairs'=>'Pair the pictures','num'=>'Tap a number','split'=>'Cut the word','words'=>'Tap each word','look'=>'Look and listen','draw'=>'Draw','type'=>'Type the answer','write'=>'Write the answer','build'=>'Build the word','match'=>'Match the columns','order'=>'Number in order'];
const CE_TYPES=['reading'=>'Read aloud','open'=>'Answer a question','sentence'=>'Make a sentence','physical'=>'Do the action','group'=>'Group work','drawing'=>'Draw','choice'=>'Multiple choice','exact'=>'Type the answer','reference'=>'Look and listen'];
const CE_PHASES=['pre'=>'Before we begin (pre-test)','learn'=>'Let’s practice (lesson)','post'=>'Show what you learned (post-test)'];

function ce_ready():bool{static $r;if($r===null){try{$r=(bool)one("SHOW TABLES LIKE 'content_edits'");}catch(Throwable $e){$r=false;}}return $r;}
/** The Division Admin edits content. Before the role update every administrator is the Division Admin. */
function ce_can(?array $u):bool{if(!$u||!empty($u['view_only'])||!empty($u['is_tester']))return false;if(($u['role']??'')==='studio')return true;   // v222 the System Developer too
 return ($u['role']??'')==='admin'&&in_array((string)($u['active_role']??''),['','central_admin','content_dev'],true);}
/** Every saved change, read once per page: activity id => row (cards, answer_key, original decoded). */
function ce_all(bool $fresh=false):array{
 static $m=null;if($fresh)$m=null;
 if($m===null){$m=[];if(ce_ready())foreach(rows('SELECT * FROM content_edits') as $r){foreach(['cards','answer_key','original'] as $f)$r[$f]=$r[$f]===null?null:json_decode((string)$r[$f],true);$m[(int)$r['activity_id']]=$r;}}
 return $m;
}
function ce_edit(int $aid):?array{return $aid?(ce_all()[$aid]??null):null;}
/** An activity the Administrator added (it has no module cards or module pictures). */
function ce_added(array $a):bool{return (int)(ce_edit((int)($a['id']??0))['added']??0)===1;}

/* ---------- laid over the module files ---------- */
/** A card set with the Administrator's changes. */
function ce_apply_set(array $a,?array $s):?array{
 if(!$s||!empty($GLOBALS['ce_skip']))return $s;$p=ce_edit((int)($a['id']??0))['cards']??null;if(!is_array($p))return $s;
 foreach(['instruction','module_title'] as $f)if(isset($p[$f])&&is_string($p[$f]))$s[$f]=$p[$f];
 foreach(($p['cards']??[]) as $n=>$f){$i=(int)$n-1;if(!is_array($f)||!isset($s['cards'][$i]))continue;
  $m=isset($s['cards'][$i]['match'])&&is_array($s['cards'][$i]['match']);
  if($m)$c=&$s['cards'][$i]['match'];else $c=&$s['cards'][$i];
  /* what BULIG reads aloud follows the new words and choices, unless the Administrator typed it */
  $say=[];
  if(array_key_exists('text',$f)){$old=(string)($c['text']??'');$c['text']=(string)$f['text'];if(isset($c['ui']['text']))$c['ui']['text']=$c['text'];if($old!=='')$say[$old]=$c['text'];}
  if(isset($f['choices'])&&is_array($f['choices'])){$was=array_values(array_map('strval',$c['choices']??[]));$c['choices']=array_values(array_map('strval',$f['choices']));if(isset($c['ui']['choices']))$c['ui']['choices']=$c['choices'];
   foreach($was as $j=>$w)if(mb_strlen(trim($w))>=3&&isset($c['choices'][$j])&&$c['choices'][$j]!==$w)$say[$w]=$c['choices'][$j];}   // short choices (a, /t/) are left: they hide inside other words
  if($say&&!array_key_exists('speak',$f)){$top=&$s['cards'][$i];foreach(['speak','narration'] as $k)if(isset($top[$k])&&is_string($top[$k]))$top[$k]=ce_say_swap($top[$k],$say);unset($top);}
  if(isset($f['images'])&&is_array($f['images']))$c['images']=array_values($f['images']);
  unset($c);
  if(isset($f['speak'])&&is_string($f['speak'])){$s['cards'][$i]['speak']=$f['speak'];$s['cards'][$i]['narration']=$f['speak'];}
 }
 return $s;
}
/** The answer key with the Administrator's changes (card number => key; null means any answer counts). */
function ce_key_override(array $a,array $keys):array{
 if(!empty($GLOBALS['ce_skip']))return $keys;$k=ce_edit((int)($a['id']??0))['answer_key']??null;if(!is_array($k))return $keys;
 foreach($k as $n=>$v){if($v===null)unset($keys[(int)$n]);elseif(is_array($v))$keys[(int)$n]=$v;}
 ksort($keys);return $keys;
}
/** Pictures added by the Administrator (for the offline copy of a level). */
function ce_image_srcs(int $aid):array{
 $out=[];foreach((ce_edit($aid)['cards']['cards']??[]) as $f)foreach(($f['images']??[]) as $im)if(!empty($im['src']))$out[]=(string)$im['src'];return $out;
}

/* ---------- helpers ---------- */
/** Puts the new words in place of the old ones in a read-aloud text; a text that does not hold them is kept. */
function ce_say_swap(string $t,array $map):string{
 uksort($map,fn($x,$y)=>mb_strlen($y)<=>mb_strlen($x));   // longer first: the card text before a choice inside it
 foreach($map as $old=>$new){$o=trim((string)$old);if($o==='')continue;
  $re='~(?<![\pL\pN])'.preg_quote($o,'~').'(?![\pL\pN])~u';   // whole words only: choice "a" is not changed inside "cat"
  if(preg_match($re,$t)){$t=preg_replace($re,str_replace(['\\','$'],['\\\\','\\$'],(string)$new),$t);continue;}
  $flat=fn($x)=>trim(preg_replace('~\s+~u',' ',$x));if(str_contains($flat($t),$flat($o)))$t=str_replace($flat($o),$flat((string)$new),$flat($t));}
 return $t;
}
function ce_text($s):string{return trim(str_replace(["\r\n","\r"],"\n",(string)$s));}
function ce_lines($s):array{return array_values(array_filter(array_map('trim',explode("\n",ce_text($s))),'strlen'));}
function ce_has_upload(string $f):bool{
 if(empty($_FILES[$f])||($_FILES[$f]['error']??UPLOAD_ERR_NO_FILE)===UPLOAD_ERR_NO_FILE)return false;
 if($_FILES[$f]['error']!==UPLOAD_ERR_OK)fail('A picture could not be uploaded. Use a PNG, JPEG or WebP picture smaller than 4 MB.');
 return true;
}
function ce_lesson(int $lid):?array{return one('SELECT l.*,m.level_id,m.grade_level FROM lessons l JOIN modules m ON m.id=l.module_id WHERE l.id=?',[$lid]);}
function ce_lesson_name(array $l):string{$s=lesson_display_label((int)$l['level_id'],(int)$l['position']);$t=trim((string)($l['subtitle']??''))?:trim((string)($l['title']??''));return $t!==''&&$t!==$s?$s.' · '.$t:$s;}
/** The cards pupils see (with changes), or null for an activity without cards. */
function ce_set(array $a):?array{if(function_exists('ce_own_raw')&&ce_own_raw((int)$a['id']))return ce_own_set($a);return in_array(lesson_level((int)$a['lesson_id']),CE_CARD_LEVELS,true)&&function_exists('l2a_set')?l2a_set($a):null;}
/** The module's own cards and answer key, without changes. */
function ce_base(array $a):array{$GLOBALS['ce_skip']=1;try{$s=in_array(lesson_level((int)$a['lesson_id']),CE_CARD_LEVELS,true)&&function_exists('l2a_set_base')?l2a_set_base($a):null;$k=activity_key($a)??[];}finally{unset($GLOBALS['ce_skip']);}return [$s,$k];}
function ce_kinds(array $c):array{return array_values(array_unique(array_map('strval',$c['ui']['answer']??[])));}
function ce_kind_label(array $c):string{$k=ce_kinds($c);if(isset($c['match']))$k=['match'];return $k?implode(' + ',array_map(fn($x)=>CE_KINDS[$x]??ucfirst($x),$k)):'Look and listen';}
/** Only one-word checks ("eq") can be typed as a list. */
function ce_key_eq_only(?array $k):bool{
 if(!$k||($k['t']??'')!=='card'||empty($k['alts']))return false;
 foreach($k['alts'] as $alt)if(count($alt)!==1||($alt[0]['k']??'')!=='eq'||!is_string($alt[0]['v']??null))return false;return true;
}
function ce_key_card(array $lines):?array{
 if(!$lines)return null;return ['t'=>'card','alts'=>array_map(fn($w)=>[['k'=>'eq','v'=>key_norm($w)]],$lines),'w'=>implode(' or ',$lines)];
}
/** The details kept for "Reset to original". */
function ce_snapshot(array $a):array{
 $o=[];foreach(['title','instructions','prompt','expected_text','narration','xp_reward','published','image_path','image_paths','revision'] as $f)$o[$f]=$a[$f]??null;
 $q=one('SELECT * FROM questions WHERE activity_id=?',[(int)$a['id']]);
 $o['question']=$q?['content'=>$q['content'],'grading'=>$q['grading'],'answers'=>rows('SELECT content,correct FROM answers WHERE question_id=? ORDER BY id',[(int)$q['id']])]:null;
 return $o;
}
function ce_url(array $p):string{return '?page=content'.($p?'&amp;'.http_build_query($p,'','&amp;'):'');}
function ce_levels():array{
 $o=[];foreach(rows('SELECT id,title FROM bulig_levels ORDER BY FIELD(id,1,2,3,4,9,5,6,7,8)=0,FIELD(id,1,2,3,4,9,5,6,7,8),id') as $r)$o[(int)$r['id']]=$r['title'];return $o;
}
function ce_img(string $src,string $alt):string{$r=resolved_image_path($src);return $r?'<img src="'.e($r).'" alt="'.e($alt).'" loading="lazy">':'<span class="ce-noimg">'.icon('image').'Missing</span>';}

/* ---------- page ---------- */
function content_view(array $u):void{
 echo '<link rel="stylesheet" href="'.e(asset_url('content.css')).'"><script defer src="'.e(asset_url('content.js')).'"></script>';
 if(!ce_can($u)){echo '<section class="card"><h1>Modules and activities</h1><p class="muted">Only the Division Admin and the System Developer change the modules and activities.</p></section>';return;}
 if(!ce_ready()){echo hm_head('CONTENT','Modules and activities','Change the lessons and activities pupils answer.').'<section class="card rs-card"><p class="muted">Import <b>051_content_edits.sql</b> in phpMyAdmin first. Then this page opens.</p></section>';return;}
 $aid=(int)($_GET['activity']??0);$lid=(int)($_GET['lesson']??0);
 if($aid){$a=one('SELECT * FROM activities WHERE id=?',[$aid]);if($a){ce_activity_view($a);return;}}
 if($lid&&($l=ce_lesson($lid))){ce_lesson_view($l);return;}
 ce_levels_view();
}
function ce_crumbs(array $parts):string{
 $h='<nav class="ce-crumbs" aria-label="Where you are"><a href="'.ce_url([]).'">All levels</a>';
 foreach($parts as [$t,$url])$h.='<span aria-hidden="true">›</span>'.($url?'<a href="'.$url.'">'.e($t).'</a>':'<b>'.e($t).'</b>');
 return $h.'</nav>';
}
function ce_levels_view():void{
 $levels=ce_levels();$lv=(int)($_GET['level']??0);if(!isset($levels[$lv]))$lv=0;
 $edited=[];$added=[];foreach(rows('SELECT m.level_id,c.added,COUNT(*) n FROM content_edits c JOIN activities a ON a.id=c.activity_id JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id GROUP BY m.level_id,c.added') as $r){if((int)$r['added'])$added[(int)$r['level_id']]=(int)$r['n'];else $edited[(int)$r['level_id']]=(int)$r['n'];}
 echo hm_head('CONTENT','Modules and activities','Change what pupils see and answer: the directions, the words on each card, the pictures, the choices and the right answers. Add new activities to a lesson. Changes show to pupils right away.');
 echo '<section class="card rs-card"><div class="ws-hd"><h2>'.icon('book').'1. Choose a level</h2></div><div class="ce-levels">';
 foreach($levels as $id=>$t){$n=(int)val('SELECT COUNT(*) FROM activities a JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id WHERE m.level_id=?',[$id]);
  echo '<a class="ce-level'.($id===$lv?' on':'').'" href="'.ce_url(['level'=>$id]).'#ce-lessons"'.($id===$lv?' aria-current="true"':'').'><b>'.e(level_label($id)).'</b><span>'.e(preg_replace('~\s*[–·-]\s*Level\s+\w+$~u','',(string)$t)).'</span><small>'.number_format($n).' activit'.($n===1?'y':'ies').(!empty($edited[$id])?' · '.$edited[$id].' changed':'').(!empty($added[$id])&&$added[$id]<$n?' · '.$added[$id].' added':'').(function_exists('studio_level')&&($sl=studio_level($id))?' · '.($sl['status']==='published'?'Published':'Hidden'):'').'</small></a>';}
 echo '</div>';
 if(function_exists('studio_levels_ready')&&studio_levels_ready()){
  echo '<details class="ce-addlevel"'.(isset($_GET['newlevel'])?' open':'').'><summary class="btn">'.icon('edit').'Add a new level</summary><form method="post" enctype="multipart/form-data" class="ce-form">'.csrf_field().'<input type="hidden" name="action" value="ce_level_add">';
  echo '<p class="muted">The new level comes after the last level on the road map (Level '.(8+count(studio_extra_levels())).'). It stays hidden from pupils and teachers until you publish it. Its lessons use the same screens as Level 1: read aloud, answer a question, multiple choice and type the answer.</p>';
  echo '<div class="ce-row"><label>Level name<input name="name" maxlength="150" required placeholder="Example: Reading for Information"></label><label>Short name (on small cards)<input name="short_name" maxlength="60" placeholder="Example: Information"></label></div>';
  echo '<div class="ce-row"><label>Cover picture (optional)<input type="file" name="cover" accept="image/png,image/jpeg,image/webp"></label><label>Modules<select name="modules"><option value="one">One module for every grade (like Levels 1 to 3)</option><option value="grades">A separate module for each grade (like Levels 4 to 7)</option></select></label></div>';
  echo '<fieldset class="ce-grades"><legend>Grades (for a separate module for each grade)</legend>';for($g=1;$g<=10;$g++)echo '<label class="ce-check"><input type="checkbox" name="grades[]" value="'.$g.'">Grade '.$g.'</label>';echo '</fieldset>';
  echo '<button class="btn primary">'.icon('check').'Make the level (hidden)</button></form></details>';
  ce_package_bar();
 }
 echo '</section>';
 if($lv)ce_lessons_list($lv);
 $recent=rows('SELECT c.activity_id,c.updated_at,c.added,a.title,u.name FROM content_edits c JOIN activities a ON a.id=c.activity_id LEFT JOIN users u ON u.id=c.updated_by ORDER BY c.updated_at DESC LIMIT 12');
 if($recent){echo '<section class="card rs-card"><div class="ws-hd"><h2>'.icon('clock').'Recent changes</h2></div><ul class="ce-recent">';
  foreach($recent as $r)echo '<li><a href="'.ce_url(['activity'=>(int)$r['activity_id']]).'">'.e($r['title']).'</a><small>'.((int)$r['added']?'Added':'Changed').' '.e(date('M j, Y g:i A',strtotime((string)$r['updated_at']))).($r['name']?' · '.e($r['name']):'').'</small></li>';
  echo '</ul></section>';}
}
/** Import a level package, or download the template. */
function ce_package_bar():void{
 echo '<div class="ce-pkg"><div class="ce-pkg-txt"><b>'.icon('upload').'Level packages</b><span>A whole level in one ZIP file: lessons, card activities, pictures and right answers. Import one to make a new hidden level.</span></div>';
 echo '<form method="post" enctype="multipart/form-data" class="ce-pkg-form">'.csrf_field().'<input type="hidden" name="action" value="ce_import"><label class="ce-file ce-file-big">'.icon('upload').'<span data-ce-fname>Choose a level package (.zip)</span><input type="file" name="package" accept=".zip,application/zip" required></label><button class="btn primary">'.icon('check').'Import the level</button></form>';
 echo '<a class="btn" href="?page=content_export&amp;template=1">'.icon('download').'Download the template</a></div>';
}
function ce_lessons_list(int $lv):void{
 $grades=array_map(fn($r)=>$r['grade_level']===null?null:(int)$r['grade_level'],rows('SELECT DISTINCT grade_level FROM modules WHERE level_id=? ORDER BY grade_level',[$lv]));
 $graded=$grades&&$grades[0]!==null;$g=(int)($_GET['grade']??0);if($graded&&!in_array($g,$grades,true))$g=$grades[0];
 echo '<section class="card rs-card" id="ce-lessons"><div class="ws-hd"><h2>'.icon('book').'2. Choose a lesson</h2><span class="rs-sub">'.e(level_label($lv)).'</span></div>';
 echo '<p class="ce-dl"><a class="btn small" href="?page=content_export&amp;level='.$lv.($graded?'&amp;grade='.$g:'').'">'.icon('download').'Download '.e(level_label($lv).($graded?' Grade '.$g:'')).' as a level package</a></p>';
 if($graded){echo '<div class="ce-chips" role="group" aria-label="Grade">';foreach($grades as $x)echo '<a class="ce-chip'.($x===$g?' on':'').'" href="'.ce_url(['level'=>$lv,'grade'=>$x]).'#ce-lessons"'.($x===$g?' aria-current="true"':'').'>Grade '.$x.'</a>';echo '</div>';}
 $ls=rows('SELECT l.*,m.level_id,m.grade_level,(SELECT COUNT(*) FROM activities a WHERE a.lesson_id=l.id) n,(SELECT COUNT(*) FROM activities a WHERE a.lesson_id=l.id AND a.published=0) hid,(SELECT COUNT(*) FROM activities a JOIN content_edits c ON c.activity_id=a.id WHERE a.lesson_id=l.id AND c.added=0) ch,(SELECT COUNT(*) FROM activities a JOIN content_edits c ON c.activity_id=a.id WHERE a.lesson_id=l.id AND c.added=1) ad FROM lessons l JOIN modules m ON m.id=l.module_id WHERE m.level_id=? AND '.($graded?'m.grade_level=?':'m.grade_level IS NULL').' ORDER BY l.position,l.id',$graded?[$lv,$g]:[$lv]);
 if(!$ls)echo '<p class="muted">No lessons yet. Add the first lesson below.</p>';
 else{echo '<ul class="ce-list">';
  foreach($ls as $l)echo '<li><a href="'.ce_url(['lesson'=>(int)$l['id']]).'"><b>'.e(ce_lesson_name($l)).'</b><small>'.(int)$l['n'].' activit'.((int)$l['n']===1?'y':'ies').((int)$l['hid']?' · '.(int)$l['hid'].' hidden':'').((int)$l['ch']?' · '.(int)$l['ch'].' changed':'').((int)$l['ad']?' · '.(int)$l['ad'].' added':'').(!(int)$l['published']?' · lesson hidden':'').'</small></a></li>';
  echo '</ul>';}
 /* add a lesson: Level 1 and the new levels (they use the Level 1 screens) */
 if(function_exists('studio_lessons_allowed')&&studio_lessons_allowed($lv)){
  echo '<details class="ce-addlevel"'.(!$ls?' open':'').'><summary class="btn">'.icon('edit').'Add a lesson'.($graded?' to Grade '.$g:'').'</summary><form method="post" class="ce-form">'.csrf_field().'<input type="hidden" name="action" value="ce_lesson_add"><input type="hidden" name="level" value="'.$lv.'"><input type="hidden" name="grade" value="'.($graded?$g:0).'">';
  echo '<div class="ce-row"><label>Lesson title<input name="title" maxlength="255" required placeholder="Example: Lesson 1"></label><label>Topic (optional)<input name="subtitle" maxlength="255" placeholder="Example: Reading signs in school"></label></div>';
  echo '<label>What pupils will learn (optional, one per line)<textarea name="objectives" rows="3"></textarea></label><label class="ce-check"><input type="checkbox" name="published" value="1" checked>Show the lesson to pupils (when the level is published)</label>';
  echo '<button class="btn primary">'.icon('check').'Add the lesson</button></form></details>';}
 echo '</section>';
 if(function_exists('studio_level')&&($L=studio_level($lv)))ce_level_settings($lv,$L);
}
function ce_lesson_view(array $l):void{
 $lv=(int)$l['level_id'];$lid=(int)$l['id'];$back=ce_url(['level'=>$lv]+($l['grade_level']!==null?['grade'=>(int)$l['grade_level']]:[])).'#ce-lessons';
 echo hm_head('CONTENT · '.e(mb_strtoupper(level_label($lv))).($l['grade_level']!==null?' · GRADE '.(int)$l['grade_level']:''),ce_lesson_name($l),'Open an activity to change it, or add a new one at the bottom.');
 echo ce_crumbs([[level_label($lv).($l['grade_level']!==null?' · Grade '.(int)$l['grade_level']:''),$back],[ce_lesson_name($l),'']]);
 $acts=rows("SELECT * FROM activities WHERE lesson_id=? ORDER BY FIELD(phase,'pre','learn','post'),position,id",[$lid]);$edits=ce_all();
 echo '<section class="card rs-card"><div class="ws-hd"><h2>'.icon('book').'Activities</h2><span class="rs-sub">'.count($acts).' in this lesson</span></div>';
 $ph='';foreach($acts as $a){if($a['phase']!==$ph){if($ph!=='')echo '</ul>';$ph=$a['phase'];echo '<h3 class="ce-phase">'.e(CE_PHASES[$ph]??$ph).'</h3><ul class="ce-list">';}
  $set=ce_set($a);$e=$edits[(int)$a['id']]??null;
  echo '<li><a href="'.ce_url(['activity'=>(int)$a['id']]).'"><b>'.(int)$a['position'].'. '.e($a['title']).'</b><small>'.e($set?count($set['cards']).' card'.(count($set['cards'])===1?'':'s'):(CE_TYPES[$a['type']]??$a['type'])).'</small>'.($e?'<span class="ce-tag">'.((int)$e['added']?'Added':'Changed').'</span>':'').(!(int)$a['published']?'<span class="ce-tag off">Hidden</span>':'').'</a></li>';}
 if($ph!=='')echo '</ul>';
 echo '</section>';
 /* add a card activity: the same screens as Levels 2A to 7 */
 echo '<section class="card rs-card ce-addcards" id="ce-add"><div class="ws-hd"><h2>'.icon('edit').'Add a card activity</h2><span class="ce-tag">Like Levels 2A to 7</span></div>';
 echo '<p class="muted">Pupils answer one card at a time: read aloud to Max, tap a choice, write, type with letter keys or say it with Word Coach. BULIG checks each card, gives stars and shows the Victory screen. Teachers see the answers in Class results.</p>';
 echo '<form method="post" class="ce-form">'.csrf_field().'<input type="hidden" name="action" value="ce_add_cards"><input type="hidden" name="lesson_id" value="'.$lid.'">';
 echo '<div class="ce-row"><label>Title<input name="title" maxlength="255" required placeholder="Example: What does the sign say?"></label><label>Part of the lesson<select name="phase">';foreach(CE_PHASES as $k=>$t)echo '<option value="'.$k.'"'.($k==='learn'?' selected':'').'>'.e($t).'</option>';echo '</select></label></div>';
 echo '<label>Directions<textarea name="instructions" rows="2" placeholder="Read each card. Answer the question on each card."></textarea></label>';
 echo '<div class="ce-row"><label>Number of cards to start with<input type="number" name="cards" value="3" min="1" max="20"></label><label>XP reward<input type="number" name="xp" value="10" min="0" max="100"></label></div>';
 echo '<label class="ce-check"><input type="checkbox" name="published" value="1" checked>Show to pupils now</label>';
 echo '<div><button class="btn primary">'.icon('check').'Make the card activity</button></div></form></section>';
 /* add a new activity (one screen) */
 echo '<details class="card rs-card ce-addone"><summary class="ws-hd"><h2>'.icon('edit').'Add a one-screen activity</h2><span class="rs-sub">Read aloud, a question, multiple choice or type the answer</span></summary>';
 echo '<form method="post" enctype="multipart/form-data" class="ce-form">'.csrf_field().'<input type="hidden" name="action" value="ce_add"><input type="hidden" name="lesson_id" value="'.$lid.'">';
 echo '<div class="ce-row"><label>Part of the lesson<select name="phase">';foreach(CE_PHASES as $k=>$t)echo '<option value="'.$k.'"'.($k==='learn'?' selected':'').'>'.e($t).'</option>';echo '</select></label>';
 echo '<label>Kind of activity<select name="kind" data-ce-kind><option value="read">Read aloud (BULIG listens with Word Coach)</option><option value="open">Answer a question (the teacher checks)</option><option value="choice">Multiple choice (BULIG checks)</option><option value="exact">Type the answer (BULIG checks)</option></select></label></div>';
 echo '<label>Title<input name="title" maxlength="255" required placeholder="Example: Read the words"></label>';
 echo '<label>Directions<textarea name="instructions" rows="2" placeholder="Example: Read the words aloud. Tap the microphone when you are ready."></textarea></label>';
 echo '<label>Text on the screen (the words to read, or the question)<textarea name="prompt" rows="4" required></textarea></label>';
 echo '<div class="ce-only" data-ce-for="choice exact"><label>Choices, one per line (multiple choice only)<textarea name="choices" rows="4" placeholder="cat&#10;hat&#10;bat"></textarea></label><label>The right answer (type it the same as the choice)<input name="right" maxlength="255"></label></div>';
 echo '<div class="ce-row"><label>XP reward<input type="number" name="xp" value="10" min="0" max="100"></label><label>Picture (optional)<input type="file" name="pic" accept="image/png,image/jpeg,image/webp"></label></div>';
 echo '<label class="ce-check"><input type="checkbox" name="published" value="1" checked>Show to pupils now</label>';
 echo '<button class="btn primary">'.icon('check').'Add the activity</button></form></details>';
}
function ce_activity_view(array $a):void{
 $lid=(int)$a['lesson_id'];$l=ce_lesson($lid);$lv=(int)$l['level_id'];$aid=(int)$a['id'];
 $set=ce_set($a);[$base,$bkeys]=ce_base($a);$keys=activity_key($a)??[];$e=ce_edit($aid);$own=ce_own_raw($aid);
 echo hm_head('CONTENT · '.e(mb_strtoupper(level_label($lv))).' · '.e(mb_strtoupper(CE_PHASES[$a['phase']]??$a['phase'])),$a['title'],$set?'Pupils see these cards one at a time. Change the words, the pictures, the choices and the right answers, then tap Save changes.':'Change what pupils see and answer, then tap Save changes.');
 echo ce_crumbs([[level_label($lv).($l['grade_level']!==null?' · Grade '.(int)$l['grade_level']:''),ce_url(['level'=>$lv]+($l['grade_level']!==null?['grade'=>(int)$l['grade_level']]:[])).'#ce-lessons'],[ce_lesson_name($l),ce_url(['lesson'=>$lid])],[(int)$a['position'].'. '.$a['title'],'']]);
 if($e)echo '<p class="ce-note">'.icon('info').((int)$e['added']?'This activity was added by an administrator':'This activity has changes from the module').' · last saved '.e(date('M j, Y g:i A',strtotime((string)$e['updated_at']))).'.</p>';
 $done=(int)val("SELECT COUNT(*) FROM activity_completion WHERE activity_id=? AND status IN ('completed','approved')",[$aid]);
 if($done)echo '<p class="ce-note">'.icon('people').number_format($done).' pupil'.($done===1?' has':'s have').' answered this activity. Their saved answers stay; their answer reviews and class results use the words and right answers you save.</p>';
 if($set)echo '<div class="ce-wrap"><div class="ce-main">';
 echo '<form method="post" enctype="multipart/form-data" class="ce-form" id="ce-edit">'.csrf_field().'<input type="hidden" name="action" value="ce_save"><input type="hidden" name="aid" value="'.$aid.'">';
 /* details */
 echo '<section class="card rs-card"><div class="ws-hd"><h2>'.icon('edit').'Activity details</h2><span class="rs-sub">'.e($set?ce_kind_label($set['cards'][0]??[]).' · '.count($set['cards']).' card'.(count($set['cards'])===1?'':'s'):(CE_TYPES[$a['type']]??$a['type'])).'</span></div>';
 echo '<label>Title (in the lesson list)<input name="title" maxlength="255" required value="'.e($a['title']).'"></label>';
 if($set){
  if(isset($set['module_title']))echo '<label>Heading on the screen<input name="module_title" maxlength="255" value="'.e((string)$set['module_title']).'"></label>';
  echo '<label>Directions<textarea name="instruction" rows="3">'.e((string)($set['instruction']??'')).'</textarea></label>';
 }else{
  echo '<label>Directions<textarea name="instructions" rows="3">'.e((string)$a['instructions']).'</textarea></label>';
  echo '<label>Text on the screen<textarea name="prompt" rows="'.max(3,min(14,substr_count((string)$a['prompt'],"\n")+2)).'">'.e((string)$a['prompt']).'</textarea></label>';
  if($a['type']==='reading'||trim((string)$a['expected_text'])!=='')echo '<label>Words to read aloud (Word Coach listens for these)<textarea name="expected_text" rows="3">'.e((string)$a['expected_text']).'</textarea></label>';
  ce_question_fields($a);
 }
 echo '<div class="ce-row"><label>XP reward<input type="number" name="xp" min="0" max="100" value="'.(int)$a['xp_reward'].'"></label><label class="ce-check"><input type="checkbox" name="published" value="1"'.((int)$a['published']?' checked':'').'>Show to pupils</label></div>';
 if(!$set)ce_pictures_fields($a);
 echo '</section>';
 /* cards */
 if($set){
  if($own)ce_own_fields($a,$own,$keys);
  else foreach($set['cards'] as $i=>$c){$n=$i+1;ce_card_fields($n,$c,$keys[$n]??null);}
 }
 echo '<div class="ce-save"><button class="btn primary">'.icon('check').'Save changes</button><a class="btn" href="'.ce_url(['lesson'=>$lid]).'">Cancel</a></div></form>';
 if($e&&!(int)$e['added'])echo '<form method="post" class="ce-reset">'.csrf_field().'<input type="hidden" name="action" value="ce_reset"><input type="hidden" name="aid" value="'.$aid.'"><label class="ce-check"><input type="checkbox" name="sure" value="1" required>Put back the module’s own words, pictures and answers for this activity.</label><button class="btn">'.icon('replay').'Reset to original</button></form>';
 ce_copy_form($a);
 if($set)echo '</div><aside class="ce-pv-side" data-ce-pv aria-label="Live preview"><div class="ce-pv-hd"><b>'.icon('eye').'Live preview</b><span>What pupils see. It changes as you type; nothing is saved until you click Save changes.</span></div><div class="ce-pv-phone"><iframe name="cepv" title="Live preview of the pupil screen" src="about:blank"></iframe></div><p class="ce-pv-tip">'.icon('info').'Click a card in the preview to jump to its box.</p></aside></div>';
}
/** "Copy this activity to another lesson": cards, pictures and right answers go with it. */
function ce_copy_form(array $a):void{
 $ls=ce_target_lessons();if(!$ls)return;
 echo '<form method="post" class="card rs-card ce-form ce-copy">'.csrf_field().'<input type="hidden" name="action" value="ce_copy"><input type="hidden" name="aid" value="'.(int)$a['id'].'"><div class="ws-hd"><h2>'.icon('copy').'Copy this activity</h2><span class="rs-sub">Its cards, pictures and right answers go with it</span></div>';
 echo '<div class="ce-row"><label>Copy into the lesson<select name="to_lesson">';$lv0=null;
 foreach($ls as $l){$lv=(int)$l['level_id'];if($lv!==$lv0){if($lv0!==null)echo '</optgroup>';echo '<optgroup label="'.e(level_label($lv)).'">';$lv0=$lv;}echo '<option value="'.(int)$l['id'].'"'.((int)$l['id']===(int)$a['lesson_id']?' selected':'').'>'.e(($l['grade_level']!==null?'Grade '.(int)$l['grade_level'].' · ':'').ce_lesson_name($l)).'</option>';}
 echo '</optgroup></select></label><label>Part of the lesson<select name="phase">';foreach(CE_PHASES as $k=>$t)echo '<option value="'.$k.'"'.($k===$a['phase']?' selected':'').'>'.e($t).'</option>';echo '</select></label></div>';
 echo '<p class="muted">Lessons of Level 1 and of the new levels (Level 8 and later) take copies. The copy opens here so you can change it.</p><div><button class="btn">'.icon('copy').'Make a copy</button></div></form>';
}
function ce_question_fields(array $a):void{
 $q=one('SELECT * FROM questions WHERE activity_id=?',[(int)$a['id']]);if(!$q)return;
 $ans=rows('SELECT content,correct FROM answers WHERE question_id=? ORDER BY id',[(int)$q['id']]);
 if(trim((string)$q['content'])!==trim((string)$a['prompt']))echo '<label>Question<textarea name="question" rows="2">'.e((string)$q['content']).'</textarea></label>';
 if($a['type']==='choice'){
  $right=array_values(array_filter($ans,fn($x)=>(int)$x['correct']));
  echo '<label>Choices, one per line<textarea name="choices" rows="'.max(3,count($ans)+1).'">'.e(implode("\n",array_column($ans,'content'))).'</textarea></label><label>The right answer (type it the same as the choice)<input name="right" maxlength="255" value="'.e((string)($right[0]['content']??'')).'"></label>';
 }elseif($q['grading']==='exact')echo '<label>Right answers, one per line (BULIG checks the pupil’s answer)<textarea name="answers" rows="3">'.e(implode("\n",array_column(array_filter($ans,fn($x)=>(int)$x['correct']),'content'))).'</textarea></label>';
}
/** Pictures saved on the activity itself (activities without cards). */
function ce_pictures_fields(array $a):void{
 $native=function_exists('level2_native_images')?level2_native_images($a):null;$imgs=activity_images($a);
 echo '<div class="ce-pics-wrap"><p class="ce-lab">Pictures</p>';
 if($native!==null){echo '<div class="ce-pics">';foreach($imgs as $src)echo '<figure class="ce-pic">'.ce_img($src,'Picture').'</figure>';echo '</div><p class="muted">'.($imgs?'These pictures come from the module page.':'This activity shows no picture.').'</p></div>';return;}
 echo '<div class="ce-pics">';
 foreach($imgs as $j=>$src)echo '<figure class="ce-pic">'.ce_img($src,'Picture '.($j+1)).'<figcaption><label class="ce-file">Replace<input type="file" name="ai_'.$j.'" accept="image/png,image/jpeg,image/webp"></label><label class="ce-check"><input type="checkbox" name="arm[]" value="'.$j.'">Remove</label></figcaption></figure>';
 echo '<figure class="ce-pic add"><span class="ce-noimg">'.icon('image').'New</span><figcaption><label class="ce-file">Add a picture<input type="file" name="aa" accept="image/png,image/jpeg,image/webp"></label></figcaption></figure></div></div>';
}
function ce_card_fields(int $n,array $c,?array $k):void{
 $m=isset($c['match'])&&is_array($c['match']);$cc=$m?$c['match']:$c;$text=(string)($cc['text']??'');$opts=!empty($c['ui']['opts']);
 echo '<section class="card rs-card ce-card" id="card-'.$n.'" data-ce-n="'.$n.'"><div class="ws-hd"><h2>Card '.$n.'</h2><span class="rs-sub">'.e(ce_kind_label($c)).'</span></div>';
 echo '<label>'.($m?'Column A (one item per line)':'Words on the card').'<textarea name="t'.$n.'" rows="'.max(2,min(12,substr_count($text,"\n")+2)).'">'.e($text).'</textarea></label>';
 if(!$m){$say=(string)($c['speak']??$c['narration']??'');echo '<label>What BULIG reads aloud<textarea name="s'.$n.'" rows="'.max(2,min(6,intdiv(mb_strlen($say),90)+1)).'">'.e($say).'</textarea></label>';}
 $choices=array_values(array_map('strval',$cc['choices']??[]));
 if($choices&&!$opts)echo '<label>'.($m?'Column B (one per line, keep the letters a. b. c.)':'Choices (one per line)').'<textarea name="ch'.$n.'" rows="'.max(2,count($choices)+1).'">'.e(implode("\n",$choices)).'</textarea></label>';
 elseif($opts)echo '<p class="muted">This card has several rows of choices. They stay as in the module.</p>';
 /* pictures */
 $imgs=array_values($cc['images']??[]);
 echo '<div class="ce-pics">';
 foreach($imgs as $j=>$im)echo '<figure class="ce-pic">'.ce_img((string)($im['src']??''),(string)($im['alt']??'Picture')).'<figcaption><label class="ce-file">Replace<input type="file" name="ci_'.$n.'_'.$j.'" accept="image/png,image/jpeg,image/webp"></label><label class="ce-check"><input type="checkbox" name="rm'.$n.'[]" value="'.$j.'">Remove</label></figcaption></figure>';
 if(!$m)echo '<figure class="ce-pic add"><span class="ce-noimg">'.icon('image').'New</span><figcaption><label class="ce-file">Add a picture<input type="file" name="ca_'.$n.'" accept="image/png,image/jpeg,image/webp"></label></figcaption></figure>';
 echo '</div>';
 /* the right answer */
 echo '<div class="ce-key"><p class="ce-lab">'.icon('check').'Right answer</p>';
 $t=$k['t']??'';
 if($t==='match'){echo '<input type="hidden" name="kt'.$n.'" value="match"><div class="ce-grid">';foreach($k['a'] as $num=>$L)echo '<label>Item '.e((string)$num).'<input name="km'.$n.'['.e((string)$num).']" value="'.e((string)$L).'" maxlength="1" size="2"></label>';echo '</div><p class="muted">Type the letter from Column B for each item.</p>';}
 elseif($t==='order'){echo '<input type="hidden" name="kt'.$n.'" value="order"><div class="ce-grid">';$j=0;foreach($k['a'] as $lab=>$num){echo '<label>'.e((string)$lab).'<input name="ko'.$n.'['.$j.']" value="'.e((string)$num).'" maxlength="3" size="3"></label>';$j++;}echo '</div>';}
 elseif($choices&&!$opts&&($t==='choice'||$t==='')){
  $sel=null;if($t==='choice'){$ok=array_map('key_norm',array_merge([(string)$k['a']],array_map('strval',$k['alt']??[])));foreach($choices as $j=>$ch)if(in_array(key_norm($ch),$ok,true)){$sel=$j;break;}}
  echo '<input type="hidden" name="kt'.$n.'" value="choice"><label class="sr-only" for="ka'.$n.'">Right answer for card '.$n.'</label><select id="ka'.$n.'" name="ka'.$n.'">';
  if($t==='choice'&&$sel===null)echo '<option value="keep" selected>Keep: '.e((string)$k['a']).'</option>';
  echo '<option value=""'.($t===''?' selected':'').'>Any answer counts</option>';
  foreach($choices as $j=>$ch)echo '<option value="'.$j.'"'.($sel===$j?' selected':'').'>'.e($ch).'</option>';
  echo '</select><p class="muted">If you change the choices above, pick by the same place in the list.</p>';}
 elseif($t==='card'&&!ce_key_eq_only($k))echo '<input type="hidden" name="kt'.$n.'" value="card"><p class="ce-want">BULIG accepts: '.e(key_want($k)).'</p><label>Type new right answers to replace this, one per line (leave empty to keep it)<textarea name="kc'.$n.'" rows="2"></textarea></label>';
 else{$vals=$t==='card'?array_values(array_unique(array_map(fn($alt)=>(string)$alt[0]['v'],$k['alts']))):[];
  echo '<input type="hidden" name="kt'.$n.'" value="list"><label>Right answers, one per line (leave empty if any answer counts)<textarea name="kc'.$n.'" rows="'.max(2,count($vals)+1).'">'.e(implode("\n",$vals)).'</textarea></label>'.(in_array('say',ce_kinds($c),true)?'<p class="muted">For a card the pupil reads aloud, Word Coach listens for the words on the card.</p>':'');}
 echo '</div></section>';
}

/** A new level's name, cover and Hidden / Published switch. */
function ce_level_settings(int $lv,array $L):void{
 $pub=$L['status']==='published';$n=(int)val('SELECT COUNT(*) FROM activities a JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id WHERE m.level_id=?',[$lv]);
 echo '<section class="card rs-card" id="ce-level"><div class="ws-hd"><h2>'.icon('settings').e(level_label($lv)).' settings</h2><span class="ce-tag'.($pub?'':' off').'">'.($pub?'Published':'Hidden').'</span></div>';
 echo '<form method="post" enctype="multipart/form-data" class="ce-form">'.csrf_field().'<input type="hidden" name="action" value="ce_level_save"><input type="hidden" name="level" value="'.$lv.'">';
 echo '<div class="ce-row"><label>Level name<input name="name" maxlength="150" required value="'.e($L['name']).'"></label><label>Short name<input name="short_name" maxlength="60" value="'.e($L['short_name']).'"></label></div>';
 echo '<div class="ce-pics">'.(($c=studio_level_cover($lv))!==''?'<figure class="ce-pic"><img src="'.e($c).'" alt="Cover of '.e($L['name']).'"></figure>':'').'<figure class="ce-pic add"><span class="ce-noimg">'.icon('image').'Cover</span><figcaption><label class="ce-file">'.($c!==''?'Replace':'Add').' the cover<input type="file" name="cover" accept="image/png,image/jpeg,image/webp"></label></figcaption></figure></div>';
 echo '<fieldset class="ce-grades"><legend>Who sees this level</legend><label class="ce-check"><input type="radio" name="status" value="draft"'.($pub?'':' checked').'>Hidden: only you see it, with Test as Pupil</label><label class="ce-check"><input type="radio" name="status" value="published"'.($pub?' checked':'').'>Published: it is on every pupil’s road map after '.e(level_label((int)(level_sequence()[max(0,array_search($lv,level_sequence(),true)-1)]??7))).'</label></fieldset>';
 echo '<p class="muted">'.$n.' activit'.($n===1?'y':'ies').' in this level. Before you publish, open it with Test as Pupil and answer every lesson.</p><button class="btn primary">'.icon('check').'Save the level</button> <a class="btn" href="?page=studio_test">'.icon('play').'Test as Pupil</a></form></section>';
}

/* ---------- actions ---------- */
function ce_action(string $action):never{
 $u=require_role('admin','studio');if(!empty($_SESSION['pin_pending']))fail('Verify your admin PIN first.',403);
 if(!ce_can($u))fail('Only the Division Admin and the System Developer change the modules and activities.',403);
 if(!ce_ready())fail('Import 051_content_edits.sql first.');
 if($action==='ce_save')ce_save($u);
 if($action==='ce_reset')ce_reset($u);
 if($action==='ce_add')ce_add($u);
 if($action==='ce_add_cards')ce_add_cards($u);
 if($action==='ce_copy')ce_copy($u);
 if($action==='ce_import')ce_import($u);
 if($action==='ce_preview')ce_preview($u);
 if(in_array($action,['ce_level_add','ce_level_save','ce_lesson_add'],true))ce_level_action($action,$u);
 fail('Unknown action.');
}
/** The pictures after "Replace", "Remove" and "Add a picture". */
function ce_pics_after(array $imgs,string $rep,string $rm,string $add,bool $canAdd):array{
 foreach($imgs as $j=>$im)if(ce_has_upload($rep.$j))$imgs[$j]['src']=save_uploaded_image($rep.$j);
 $drop=array_map('intval',(array)($_POST[$rm]??[]));foreach($drop as $j)unset($imgs[$j]);$imgs=array_values($imgs);
 if($canAdd&&ce_has_upload($add))$imgs[]=['src'=>save_uploaded_image($add),'alt'=>'Picture','label'=>'','say'=>''];
 return $imgs;
}
function ce_save(array $u):never{
 $aid=(int)($_POST['aid']??0);$a=one('SELECT * FROM activities WHERE id=?',[$aid]);if(!$a)fail('Activity not found.',404);
 $set=ce_set($a);[$base,$bkeys]=ce_base($a);$keys=activity_key($a)??[];$e=ce_edit($aid);
 if(($own=ce_own_raw($aid))){$title=mb_substr(trim((string)($_POST['title']??'')),0,255);if($title==='')fail('Type a title for the activity.');
  [$o,$nk]=ce_own_save($a,$own,$keys);
  q('UPDATE activities SET title=?,instructions=?,prompt=?,narration=?,xp_reward=?,published=? WHERE id=?',[$title,$o['instruction'],(string)($o['cards'][0]['text']??$title),(string)($o['cards'][0]['text']??$title),max(0,min(100,(int)($_POST['xp']??$a['xp_reward']))),!empty($_POST['published'])?1:0,$aid]);
  q('UPDATE content_edits SET cards=?,answer_key=?,updated_by=? WHERE activity_id=?',[json_encode(['own'=>$o],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),$nk?json_encode($nk,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES):null,(int)$u['id'],$aid]);
  audit('content_edit','Activity #'.$aid.' '.mb_substr($title,0,80).' · cards');flash(!empty($_POST['addcard'])?'Saved. A new card is at the end.':'Saved. Pupils see the change the next time they open this activity.');go('?page=content&activity='.$aid.(!empty($_POST['addcard'])?'#card-'.count($o['cards']):''));}
 $title=mb_substr(trim((string)($_POST['title']??'')),0,255);if($title==='')fail('Type a title for the activity.');
 $upd=['title'=>$title,'xp_reward'=>max(0,min(100,(int)($_POST['xp']??$a['xp_reward']))),'published'=>!empty($_POST['published'])?1:0];
 $orig=$e['original']??null;if($orig===null&&!($e&&(int)$e['added']))$orig=ce_snapshot($a);
 $changed=[];
 /* activity without cards: the details in the activities table */
 if(!$set){
  $upd['instructions']=ce_text($_POST['instructions']??$a['instructions']);$upd['prompt']=ce_text($_POST['prompt']??$a['prompt']);
  if(isset($_POST['expected_text']))$upd['expected_text']=ce_text($_POST['expected_text']);
  if($upd['prompt']!==ce_text($a['prompt'])&&ce_text($a['narration'])===ce_text($a['prompt']))$upd['narration']=$upd['prompt'];
  $native=function_exists('level2_native_images')?level2_native_images($a):null;
  if($native===null){$old=activity_images($a);$new=array_column(ce_pics_after(array_map(fn($s)=>['src'=>$s],$old),'ai_','arm','aa',true),'src');
   $l1=function_exists('level1_visual_override')&&level1_visual_override($a)!==null;
   if($new!==$old||($l1&&$upd['prompt']!==ce_text($a['prompt']))){$upd['image_paths']=json_encode($new,JSON_UNESCAPED_SLASHES);$upd['image_path']=$new[0]??null;if($l1)$upd['revision']=max(2,(int)$a['revision']+1);$changed[]='pictures';}}
  ce_save_question($a,$changed);
 }
 /* the cards: only what differs from the module is kept */
 $patch=[];$kp=[];
 if($set){
  $ins=ce_text($_POST['instruction']??'');if($ins!==ce_text($base['instruction']??''))$patch['instruction']=$ins;
  if(isset($_POST['module_title'])&&isset($base['module_title'])){$mt=trim((string)$_POST['module_title']);if($mt!==''&&$mt!==trim((string)$base['module_title']))$patch['module_title']=$mt;}
  foreach($set['cards'] as $i=>$c){$n=$i+1;$b=$base['cards'][$i]??$c;$m=isset($c['match'])&&is_array($c['match']);$cc=$m?$c['match']:$c;$bc=$m?($b['match']??$cc):$b;$f=[];
   if(isset($_POST['t'.$n])){$t=ce_text($_POST['t'.$n]);if($t!==ce_text($bc['text']??''))$f['text']=$t;}
   if(!$m&&isset($_POST['s'.$n])){$sp=ce_text($_POST['s'.$n]);$flat=fn($x)=>trim(preg_replace('~\s+~u',' ',(string)$x));$now=(string)($c['speak']??$c['narration']??'');
    if($sp!==''&&$flat($sp)!==$flat($now)&&$flat($sp)!==$flat($b['speak']??$b['narration']??''))$f['speak']=$sp;   // typed by the Administrator
    elseif(isset($e['cards']['cards'][(string)$n]['speak'])&&$flat($sp)===$flat($now))$f['speak']=$e['cards']['cards'][(string)$n]['speak'];}   // kept from an earlier save
   if(isset($_POST['ch'.$n])&&empty($c['ui']['opts'])){$ch=ce_lines($_POST['ch'.$n]);if(!$ch)fail('Card '.$n.' needs at least one choice.');if($ch!==array_values(array_map('strval',$bc['choices']??[])))$f['choices']=$ch;}
   $imgs=ce_pics_after(array_values($cc['images']??[]),'ci_'.$n.'_','rm'.$n,'ca_'.$n,!$m);
   if(array_column($imgs,'src')!==array_column(array_values($bc['images']??[]),'src'))$f['images']=$imgs;
   if($f)$patch['cards'][(string)$n]=$f;
   /* the right answer */
   $kt=(string)($_POST['kt'.$n]??'');$cur=$keys[$n]??null;$new=$cur;
   $choices=$f['choices']??array_values(array_map('strval',$cc['choices']??[]));
   if($kt==='choice'){$v=(string)($_POST['ka'.$n]??'keep');
    if($v==='')$new=null;
    elseif($v!=='keep'){$j=(int)$v;if(!isset($choices[$j]))fail('Card '.$n.': choose the right answer again.');
     $ok=($cur['t']??'')==='choice'?array_map('key_norm',array_merge([(string)$cur['a']],array_map('strval',$cur['alt']??[]))):[];
     $new=in_array(key_norm($choices[$j]),$ok,true)?$cur:['t'=>'choice','a'=>$choices[$j]];}}
   elseif($kt==='match'&&($cur['t']??'')==='match'){$map=[];foreach(array_keys($cur['a']) as $num){$L=strtolower(trim((string)($_POST['km'.$n][(string)$num]??'')));if(!preg_match('/^[a-z]$/',$L))fail('Card '.$n.': type one letter for item '.$num.'.');$map[(string)$num]=$L;}$new=array_map('strval',$cur['a'])==$map?$cur:['a'=>$map]+$cur;}
   elseif($kt==='order'&&($cur['t']??'')==='order'){$map=[];$j=0;foreach(array_keys($cur['a']) as $lab){$v=trim((string)($_POST['ko'.$n][$j]??''));if($v==='')fail('Card '.$n.': type a number for each line.');$map[(string)$lab]=$v;$j++;}$new=array_map('strval',$cur['a'])==$map?$cur:['a'=>$map]+$cur;}
   elseif($kt==='card'){$lines=ce_lines($_POST['kc'.$n]??'');if($lines)$new=ce_key_card($lines);}
   elseif($kt==='list'){$lines=ce_lines($_POST['kc'.$n]??'');$was=ce_key_eq_only($cur)?array_values(array_unique(array_map(fn($alt)=>(string)$alt[0]['v'],$cur['alts']))):[];
    if(array_values(array_unique(array_map('key_norm',$lines)))!==$was)$new=ce_key_card($lines);}
   $old=$bkeys[$n]??null;
   if(json_encode($new)!==json_encode($old))$kp[(string)$n]=$new;
  }
  if(json_encode($patch)!==json_encode($e['cards']??[]))$changed[]='cards';
  if(json_encode($kp)!==json_encode($e['answer_key']??[]))$changed[]='answers';
 }
 foreach($upd as $f=>$v)if((string)$v!==(string)($a[$f]??''))$changed[]=$f;
 $sets=implode(',',array_map(fn($f)=>$f.'=?',array_keys($upd)));q('UPDATE activities SET '.$sets.' WHERE id=?',array_merge(array_values($upd),[$aid]));
 $changed=array_values(array_unique($changed));
 if($e&&(int)$e['added'])q('UPDATE content_edits SET cards=?,answer_key=?,updated_by=? WHERE activity_id=?',[$patch?json_encode($patch,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES):null,$kp?json_encode($kp,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES):null,(int)$u['id'],$aid]);
 elseif($changed||$e)q('INSERT INTO content_edits(activity_id,cards,answer_key,original,updated_by) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE cards=VALUES(cards),answer_key=VALUES(answer_key),updated_by=VALUES(updated_by),updated_at=NOW()',
  [$aid,$patch?json_encode($patch,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES):null,$kp?json_encode($kp,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES):null,json_encode($orig,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),(int)$u['id']]);
 if($e===null||!(int)$e['added']){ce_all(true);$now=ce_snapshot(one('SELECT * FROM activities WHERE id=?',[$aid]));if(!$patch&&!$kp&&is_array($orig)&&json_encode($now)===json_encode($orig))q('DELETE FROM content_edits WHERE activity_id=?',[$aid]);}
 if($changed)audit('content_edit','Activity #'.$aid.' '.mb_substr($title,0,80).' · '.implode(', ',$changed));
 flash($changed?'Saved. Pupils see the change the next time they open this activity.':'Nothing was changed.');go('?page=content&activity='.$aid);
}
/** The question of an activity without cards, and its right answers. */
function ce_save_question(array $a,array &$changed):void{
 $q=one('SELECT * FROM questions WHERE activity_id=?',[(int)$a['id']]);if(!$q)return;$qid=(int)$q['id'];
 if(isset($_POST['question'])){$t=ce_text($_POST['question']);if($t!==''&&$t!==ce_text($q['content'])){q('UPDATE questions SET content=? WHERE id=?',[$t,$qid]);$changed[]='question';}}
 elseif(isset($_POST['prompt'])&&ce_text($q['content'])===ce_text($a['prompt'])){$t=ce_text($_POST['prompt']);if($t!==''&&$t!==ce_text($q['content'])){q('UPDATE questions SET content=? WHERE id=?',[$t,$qid]);$changed[]='question';}}
 $old=rows('SELECT content,correct FROM answers WHERE question_id=? ORDER BY id',[$qid]);$new=null;
 if($a['type']==='choice'&&isset($_POST['choices'])){$ch=ce_lines($_POST['choices']);$right=trim((string)($_POST['right']??''));
  if(count($ch)<2)fail('Type at least two choices, one per line.');$hit=array_values(array_filter($ch,fn($x)=>normalize_answer($x)===normalize_answer($right)));
  if(!$hit)fail('The right answer must be one of the choices.');$new=array_map(fn($x)=>['content'=>$x,'correct'=>$x===$hit[0]?1:0],$ch);}
 elseif($q['grading']==='exact'&&isset($_POST['answers'])){$ans=ce_lines($_POST['answers']);if(!$ans)fail('Type at least one right answer.');$new=array_map(fn($x)=>['content'=>$x,'correct'=>1],$ans);}
 if($new===null)return;
 if(json_encode(array_map(fn($r)=>[(string)$r['content'],(int)$r['correct']],$old))===json_encode(array_map(fn($r)=>[(string)$r['content'],(int)$r['correct']],$new)))return;
 q('DELETE FROM answers WHERE question_id=?',[$qid]);foreach($new as $r)q('INSERT INTO answers(question_id,content,correct) VALUES(?,?,?)',[$qid,$r['content'],$r['correct']]);$changed[]='right answers';
}
function ce_reset(array $u):never{
 $aid=(int)($_POST['aid']??0);$e=ce_edit($aid);$a=one('SELECT * FROM activities WHERE id=?',[$aid]);if(!$a||!$e)fail('This activity has no changes.',404);
 if(empty($_POST['sure']))fail('Tick the box to confirm.');
 $o=$e['original'];
 if(is_array($o)){
  $f=['title','instructions','prompt','expected_text','narration','xp_reward','published','image_path','image_paths','revision'];
  q('UPDATE activities SET '.implode(',',array_map(fn($x)=>$x.'=?',$f)).' WHERE id=?',array_merge(array_map(fn($x)=>$o[$x]??null,$f),[$aid]));
  if(!empty($o['question'])&&($qid=(int)val('SELECT id FROM questions WHERE activity_id=?',[$aid]))){
   q('UPDATE questions SET content=? WHERE id=?',[$o['question']['content'],$qid]);q('DELETE FROM answers WHERE question_id=?',[$qid]);
   foreach($o['question']['answers'] as $r)q('INSERT INTO answers(question_id,content,correct) VALUES(?,?,?)',[$qid,$r['content'],(int)$r['correct']]);}
 }
 if((int)$e['added'])q('UPDATE content_edits SET cards=NULL,answer_key=NULL,updated_by=? WHERE activity_id=?',[(int)$u['id'],$aid]);else q('DELETE FROM content_edits WHERE activity_id=?',[$aid]);
 audit('content_reset','Activity #'.$aid.' '.mb_substr((string)$a['title'],0,80).' · back to the module');
 flash('Reset. This activity is back to the module’s own words, pictures and answers.');go('?page=content&activity='.$aid);
}
function ce_add(array $u):never{
 $lid=(int)($_POST['lesson_id']??0);$l=ce_lesson($lid);if(!$l)fail('Lesson not found.',404);
 $phase=(string)($_POST['phase']??'learn');if(!isset(CE_PHASES[$phase]))$phase='learn';
 $kind=(string)($_POST['kind']??'read');if(!in_array($kind,['read','open','choice','exact'],true))$kind='read';
 $title=mb_substr(trim((string)($_POST['title']??'')),0,255);$prompt=ce_text($_POST['prompt']??'');$ins=ce_text($_POST['instructions']??'');
 if($title===''||$prompt==='')fail('Type a title and the text on the screen.');
 $answers=[];
 if($kind==='choice'){$ch=ce_lines($_POST['choices']??'');$right=trim((string)($_POST['right']??''));if(count($ch)<2)fail('Type at least two choices, one per line.');
  $hit=array_values(array_filter($ch,fn($x)=>normalize_answer($x)===normalize_answer($right)));if(!$hit)fail('The right answer must be one of the choices.');
  $answers=array_map(fn($x)=>[$x,$x===$hit[0]?1:0],$ch);}
 if($kind==='exact'){$ok=ce_lines($_POST['right']??'');if(!$ok)fail('Type the right answer.');$answers=array_map(fn($x)=>[$x,1],$ok);}
 $pic=ce_has_upload('pic')?save_uploaded_image('pic'):null;
 $type=['read'=>'reading','open'=>'open','choice'=>'choice','exact'=>'exact'][$kind];
 if($ins==='')$ins=['read'=>'Read the words aloud. Tap the microphone when you are ready.','open'=>'Answer the question. Say or type your answer.','choice'=>'Read the question. Tap the right answer.','exact'=>'Read the question. Type the answer.'][$kind];
 $pos=(int)val('SELECT COALESCE(MAX(position),0)+1 FROM activities WHERE lesson_id=? AND phase=?',[$lid,$phase]);
 $as=$phase==='learn'?null:val('SELECT assessment_id FROM activities WHERE lesson_id=? AND phase=? AND assessment_id IS NOT NULL LIMIT 1',[$lid,$phase]);
 q('INSERT INTO activities(lesson_id,assessment_id,phase,position,title,type,instructions,prompt,image_path,image_paths,narration,expected_text,xp_reward,published,revision,response_mode,source_page,source_excerpt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,0,?)',
  [$lid,$as?:null,$phase,$pos,$title,$type,$ins,$prompt,$pic,$pic?json_encode([$pic],JSON_UNESCAPED_SLASHES):'[]',$prompt,$kind==='read'?$prompt:null,max(0,min(100,(int)($_POST['xp']??10))),!empty($_POST['published'])?1:0,'answer','Added by the Administrator in BULIG Quest ('.date('M j, Y').').']);
 $aid=(int)db()->lastInsertId();
 if($kind!=='read'){q('INSERT INTO questions(activity_id,content,grading) VALUES(?,?,?)',[$aid,$prompt,$kind==='open'?'teacher':'exact']);$qid=(int)db()->lastInsertId();
  foreach($answers as [$t,$ok])q('INSERT INTO answers(question_id,content,correct) VALUES(?,?,?)',[$qid,$t,$ok]);}
 q('INSERT INTO content_edits(activity_id,added,updated_by) VALUES(?,1,?)',[$aid,(int)$u['id']]);
 audit('content_add','Activity #'.$aid.' '.mb_substr($title,0,80).' · added to '.ce_lesson_name($l));
 flash('Added. The new activity is at the end of “'.(CE_PHASES[$phase]??$phase).'”.');go('?page=content&activity='.$aid);
}

/* ---------- new levels and lessons (database/migrations/047_studio_levels.sql, already on the live site) ---------- */
function ce_level_action(string $action,array $u):never{
 if(!function_exists('studio_levels_ready')||!studio_levels_ready())fail('Import database/migrations/047_studio_levels.sql first.');
 if($action==='ce_level_add'){
  $name=trim(mb_substr((string)($_POST['name']??''),0,150));if(mb_strlen($name)<3)fail('Type the level name.');$short=trim(mb_substr((string)($_POST['short_name']??''),0,60))?:mb_substr($name,0,60);
  $gs=[];if(($_POST['modules']??'')==='grades'){$gs=array_values(array_unique(array_filter(array_map('intval',(array)($_POST['grades']??[])),fn($g)=>$g>=1&&$g<=10)));sort($gs);if(!$gs)fail('Tick at least one grade.');}
  $cover=ce_has_upload('cover')?save_uploaded_image('cover'):null;
  db()->beginTransaction();try{$id=max(10,(int)val('SELECT COALESCE(MAX(id),0)+1 FROM bulig_levels'));$mid=(int)val('SELECT COALESCE(MAX(id),0)+1 FROM modules');
   q('INSERT INTO bulig_levels(id,title,published) VALUES(?,?,0)',[$id,$name]);
   if($gs)foreach($gs as $i=>$g)q('INSERT INTO modules(id,level_id,title,grade_level) VALUES(?,?,?,?)',[$mid+$i,$id,$name.' · Grade '.$g,$g]);
   else q('INSERT INTO modules(id,level_id,title,grade_level) VALUES(?,?,?,NULL)',[$mid,$id,$name]);
   q("INSERT INTO studio_levels(level_id,name,short_name,cover_path,status,created_by) VALUES(?,?,?,?,'draft',?)",[$id,$name,$short,$cover,(int)$u['id']]);db()->commit();}
  catch(Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
  audit('content_level_add','Level #'.$id.' '.$name.' · hidden');flash('The new level is made and hidden. Add its lessons below.');go('?page=content&level='.$id.($gs?'&grade='.$gs[0]:'').'#ce-lessons');}
 $lv=(int)($_POST['level']??0);
 if($action==='ce_level_save'){$L=studio_level($lv);if(!$L)fail('Only a level added here can be renamed or published.',404);
  $name=trim(mb_substr((string)($_POST['name']??''),0,150));if(mb_strlen($name)<3)fail('Type the level name.');$short=trim(mb_substr((string)($_POST['short_name']??''),0,60))?:mb_substr($name,0,60);
  $pub=($_POST['status']??'draft')==='published';$cover=ce_has_upload('cover')?save_uploaded_image('cover'):$L['cover_path'];
  if($pub&&!val('SELECT COUNT(*) FROM activities a JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id WHERE m.level_id=? AND a.published=1 AND l.published=1',[$lv]))fail('Add a lesson with at least one activity before you publish the level.');
  if($pub&&($nk=(int)val("SELECT COUNT(*) FROM activities a JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id WHERE m.level_id=? AND a.type IN ('choice','exact') AND NOT EXISTS(SELECT 1 FROM questions q JOIN answers an ON an.question_id=q.id WHERE q.activity_id=a.id AND an.correct=1)",[$lv])))fail($nk.' '.($nk===1?'activity needs':'activities need').' a right answer first.');
  db()->beginTransaction();try{
   q('UPDATE studio_levels SET name=?,short_name=?,cover_path=?,status=?,reviewed_by=?,published_at=IF(?=1,COALESCE(published_at,NOW()),published_at) WHERE level_id=?',[$name,$short,$cover,$pub?'published':'draft',(int)$u['id'],$pub?1:0,$lv]);
   q('UPDATE bulig_levels SET title=?,published=? WHERE id=?',[$name,$pub?1:0,$lv]);db()->commit();}catch(Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
  audit('content_level_save','Level #'.$lv.' '.$name.' · '.($pub?'published':'hidden'));flash($pub?'Published. The level is on every pupil’s road map now.':'Saved. The level is hidden from pupils and teachers.');go('?page=content&level='.$lv.'#ce-level');}
 if($action==='ce_lesson_add'){
  if(!studio_lessons_allowed($lv))fail('Lessons can be added to Level 1 and to the new levels.',403);
  $g=(int)($_POST['grade']??0);$mid=(int)($g?val('SELECT id FROM modules WHERE level_id=? AND grade_level=?',[$lv,$g]):val('SELECT id FROM modules WHERE level_id=? ORDER BY grade_level IS NOT NULL,id LIMIT 1',[$lv]));if(!$mid)fail('Module not found.',404);
  $title=trim(mb_substr((string)($_POST['title']??''),0,255));if($title==='')fail('Type the lesson title.');$sub=trim(mb_substr((string)($_POST['subtitle']??''),0,255));
  $pos=(int)val('SELECT COALESCE(MAX(position),0)+1 FROM lessons WHERE module_id=?',[$mid]);
  q('INSERT INTO lessons(module_id,position,title,subtitle,objectives,teacher_guide,source_pages,image_path,published) VALUES(?,?,?,?,?,?,?,NULL,?)',[$mid,$pos,$title,$sub!==''?$sub:null,ce_text($_POST['objectives']??''),'','[]',!empty($_POST['published'])?1:0]);$lid=(int)db()->lastInsertId();
  audit('content_lesson_add','Lesson #'.$lid.' '.$title.' · '.level_label($lv));flash('Lesson added. Now add its activities.');go('?page=content&lesson='.$lid.'#ce-add');}
 fail('Unknown action.');
}
