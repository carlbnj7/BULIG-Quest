<?php
/** George's friends (v163). Each friend has a job in BULIG and five poses in assets/images/characters (name-pose.webp).
   "Meet your BULIG friends" shows once, the first time a pupil opens Home: George first, then each friend says hello
   in their own voice (assets/friends.js). Claude the Protector also gives a safety tip on every Home page
   (pupil, teacher, administrator), and looks worried or sad in the sign-in popups. */

/* id, name, title, girl, colour, special pose, job, hello line ({n} = the pupil's first name), voice pitch, voice speed, last-screen pose */
const BULIG_FRIENDS=[
 ['george','George','the Explorer',true,'#0f8a83','map','Your guide on every page',"Hi, {n}! I am George the Explorer, your reading buddy. I will go with you in every lesson. Let’s explore together!",1.12,.95,'cheer'],
 ['max','Max','the Listener',false,'#1e7fd6','mic','Listening and speaking',"Hello! I am Max the Listener. When you see me, tap the microphone and read to me. I love to listen!",1.25,1.02,'cheer'],
 ['dracs','Dracs','the Storyteller',true,'#7a4fc9','book','Stories, Levels 4 to 7',"Hi there! I am Dracs the Storyteller. I will open every story with you. Stories are full of magic!",1.0,.9,'cheer'],
 ['bruno','Bruno','the Helper',false,'#4d9f86','tryagain','Try again after a mistake',"Hey, friend! I am Bruno the Helper. Made a mistake? That is okay! We will try again together.",1.15,.88,'cheer'],
 ['mia','Mia','the Builder',true,'#ef7d14','blocks','Spelling and sounds',"Hi! I am Mia the Builder. Let's build words, one sound at a time!",1.35,1.05,'cheer'],
 ['toby','Toby','the Trailblazer',false,'#2f8f3a','flag','Progress, badges and level-ups',"Hello! I am Toby the Trailblazer. Every lesson you finish, we climb higher together!",.95,1.0,'cheer'],
 ['zion','Zion','the Star Keeper',false,'#c62828','emblem','Your Star Jar, stars and ranks',"Hello! I am Zion the Star Keeper. Every star you earn goes in your Star Jar. Play again to get 3 stars, and I will give you a new rank emblem!",.85,.93,'cheer'],   /* v216 */
 ['arah','Arah','the Streak Keeper',true,'#e2508f','calendar','Your reading streak and calendar',"Hi! I am Arah the Streak Keeper. Read a little every day, and I will keep your flame burning!",1.22,1.0,'cheer'],
 ['roxanne','Roxanne','the Timekeeper',true,'#e58a00','time','Reading time and breaks',"Tick, tock! I am Roxanne the Timekeeper. I time your reading, I count your goal for today, and I tell you when it is time for a short break.",1.45,1.08,'cheer'],
 ['kai','Kai','the Messenger',false,'#2f5fd0','letter','Notifications and messages',"Special delivery! I am Kai the Messenger. When there is news for you, I bring it to you right away. Look for me on the bell!",1.05,1.06,'cheer'],
 ['sofie','Sofie','the Stylist',true,'#0ea5c6','mirror','Your profile, your picture and ReadCam',"Hi! I am Sofie the Stylist. On your profile page, I help you pick a picture that looks just like you! At the Pre-Test and Post-Test, I turn on ReadCam so your teacher can see you read.",1.4,1.0,'cheer'],
 ['claude','Claude','the Protector',false,'#1d2f5c','shield','Keeping your account safe',"Hello! I am Claude the Protector. I keep your account safe. Never share your password with anyone!",.78,.9,'thumbs'],
 /* v178 */
 ['bob','Bob','the Worker',false,'#f2a900','blueprint','New updates in BULIG Quest',"Hi, {n}! I am Bob the Worker. When BULIG Quest gets something new, I work on it and I tell you about it first!",.9,1.0,'cheer'],
 /* v199 */
 ['jeepy','Jeepy','the Jeepney',false,'#2f5fd0','thumbs','Your ride on the road map',"Beep beep! Hello, {n}! I am Jeepy the Jeepney. Hop in! I will drive you through every level of BULIG Quest. Finish your lessons and we go to the next stop!",.92,1.04,'cheer'],
];

function friend_img(string $id,string $pose):string{return $id==='george'?char_src('george',$pose):'assets/images/characters/'.$id.'-'.$pose.'.webp?v=2';}
function jeepy_met(int $uid):bool{try{return (bool)val('SELECT 1 FROM settings WHERE setting_key=?',['jeepy_met_'.$uid]);}catch(Throwable $e){return true;}}
function friends_met(int $uid):bool{try{return (bool)val('SELECT 1 FROM settings WHERE setting_key=?',['friends_met_'.$uid]);}catch(Throwable $e){return true;}}
/** Met: the friends, and George too (she says hello first). */
function friends_mark_met(int $uid):void{
 foreach(['friends_met_','george_met_','jarvis_met_','jeepy_met_'] as $k)q('INSERT INTO settings(setting_key,setting_value) VALUES(?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)',[$k.$uid,date('Y-m-d H:i:s')]);
}

