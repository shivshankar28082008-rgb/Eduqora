-- Codevaible Razorpay ₹49 Examination Payment System Migration (004)
-- Engine: InnoDB | Charset: utf8mb4_unicode_ci
--
-- Pricing rule:
--   Course enrollment, notes, certificate generation, PDF download, and QR verification are FREE.
--   Each final examination attempt (including retakes) requires one verified INR 49 (4900 paise) payment.
--
-- Security:
--   Never store card numbers, CVVs, UPI PINs, or gateway secrets in this table.

CREATE TABLE IF NOT EXISTS webdev_exam_payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(128) NOT NULL,
  course_id VARCHAR(64) NOT NULL,
  razorpay_order_id VARCHAR(80) NOT NULL,
  razorpay_payment_id VARCHAR(80) NULL,
  amount_paise INT UNSIGNED NOT NULL DEFAULT 4900,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  payment_status ENUM('created', 'pending', 'verified', 'consumed', 'failed', 'refund_pending', 'refunded') NOT NULL DEFAULT 'created',
  exam_attempt_id VARCHAR(64) NULL,
  receipt_reference VARCHAR(80) NOT NULL,
  failure_reason VARCHAR(255) NULL,
  refund_id VARCHAR(80) NULL,
  refund_status VARCHAR(40) NULL,
  refund_reason VARCHAR(255) NULL,
  refunded_at TIMESTAMP NULL,
  verified_at TIMESTAMP NULL,
  consumed_at TIMESTAMP NULL,
  last_webhook_event_id VARCHAR(96) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webdev_pay_order_id (razorpay_order_id),
  UNIQUE KEY uq_webdev_pay_payment_id (razorpay_payment_id),
  UNIQUE KEY uq_webdev_pay_attempt_id (exam_attempt_id),
  UNIQUE KEY uq_webdev_pay_receipt (receipt_reference),
  INDEX idx_webdev_pay_user_status (user_id, course_id, payment_status, created_at),
  INDEX idx_webdev_pay_status_created (payment_status, created_at),
  CONSTRAINT fk_webdev_pay_course FOREIGN KEY (course_id) REFERENCES webdev_courses(id) ON DELETE CASCADE,
  CONSTRAINT fk_webdev_pay_attempt FOREIGN KEY (exam_attempt_id) REFERENCES webdev_exam_attempts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS webdev_exam_payment_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_id VARCHAR(96) NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  razorpay_order_id VARCHAR(80) NULL,
  razorpay_payment_id VARCHAR(80) NULL,
  processed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_webdev_pay_event_id (event_id),
  INDEX idx_webdev_pay_event_order (razorpay_order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
