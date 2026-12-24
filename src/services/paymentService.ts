import { auth as firebaseAuth } from './firebase';
import { resolveSafeApiUrl } from '../config/siteConfig';

export type PaymentStatus =
  | 'created'
  | 'pending'
  | 'verified'
  | 'consumed'
  | 'failed'
  | 'refund_pending'
  | 'refunded';

export type RazorpayMode = 'test' | 'live' | 'unconfigured';

export interface PaymentConfig {
  configured: boolean;
  mode: RazorpayMode;
  feeInr: number;
  amountPaise: number;
  currency: string;
  keyId: string | null;
  siteUrl?: string;
  webhookUrl?: string;
}

export interface PaymentRecord {
  id: number;
  orderId: string;
  paymentId: string | null;
  courseId?: string;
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

export interface PaymentOverview {
  configured: boolean;
  webhookConfigured: boolean;
  mode: RazorpayMode;
  courseId?: string;
  courseTitle?: string;
  feeInr: number;
  amountPaise: number;
  currency: string;
  siteUrl?: string;
  webhookUrl?: string;
  readyPayment: PaymentRecord | null;
  pendingOrder: PaymentRecord | null;
  recentPayments: PaymentRecord[];
}

export type CreateOrderResponse =
  | {
      alreadyPaid: true;
      payment: PaymentRecord;
    }
  | {
      alreadyPaid: false;
      reused: boolean;
      orderId: string;
      amountPaise: number;
      feeInr: number;
      currency: string;
      receiptReference: string;
      keyId: string;
      mode: RazorpayMode;
      courseTitle: string;
      prefill: {
        name: string;
        email: string;
      };
    };

export interface VerifyPaymentResponse {
  verified: true;
  alreadyVerified: boolean;
  payment: PaymentRecord;
}

async function getFirebaseBearerHeader(forceRefresh = false): Promise<Record<string, string>> {
  const user = firebaseAuth?.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken(forceRefresh);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  requireAuth = true
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (requireAuth) {
    Object.assign(headers, await getFirebaseBearerHeader());
  }

  const resolvedUrl = resolveSafeApiUrl(url);
  const fetchOpts: RequestInit = {
    ...options,
    headers,
    credentials: options.credentials ?? 'same-origin',
  };
  let res = await fetch(resolvedUrl, fetchOpts);
  if (res.status === 401 && requireAuth && firebaseAuth?.currentUser) {
    Object.assign(headers, await getFirebaseBearerHeader(true));
    res = await fetch(resolvedUrl, { ...fetchOpts, headers });
  }

  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    const err = new Error(payload?.error || `Payment request failed (${res.status}).`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    if (payload?.code) err.code = String(payload.code);
    throw err;
  }
  return payload?.data as T;
}

function withCourseQuery(path: string, courseId?: string): string {
  const cleaned = courseId?.trim();
  if (!cleaned) return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}courseId=${encodeURIComponent(cleaned)}`;
}

export const paymentService = {
  getConfig: (courseId?: string) =>
    requestJson<PaymentConfig>(withCourseQuery('/api/payments/config', courseId), {}, false),
  getActive: (courseId?: string) =>
    requestJson<PaymentOverview>(withCourseQuery('/api/payments/active', courseId), {}, true),
  createOrder: (courseId?: string) =>
    requestJson<CreateOrderResponse>(
      '/api/payments/create-order',
      {
        method: 'POST',
        body: JSON.stringify(courseId?.trim() ? { courseId: courseId.trim() } : {}),
      },
      true
    ),
  verifyPayment: (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) =>
    requestJson<VerifyPaymentResponse>(
      '/api/payments/verify',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  markFailed: (orderId: string, reason?: string) =>
    requestJson<PaymentRecord>(
      '/api/payments/mark-failed',
      { method: 'POST', body: JSON.stringify({ orderId, reason }) },
      true
    ),
  getStatus: (orderId: string) =>
    requestJson<PaymentRecord>(
      `/api/payments/status/${encodeURIComponent(orderId)}`,
      {},
      true
    ),
};

let razorpayScriptPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (typeof (window as any).Razorpay === 'function') return Promise.resolve(true);

  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(typeof (window as any).Razorpay === 'function'), {
        once: true,
      });
      existing.addEventListener('error', () => {
        razorpayScriptPromise = null;
        resolve(false);
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(typeof (window as any).Razorpay === 'function');
    script.onerror = () => {
      script.remove();
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}
