<?php
/* Teacher insights:
   - Question check (Levels 5-7): for one lesson, how many of the teacher's pupils got each question right,
     and the wrong answer they chose most. Built from the answer keys (app/scoring.php).
   - Progress report: one printable page per pupil (level, lessons, scores, pre-test and post-test, oral reading, notes). */

/** One card's question text, short. */
function qc_text(array $set,int $n,string $t,int $blank=0):string{
 $c=$set['cards'][$n-1]??[];$x=blank_plain(trim(preg_replace('~\s+~u',' ',(string)($c['text']??''))),$blank);
 if($x===''&&$t==='match')$x='Matching';if($x===''&&$t==='order')$x='Number the events';if($x==='')$x='Card '.$n;
 return mb_strimwidth($x,0,140,'…');
}

/** v228 Class heatmap: every pupil (rows) and every lesson of the level (columns), coloured by the pupil's score on that lesson. */
function qc_heatmap(int $tid,int $level,int $grade,bool $graded,int $cur):string{
 $L=rows('SELECT l.id,l.position,l.title,l.subtitle FROM lessons l JOIN modules m ON m.id=l.module_id WHERE m.level_id=? AND '.($graded?'m.grade_level=?':'m.grade_level IS NULL').' AND l.published=1 ORDER BY l.position',$graded?[$level,$grade]:[$level]);
 if(!$L)return '';$lids=implode(',',array_map(fn($l)=>(int)$l['id'],$L));
 /* answers saved before the scores were stored get their score now (a few at a time) */
 if(function_exists('key_save_score'))foreach(rows("SELECT c.id FROM activity_completion c JOIN teacher_pupils t ON t.pupil_id=c.pupil_id AND t.teacher_id=? JOIN activities a ON a.id=c.activity_id WHERE a.lesson_id IN ($lids) AND c.status IN ('completed','approved') AND c.max_score IS NULL LIMIT 150",[$tid]) as $r)key_save_score((int)$r['id']);
 $S=[];foreach(rows("SELECT c.pupil_id,a.lesson_id,SUM(c.score) s,SUM(c.max_score) m FROM activity_completion c JOIN teacher_pupils t ON t.pupil_id=c.pupil_id AND t.teacher_id=? JOIN activities a ON a.id=c.activity_id WHERE a.lesson_id IN ($lids) AND c.status IN ('completed','approved') AND c.max_score>0 GROUP BY c.pupil_id,a.lesson_id",[$tid]) as $r)$S[(int)$r['pupil_id']][(int)$r['lesson_id']]=round((float)$r['s']/(float)$r['m']*100);
 if(!$S)return '<section class="card qc-heat" id="heatmap"><div class="ws-hd"><h2>'.icon('chart').'Class heatmap</h2><span class="rs-sub">'.e(level_label($level).($graded?' · Grade '.$grade:'')).'</span></div><p class="muted">None of your pupils has answered a lesson of this level yet.</p></section>';
 $P=rows('SELECT id,name FROM users WHERE id IN ('.implode(',',array_map('intval',array_keys($S))).') ORDER BY name');
 $tone=fn($v)=>$v===null?'na':($v>=80?'a':($v>=60?'b':($v>=40?'c':'d')));
 $h='<section class="card qc-heat" id="heatmap"><div class="ws-hd"><h2>'.icon('chart').'Class heatmap</h2><span class="rs-sub">'.e(level_label($level).($graded?' · Grade '.$grade:'')).' · each box is a pupil’s score on a lesson</span></div><div class="qc-hscroll"><table class="qc-htab"><thead><tr><th scope="col">Pupil</th>';
 foreach($L as $l)$h.='<th scope="col"'.((int)$l['id']===$cur?' class="cur"':'').'><a href="?page=qcheck&amp;level='.$level.'&amp;grade='.$grade.'&amp;lesson='.(int)$l['id'].'" title="'.e(lesson_display_label($level,(int)$l['position']).' · '.$l['subtitle']).'">L'.(int)$l['position'].'</a></th>';
 $h.='</tr></thead><tbody>';
 foreach($P as $p){$pid=(int)$p['id'];$h.='<tr><th scope="row"><a href="?page=pupil&amp;id='.$pid.'&amp;tab=answers">'.e($p['name']).'</a></th>';
  foreach($L as $l){$v=$S[$pid][(int)$l['id']]??null;$lbl=lesson_display_label($level,(int)$l['position']);$qurl='?page=qcheck&level='.$level.'&grade='.$grade.'&lesson='.(int)$l['id'];
   /* v230 below 60%: the box opens "Send practice words" (the words that were hard, ready to send) */
   if($v!==null&&$v<60&&function_exists('tp_suggest'))$h.='<td><button type="button" class="qc-hc '.$tone($v).'" data-tp="'.e(json_encode(['p'=>$pid,'n'=>name_case((string)$p['name']),'l'=>(int)$l['id'],'t'=>$lbl.' · '.$l['subtitle'],'v'=>$v,'w'=>tp_suggest($pid,(int)$l['id']),'q'=>$qurl],JSON_UNESCAPED_UNICODE)).'" title="'.e($p['name'].' · '.$lbl.' · '.$v.'% · send practice words').'">'.$v.'</button></td>';
   else $h.='<td><a class="qc-hc '.$tone($v).'" href="'.e($qurl).'" title="'.e($p['name'].' · '.$lbl.' · '.($v===null?'not yet':$v.'%')).'">'.($v===null?'':$v).'</a></td>';}
  $h.='</tr>';}
 return $h.'</tbody></table></div><div class="qc-hleg"><span><i class="a"></i>80% and up</span><span><i class="b"></i>60–79%</span><span><i class="c"></i>40–59%</span><span><i class="d"></i>Below 40%</span><span><i class="na"></i>Not yet</span><span class="muted">Tap a box to see that lesson’s questions. Orange and red boxes let you send practice words.</span></div>'
  .'<div class="role-pop wn-shade qc-tp" data-tp-pop hidden role="dialog" aria-modal="true" aria-labelledby="tp-t"><div class="rp-box tp-box"><div class="wn-tape" aria-hidden="true"></div><img class="rp-claude" src="'.e(friend_img('max','mic')).'" alt="Max the Listener" width="150" height="260"><div class="rp-body">'
  .'<span class="wn-badge">'.icon('sound').'PRACTICE WORDS</span><h2 id="tp-t" data-tp-title>Send practice words</h2><p class="wn-say" data-tp-sub></p>'
  .'<form method="post" class="tp-form">'.csrf_field().'<input type="hidden" name="action" value="tp_assign"><input type="hidden" name="pupil" data-tp-pupil><input type="hidden" name="lesson" data-tp-lesson><input type="hidden" name="back" value="'.e('?page=qcheck&level='.$level.'&grade='.$grade.'&lesson='.$cur).'">'
  .'<label class="tp-lab">Words to practise <small>(separate with commas; up to 15)</small><textarea name="words" rows="3" maxlength="400" data-tp-words required></textarea></label>'
  .'<p class="muted tp-hint">They appear first in the pupil’s <b>My practice words</b>, where Max helps them say each word. The pupil gets a notification.</p>'
  .'<div class="buttonrow"><button class="btn primary">'.icon('check').'<span data-tp-send>Send</span></button><a class="btn secondary" data-tp-q href="#">'.icon('chart').'See the questions</a><button type="button" class="btn quiet" data-tp-close>Cancel</button></div></form></div><div class="wn-tape wn-tape-b" aria-hidden="true"></div></div></div></section>';
}
function qcheck_view(array $u):void{
 $tid=(int)$u['id'];
 echo hm_head('TEACHING · CLASS RESULTS · LEVELS 2A–7','Class results','BULIG Quest checks every answer. For each lesson, see how many of your pupils got each question right and the wrong answer they chose most. Use it to plan what to read again together. To see one pupil’s answers, open the pupil › Answers and scores.');
 $levels=[2,3,4,9,6,7,8];$level=(int)($_GET['level']??0);$grade=(int)($_GET['grade']??0);$lid=(int)($_GET['lesson']??0);
 /* Start with the lesson your pupils answered most recently. */
 if(!$lid&&!$level){$r=one("SELECT l.id,m.level_id,m.grade_level FROM activity_completion c JOIN teacher_pupils t ON t.pupil_id=c.pupil_id AND t.teacher_id=? JOIN activities a ON a.id=c.activity_id JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id WHERE m.level_id IN (2,3,4,9,6,7,8) AND c.status IN ('completed','approved') ORDER BY c.submitted_at DESC LIMIT 1",[$tid]);if($r){$lid=(int)$r['id'];$level=(int)$r['level_id'];$grade=(int)$r['grade_level'];}}
 if(!in_array($level,$levels,true))$level=6;if($grade<1||$grade>6)$grade=1;
 $keys=answer_keys()['keys']??[];$graded=in_array($level,[6,7,8],true);$kg=$graded?$grade:0;
 $lessons=[];foreach(rows('SELECT l.id,l.position,l.title,l.subtitle FROM lessons l JOIN modules m ON m.id=l.module_id WHERE m.level_id=? AND '.($graded?'m.grade_level=?':'m.grade_level IS NULL').' AND l.published=1 ORDER BY l.position',$graded?[$level,$grade]:[$level]) as $l){
  $has=false;foreach(array_keys($keys) as $k)if(str_starts_with($k,level_family($level).':'.$kg.':'.$l['position'].':')){$has=true;break;}if($has)$lessons[(int)$l['id']]=$l;}
 if(!isset($lessons[$lid]))$lid=$lessons?(int)array_key_first($lessons):0;
 $answered=[];if($lessons)foreach(rows("SELECT a.lesson_id,COUNT(DISTINCT c.pupil_id) n FROM activity_completion c JOIN teacher_pupils t ON t.pupil_id=c.pupil_id AND t.teacher_id=? JOIN activities a ON a.id=c.activity_id WHERE a.lesson_id IN (".implode(',',array_keys($lessons)).") AND c.status IN ('completed','approved') GROUP BY a.lesson_id",[$tid]) as $r)$answered[(int)$r['lesson_id']]=(int)$r['n'];
 echo '<form method="get" class="card pg-filter qc-filter"><input type="hidden" name="page" value="qcheck"><label>Level<select name="level" data-autosubmit>';foreach($levels as $l)echo '<option value="'.$l.'"'.($l===$level?' selected':'').'>'.e(level_label($l)).'</option>';echo '</select></label>';
 echo '<label>Grade<select name="grade" data-autosubmit>'.grade_options((int)$grade);echo '</select></label>';
 echo '<label class="qc-lesson">Lesson<select name="lesson" data-autosubmit>';foreach($lessons as $id=>$l)echo '<option value="'.$id.'"'.($id===$lid?' selected':'').'>'.e(lesson_display_label($level,(int)$l['position']).' · '.$l['subtitle'].' ('.($answered[$id]??0).' answered)').'</option>';echo '</select></label><button class="btn secondary pg-go">Show</button></form>';
 echo qc_heatmap($tid,$level,$grade,$graded,$lid);
 if(!$lid){echo '<section class="empty">'.icon('chart').'<h2>No questions to check here yet.</h2><p>This grade has no lessons with an answer key.</p></section>';return;}
 $acts=rows("SELECT a.* FROM activities a WHERE a.lesson_id=? AND a.published=1 ORDER BY FIELD(a.phase,'pre','learn','post'),a.position",[$lid]);$shown=0;$pupils=0;
 foreach($acts as $a){$key=activity_key($a);if(!$key)continue;$set=l2a_set($a);if(!$set)continue;$bc=l2a_blank_counts($a,$set,lesson_level((int)$a['lesson_id']));
  $done=rows("SELECT c.* FROM activity_completion c JOIN teacher_pupils t ON t.pupil_id=c.pupil_id AND t.teacher_id=? WHERE c.activity_id=? AND c.status IN ('completed','approved')",[$tid,(int)$a['id']]);
  $pupils=max($pupils,count($done));
  $stat=[];foreach($key as $n=>$k)$stat[(int)$n]=['pts'=>0,'of'=>0,'n'=>0,'wrong'=>[]];
  foreach($done as $c){$s=key_score($a,(string)$c['response']);if(!$s)continue;foreach($s['cards'] as $n=>$x){if(!isset($stat[$n]))continue;$st=&$stat[$n];$st['n']++;$st['pts']+=$x['pts'];$st['of']+=$x['of'];if(in_array($x['t'],['choice','card'],true)&&!$x['pts']&&$x['got']!=='')$st['wrong'][$x['got']]=($st['wrong'][$x['got']]??0)+1;unset($st);}}
  $shown++;
  echo '<section class="card qc-act"><div class="qc-head"><h2>'.e($set['module_title']).'</h2><span class="muted">'.e(l1_phase_label($a['phase'])).' · '.count($done).' '.(count($done)===1?'pupil':'pupils').' answered</span></div>';
  if(!$done){echo '<p class="muted">None of your pupils has answered this activity yet.</p></section>';continue;}
  echo '<div class="tablewrap"><table class="qc-table"><thead><tr><th>Question</th><th>Pupils right</th><th>Wrong answer chosen most</th></tr></thead><tbody>';
  foreach($stat as $n=>$st){$k=$key[$n];$pct=$st['of']?(int)round(100*$st['pts']/$st['of']):0;$cls=$pct>=75?'ok':($pct>=50?'part':'no');
   arsort($st['wrong']);$w=$st['wrong']?array_key_first($st['wrong']):null;
   $right=in_array($k['t'],['choice','card'],true)?$st['pts'].' of '.$st['n']:$pct.'% of '.($k['t']==='match'?'pairs':'events');
   echo '<tr class="qc-'.$cls.'"><td><b>'.$n.'.</b> '.e(qc_text($set,$n,$k['t'],$bc[$n-1]??0)).'<small class="qc-ans">Answer: '.e(key_want($k)).'</small></td>';
   echo '<td><span class="qc-bar" role="img" aria-label="'.$pct.' percent right"><i class="qc-fill w'.(int)(round($pct/5)*5).'"></i></span><small>'.e($right).'</small></td>';
   echo '<td>'.($w!==null?'<span class="qc-wrong">'.e($w).' ('.$st['wrong'][$w].')</span>':'<span class="muted">—</span>').($cls==='no'&&$st['n']?'<small class="qc-tip">Read this part of the story again together.</small>':'').'</td></tr>';}
  echo '</tbody></table></div></section>';}
 if(!$shown)echo '<section class="empty">'.icon('chart').'<h2>No marked questions in this lesson.</h2><p>Its answers are written, drawn or read aloud, so you check them in Activity history.</p></section>';
 elseif($pupils)echo '<p class="muted qc-note">'.icon('info').'If almost every pupil “misses” the same question, check the module: the answer key may need a second look.</p>';
}