/** The pupil's own boy or girl picture is only on the reading ladder and the lesson map. Everywhere else a friend shows up:
   George by default (sign-in hello, loading, the lesson buddy), Toby for saving lessons offline, Claude for
   "Save me on this device" and signing out, Roxanne for reminders and breaks. */
function friends_tour_fix(?array $cu,array $m):array{
 if(!$cu||$cu['role']!=='pupil')return $m;
 $m['char']=friend_img('george','cheer');$m['hi']=friend_img('george','hello');
 $m['pals']=['dl'=>friend_img('toby','thumbs'),'dlDone'=>friend_img('toby','cheer'),'save'=>friend_img('claude','shield'),'bye'=>friend_img('claude','hello'),'remind'=>friend_img('roxanne','time'),'rest'=>friend_img('roxanne','time')];
 return $m;
}
/** The sign-in page: the friends take turns, two at a time (assets/login.js). */
function login_friend_pairs():array{
 $p=[['toby','cheer','george','hello'],['max','hello','dracs','hello'],['bruno','thumbs','mia','hello'],['zion','cheer','arah','hello'],['roxanne','hello','claude','thumbs'],['kai','hello','sofie','hello']];
 return array_map(fn($x)=>['a'=>friend_img($x[0],$x[1]),'b'=>friend_img($x[2],$x[3])],$p);
}
/** A friend says something on their own page (v166): Arah on My calendar, Zion and Toby on My achievements, Toby on
   the reading board, Claude in Settings, Kai on Notifications, Sofie on My profile (v169), Bruno after a wrong answer, and on each lesson's first screen the friend of
   that level (Max: Level 1, Mia: Levels 2A-3, Roxanne: Level 4, Dracs: Levels 5-7). */
function friend_say(string $id,string $pose,string $text,bool $float=true):string{
 $f=null;foreach(BULIG_FRIENDS as $x)if($x[0]===$id)$f=$x;if(!$f)return '';
 /* like George: the whole friend, no box; on a page the friend stands at the bottom right (tap for the message again) */
 return '<aside class="fs-say fs-'.$id.' '.($float?'fs-float':'fs-inline').'"'.($float?' data-fs':'').'><img src="'.e(friend_img($id,$pose)).'" alt="" width="120" height="150" loading="lazy"><div class="fs-bub" role="status"><b>'.e($f[1].' '.$f[2]).'</b><span>'.e($text).'</span></div></aside>';
}
/** Kai on the Notifications page: how many new notes there are. */
function kai_say(int $n):string{
 return friend_say('kai',$n?'letter':'thumbs',$n?'Special delivery! You have '.$n.' new '.($n===1?'note':'notes').'. Tap one to open it.':'You are all caught up! I will bring you new notes when they come.');
}
function level_friend(int $lv):string{
 $lv=level_family($lv);   // 3B: Mia, like 3A
 if($lv===1)return friend_say('max','mic','Hi! I am Max the Listener. In Level 1 we listen and speak. When you see the microphone, tap it and talk to me!');
 if(in_array($lv,[2,3,4],true))return friend_say('mia','blocks','Hi! I am Mia the Builder. Let’s build words, one sound at a time!');
 if($lv===5)return friend_say('dracs','book','Hi! I am Dracs the Storyteller. Let’s read a story together. Max reads it first, then you read it to him!');   // v216 Roxanne shows only while the pupil reads
 if($lv>=6)return friend_say('dracs','book','Hi there! I am Dracs the Storyteller. Let’s open this story together. Stories are full of magic!');
 return '';
}

function arah_say(int $pid):string{
 $n=(int)(progress_stats($pid)['current_streak']??0);
 return friend_say('arah','calendar',$n>1?'You learned '.$n.' days in a row! Come back tomorrow to keep your flame burning.':($n===1?'You learned today! Come back tomorrow and your flame will grow.':'Let’s start a new streak today! Read a little every day and I will mark your calendar.'));
}
function toby_say(int $pid):string{
 $n=(int)val('SELECT COUNT(*) FROM pupil_badges WHERE pupil_id=?',[$pid]);
 return friend_say('toby','thumbs',$n?'You have '.$n.' '.($n===1?'badge':'badges').' so far! Every badge is a step up the trail.':'Your first badge comes after your first activity. Let’s go, trailblazer!',false);
}
/** Roxanne on Today's goal: how the day is going. */
function roxanne_goal(int $n,int $goal):string{
 $done=$n>=$goal;$say=$done?'Tick, tock, goal done! See you tomorrow.':($n?'Tick, tock! Only '.($goal-$n).' more today.':'Tick, tock! A little reading every day.');
 return '<div class="rx-goal"><img src="'.e(friend_img('roxanne',$done?'cheer':'time')).'" alt="" width="58" height="64"><span><b>Roxanne the Timekeeper</b>'.e($say).'</span></div>';
}
/** Roxanne beside the Level 4 recorder: she times the reading (l1.js changes what she says). */
function roxanne_timer():string{
 return '<div class="rx-timer" data-rx data-time="'.e(friend_img('roxanne','time')).'" data-go="'.e(friend_img('roxanne','point')).'" data-done="'.e(friend_img('roxanne','cheer')).'"><img src="'.e(friend_img('roxanne','time')).'" alt="" width="64" height="70"><span data-rx-say>I am Roxanne the Timekeeper. I will time your reading. Tap the microphone when you are ready!</span></div>';
}

