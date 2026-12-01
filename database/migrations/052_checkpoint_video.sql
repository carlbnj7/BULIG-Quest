-- BULIG Quest: video at checkpoints (panel revision). Import AFTER 051_content_edits.sql. Safe to import again.
-- A short video is recorded only at checkpoint readings (Pre-Assessment, Post-Assessment), only for pupils whose
-- parent agreed, and only when the teacher turns it on. Only the pupil's teacher and the administrator can watch it.
-- Videos are deleted 30 days after they are recorded.
CREATE TABLE IF NOT EXISTS video_consent (
 pupil_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
 teacher_id BIGINT UNSIGNED NULL,
 agreed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT video_consent_pupil_fk FOREIGN KEY(pupil_id) REFERENCES users(id) ON DELETE CASCADE,
 CONSTRAINT video_consent_teacher_fk FOREIGN KEY(teacher_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS checkpoint_videos (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 completion_id BIGINT UNSIGNED NOT NULL,
 pupil_id BIGINT UNSIGNED NOT NULL,
 activity_id INT UNSIGNED NOT NULL,
 path VARCHAR(255) NOT NULL,
 secs SMALLINT UNSIGNED NOT NULL DEFAULT 0,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 KEY checkpoint_videos_completion (completion_id),
 KEY checkpoint_videos_created (created_at),
 CONSTRAINT checkpoint_videos_pupil_fk FOREIGN KEY(pupil_id) REFERENCES users(id) ON DELETE CASCADE,
 CONSTRAINT checkpoint_videos_activity_fk FOREIGN KEY(activity_id) REFERENCES activities(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