/** One printable page per pupil for parents and the school head. */
function pupil_report_view(array $u):void{
 $pid=(int)($_GET['id']??0);own_pupil($pid);$p=one('SELECT u.*,pp.grade_level FROM users u JOIN pupils pp ON pp.user_id=u.id WHERE u.id=?',[$pid]);if(!$p)fail('Pupil not found.',404);
 $sec=one('SELECT s.name FROM pupil_sections ps JOIN sections s ON s.id=ps.section_id WHERE ps.pupil_id=? LIMIT 1',[$pid]);$grade=(int)$p['grade_level'];
 $s=progress_stats($pid);$assigned=pupil_start_level($pid);$next=next_learning_lesson($pid);$now=$next?(int)$next['level_id']:$assigned;
 $auto=one("SELECT SUM(c.score) s,SUM(c.max_score) m,COUNT(*) n FROM activity_completion c JOIN activities a ON a.id=c.activity_id JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id WHERE c.pupil_id=? AND m.level_id IN (6,7,8) AND c.max_score>0 AND c.status IN ('completed','approved')",[$pid]);
 $avg=$auto&&(float)$auto['m']>0?(int)round(100*(float)$auto['s']/(float)$auto['m']):null;
 echo '<div class="no-print rp-actions"><a class="btn quiet" href="?page=pupil&amp;id='.$pid.'">'.'Back to '.e(explode(' ',trim((string)$p['name']))[0]).'</a><button type="button" class="btn primary" data-print>'.icon('download').'Print or save as PDF</button></div>';
 echo '<article class="card rp-page"><header class="rp-top"><img src="assets/brand/bulig-quest.webp" alt="BULIG Quest"><div><strong>Progress report</strong><span>'.e(date('F j, Y')).'</span></div></header>';
 echo '<h1 class="rp-name">'.e($p['name']).'</h1><p class="muted rp-who">Grade '.$grade.($sec?' · '.e($sec['name']):'').' · Pupil ID '.e($p['public_id']).' · Teacher: '.e($u['name']).'</p>';
 echo '<div class="rp-kpis"><div><small>Learning now</small><b>'.e($now?level_label($now):'—').'</b>'.($now?'<span>'.e((string)val('SELECT title FROM bulig_levels WHERE id=?',[$now])).'</span>':'').'</div><div><small>Lessons finished</small><b>'.(int)$s['completed'].'</b><span>'.(int)$s['xp'].' XP earned</span></div><div><small>Average score</small><b>'.($avg!==null?$avg.'%':'—').'</b><span>'.($avg!==null?'marked by the answer key':'no marked answers yet').'</span></div></div>';
 /* Lessons finished in each level the pupil has worked in. */
 $lv=rows('SELECT DISTINCT m.level_id FROM activity_completion c JOIN activities a ON a.id=c.activity_id JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id WHERE c.pupil_id=? ORDER BY '.level_order_sql('m.level_id'),[$pid]);
 if($lv){echo '<h2 class="rp-h">Lessons</h2><table class="rp-table"><thead><tr><th>Level</th><th>Finished</th><th>Status</th></tr></thead><tbody>';
  foreach($lv as $r){$L=(int)$r['level_id'];$ls=level_lessons($L,$grade);if(!$ls)continue;$ids=implode(',',array_map(fn($x)=>(int)$x['id'],$ls));$d=(int)val('SELECT COUNT(*) FROM pupil_progress WHERE pupil_id=? AND completed_at IS NOT NULL AND lesson_id IN ('.$ids.')',[$pid]);
   echo '<tr><td>'.e(level_label($L).' · '.(string)val('SELECT title FROM bulig_levels WHERE id=?',[$L])).'</td><td>'.$d.' of '.count($ls).'</td><td>'.($d>=count($ls)?'Finished':($d?'In progress':'Started')).'</td></tr>';}
  echo '</tbody></table>';}
 /* Pre-test and post-test (marked by the answer keys). */
 $tests=rows("SELECT m.level_id,a.phase,SUM(c.score) s,SUM(c.max_score) mx FROM activity_completion c JOIN activities a ON a.id=c.activity_id JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id WHERE c.pupil_id=? AND a.phase IN ('pre','post') AND c.max_score>0 AND c.status IN ('completed','approved') GROUP BY m.level_id,a.phase ORDER BY ".level_order_sql('m.level_id'),[$pid]);
 if($tests){$by=[];foreach($tests as $t)$by[(int)$t['level_id']][$t['phase']]=$t;$n=fn($x)=>rtrim(rtrim(number_format((float)$x,2),'0'),'.');
  echo '<h2 class="rp-h">Pre-test and post-test</h2><table class="rp-table"><thead><tr><th>Level</th><th>Pre-test</th><th>Post-test</th><th>Change</th></tr></thead><tbody>';
  foreach($by as $L=>$t){$pre=$t['pre']??null;$post=$t['post']??null;$pp=$pre?100*$pre['s']/$pre['mx']:null;$qp=$post?100*$post['s']/$post['mx']:null;
   echo '<tr><td>'.e(level_label($L)).'</td><td>'.($pre?$n($pre['s']).' / '.$n($pre['mx']).' ('.round($pp).'%)':'Not yet').'</td><td>'.($post?$n($post['s']).' / '.$n($post['mx']).' ('.round($qp).'%)':'Not yet').'</td><td>'.($pp!==null&&$qp!==null?(($qp-$pp)>=0?'+':'').round($qp-$pp).' points':'—').'</td></tr>';}
  echo '</tbody></table>';}
 /* Level 4: oral reading scored with the module's Phil-IRI table. */
 $reads=[];foreach(rows("SELECT c.rubric_scores,l.subtitle,a.phase FROM activity_completion c JOIN activities a ON a.id=c.activity_id JOIN lessons l ON l.id=a.lesson_id JOIN modules m ON m.id=l.module_id WHERE c.pupil_id=? AND m.level_id=5 AND c.rubric_scores IS NOT NULL ORDER BY l.position,a.position",[$pid]) as $r)if($v=l4_saved_score($r))$reads[]=[$r,$v];
 if($reads){echo '<h2 class="rp-h">Oral reading (Phil-IRI)</h2><table class="rp-table"><thead><tr><th>Passage</th><th>Oral reading score</th><th>Reading level</th></tr></thead><tbody>';
  foreach($reads as [$r,$v])echo '<tr><td>'.e($r['subtitle'].($r['phase']==='pre'?' (pre-test)':($r['phase']==='post'?' (post-test)':''))).'</td><td>'.e((string)$v['score']).'%</td><td>'.e((string)$v['level']).'</td></tr>';
  echo '</tbody></table>';}
 /* The teacher's latest notes. */
 $notes=rows("SELECT c.feedback,a.title,c.reviewed_at FROM activity_completion c JOIN activities a ON a.id=c.activity_id WHERE c.pupil_id=? AND c.feedback IS NOT NULL AND c.feedback<>'' AND c.reviewed_at IS NOT NULL ORDER BY c.reviewed_at DESC LIMIT 4",[$pid]);
 echo '<h2 class="rp-h">Teacher’s notes</h2>';
 if($notes){echo '<ul class="rp-notes">';foreach($notes as $nt)echo '<li><b>'.e($nt['title']).':</b> '.e($nt['feedback']).'</li>';echo '</ul>';}
 echo '<div class="rp-lines" aria-hidden="true"><span></span><span></span></div>';
 echo '<footer class="rp-sign"><div><span></span>Teacher</div><div><span></span>Parent or guardian</div></footer></article>';
}

