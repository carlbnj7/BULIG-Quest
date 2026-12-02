<?php
/* Video at checkpoints (panel revision: "video recording while they are reading").
 * - Only at checkpoint readings: the Pre-Assessment and the Post-Assessment of each level (activity phase pre/post).
 * - Only when the teacher turns it on (Readings page › Video at checkpoints), for all the teacher's pupils.
 * - Small video (about 360p, up to 2½ minutes). No camera, or the camera is not allowed: the pupil still answers and the teacher sees “No video”.
 * - Offline: the video waits on the phone with the answer and is sent when the internet is back.
 * - Only the pupil's own teacher can watch it (v227: not the administrator). Videos are deleted 30 days after they are recorded.
 * Needs 052_checkpoint_video.sql. Without it nothing changes. */

const CPV_DAYS=30;
const CPV_MAX_BYTES=12000000;
function cpv_ready():bool{static $ok=null;if($ok===null){try{$ok=(bool)one("SHOW TABLES LIKE 'checkpoint_videos'")&&(bool)one("SHOW TABLES LIKE 'video_consent'");if(!$ok){cpv_install();$ok=(bool)one("SHOW TABLES LIKE 'checkpoint_videos'")&&(bool)one("SHOW TABLES LIKE 'video_consent'");}}catch(Throwable $e){$ok=false;}}return $ok;}
/** v227 The two video tables are made automatically when 052_checkpoint_video.sql was not imported (same as the SQL; plain keys if the links cannot be made). */
function cpv_install():void{
 $t1='video_consent (pupil_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,teacher_id BIGINT UNSIGNED NULL,agreed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP';
 $t2='checkpoint_videos (id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,completion_id BIGINT UNSIGNED NOT NULL,pupil_id BIGINT UNSIGNED NOT NULL,activity_id INT UNSIGNED NOT NULL,path VARCHAR(255) NOT NULL,secs SMALLINT UNSIGNED NOT NULL DEFAULT 0,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,KEY checkpoint_videos_completion (completion_id),KEY checkpoint_videos_created (created_at),KEY checkpoint_videos_pupil (pupil_id)';
 $end=') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
 foreach([[$t1,',CONSTRAINT video_consent_pupil_fk FOREIGN KEY(pupil_id) REFERENCES users(id) ON DELETE CASCADE'],[$t2,',CONSTRAINT checkpoint_videos_pupil_fk FOREIGN KEY(pupil_id) REFERENCES users(id) ON DELETE CASCADE']] as [$t,$fk]){
  try{q('CREATE TABLE IF NOT EXISTS '.$t.$fk.$end);}catch(Throwable $e){try{q('CREATE TABLE IF NOT EXISTS '.$t.$end);}catch(Throwable $e2){}}}
}
function cpv_dir():string{return l1_recordings_dir().'/video';}
function cpv_teacher_on(int $tid):bool{try{return (string)val('SELECT setting_value FROM settings WHERE setting_key=?',['cpv_on_'.$tid])==='1';}catch(Throwable $e){return false;}}
function cpv_consent(int $pid):bool{return cpv_ready()&&(bool)val('SELECT 1 FROM video_consent WHERE pupil_id=?',[$pid]);}
/** A checkpoint reading this pupil records with video: one of the pupil's teachers turned it on. */
function cpv_allowed(int $pid,?array $a):bool{
 if(!$a||!cpv_ready()||!in_array((string)($a['phase']??''),['pre','post'],true))return false;
 /* v225 Test as Pupil: the teacher sees the camera too when their own switch is on (no consent needed: it is the teacher). */
 /* v227 Test as Pupil: the teacher always sees the camera at checkpoints, so they can try it (no switch or consent needed: it is the teacher). */
 if(function_exists('is_tester')&&is_tester($pid))return true;
 /* v227 no per-pupil ticks: the teacher's one switch turns video on for the whole class (consent is handled outside the app). */
 foreach(rows('SELECT teacher_id FROM teacher_pupils WHERE pupil_id=?',[$pid]) as $t)if(cpv_teacher_on((int)$t['teacher_id']))return true;
 return false;
}
/** <meta> for the activity page; assets/cpv.js shows the camera only when this is present. */
/** v226d Test as Pupil: why the camera is not shown (so the teacher can fix it). '' when it is shown or not a checkpoint. */
function cpv_why_not(int $pid,?array $a):string{
 if(!$a||!in_array((string)($a['phase']??''),['pre','post'],true))return '';
 if(!cpv_ready())return 'The database part is missing: ask the administrator to import 052_checkpoint_video.sql.';
 if(function_exists('is_tester')&&is_tester($pid)){$dev=(int)(val('SELECT dev_id FROM studio_testers WHERE pupil_id=?',[$pid])?:0);
  if(!$dev||!cpv_teacher_on($dev))return 'Your ReadCam switch is off. Turn it on in Verify Readings › ReadCam, then Save.';}
 return '';
}
function cpv_meta(?array $u):string{
 if(!$u||(($u['role']??'')!=='pupil'&&!(function_exists('is_tester')&&is_tester((int)$u['id'])))||($_GET['page']??'')!=='lesson')return '';
 $aid=(int)($_GET['activity']??0)?:(int)($GLOBALS['bulig_cur_activity']??0);if(!$aid)return '';
 try{$a=one('SELECT id,phase FROM activities WHERE id=?',[$aid]);}catch(Throwable $e){return '';}
 if(cpv_allowed((int)$u['id'],$a))return '<meta name="bulig-cpv" content="150"><script defer src="'.asset_url('cpv.js').'"></script>';
 if(function_exists('is_tester')&&is_tester((int)$u['id'])&&($w=cpv_why_not((int)$u['id'],$a))!=='')return '<meta name="bulig-cpv-off" content="'.e($w).'"><script defer src="'.asset_url('cpv.js').'"></script>';
 return '';
}

