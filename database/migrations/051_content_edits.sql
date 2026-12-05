-- Panel revision (Mr. Partos): a dynamic system. The Administrator changes modules and activities inside BULIG Quest
-- (Content > Modules and activities). Card text, read-aloud words, choices, pictures and answer keys that are changed
-- are kept here and laid over the module files when a card is shown and scored. "Reset to original" removes the row.
-- Import AFTER 050_class_tools.sql. Safe to import again.
CREATE TABLE IF NOT EXISTS content_edits (
 activity_id INT UNSIGNED NOT NULL PRIMARY KEY,
 cards LONGTEXT NULL,
 answer_key LONGTEXT NULL,
 original LONGTEXT NULL,
 added TINYINT(1) NOT NULL DEFAULT 0,
 updated_by BIGINT UNSIGNED NULL,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY content_edits_updated (updated_at),
 CONSTRAINT content_edits_activity_fk FOREIGN KEY(activity_id) REFERENCES activities(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
