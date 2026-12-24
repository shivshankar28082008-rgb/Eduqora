import crypto from 'crypto';
import Razorpay from 'razorpay';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import {
  executeMutation,
  executeQuery,
  getDatabaseStatus,
  withMysqlTransaction,
} from '../config/database';
import { WEBDEV_COURSE_ID, WEBDEV_EXAM_CONFIG } from '../data/webdevCourseData';
import {
  getCourseConfigByIdOrDefault,
  isValidPaymentForCourse,
  resolveCourseConfig,
} from '../data/courseRegistry';
import { resolvePublicOrigin } from './certificateService';

export const EXAM_FEE_PAISE = WEBDEV_EXAM_CONFIG.examFeePaise; // 4900 (WebDev default)
export const EXAM_FEE_INR = WEBDEV_EXAM_CONFIG.examFeeInr; // 49 (WebDev default)
export const EXAM_FEE_CURRENCY = WEBDEV_EXAM_CONFIG.currency; // 'INR'

export type PaymentStatus =
  | 'created'
  | 'pending'
  | 'verified'
  | 'consumed'
  | 'failed'
  | 'refund_pending'
  | 'refunded';

export type RazorpayMode = 'test' | 'live' | 'unconfigured';

export interface PaymentRecordPublic {
  id: number;
  orderId: string;
  paymentId: string | null;
  amountPaise: number;
  amountInr: number;
  currency: string;
  status: PaymentStatus;
  examAttemptId: string | null;
  receiptReference: string;
  failureReason: string | null;
  refundId: string | null;
  refundStatus: string | null;
  verifiedAt: string | null;
  consumedAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RazorpayConfigStatus {
  configured: boolean;
  webhookConfigured: boolean;
  mode: RazorpayMode;
  publicKeyId: string | null;
  feeInr: number;
  amountPaise: number;
  currency: string;
  siteUrl: string;
  webhookUrl: string;
}

function cleanEnv(val?: string): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getRazorpayCredentials(): {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
} {
  return {
    keyId: cleanEnv(process.env.RAZORPAY_KEY_ID),
    keySecret: cleanEnv(process.env.RAZORPAY_KEY_SECRET),
    webhookSecret: cleanEnv(process.env.RAZORPAY_WEBHOOK_SECRET),
  };
}

function detectMode(keyId: string, keySecret: string): RazorpayMode {
  if (!keyId || !keySecret) return 'unconfigured';
  if (keyId.startsWith('rzp_live_')) return 'live';
  if (keyId.startsWith('rzp_test_')) return 'test';
  // Non-standard test prefix in dev environments still treated conservatively as test
  return 'test';
}

export function getRazorpayConfigStatus(courseIdInput?: string): RazorpayConfigStatus {
  const courseCfg = resolveCourseConfig(courseIdInput);
  const { keyId, keySecret, webhookSecret } = getRazorpayCredentials();
  const configured = Boolean(keyId && keySecret);
  const siteUrl = resolvePublicOrigin();
  return {
    configured,
    webhookConfigured: Boolean(webhookSecret),
    mode: detectMode(keyId, keySecret),
    publicKeyId: configured ? keyId : null,
    feeInr: courseCfg.examFeeInr,
    amountPaise: courseCfg.examFeePaise,
    currency: courseCfg.currency,
    siteUrl,
    webhookUrl: `${siteUrl}/api/razorpay/webhook`,
  };
}

function createRazorpayClient(): { client: Razorpay; keyId: string; keySecret: string; mode: RazorpayMode } {
  const { keyId, keySecret } = getRazorpayCredentials();
  if (!keyId || !keySecret) {
    const err = new Error(
      'Razorpay payment gateway is not configured yet. Please ask the administrator to configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'RAZORPAY_NOT_CONFIGURED';
    throw err;
  }
  return {
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
    keySecret,
    mode: detectMode(keyId, keySecret),
  };
}

function assertMysqlAvailable(): void {
  const status = getDatabaseStatus();
  if (!status.connected) {
    const err = new Error(
      'Database connection is currently unavailable. Please try again shortly.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }
}

function safeTimingEqualHex(expectedHex: string, providedHex: string): boolean {
  if (!expectedHex || !providedHex) return false;
  const cleanProvided = providedHex.trim().toLowerCase();
  const cleanExpected = expectedHex.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(cleanProvided) || cleanProvided.length !== cleanExpected.length) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(
      Buffer.from(cleanExpected, 'hex'),
      Buffer.from(cleanProvided, 'hex')
    );
  } catch {
    return false;
  }
}

export function computePaymentSignature(orderId: string, paymentId: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const { keySecret } = getRazorpayCredentials();
  if (!keySecret || !orderId || !paymentId || !signature) return false;
  const expected = computePaymentSignature(orderId, paymentId, keySecret);
  return safeTimingEqualHex(expected, signature);
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signature: string
): boolean {
  const { webhookSecret } = getRazorpayCredentials();
  if (!webhookSecret || !signature) return false;
  const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
  const expected = crypto.createHmac('sha256', webhookSecret).update(bodyBuf).digest('hex');
  return safeTimingEqualHex(expected, signature);
}

function toIsoStringNullable(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  const s = String(val);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(s)) {
    return `${s.replace(' ', 'T')}Z`;
  }
  return s;
}

function mapPaymentRow(row: RowDataPacket): PaymentRecordPublic {
  const amountPaise = Number(row.amount_paise ?? 0);
  return {
    id: Number(row.id),
    orderId: String(row.razorpay_order_id),
    paymentId: row.razorpay_payment_id ? String(row.razorpay_payment_id) : null,
    amountPaise,
    amountInr: Number((amountPaise / 100).toFixed(2)),
    currency: String(row.currency || EXAM_FEE_CURRENCY),
    status: String(row.payment_status) as PaymentStatus,
    examAttemptId: row.exam_attempt_id ? String(row.exam_attempt_id) : null,
    receiptReference: String(row.receipt_reference),
    failureReason: row.failure_reason ? String(row.failure_reason) : null,
    refundId: row.refund_id ? String(row.refund_id) : null,
    refundStatus: row.refund_status ? String(row.refund_status) : null,
    verifiedAt: toIsoStringNullable(row.verified_at),
    consumedAt: toIsoStringNullable(row.consumed_at),
    refundedAt: toIsoStringNullable(row.refunded_at),
    createdAt: toIsoStringNullable(row.created_at) || new Date().toISOString(),
    updatedAt: toIsoStringNullable(row.updated_at) || new Date().toISOString(),
  };
}

function isProtectedFromFailureStatus(status: string): boolean {
  return status === 'verified' || status === 'consumed' || status === 'refund_pending' || status === 'refunded';
}

function isValidExamPaymentAmountAndCurrency(
  amountPaise: unknown,
  currency: unknown,
  courseId?: string | null,
  historicalAmountPaise?: number | null
): boolean {
  const courseCfg = getCourseConfigByIdOrDefault(courseId || WEBDEV_COURSE_ID);
  if (courseCfg.examFeePaise <= 0) {
    // Allow historical paid orders (e.g. legacy WebDev ₹49 records) to reconcile/refund safely
    const expected = Number(historicalAmountPaise || 0);
    return (
      expected > 0 &&
      Number(amountPaise) === expected &&
      String(currency || '').toUpperCase() === courseCfg.currency
    );
  }
  return isValidPaymentForCourse(courseCfg, amountPaise, currency);
}

function getExpectedCapturePaise(courseId: string | null | undefined, rowAmountPaise: unknown): number {
  const courseCfg = getCourseConfigByIdOrDefault(courseId || WEBDEV_COURSE_ID);
  return courseCfg.examFeePaise > 0 ? courseCfg.examFeePaise : Number(rowAmountPaise || 0);
}

class RazorpayExamPaymentService {
  /**
   * Reconciles a single order against the live Razorpay API when possible.
   * Never downgrades a verified, consumed, or refunded payment to failed.
   */
  private async reconcileOrderWithRazorpay(orderId: string): Promise<PaymentRecordPublic | null> {
    const cfg = getRazorpayConfigStatus();
    if (!cfg.configured) {
      const rows = await executeQuery<RowDataPacket[]>(
        'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? LIMIT 1',
        [orderId]
      );
      return rows[0] ? mapPaymentRow(rows[0]) : null;
    }

    const existingRows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? LIMIT 1',
      [orderId]
    );
    const current = existingRows[0];
    if (!current) return null;

