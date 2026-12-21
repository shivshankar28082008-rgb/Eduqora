-- Codevaible Web Development Course & Automatic Certificate System
-- Engine: InnoDB | Charset: utf8mb4_unicode_ci

CREATE TABLE IF NOT EXISTS webdev_courses (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  slug VARCHAR(96) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  objectives_json JSON NULL,
  requirements_json JSON NULL,
  passing_score TINYINT UNSIGNED NOT NULL DEFAULT 70,
  total_questions SMALLINT UNSIGNED NOT NULL DEFAULT 100,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS webdev_modules (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  course_id VARCHAR(64) NOT NULL,
  slug VARCHAR(64) NOT NULL,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webdev_module_slug (course_id, slug),
  INDEX idx_webdev_modules_course_order (course_id, sort_order),
  CONSTRAINT fk_webdev_module_course FOREIGN KEY (course_id) REFERENCES webdev_courses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS webdev_notes (
  id VARCHAR(96) NOT NULL PRIMARY KEY,
  course_id VARCHAR(64) NOT NULL,
  module_id VARCHAR(64) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  title VARCHAR(190) NOT NULL,
  explanation LONGTEXT NOT NULL,
  syntax TEXT NOT NULL,
  code_example LONGTEXT NOT NULL,
  expected_output LONGTEXT NOT NULL,
  important_points_json JSON NULL,
  sort_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webdev_note_slug (module_id, slug),
  INDEX idx_webdev_notes_module_order (module_id, sort_order),
  INDEX idx_webdev_notes_course (course_id),
  CONSTRAINT fk_webdev_note_course FOREIGN KEY (course_id) REFERENCES webdev_courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_webdev_note_module FOREIGN KEY (module_id) REFERENCES webdev_modules(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS webdev_enrollments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  course_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(128) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(40) NULL,
  country VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  college_name VARCHAR(190) NULL,
  completed_note_ids_json JSON NULL,
  status ENUM('enrolled', 'in_progress', 'completed') NOT NULL DEFAULT 'enrolled',
  enrolled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webdev_enrollment_user_course (user_id, course_id),
  INDEX idx_webdev_enrollments_course (course_id, status),
  INDEX idx_webdev_enrollments_enrolled_at (enrolled_at),
  CONSTRAINT fk_webdev_enroll_course FOREIGN KEY (course_id) REFERENCES webdev_courses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS webdev_questions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  course_id VARCHAR(64) NOT NULL,
  module_id VARCHAR(64) NOT NULL,
  question_number SMALLINT UNSIGNED NOT NULL,
  question_text TEXT NOT NULL,
  options_json JSON NOT NULL,
  correct_index TINYINT UNSIGNED NOT NULL,
  explanation TEXT NOT NULL,
  difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webdev_question_num (course_id, question_number),
  INDEX idx_webdev_questions_module (module_id, is_active),
  CONSTRAINT fk_webdev_q_course FOREIGN KEY (course_id) REFERENCES webdev_courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_webdev_q_module FOREIGN KEY (module_id) REFERENCES webdev_modules(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS webdev_exam_attempts (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  course_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(128) NOT NULL,
  enrollment_id BIGINT UNSIGNED NULL,
  question_order_json JSON NOT NULL,
  status ENUM('in_progress', 'submitted', 'expired') NOT NULL DEFAULT 'in_progress',
  total_questions SMALLINT UNSIGNED NOT NULL DEFAULT 100,
  answered_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  correct_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  html_correct TINYINT UNSIGNED NOT NULL DEFAULT 0,
  html_total TINYINT UNSIGNED NOT NULL DEFAULT 35,
  css_correct TINYINT UNSIGNED NOT NULL DEFAULT 0,
  css_total TINYINT UNSIGNED NOT NULL DEFAULT 35,
  js_correct TINYINT UNSIGNED NOT NULL DEFAULT 0,
  js_total TINYINT UNSIGNED NOT NULL DEFAULT 30,
  score_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  passing_score TINYINT UNSIGNED NOT NULL DEFAULT 70,
  passed TINYINT(1) NOT NULL DEFAULT 0,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_webdev_attempts_user (user_id, course_id, created_at),
  INDEX idx_webdev_attempts_status (status, passed),
  CONSTRAINT fk_webdev_attempt_course FOREIGN KEY (course_id) REFERENCES webdev_courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_webdev_attempt_enroll FOREIGN KEY (enrollment_id) REFERENCES webdev_enrollments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS webdev_exam_answers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  attempt_id VARCHAR(64) NOT NULL,
  question_id VARCHAR(64) NOT NULL,
  selected_index TINYINT UNSIGNED NOT NULL,
  is_correct TINYINT(1) NOT NULL DEFAULT 0,
  answered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webdev_answer_attempt_q (attempt_id, question_id),
  INDEX idx_webdev_answers_attempt (attempt_id),
  CONSTRAINT fk_webdev_ans_attempt FOREIGN KEY (attempt_id) REFERENCES webdev_exam_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_webdev_ans_question FOREIGN KEY (question_id) REFERENCES webdev_questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS webdev_certificates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  certificate_id VARCHAR(48) NOT NULL UNIQUE,
  course_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(128) NOT NULL,
  enrollment_id BIGINT UNSIGNED NULL,
  attempt_id VARCHAR(64) NULL,
  student_name VARCHAR(160) NOT NULL,
  course_title VARCHAR(180) NOT NULL,
  score_percent DECIMAL(5,2) NOT NULL,
  completion_date DATE NOT NULL,
  issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  verification_url VARCHAR(255) NOT NULL,
  pdf_file_path VARCHAR(255) NULL,
  status ENUM('valid', 'revoked') NOT NULL DEFAULT 'valid',
  revoked_at TIMESTAMP NULL,
  revoked_reason VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webdev_cert_user_course (user_id, course_id),
  INDEX idx_webdev_cert_status (status, issued_at),
  CONSTRAINT fk_webdev_cert_course FOREIGN KEY (course_id) REFERENCES webdev_courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_webdev_cert_enroll FOREIGN KEY (enrollment_id) REFERENCES webdev_enrollments(id) ON DELETE SET NULL,
  CONSTRAINT fk_webdev_cert_attempt FOREIGN KEY (attempt_id) REFERENCES webdev_exam_attempts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