/** My profile: all the friends' faces and "Meet my friends again" (the introduction plays again on Home). */
function friends_again_card():string{
 $f='';foreach(BULIG_FRIENDS as $x)$f.='<img src="'.e(friend_img($x[0],'hello')).'" alt="'.e($x[1].' '.$x[2]).'" title="'.e($x[1].' '.$x[2]).'" width="44" height="60" loading="lazy">';
 return '<section class="card fa-card"><div><h2>My BULIG friends</h2><p class="muted">Want to hear them say hello again? Meet all '.count(BULIG_FRIENDS).' friends one more time.</p></div><div class="fa-faces" aria-hidden="true">'.$f.'</div><a class="btn primary" href="?page=dashboard&amp;meet=1">'.icon('replay').'Meet my friends again</a></section>';
}
function friends_again_row():string{return '<a class="st-row" href="?page=dashboard&amp;meet=1"><span class="st-ic st-g">'.icon('replay').'</span><span class="st-t"><b>Meet my friends again</b><small>George and the BULIG friends say hello again</small></span>'.icon('chev','st-chev').'</a>';}
/** <meta name="bulig-friends"> for assets/friends.js: only for a pupil who has not met the friends yet. */
function friends_meta(?array $cu):string{
 $again=($_GET['meet']??'')==='1'&&($_GET['page']??'dashboard')==='dashboard';   // v170: "Meet my friends again"
 if(!$cu||$cu['role']!=='pupil')return '';
 /* v199: a pupil who met the friends before meets only the new friend, Jeepy the Jeepney, once */
 $only=!$again&&friends_met((int)$cu['id'])?(jeepy_met((int)$cu['id'])?null:'jeepy'):'';
 if($only===null)return '';
 $list=array_map(fn($f)=>['id'=>$f[0],'name'=>$f[1],'title'=>$f[2],'girl'=>$f[3],'c'=>$f[4],'job'=>$f[6],'line'=>$f[7],'pitch'=>$f[8],'rate'=>$f[9],
  'hello'=>friend_img($f[0],'hello'),'special'=>friend_img($f[0],$f[5]),'last'=>friend_img($f[0],$f[10])],$only?array_values(array_filter(BULIG_FRIENDS,fn($f)=>$f[0]===$only)):BULIG_FRIENDS);
 /* Jarvis the Robot (v171) hosts it: he opens, presents each friend and closes, in a jolly robot voice. */
 $host=['name'=>'Jarvis','title'=>'the Robot','hello'=>jarvis_img('hello'),'point'=>jarvis_img('point'),'idea'=>jarvis_img('idea'),'cheer'=>jarvis_img('cheer'),'thumbs'=>jarvis_img('thumbs')];
 return '<meta name="bulig-friends" content="'.e(json_encode(['name'=>explode(' ',trim((string)$cu['name']))[0],'tour'=>!tour_seen((int)$cu['id']),'only'=>$only?1:0,'host'=>$host,'friends'=>$list])).'">';
}

/** Claude the Protector's safety tip on each Home page: a different tip and pose each day. */
function claude_tip(array $u):string{
 $tips=['pupil'=>['Keep your password a secret. Only you, your teacher and your family should know it.','Using a shared computer or phone? Tap Sign out when you are done.','Never tell your password to a friend, even a best friend.','Someone knows your password? Tell your teacher. They can make you a new one.'],
  'teacher'=>['Never share your password, even with another teacher.','Using a school computer? Sign out before you leave it.','Keep printed sign-in tickets in a safe place, away from other pupils.','A pupil forgot their password? Open the pupil, then Account, and make a new ticket.'],
  'admin'=>['Keep your password secret. Never write it down near the computer.','Open Account check every week: it finds turned-off and doubled accounts.','A teacher left the school? Move their pupils, then turn the account off.','Download a backup before every update.']][$u['role']]??[];
 if(!$tips)return '';$d=(int)date('z');$pose=['hello','shield','thumbs'][$d%3];
 return '<aside class="cl-tip" aria-label="Safety tip from Claude the Protector"><img src="'.e(friend_img('claude',$pose)).'" alt="" width="60" height="100" loading="lazy"><div><b>Claude the Protector</b><span>'.e($tips[$d%count($tips)]).'</span></div></aside>';
}
/** Claude in the sign-in popups: worried after a wrong password, sad when the account must wait. */
function claude_pop(string $pose):string{return '<img class="lgn-claude lgn-claude-'.$pose.'" src="'.e(friend_img('claude',$pose)).'" alt="" width="92" height="160">';}