    if (isProtectedFromFailureStatus(String(current.payment_status))) {
      return mapPaymentRow(current);
    }

    try {
      const { client } = createRazorpayClient();
      const paymentsResp: any = await client.orders.fetchPayments(orderId);
      const items: any[] = Array.isArray(paymentsResp?.items) ? paymentsResp.items : [];

      const orderCourseCfg = getCourseConfigByIdOrDefault(String(current.course_id || WEBDEV_COURSE_ID));
      const storedAmountPaise = Number(current.amount_paise || 0);
      const capturePaise = getExpectedCapturePaise(orderCourseCfg.id, storedAmountPaise);
      const captured = items.find(
        (p) =>
          p &&
          String(p.status) === 'captured' &&
          isValidExamPaymentAmountAndCurrency(p.amount, p.currency, orderCourseCfg.id, storedAmountPaise)
      );

      if (captured) {
        return await withMysqlTransaction(async (conn) => {
          const [lockedRows] = await conn.execute<RowDataPacket[]>(
            'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? FOR UPDATE',
            [orderId]
          );
          const locked = lockedRows[0];
          if (!locked) return null;
          if (isProtectedFromFailureStatus(String(locked.payment_status))) {
            return mapPaymentRow(locked);
          }

          await conn.execute(
            `UPDATE webdev_exam_payments
             SET razorpay_payment_id = COALESCE(razorpay_payment_id, ?),
                 payment_status = 'verified',
                 verified_at = COALESCE(verified_at, CURRENT_TIMESTAMP),
                 failure_reason = NULL,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [String(captured.id), locked.id]
          );

          const [updatedRows] = await conn.execute<RowDataPacket[]>(
            'SELECT * FROM webdev_exam_payments WHERE id = ? LIMIT 1',
            [locked.id]
          );
          return updatedRows[0] ? mapPaymentRow(updatedRows[0]) : null;
        });
      }

      // Check if an authorized payment is awaiting capture
      const authorized = items.find(
        (p) =>
          p &&
          String(p.status) === 'authorized' &&
          isValidExamPaymentAmountAndCurrency(p.amount, p.currency, orderCourseCfg.id, storedAmountPaise)
      );
      if (authorized && capturePaise > 0) {
        try {
          await client.payments.capture(
            String(authorized.id),
            capturePaise,
            orderCourseCfg.currency
          );
          return await this.reconcileOrderWithRazorpay(orderId);
        } catch {
          await executeMutation(
            `UPDATE webdev_exam_payments
             SET payment_status = 'pending',
                 razorpay_payment_id = COALESCE(razorpay_payment_id, ?),
                 updated_at = CURRENT_TIMESTAMP
             WHERE razorpay_order_id = ? AND payment_status IN ('created', 'failed')`,
            [String(authorized.id), orderId]
          );
        }
      } else if (items.length > 0 && items.every((p) => String(p.status) === 'failed')) {
        const lastFail = items[items.length - 1];
        const reason = String(lastFail?.error_description || lastFail?.error_reason || 'Payment failed at gateway.').slice(0, 240);
        await executeMutation(
          `UPDATE webdev_exam_payments
           SET payment_status = 'failed',
               razorpay_payment_id = COALESCE(razorpay_payment_id, ?),
               failure_reason = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE razorpay_order_id = ? AND payment_status IN ('created', 'pending')`,
          [String(lastFail?.id || '') || null, reason, orderId]
        );
      }
    } catch (err) {
      // Do not falsely mark a payment as failed if Razorpay API is momentarily unreachable
      console.warn('[Razorpay Reconcile] Skipping live check for order:', orderId, (err as Error)?.message || err);
    }

    const refreshed = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? LIMIT 1',
      [orderId]
    );
    return refreshed[0] ? mapPaymentRow(refreshed[0]) : null;
  }

  async getStudentPaymentOverview(userId: string, courseIdInput?: string) {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);
    const cfg = getRazorpayConfigStatus(courseCfg.id);

    const rows = await executeQuery<RowDataPacket[]>(
      `SELECT * FROM webdev_exam_payments
       WHERE user_id = ? AND course_id = ?
       ORDER BY created_at DESC
       LIMIT 15`,
      [userId, courseCfg.id]
    );

    // Check if there is an active unconsumed created/pending order to reconcile automatically
    const latestPending = rows.find(
      (r) =>
        (r.payment_status === 'created' || r.payment_status === 'pending') &&
        !r.exam_attempt_id
    );
    if (latestPending && cfg.configured) {
      await this.reconcileOrderWithRazorpay(String(latestPending.razorpay_order_id));
    }

    // Re-read fresh rows after potential recovery
    const freshRows = await executeQuery<RowDataPacket[]>(
      `SELECT * FROM webdev_exam_payments
       WHERE user_id = ? AND course_id = ?
       ORDER BY created_at DESC
       LIMIT 15`,
      [userId, courseCfg.id]
    );
    const payments = freshRows.map(mapPaymentRow);

    const isFreeCourse = courseCfg.examFeePaise <= 0;
    const readyPayment = isFreeCourse
      ? null
      : payments.find(
          (p) =>
            p.status === 'verified' &&
            !p.examAttemptId &&
            p.amountPaise === courseCfg.examFeePaise &&
            p.currency === courseCfg.currency
        ) || null;

    const pendingOrder = isFreeCourse
      ? null
      : !readyPayment
      ? payments.find(
          (p) => (p.status === 'created' || p.status === 'pending') && !p.examAttemptId
        ) || null
      : null;

    return {
      configured: cfg.configured,
      webhookConfigured: cfg.webhookConfigured,
      mode: cfg.mode,
      feeInr: courseCfg.examFeeInr,
      amountPaise: courseCfg.examFeePaise,
      currency: courseCfg.currency,
      siteUrl: cfg.siteUrl,
      webhookUrl: cfg.webhookUrl,
      readyPayment,
      pendingOrder,
      recentPayments: payments,
    };
  }

  async createExamOrder(userId: string, courseIdInput?: string) {
    assertMysqlAvailable();
    const courseCfg = resolveCourseConfig(courseIdInput);
    if (courseCfg.examFeePaise <= 0) {
      const err = new Error(
        `${courseCfg.title} is FREE — no payment is required to start the final examination.`
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = 400;
      err.code = 'COURSE_IS_FREE';
      throw err;
    }

    // 1. Validate student enrollment & ensure no unexpired active attempt or existing unused verified payment
    const precheck = await withMysqlTransaction(async (conn) => {
      const [enrollRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_enrollments WHERE user_id = ? AND course_id = ? FOR UPDATE',
        [userId, courseCfg.id]
      );
      const enrollment = enrollRows[0];
      if (!enrollment) {
        const err = new Error(
          `Please enroll in ${courseCfg.title} before paying for the examination.`
        ) as Error & { statusCode?: number };
        err.statusCode = 403;
        throw err;
      }

      // Check for an active unexpired in_progress attempt
      const [openAttempts] = await conn.execute<RowDataPacket[]>(
        `SELECT id, started_at, deadline_at, duration_minutes
         FROM webdev_exam_attempts
         WHERE user_id = ? AND course_id = ? AND status = 'in_progress'
         ORDER BY created_at DESC LIMIT 1`,
        [userId, courseCfg.id]
      );
      if (openAttempts[0]) {
        const oa = openAttempts[0];
        const durationMin = Number(oa.duration_minutes || courseCfg.durationMinutes);
        const deadlineMs = oa.deadline_at
          ? new Date(toIsoStringNullable(oa.deadline_at) || 0).getTime()
          : new Date(toIsoStringNullable(oa.started_at) || 0).getTime() + durationMin * 60_000;
        if (Date.now() <= deadlineMs) {
          const err = new Error(
            'You already have an active examination attempt in progress. Please resume it instead of paying again.'
          ) as Error & { statusCode?: number; code?: string };
          err.statusCode = 409;
          err.code = 'ACTIVE_EXAM_EXISTS';
          throw err;
        }
      }

      // Check for an already verified unused payment for this course
      const [readyRows] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM webdev_exam_payments
         WHERE user_id = ? AND course_id = ?
           AND payment_status = 'verified'
           AND exam_attempt_id IS NULL
           AND amount_paise = ?
           AND currency = ?
         ORDER BY verified_at DESC LIMIT 1`,
        [userId, courseCfg.id, courseCfg.examFeePaise, courseCfg.currency]
      );
      if (readyRows[0]) {
        return {
          kind: 'already_paid' as const,
          enrollment,
          payment: mapPaymentRow(readyRows[0]),
        };
      }

      // Check for a recent open order (< 30 mins) matching exact authoritative price to prevent duplicate order creation
      const [openOrders] = await conn.execute<RowDataPacket[]>(
        `SELECT * FROM webdev_exam_payments
         WHERE user_id = ? AND course_id = ?
           AND payment_status IN ('created', 'pending')
           AND exam_attempt_id IS NULL
           AND amount_paise = ?
           AND currency = ?
           AND created_at >= DATE_SUB(NOW(), INTERVAL 30 MINUTE)
         ORDER BY created_at DESC LIMIT 1`,
        [userId, courseCfg.id, courseCfg.examFeePaise, courseCfg.currency]
      );

      return {
        kind: openOrders[0] ? ('reuse_candidate' as const) : ('create_new' as const),
        enrollment,
        openOrder: openOrders[0] ? mapPaymentRow(openOrders[0]) : null,
      };
    });

    if (precheck.kind === 'already_paid') {
      return {
        alreadyPaid: true,
        payment: precheck.payment,
      };
    }

    // Ensure Razorpay credentials are configured before creating/reusing orders
    const { client, keyId, mode } = createRazorpayClient();

    if (precheck.kind === 'reuse_candidate' && precheck.openOrder) {
      // Reconcile with Razorpay first in case the student already completed payment before closing the tab
      const reconciled = await this.reconcileOrderWithRazorpay(precheck.openOrder.orderId);
      if (reconciled && reconciled.status === 'verified' && !reconciled.examAttemptId) {
        return {
          alreadyPaid: true,
          payment: reconciled,
        };
      }
      if (reconciled && (reconciled.status === 'created' || reconciled.status === 'pending')) {
        return {
          alreadyPaid: false,
          reused: true,
          orderId: reconciled.orderId,
          amountPaise: courseCfg.examFeePaise,
          feeInr: courseCfg.examFeeInr,
          currency: courseCfg.currency,
          receiptReference: reconciled.receiptReference,
          keyId,
          mode,
          courseTitle: courseCfg.title,
          prefill: {
            name: String(precheck.enrollment.full_name || ''),
            email: String(precheck.enrollment.email || ''),
          },
        };
      }
    }

    // Create a brand new order using strictly authoritative server-side fee (e.g. 4900 paise WebDev / 900 paise Java)
    const receiptReference = `${courseCfg.receiptPrefix}_${crypto.randomBytes(10).toString('hex')}`;
    const order = await client.orders.create({
      amount: courseCfg.examFeePaise,
      currency: courseCfg.currency,
      receipt: receiptReference,
      notes: {
        course_id: courseCfg.id,
        course_title: courseCfg.title,
        user_id: userId,
        purpose: `${courseCfg.receiptPrefix}_final_exam_attempt`,
        site_url: resolvePublicOrigin(),
      },
    });

    const orderId = String(order.id);
    if (Number(order.amount) !== courseCfg.examFeePaise || String(order.currency).toUpperCase() !== courseCfg.currency) {
      const err = new Error('Gateway returned unexpected order amount or currency.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 502;
      throw err;
    }

    await executeMutation(
      `INSERT INTO webdev_exam_payments
         (user_id, course_id, razorpay_order_id, amount_paise, currency, payment_status, receipt_reference)
       VALUES (?, ?, ?, ?, ?, 'created', ?)`,
      [userId, courseCfg.id, orderId, courseCfg.examFeePaise, courseCfg.currency, receiptReference]
    );

    return {
      alreadyPaid: false,
      reused: false,
      orderId,
      amountPaise: courseCfg.examFeePaise,
      feeInr: courseCfg.examFeeInr,
      currency: courseCfg.currency,
      receiptReference,
      keyId,
      mode,
      courseTitle: courseCfg.title,
      prefill: {
        name: String(precheck.enrollment.full_name || ''),
        email: String(precheck.enrollment.email || ''),
      },
    };
  }

  async verifyCheckoutPayment(
    userId: string,
    input: { orderId: string; paymentId: string; signature: string }
  ): Promise<{ verified: true; alreadyVerified: boolean; payment: PaymentRecordPublic }> {
    assertMysqlAvailable();
    const { client } = createRazorpayClient();

    // 1. Strict HMAC-SHA256 signature verification
    const signatureOk = verifyRazorpayPaymentSignature(
      input.orderId,
      input.paymentId,
      input.signature
    );
    if (!signatureOk) {
      const err = new Error('Invalid payment signature. Verification rejected.') as Error & {
        statusCode?: number;
        code?: string;
      };
      err.statusCode = 400;
      err.code = 'INVALID_SIGNATURE';
      throw err;
    }

    // 2. Check ownership & idempotency before calling Razorpay API
    const preRows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? LIMIT 1',
      [input.orderId]
    );
    const existing = preRows[0];
    if (!existing) {
      const err = new Error('Payment order record not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
    if (String(existing.user_id) !== userId) {
      const err = new Error('You do not have permission to verify this payment.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }
    const orderCourseCfg = getCourseConfigByIdOrDefault(String(existing.course_id || WEBDEV_COURSE_ID));
    const storedAmountPaise = Number(existing.amount_paise || 0);
    const capturePaise = getExpectedCapturePaise(orderCourseCfg.id, storedAmountPaise);
    if (
      !isValidExamPaymentAmountAndCurrency(
        existing.amount_paise,
        existing.currency,
        orderCourseCfg.id,
        storedAmountPaise
      )
    ) {
      const err = new Error('Payment order amount or currency mismatch.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 400;
      throw err;
    }
    if (existing.payment_status === 'verified' || existing.payment_status === 'consumed') {
      return {
        verified: true,
        alreadyVerified: true,
        payment: mapPaymentRow(existing),
      };
    }

    // 3. Cross-verify authoritative payment status & amount directly with Razorpay API
    let remotePayment: any;
    try {
      remotePayment = await client.payments.fetch(input.paymentId);
    } catch {
      const err = new Error(
        'Unable to confirm payment status with Razorpay right now. Please check status again shortly.'
      ) as Error & { statusCode?: number };
      err.statusCode = 502;
      throw err;
    }

    if (
      String(remotePayment.order_id) !== input.orderId ||
      !isValidExamPaymentAmountAndCurrency(
        remotePayment.amount,
        remotePayment.currency,
        orderCourseCfg.id,
        storedAmountPaise
      )
    ) {
      const err = new Error('Gateway payment details do not match this examination order.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 400;
      throw err;
    }

    let remoteStatus = String(remotePayment.status || '');
    if (remoteStatus === 'authorized' && capturePaise > 0) {
      // Auto-capture if Razorpay account uses manual capture
      try {
        const captured = await client.payments.capture(
          input.paymentId,
          capturePaise,
          orderCourseCfg.currency
        );
        remoteStatus = String(captured.status || 'captured');
      } catch {
        // Leave pending for webhook/reconciliation
      }
    }

    if (remoteStatus !== 'captured') {
      await executeMutation(
        `UPDATE webdev_exam_payments
         SET payment_status = ?,
             razorpay_payment_id = COALESCE(razorpay_payment_id, ?),
             failure_reason = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE razorpay_order_id = ? AND payment_status IN ('created', 'pending')`,
        [
          remoteStatus === 'failed' ? 'failed' : 'pending',
          input.paymentId,
          remoteStatus === 'failed'
            ? String(remotePayment.error_description || 'Payment failed.').slice(0, 240)
            : null,
          input.orderId,
        ]
      );
      const err = new Error(
        remoteStatus === 'failed'
          ? 'Payment failed at the gateway. Please retry.'
          : 'Payment is awaiting confirmation from your bank. Please check payment status in a moment.'
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = remoteStatus === 'failed' ? 402 : 202;
      err.code = remoteStatus === 'failed' ? 'PAYMENT_FAILED' : 'PAYMENT_PENDING';
      throw err;
    }

    // 4. Atomically persist verified payment
    const saved = await withMysqlTransaction(async (conn) => {
      const [lockedRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? FOR UPDATE',
        [input.orderId]
      );
      const locked = lockedRows[0];
      if (!locked) {
        const err = new Error('Payment order not found.') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }
      if (String(locked.user_id) !== userId) {
        const err = new Error('Payment does not belong to this student.') as Error & {
          statusCode?: number;
        };
        err.statusCode = 403;
        throw err;
      }
      if (locked.payment_status === 'verified' || locked.payment_status === 'consumed') {
        return { alreadyVerified: true, payment: mapPaymentRow(locked) };
      }

      if (locked.payment_status === 'refunded' || locked.payment_status === 'refund_pending') {
        const err = new Error('This payment has already been refunded and cannot authorize an exam.') as Error & {
          statusCode?: number;
        };
        err.statusCode = 409;
        throw err;
      }

      await conn.execute(
        `UPDATE webdev_exam_payments
         SET razorpay_payment_id = ?,
             payment_status = 'verified',
             verified_at = COALESCE(verified_at, CURRENT_TIMESTAMP),
             failure_reason = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [input.paymentId, locked.id]
      );

      const [updatedRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM webdev_exam_payments WHERE id = ? LIMIT 1',
        [locked.id]
      );
      return { alreadyVerified: false, payment: mapPaymentRow(updatedRows[0]) };
    });

    return {
      verified: true,
      alreadyVerified: saved.alreadyVerified,
      payment: saved.payment,
    };
  }

  async getPaymentStatusForStudent(userId: string, orderId: string): Promise<PaymentRecordPublic> {
    assertMysqlAvailable();
    const rows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? LIMIT 1',
      [orderId]
    );
    const existing = rows[0];
    if (!existing) {
      const err = new Error('Payment order not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
    if (String(existing.user_id) !== userId) {
      const err = new Error('You do not have permission to view this payment.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }

    const reconciled = await this.reconcileOrderWithRazorpay(orderId);
    return reconciled || mapPaymentRow(existing);
  }

  /**
   * Safely records a client-reported failure or dismissal.
   * Reconciles with Razorpay first and NEVER downgrades a verified/consumed/refunded payment!
   */
  async markPaymentAttemptFailed(
    userId: string,
    orderId: string,
    reason?: string
  ): Promise<PaymentRecordPublic> {
    assertMysqlAvailable();
    const rows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? LIMIT 1',
      [orderId]
    );
    const existing = rows[0];
    if (!existing) {
      const err = new Error('Payment order not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
    if (String(existing.user_id) !== userId) {
      const err = new Error('You do not have permission to update this payment.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }

    // Double-check gateway status before marking failed (protects against race/browser glitch)
    const reconciled = await this.reconcileOrderWithRazorpay(orderId);
    if (reconciled && isProtectedFromFailureStatus(reconciled.status)) {
      return reconciled;
    }

    const safeReason = (reason || 'Payment was not completed.').trim().slice(0, 240);
    await executeMutation(
      `UPDATE webdev_exam_payments
       SET payment_status = 'failed',
           failure_reason = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE razorpay_order_id = ? AND payment_status IN ('created', 'pending')`,
      [safeReason, orderId]
    );

    const updated = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? LIMIT 1',
      [orderId]
    );
    return mapPaymentRow(updated[0]);
  }

  async handleWebhook(
    rawBody: Buffer,
    signature: string,
    eventIdHeader?: string
  ): Promise<{ handled: boolean; duplicate: boolean; eventType: string }> {
    assertMysqlAvailable();
    const { webhookSecret } = getRazorpayCredentials();
    if (!webhookSecret) {
      const err = new Error('Razorpay webhook secret is not configured on the server.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 503;
      throw err;
    }

    if (!rawBody || rawBody.length === 0) {
      const err = new Error('Empty webhook payload.') as Error & { statusCode?: number };
      err.statusCode = 400;
      throw err;
    }

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      const err = new Error('Invalid Razorpay webhook signature.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 400;
      throw err;
    }

    let payload: any;
    try {
      payload = JSON.parse(rawBody.toString('utf8'));
    } catch {
      const err = new Error('Invalid webhook JSON payload.') as Error & { statusCode?: number };
      err.statusCode = 400;
      throw err;
    }

    const eventType = String(payload?.event || 'unknown')
      .replace(/[^a-zA-Z0-9._-]/g, '')
      .slice(0, 80) || 'unknown';
    const paymentEntity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;
    const refundEntity = payload?.payload?.refund?.entity;

    const orderId = String(
      paymentEntity?.order_id || orderEntity?.id || refundEntity?.notes?.order_id || ''
    ).trim();
    const paymentId = String(
      paymentEntity?.id || refundEntity?.payment_id || ''
    ).trim();

    const sanitizedHeaderId = (eventIdHeader || '').replace(/[^A-Za-z0-9_-]/g, '').trim();
    const eventId = (
      sanitizedHeaderId ||
      crypto
        .createHash('sha256')
        .update(rawBody)
        .digest('hex')
    ).slice(0, 96);

    let captureCandidate: { paymentId: string; orderId: string; courseId: string; amountPaise: number } | null = null;

    const outcome = await withMysqlTransaction(async (conn) => {
      // Idempotency check: deduplicate webhook events atomically inside the same transaction
      const [insEvent] = await conn.execute<ResultSetHeader>(
        `INSERT IGNORE INTO webdev_exam_payment_events
           (event_id, event_type, razorpay_order_id, razorpay_payment_id)
         VALUES (?, ?, ?, ?)`,
        [eventId, eventType, orderId || null, paymentId || null]
      );
      if (insEvent.affectedRows === 0) {
        return { handled: false, duplicate: true, eventType };
      }

      if (!orderId && !paymentId) {
        return { handled: false, duplicate: false, eventType };
      }

      let rows: RowDataPacket[] = [];
      if (orderId) {
        [rows] = await conn.execute<RowDataPacket[]>(
          'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? FOR UPDATE',
          [orderId]
        );
      } else if (paymentId) {
        [rows] = await conn.execute<RowDataPacket[]>(
          'SELECT * FROM webdev_exam_payments WHERE razorpay_payment_id = ? FOR UPDATE',
          [paymentId]
        );
      }

      const row = rows[0];
      if (!row) {
        return { handled: false, duplicate: false, eventType };
      }

      const currentStatus = String(row.payment_status);
      const rowCourseId = String(row.course_id || WEBDEV_COURSE_ID);
      const rowStoredAmountPaise = Number(row.amount_paise || 0);

      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        const entityAmount = paymentEntity?.amount ?? orderEntity?.amount_paid ?? row.amount_paise;
        const entityCurrency = paymentEntity?.currency ?? orderEntity?.currency ?? row.currency;
        if (!isValidExamPaymentAmountAndCurrency(entityAmount, entityCurrency, rowCourseId, rowStoredAmountPaise)) {
          console.warn(
            `[Razorpay Webhook] amount/currency mismatch event=${eventType} order=${String(row.razorpay_order_id)}`
          );
          return { handled: false, duplicate: false, eventType };
        }
        if (!isProtectedFromFailureStatus(currentStatus)) {
          await conn.execute(
            `UPDATE webdev_exam_payments
             SET razorpay_payment_id = COALESCE(razorpay_payment_id, ?),
                 payment_status = 'verified',
                 verified_at = COALESCE(verified_at, CURRENT_TIMESTAMP),
                 failure_reason = NULL,
                 last_webhook_event_id = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [paymentId || null, eventId, row.id]
          );
        }
        // Keep existing course enrollment status active/confirmed (never downgrade in_progress/completed)
        await conn.execute(
          `UPDATE webdev_enrollments
           SET updated_at = CURRENT_TIMESTAMP
           WHERE user_id = ? AND course_id = ?`,
          [String(row.user_id), rowCourseId]
        );
      } else if (eventType === 'payment.authorized') {
        const entityAmount = paymentEntity?.amount ?? row.amount_paise;
        const entityCurrency = paymentEntity?.currency ?? row.currency;
        if (!isValidExamPaymentAmountAndCurrency(entityAmount, entityCurrency, rowCourseId, rowStoredAmountPaise)) {
          console.warn(
            `[Razorpay Webhook] amount/currency mismatch event=${eventType} order=${String(row.razorpay_order_id)}`
          );
          return { handled: false, duplicate: false, eventType };
        }
        if (!isProtectedFromFailureStatus(currentStatus)) {
          await conn.execute(
            `UPDATE webdev_exam_payments
             SET razorpay_payment_id = COALESCE(razorpay_payment_id, ?),
                 payment_status = 'pending',
                 failure_reason = NULL,
                 last_webhook_event_id = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND payment_status IN ('created', 'failed', 'pending')`,
            [paymentId || null, eventId, row.id]
          );
          if (paymentId) {
            captureCandidate = {
              paymentId,
              orderId: String(row.razorpay_order_id),
              courseId: rowCourseId,
              amountPaise: rowStoredAmountPaise,
            };
          }
        }
      } else if (eventType === 'payment.failed') {
        // NEVER downgrade an already verified, consumed, or refunded payment
        if (!isProtectedFromFailureStatus(currentStatus)) {
          const reason = String(
            paymentEntity?.error_description || paymentEntity?.error_reason || 'Payment failed.'
          ).slice(0, 240);
          await conn.execute(
            `UPDATE webdev_exam_payments
             SET razorpay_payment_id = COALESCE(razorpay_payment_id, ?),
                 payment_status = 'failed',
                 failure_reason = ?,
                 last_webhook_event_id = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [paymentId || null, reason, eventId, row.id]
          );
        }
      } else if (
        eventType === 'refund.created' ||
        eventType === 'refund.processed' ||
        eventType === 'refund.failed'
      ) {
        const refundId = String(refundEntity?.id || '').slice(0, 80) || null;
        const refundStatus = String(refundEntity?.status || eventType.replace('refund.', '')).slice(0, 40);
        const nextStatus =
          eventType === 'refund.processed'
            ? 'refunded'
            : eventType === 'refund.created'
            ? 'refund_pending'
            : currentStatus;

        await conn.execute(
          `UPDATE webdev_exam_payments
           SET refund_id = COALESCE(?, refund_id),
               refund_status = ?,
               payment_status = ?,
               refunded_at = CASE WHEN ? = 'refunded' THEN COALESCE(refunded_at, CURRENT_TIMESTAMP) ELSE refunded_at END,
               last_webhook_event_id = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [refundId, refundStatus, nextStatus, nextStatus, eventId, row.id]
        );
      } else {
        return { handled: false, duplicate: false, eventType };
      }

      return { handled: true, duplicate: false, eventType };
    });

    // If Razorpay sent payment.authorized and API keys are configured, attempt automatic capture outside TX
    if (captureCandidate && getRazorpayConfigStatus().configured) {
      const target = captureCandidate as { paymentId: string; orderId: string; courseId: string; amountPaise: number };
      const targetCfg = getCourseConfigByIdOrDefault(target.courseId);
      const capturePaise = getExpectedCapturePaise(target.courseId, target.amountPaise);
      if (capturePaise > 0) {
        try {
          const { client } = createRazorpayClient();
          await client.payments.capture(target.paymentId, capturePaise, targetCfg.currency);
          await this.reconcileOrderWithRazorpay(target.orderId);
        } catch (capErr: any) {
          console.warn(
            `[Razorpay Webhook] auto-capture deferred order=${target.orderId} reason="${String(
              capErr?.error?.description || capErr?.message || 'capture pending'
            ).slice(0, 120)}"`
          );
        }
      }
    }

    return outcome;
  }

  /**
   * Authorized admin/backend-only refund operation via Razorpay API.
   */
  async initiateAdminRefund(
    orderId: string,
    reason?: string
  ): Promise<PaymentRecordPublic> {
    assertMysqlAvailable();
    const { client } = createRazorpayClient();

    const rows = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_exam_payments WHERE razorpay_order_id = ? LIMIT 1',
      [orderId]
    );
    const existing = rows[0];
    if (!existing) {
      const err = new Error('Payment order not found.') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
    if (existing.payment_status === 'refunded') {
      return mapPaymentRow(existing);
    }
    if (existing.payment_status !== 'verified' && existing.payment_status !== 'consumed') {
      const err = new Error('Only verified or consumed payments can be refunded.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 400;
      throw err;
    }
    const paymentId = existing.razorpay_payment_id ? String(existing.razorpay_payment_id) : '';
    if (!paymentId) {
      const err = new Error('Missing Razorpay payment ID for this order.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 400;
      throw err;
    }

    const safeReason = (reason || 'Refund initiated by administrator').trim().slice(0, 240);
    const existingCfg = getCourseConfigByIdOrDefault(String(existing.course_id || WEBDEV_COURSE_ID));
    const refundAmount = Number(existing.amount_paise || existingCfg.examFeePaise);
    const refund: any = await client.payments.refund(paymentId, {
      amount: refundAmount,
      notes: {
        order_id: orderId,
        course_id: existingCfg.id,
        reason: safeReason,
      },
    });

    const refundStatus = String(refund?.status || 'processed');
    const nextPaymentStatus: PaymentStatus =
      refundStatus === 'processed' ? 'refunded' : 'refund_pending';

    await executeMutation(
      `UPDATE webdev_exam_payments
       SET refund_id = ?,
           refund_status = ?,
           refund_reason = ?,
           payment_status = ?,
           refunded_at = CASE WHEN ? = 'refunded' THEN CURRENT_TIMESTAMP ELSE refunded_at END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        String(refund?.id || '').slice(0, 80) || null,
        refundStatus.slice(0, 40),
        safeReason,
        nextPaymentStatus,
        nextPaymentStatus,
        existing.id,
      ]
    );

    const updated = await executeQuery<RowDataPacket[]>(
      'SELECT * FROM webdev_exam_payments WHERE id = ? LIMIT 1',
      [existing.id]
    );
    return mapPaymentRow(updated[0]);
  }
}

export const razorpayPaymentService = new RazorpayExamPaymentService();