/* ---------- v230 Weekly teacher summary: every Friday (until Sunday) the teacher gets one note with the week ---------- */
/** The numbers of this week (Monday to now) for one teacher's active pupils. */
function week_summary(int $tid):array{
 $mon=date('Y-m-d',strtotime('monday this week'));
 $ids=array_map('intval',array_column(rows('SELECT u.id FROM users u JOIN teacher_pupils t ON t.pupil_id=u.id WHERE t.teacher_id=? AND u.active=1 AND u.role=\'pupil\'',[$tid]),'id'));
 if(function_exists('is_tester'))$ids=array_values(array_filter($ids,fn($i)=>!is_tester($i)));
 $S=['pupils'=>count($ids),'learned'=>0,'lessons'=>0,'idle'=>[],'verify'=>0,'help'=>0,'from'=>$mon];
 if(!$ids)return $S;$in=implode(',',$ids);
 $on=array_map('intval',array_column(rows("SELECT DISTINCT pupil_id FROM learning_days WHERE pupil_id IN ($in) AND day>=?",[$mon]),'pupil_id'));
 $S['learned']=count($on);
 $S['lessons']=(int)val("SELECT COUNT(*) FROM pupil_progress WHERE pupil_id IN ($in) AND completed_at>=?",[$mon]);
 $S['idle']=array_column(rows("SELECT name FROM users WHERE id IN ($in)".($on?' AND id NOT IN ('.implode(',',$on).')':'').' ORDER BY name LIMIT 50'),'name');
 if(function_exists('rv_ready')&&rv_ready())$S['verify']=(int)val("SELECT COUNT(*) FROM reading_verifications WHERE pupil_id IN ($in) AND state IN ('pending','missing')");
 if(notif_ready())$S['help']=(int)val("SELECT COUNT(*) FROM notifications WHERE user_id=? AND kind='help' AND created_at>=?",[$tid,$mon]);
 return $S;
}
/** One line for the note. */
function week_summary_text(array $S):string{
 $p=fn($n,$a,$b)=>$n.' '.($n===1?$a:$b);
 return $p($S['learned'],'pupil','pupils').' of '.$S['pupils'].' learned this week · '.$p($S['lessons'],'lesson','lessons').' finished · '.(count($S['idle'])?$p(count($S['idle']),'pupil needs','pupils need').' you':'everyone learned').($S['verify']?' · '.$p($S['verify'],'reading','readings').' to verify':'');
}
/** On Friday, Saturday or Sunday, the first visit of the week saves the note (no scheduled task needed). */
function week_summary_note(int $tid):void{
 if((int)date('N')<5||!notif_ready())return;$tag='?page=dashboard&week='.date('o-W').'#week';
 if(val("SELECT 1 FROM notifications WHERE user_id=? AND kind='week' AND url=?",[$tid,$tag]))return;
 $S=week_summary($tid);if(!$S['pupils'])return;
 notify($tid,'week','Your week with your class',week_summary_text($S),$tag);
}
/** The card on the teacher's home on Friday to Sunday, or when opened from the note. */
function week_summary_card(int $tid):string{
 if((int)date('N')<5&&empty($_GET['week']))return '';$S=week_summary($tid);if(!$S['pupils'])return '';
 $idle=$S['idle'];$more=count($idle)>6?' and '.(count($idle)-6).' more':'';
 $tile=fn($ic,$n,$t,$cls='')=>'<div class="wk-t'.($cls?' '.$cls:'').'">'.icon($ic).'<b>'.$n.'</b><span>'.$t.'</span></div>';
 return '<section class="card wk-card" id="week"><div class="ws-hd"><h2>'.icon('cal').'Your week with your class</h2><span class="muted">Since Monday, '.e(date('M j',strtotime($S['from']))).'</span></div>'
  .'<div class="wk-tiles">'.$tile('fire',$S['learned'].'<small>/'.$S['pupils'].'</small>','learned this week').$tile('book',$S['lessons'],'lessons finished').$tile('hand',count($idle),count($idle)===1?'pupil needs you':'pupils need you',count($idle)?'warn':'').$tile('mic',$S['verify'],'readings to verify',$S['verify']?'warn':'').'</div>'
  .($idle?'<p class="wk-idle"><b>Not yet this week:</b> '.e(implode(', ',array_slice($idle,0,6))).e($more).'. A short check-in on Monday helps.</p>':'<p class="wk-idle ok">Everyone learned this week. Well done!</p>')
  .'<div class="wk-acts">'.($S['verify']?'<a class="btn small" href="?page=reading_reviews&amp;show=pending&amp;quick=1">'.icon('play').'Quick review</a>':'').'<a class="btn secondary small" href="?page=qcheck#heatmap">'.icon('chart').'Class heatmap</a></div></section>';
}
