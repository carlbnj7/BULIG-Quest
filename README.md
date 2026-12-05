# BULIG Quest

**Bukidnon's Unified Literacy and Intervention Gateway** · *Read, Play, Grow*

BULIG Quest is a gamified reading web app for Grade 1 to Grade 6 pupils of DepEd Division of Bukidnon. Pupils answer the BULIG reading modules level by level, read aloud with a microphone, and earn stars, XP and badges. Teachers follow every pupil's progress, and administrators manage the schools, the teachers and the learning content.

Developer: **Carl Benedict H. Miculob** ([@carlbnj7](https://github.com/carlbnj7))

## Who uses it

| User | What they do |
|---|---|
| **Pupil** | Opens lessons on the road map, answers activities, reads aloud with Word Coach, practises hard words, reads Story Time, and earns stars, XP, ranks and badges. Can message only their own teacher. |
| **Teacher** | Adds pupils and sections, prints sign-in tickets, verifies readings and ReadCam videos, sees the class heatmap and reading growth, sends practice words, and prints report cards, certificates and the Section Data Report. |
| **Administrator** | Manages schools, teachers, levels, modules and activities. Sees school reports, reading growth by grade, compares schools, reads the activity log and downloads backups. |

## Main features

- **Reading levels and modules:** Level 1 to Level 7, with pre-tests, lessons and post-tests. The next level opens at 80% or more.
- **Word Coach:** the pupil reads aloud, and each word turns green when it is read right. The recording stays for the teacher to verify.
- **ReadCam:** a short video at the Pre-Test and Post-Test, so the teacher can confirm who did the reading. Only the pupil's own teacher can watch it, and it is deleted after 30 days.
- **Reading Check:** places new pupils on a starting level.
- **Class heatmap, reading speed and reading growth:** every pupil and lesson at a glance, words per minute, and pre-test to post-test growth.
- **Weekly teacher summary** and a **Needs you today** list on Teacher Home.
- **Print Centre:** sign-in tickets, report cards, certificates, parent progress cards and the Section Data Report.
- **Offline lessons:** a saved level can be answered without internet. The answers upload when the internet is back.
- **Messages:** safe chat with a word filter. Pupils message only their teacher.
- **Guided tours:** every page has a short tour with the BULIG friends.
- **Automatic backups:** the server can save the database every night.

## Built with

PHP 8 (no framework) · MySQL or MariaDB · HTML, CSS and JavaScript · Web Speech API · MediaRecorder (camera and microphone) · Service Worker (offline and installable app) · Hostinger web hosting with HTTPS

## Install on a computer (XAMPP or Laragon)

1. Put the project folder in `htdocs` (XAMPP) or `www` (Laragon), and start Apache and MySQL.
2. In phpMyAdmin, make an empty database named `DEPED_BULIG` with `utf8mb4_unicode_ci`.
3. Import **`live-update/BULIG-v218-FRESH-INSTALL.sql`**, then import the update files in `database/migrations/` that come after it, in order.
4. Check `config/database.php`. On a computer it uses host `127.0.0.1`, database `DEPED_BULIG`, user `root` and a blank password. On the live server, the real settings stay only on the server and are never put in update files.
5. Run `CREATE-ADMIN.bat` (or `php tools/create_admin.php`) to make the first administrator.
6. Open `http://localhost/<folder>/public/` and sign in.

Needs PHP 8.1 or newer with PDO MySQL and fileinfo, and MySQL 8 or MariaDB 10.6 or newer. The microphone and camera work only on `localhost` or HTTPS.

## Update the live site

Updates are uploaded as ZIP files with only the changed files. `config/config.php` and `config/database.php` are never inside them. If an update needs a database change, the SQL file is named with it. See `UPGRADE.md` and `docs/DEVELOPER-GUIDE.md`.

**Scheduled tasks on the server (cron):**

| Task | When | Command |
|---|---|---|
| Phone reminders | every 15 minutes | `php /home/YOUR-USER/public_html/cron/notify.php` |
| Database backup | once a night | `php /home/YOUR-USER/public_html/cron/backup.php` |

## Automatic tests

```
python3 tests/run_tests.py
```

The tests build a separate test database, run every page for each user, and remove the test database at the end. Set `BULIG_TEST_DB_USER` and `BULIG_TEST_DB_PASS` for a local test account. After changing CSS or JavaScript, run `python3 tools/update_checker.py`.

## Privacy and safety

- Passwords are hashed, and each user also has a 4-number Secret Code.
- Real pupil records never go into the repository, screenshots or update files. Sample names only.
- Voice recordings are deleted after 60 days and ReadCam videos after 30 days.
- Every page checks the user's role, and teachers see only their own pupils.

## Documentation

- `docs/BULIG-User-Manual.pdf`: how pupils, teachers and administrators use BULIG Quest.
- `docs/BULIG-Technical-Manual.pdf`: the technical manual.
- `docs/DEVELOPER-GUIDE.md`: project structure, tests and making updates.

© 2026 BULIG Quest · DepEd Division of Bukidnon