/** Called after the answer is saved (same transaction). A missing or bad video never stops the answer. */
function cpv_capture(int $cid,array $a):void{
 $data=(string)($_POST['cp_video']??'');if(!cpv_ready())return;
 $c=one('SELECT pupil_id FROM activity_completion WHERE id=?',[$cid]);if(!$c)return;$pid=(int)$c['pupil_id'];
 if(!cpv_allowed($pid,$a))return;
 /* v227 the camera was off or not allowed: the teacher is told there is no video */
 if($data===''){if(!empty($_POST['cp_video_off']))q('INSERT INTO settings(setting_key,setting_value) VALUES(?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)',['cpv_off_'.$cid,date('Y-m-d H:i:s')]);return;}
 if(!preg_match('~^data:video/(webm|mp4|x-matroska)(?:;codecs=[a-z0-9.,"\- ]+)?;base64,([A-Za-z0-9+/=]+)$~i',$data,$m))return;
 $bin=base64_decode($m[2],true);if($bin===false||strlen($bin)<1000||strlen($bin)>CPV_MAX_BYTES)return;
 $head=substr($bin,0,12);if(str_starts_with($head,"\x1A\x45\xDF\xA3"))$ext='webm';elseif(substr($head,4,4)==='ftyp')$ext='mp4';else return;
 $dir=cpv_dir().'/'.$pid;if(!is_dir($dir)&&!@mkdir($dir,0750,true)&&!is_dir($dir))return;
 $name=(int)$a['id'].'-'.date('YmdHis').'-'.bin2hex(random_bytes(4)).'.'.$ext;
 if(@file_put_contents($dir.'/'.$name,$bin,LOCK_EX)===false)return;
 foreach(rows('SELECT id,path FROM checkpoint_videos WHERE completion_id=?',[$cid]) as $old){@unlink(cpv_dir().'/'.$old['path']);q('DELETE FROM checkpoint_videos WHERE id=?',[$old['id']]);}
 q('INSERT INTO checkpoint_videos(completion_id,pupil_id,activity_id,path,secs) VALUES(?,?,?,?,?)',[$cid,$pid,(int)$a['id'],$pid.'/'.$name,max(0,min(600,(int)($_POST['cp_video_secs']??0)))]);
 /* The video shows the reading, so an attempt without a voice file can still be verified by the teacher. */
 if(function_exists('rv_latest')&&($r=rv_latest($cid))&&$r['state']==='missing')q("UPDATE reading_verifications SET state='pending' WHERE id=?",[$r['id']]);
}
function cpv_for(int $cid):?array{return cpv_ready()?one('SELECT * FROM checkpoint_videos WHERE completion_id=? ORDER BY id DESC LIMIT 1',[$cid]):null;}
/** Deletes videos older than 30 days (files and rows). Runs when a teacher opens the Readings page. */
function cpv_cleanup():void{
 if(!cpv_ready())return;
 foreach(rows('SELECT id,path FROM checkpoint_videos WHERE created_at<NOW()-INTERVAL '.CPV_DAYS.' DAY LIMIT 200') as $v){@unlink(cpv_dir().'/'.$v['path']);q('DELETE FROM checkpoint_videos WHERE id=?',[$v['id']]);}
}

