import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  csrfOriginGuard,
  getClientIp,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import {
  requireStudentAuth,
  type StudentAuthenticatedRequest,
} from '../middleware/studentAuth';
import {
  getRazorpayConfigStatus,
  razorpayPaymentService,
} from '../services/razorpayService';
import { cmsRepository } from '../services/cmsRepository';

export const paymentRouter = Router();

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(5).max(80),
  razorpay_payment_id: z.string().trim().min(5).max(80),
  razorpay_signature: z.string().trim().min(10).max(256),
});

const markFailedSchema = z.object({
  orderId: z.string().trim().min(5).max(80),
  reason: z.string().trim().max(240).optional(),
});

const refundSchema = z.object({
  reason: z.string().trim().max(240).optional(),
});

function sendPaymentError(res: Response, err: any, fallback = 'Payment request failed.'): void {
  const status = Number(err?.statusCode) || 500;
  res.status(status).json({
    success: false,
    error: err?.message || fallback,
    ...(err?.code ? { code: err.code } : {}),
  });
}

// Public non-sensitive payment configuration (never exposes secrets!)
paymentRouter.get('/payments/config', (req: Request, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const cfg = getRazorpayConfigStatus(courseId);
    res.json({
      success: true,
      data: {
        configured: cfg.configured,
        mode: cfg.mode,
        feeInr: cfg.feeInr,
        amountPaise: cfg.amountPaise,
        currency: cfg.currency,
        keyId: cfg.publicKeyId,
        siteUrl: cfg.siteUrl,
        webhookUrl: cfg.webhookUrl,
      },
    });
  } catch (err) {
    sendPaymentError(res, err, 'Unable to load payment configuration.');
  }
});

// Active payment state, recovery check & recent payment receipts for signed-in student
paymentRouter.get('/payments/active', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const data = await razorpayPaymentService.getStudentPaymentOverview(req.studentUser!.uid, courseId);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data });
  } catch (err) {
    sendPaymentError(res, err, 'Unable to load examination payment status.');
  }
});

// Create (or safely reuse) a Razorpay order on the backend using authoritative course pricing
paymentRouter.post('/payments/create-order', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId : undefined;
    const data = await razorpayPaymentService.createExamOrder(req.studentUser!.uid, courseId);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data });
  } catch (err) {
    sendPaymentError(res, err, 'Unable to create payment order.');
  }
});

// Verify Razorpay Checkout payment signature + reconcile with gateway API
paymentRouter.post('/payments/verify', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: 'Invalid payment verification details.',
      });
      return;
    }

    const result = await razorpayPaymentService.verifyCheckoutPayment(req.studentUser!.uid, {
      orderId: parsed.data.razorpay_order_id,
      paymentId: parsed.data.razorpay_payment_id,
      signature: parsed.data.razorpay_signature,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: result });
  } catch (err) {
    sendPaymentError(res, err, 'Unable to verify payment.');
  }
});

// Safely record failed/cancelled checkout attempt (never downgrades verified/consumed payments)
paymentRouter.post('/payments/mark-failed', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const parsed = markFailedSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Invalid payment status payload.' });
      return;
    }
    const payment = await razorpayPaymentService.markPaymentAttemptFailed(
      req.studentUser!.uid,
      parsed.data.orderId,
      parsed.data.reason
    );
    res.json({ success: true, data: payment });
  } catch (err) {
    sendPaymentError(res, err, 'Unable to update payment status.');
  }
});

// Server-to-server Razorpay Webhook (mounted with express.raw BEFORE express.json in server.ts!)
// Supports both canonical /api/razorpay/webhook and legacy alias /api/payments/webhook
async function handleRazorpayWebhookRequest(req: Request, res: Response): Promise<void> {
  const safeEventId = String(req.headers['x-razorpay-event-id'] || '')
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 64);
  try {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : typeof req.body === 'string'
      ? Buffer.from(req.body, 'utf8')
      : Buffer.from('', 'utf8');

    const result = await razorpayPaymentService.handleWebhook(
      rawBody,
      signature,
      safeEventId || undefined
    );
    res.status(200).json({ success: true, ...result });
  } catch (err: any) {
    const status = Number(err?.statusCode) || 500;
    console.warn(
      `[Razorpay Webhook] rejected status=${status} path=${req.path} eventId=${safeEventId || 'none'} reason="${String(
        err?.message || 'Webhook processing failed'
      ).slice(0, 120)}"`
    );
    sendPaymentError(res, err, 'Webhook processing failed.');
  }
}

paymentRouter.post('/razorpay/webhook', handleRazorpayWebhookRequest);
paymentRouter.post('/payments/webhook', handleRazorpayWebhookRequest);

// Reconcile & retrieve payment status for a specific order belonging to the signed-in student
paymentRouter.get('/payments/status/:orderId', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const orderId = String(req.params.orderId || '').trim();
    if (!orderId || orderId.length > 80) {
      res.status(400).json({ success: false, error: 'Invalid order ID.' });
      return;
    }
    const payment = await razorpayPaymentService.getPaymentStatusForStudent(
      req.studentUser!.uid,
      orderId
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: payment });
  } catch (err) {
    sendPaymentError(res, err, 'Unable to retrieve payment status.');
  }
});

// Authorized backend/admin-only refund endpoint (no new Admin Panel section added)
paymentRouter.post(
  '/admin/payments/:orderId/refund',
  csrfOriginGuard,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const orderId = String(req.params.orderId || '').trim();
      const parsed = refundSchema.safeParse(req.body || {});
      if (!parsed.success || !orderId) {
        res.status(400).json({ success: false, error: 'Invalid refund request.' });
        return;
      }

      const updated = await razorpayPaymentService.initiateAdminRefund(orderId, parsed.data.reason);

      await cmsRepository
        .logAdminActivity({
          adminId: req.adminUser!.id,
          adminEmail: req.adminUser!.email,
          action: 'exam_payment_refunded',
          entityType: 'webdev_exam_payment',
          entityId: updated.orderId,
          details: { refundId: updated.refundId, refundStatus: updated.refundStatus },
          ipAddress: getClientIp(req),
        })
        .catch(() => {});

      res.json({ success: true, data: updated });
    } catch (err) {
      sendPaymentError(res, err, 'Unable to initiate refund.');
    }
  }
);
