-- Codevaible Randomized Certification Examination Migration (003)
-- Note: Server startup applies these upgrades idempotently via
-- information_schema checks in src/server/config/database.ts so this
-- migration is safe on both MySQL 8 and MariaDB (Hostinger).
--
-- Manual reference DDL (only run statements for columns/indexes not yet present):

-- 1. Add exam duration column to webdev_courses
ALTER TABLE webdev_courses
  ADD COLUMN duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 90 AFTER total_questions;

-- 2. Add randomized snapshot, timer, draft autosave, and scoring breakdown columns to webdev_exam_attempts
ALTER TABLE webdev_exam_attempts
  ADD COLUMN duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 90 AFTER total_questions,
  ADD COLUMN deadline_at TIMESTAMP NULL AFTER started_at,
  ADD COLUMN option_map_json JSON NULL AFTER question_order_json,
  ADD COLUMN incorrect_count SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER correct_count,
  ADD COLUMN unanswered_count SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER incorrect_count,
  ADD COLUMN auto_submitted TINYINT(1) NOT NULL DEFAULT 0 AFTER passed,
  ADD COLUMN marked_review_json JSON NULL AFTER option_map_json,
  ADD COLUMN draft_answers_json JSON NULL AFTER marked_review_json;

-- 3. Add fast lookup index for active/previous attempts per student
CREATE INDEX idx_webdev_attempts_user_status
  ON webdev_exam_attempts (user_id, course_id, status, created_at);