/** ?page=cp_video&id= : only the pupil's own teacher watches it (byte ranges for phones). */
function cpv_serve(array $u):never{
 if(!cpv_ready())fail('Video not found.',404);
 $v=one('SELECT * FROM checkpoint_videos WHERE id=?',[(int)($_GET['id']??0)]);if(!$v)fail('Video not found.',404);
 if($u['role']!=='teacher')fail('Video not found.',404);own_pupil((int)$v['pupil_id']);
 if(!preg_match('~^\d+/\d+-\d{14}-[0-9a-f]{8}\.(webm|mp4)$~',(string)$v['path'],$m))fail('Video not found.',404);
 $f=cpv_dir().'/'.$v['path'];if(!is_file($f))fail('This video was already deleted.',404);
 while(ob_get_level())ob_end_clean();
 $size=filesize($f);$start=0;$end=$size-1;
 header('Content-Type: '.($m[1]==='mp4'?'video/mp4':'video/webm'));header('Accept-Ranges: bytes');header('Cache-Control: private, no-store');header('X-Content-Type-Options: nosniff');header('Content-Disposition: inline');
 if(preg_match('~^bytes=(\d*)-(\d*)$~',(string)($_SERVER['HTTP_RANGE']??''),$r)){
  if($r[1]===''&&$r[2]!==''){$start=max(0,$size-(int)$r[2]);}else{$start=(int)$r[1];if($r[2]!=='')$end=min($end,(int)$r[2]);}
  if($start>$end||$start>=$size){http_response_code(416);header('Content-Range: bytes */'.$size);exit;}
  http_response_code(206);header('Content-Range: bytes '.$start.'-'.$end.'/'.$size);}
 header('Content-Length: '.($end-$start+1));
 $h=fopen($f,'rb');fseek($h,$start);$left=$end-$start+1;while($left>0&&!feof($h)){$chunk=fread($h,min(65536,$left));echo $chunk;$left-=strlen($chunk);}fclose($h);exit;
}

/** The video player inside a Readings card. */
function cpv_player(int $cid):string{
 $v=cpv_for($cid);
 if(!$v){try{$off=val('SELECT 1 FROM settings WHERE setting_key=?',['cpv_off_'.$cid]);}catch(Throwable $e){$off=false;}
  return $off?'<div class="cpv-player cpv-none"><h3>'.icon('camera').'No video</h3><p>The camera was off or not allowed during this checkpoint reading, so you cannot see who was reading. You may ask the pupil to read again with you.</p></div>':'';}
 $left=max(0,CPV_DAYS-(int)floor((time()-strtotime((string)$v['created_at']))/86400));
 return '<div class="cpv-player"><h3>'.icon('camera').'ReadCam video</h3><p>Checkpoint video'.((int)$v['secs']?' · '.(int)$v['secs'].' seconds':'').'. Only you, the pupil’s teacher, can watch it. It is deleted in '.$left.' day'.($left===1?'':'s').'.</p>'
  .'<video controls playsinline preload="metadata" controlslist="nodownload noremoteplayback" disablepictureinpicture oncontextmenu="return false" src="?page=cp_video&amp;id='.(int)$v['id'].'"></video></div>';
}

/** Readings page card: the teacher turns video at checkpoints on or off for the whole class. */
function cpv_settings_card(array $u):string{
 if(!cpv_ready())return '<section class="card cpv-card"><h2>'.icon('camera').' ReadCam</h2><p class="muted">Ask your administrator to import <b>052_checkpoint_video.sql</b> to use ReadCam, the video at checkpoints.</p></section>';
 $on=cpv_teacher_on((int)$u['id']);$open=!empty($_GET['cpv']);
 $h='<details class="card cpv-card" id="cpv"'.($open?' open':'').'><summary><span>'.icon('camera').'<b>ReadCam</b><small>'.($on?'On · for all your pupils':'Off · pupils read with their voice').'</small></span><span class="cpv-state '.($on?'on':'').'">'.($on?'On':'Off').'</span></summary>';
 $h.='<p class="muted"><b>ReadCam</b> records a short video of the pupil reading, so you can confirm who did the reading. When it is on, the Pre-Assessment and Post-Assessment readings of all your pupils also record a short video (up to 2½ minutes). Daily lessons stay voice only. Turn it on only after the parents of your class agreed to video. Only you can watch the videos (not even the administrator), and they are deleted after '.CPV_DAYS.' days.</p>';
 $h.='<form method="post" class="cpv-form">'.csrf_field().'<input type="hidden" name="action" value="cpv_save">';
 $h.='<label class="cpv-switch"><input type="checkbox" name="on" value="1"'.($on?' checked':'').'> Turn on ReadCam (video at the Pre-Assessment and Post-Assessment)</label>';
 return $h.'<button class="btn primary">'.icon('check').'Save</button></form></details>';
}
function cpv_action(string $action):never{
 $u=require_role('teacher');if(!cpv_ready())fail('Import 052_checkpoint_video.sql first.');
 q('INSERT INTO settings(setting_key,setting_value) VALUES(?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)',['cpv_on_'.$u['id'],!empty($_POST['on'])?'1':'0']);
 audit('video_settings',!empty($_POST['on'])?'on':'off');
 flash('ReadCam saved.');go('?page=reading_reviews&cpv=1#cpv');
}
