<?php
/* v230 BULIG automatic backup. Run once a night from the server's scheduled tasks (cron), for example at 1:00 AM:
     php /home/YOUR-USER/public_html/cron/backup.php
   It saves the whole database (the same file as Print & Download › Full database) as a .sql.gz file in
   storage/backups/auto (not reachable from the web) and keeps the newest 14. The administrator can download the
   latest one from Print & Download › Backup. */
if(PHP_SAPI!=='cli'){http_response_code(403);exit('This runs from the server\'s scheduled tasks only.');}
require __DIR__.'/../app/bootstrap.php';
@set_time_limit(0);
$dir=auto_backup_dir();if(!is_dir($dir)&&!@mkdir($dir,0750,true)&&!is_dir($dir)){fwrite(STDERR,"Cannot make $dir\n");exit(1);}
$name='BULIG-auto-'.date('Y-m-d-His').'.sql.gz';$tmp=$dir.'/.'.$name.'.part';
$gz=gzopen($tmp,'wb6');if(!$gz){fwrite(STDERR,"Cannot write $tmp\n");exit(1);}
try{bulig_sql_dump(function(string $t)use($gz){gzwrite($gz,$t);});}catch(Throwable $e){gzclose($gz);@unlink($tmp);fwrite(STDERR,'Backup failed: '.$e->getMessage()."\n");exit(1);}
gzclose($gz);rename($tmp,$dir.'/'.$name);
$all=auto_backups();foreach(array_slice($all,AUTO_BACKUP_KEEP) as $old)@unlink($dir.'/'.$old['file']);
q('INSERT INTO settings(setting_key,setting_value) VALUES(?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)',['auto_backup_at',date('Y-m-d H:i:s')]);
echo 'Saved '.$name.' ('.round(filesize($dir.'/'.$name)/1048576,1)." MB). Keeping ".min(count($all),AUTO_BACKUP_KEEP)." backups.\n";
