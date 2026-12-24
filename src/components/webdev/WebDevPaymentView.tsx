import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  Clock,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  paymentService,
  loadRazorpayCheckoutScript,
  type PaymentOverview,
  type PaymentRecord,
  type PaymentStatus,
} from '../../services/paymentService';
import { getProductionBaseUrl } from '../../config/siteConfig';
import { useToast } from '../Toast';

interface WebDevPaymentViewProps {
  courseId?: string;
  courseTitle: string;
  feeInr: number;
  durationMinutes: number;
  totalQuestions: number;
  passingScore: number;
  hasActiveExam: boolean;
  activeExamRemainingMinutes?: number;
  studentName?: string;
  studentEmail?: string;
  onBack: () => void;
  onResumeActiveExam: () => void;
  onPaymentVerifiedAndStart: (orderId: string) => Promise<void>;
}

const STATUS_BADGE: Record<PaymentStatus, { label: string; cls: string }> = {
  created: {
    label: 'Created',
    cls: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  },
  pending: {
    label: 'Pending',
    cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
  },
  verified: {
    label: 'Verified · Ready',
    cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300',
  },
  consumed: {
    label: 'Used for Exam',
    cls: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300',
  },
  failed: {
    label: 'Failed',
    cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300',
  },
  refund_pending: {
    label: 'Refund Pending',
    cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
  },
  refunded: {
    label: 'Refunded',
    cls: 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200',
  },
};

function formatDateTime(raw?: string | null): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const WebDevPaymentView: React.FC<WebDevPaymentViewProps> = ({
  courseId,
  courseTitle,
  feeInr,
  durationMinutes,
  totalQuestions,
  passingScore,
  hasActiveExam,
  activeExamRemainingMinutes,
  studentName,
  studentEmail,
  onBack,
  onResumeActiveExam,
  onPaymentVerifiedAndStart,
}) => {
  const { toast } = useToast();

  const [overview, setOverview] = useState<PaymentOverview | null>(null);
  const [publicConfigured, setPublicConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [checkingOrderId, setCheckingOrderId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  const paymentSucceededRef = useRef(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await paymentService.getActive(courseId);
      setOverview(data);
      setPublicConfigured(Boolean(data.configured));
    } catch (err: any) {
      setOverview(null);
      setErrorMsg(err?.message || 'Unable to load examination payment details.');
      // Check non-secret public config so we know whether gateway is actually configured
      try {
        const cfg = await paymentService.getConfig(courseId);
        setPublicConfigured(Boolean(cfg.configured));
      } catch {
        setPublicConfigured(null);
      }
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleStartWithVerifiedPayment = async (orderId: string) => {
    setProcessing(true);
    setErrorMsg('');
    try {
      await onPaymentVerifiedAndStart(orderId);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to start your paid examination. Please try again.');
      await loadOverview();
    } finally {
      setProcessing(false);
    }
  };

  const handleCheckOrderStatus = async (orderId: string) => {
    setCheckingOrderId(orderId);
    setErrorMsg('');
    setNoticeMsg('');
    try {
      const updated = await paymentService.getStatus(orderId);
      await loadOverview();
      if (updated.status === 'verified' && !updated.examAttemptId) {
        toast('Payment Verified', `Your ₹${updated.amountInr} payment is confirmed! You can start your exam now.`, 'success');
        setNoticeMsg('Payment verified! Click "Start Paid Examination" below to begin.');
      } else if (updated.status === 'failed') {
        setErrorMsg(updated.failureReason || 'This payment did not complete. You can safely retry below.');
      } else if (updated.status === 'consumed') {
        setNoticeMsg('This payment has already been used for an examination attempt.');
      } else {
        setNoticeMsg('Payment is still awaiting confirmation from the gateway. If money was debited, wait a moment and check again.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not check payment status right now.');
    } finally {
      setCheckingOrderId(null);
    }
  };

  const handlePayNow = async () => {
    if (hasActiveExam) {
      onResumeActiveExam();
      return;
    }

    setProcessing(true);
    setErrorMsg('');
    setNoticeMsg('');
    paymentSucceededRef.current = false;

    try {
      const orderRes = await paymentService.createOrder(courseId);

      // If student already has a verified unused payment for this course, start directly without charging again
      if (orderRes.alreadyPaid === true && 'payment' in orderRes) {
        toast(
          'Already Paid',
          `Found your verified ₹${orderRes.payment.amountInr} payment. Starting your examination now.`,
          'success'
        );
        await onPaymentVerifiedAndStart(orderRes.payment.orderId);
        return;
      }

      if (!('orderId' in orderRes)) {
        setErrorMsg('Unexpected order response from server. Please try again.');
        setProcessing(false);
        return;
      }

      const checkoutOrder = orderRes;

      const scriptLoaded = await loadRazorpayCheckoutScript();
      if (!scriptLoaded || typeof (window as any).Razorpay !== 'function') {
        setErrorMsg('Unable to load the Razorpay Checkout window. Please check your internet connection and retry.');
        setProcessing(false);
        return;
      }

      const siteUrl = getProductionBaseUrl();
      const rzp = new (window as any).Razorpay({
        key: checkoutOrder.keyId,
        amount: checkoutOrder.amountPaise,
        currency: checkoutOrder.currency,
        name: 'Codevaible',
        description: `${courseTitle} Final Examination (1 Attempt)`,
        image: `${siteUrl}/logo.jpg`,
        order_id: checkoutOrder.orderId,
        prefill: {
          name: checkoutOrder.prefill.name || studentName || '',
          email: checkoutOrder.prefill.email || studentEmail || '',
        },
        notes: {
          course: courseTitle,
          receipt: checkoutOrder.receiptReference,
          site_url: siteUrl,
        },
        theme: {
          color: '#4f46e5',
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          paymentSucceededRef.current = true;
          setVerifying(true);
          setErrorMsg('');
          try {
            await paymentService.verifyPayment(response);
            toast(
              'Payment Successful',
              `₹${checkoutOrder.feeInr} payment verified! Launching your examination...`,
              'success'
            );
            await onPaymentVerifiedAndStart(response.razorpay_order_id);
          } catch (err: any) {
            if (err?.code === 'PAYMENT_PENDING' || err?.status === 202) {
              setNoticeMsg(
                err?.message ||
                  'Your payment is awaiting confirmation from your bank. Click "Check Payment Status" shortly without paying again.'
              );
            } else {
              setErrorMsg(
                err?.message ||
                  'Payment received, but verification could not complete immediately. Click "Check Payment Status" below before retrying.'
              );
            }
            await loadOverview();
          } finally {
            setVerifying(false);
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: async () => {
            if (paymentSucceededRef.current) return;
            try {
              const updated = await paymentService.markFailed(
                checkoutOrder.orderId,
                'Checkout closed before completing payment.'
              );
              if (updated.status === 'verified' && !updated.examAttemptId) {
                setNoticeMsg(
                  `Good news — your ₹${updated.amountInr} payment was actually completed! Click "Start Paid Examination" below.`
                );
              } else {
                setNoticeMsg('Payment window closed before completion. No extra charge was made. You can retry safely whenever ready.');
              }
            } catch {
              setNoticeMsg('Payment window closed. You can check status or retry safely below.');
            }
            await loadOverview();
            setProcessing(false);
          },
        },
      });

      rzp.on('payment.failed', async (response: any) => {
        if (paymentSucceededRef.current) return;
        const reason =
          response?.error?.description ||
          response?.error?.reason ||
          'Payment failed at the gateway.';
        try {
          await paymentService.markFailed(checkoutOrder.orderId, reason);
        } catch {
          // Safe fallback; backend status check reconciles authoritatively
        }
        setErrorMsg(`${reason} You can retry safely below.`);
        await loadOverview();
        setProcessing(false);
      });

      rzp.open();
    } catch (err: any) {
      if (err?.code === 'ACTIVE_EXAM_EXISTS') {
        toast('Active Exam Found', 'Resuming your unexpired examination attempt.', 'info');
        onResumeActiveExam();
        return;
      }
      setErrorMsg(err?.message || 'Unable to start the payment process right now.');
      setProcessing(false);
    }
  };

  const displayFee = overview?.feeInr ?? feeInr;
  const readyPayment: PaymentRecord | null = overview?.readyPayment || null;
  const pendingOrder: PaymentRecord | null = overview?.pendingOrder || null;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Course
        </button>

        {overview?.configured && overview.mode === 'test' && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
            Razorpay Test Mode
          </span>
        )}
      </div>

      {/* Main Payment Summary Card */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-6 sm:p-8 border-b border-slate-100 dark:border-slate-800 flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Examination Payment
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              All course modules, study notes, certificate generation, PDF downloads, and QR verification remain <strong>FREE</strong>. A ₹{displayFee} fee applies only per final examination attempt.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Pricing Breakdown */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 divide-y divide-slate-200/70 dark:divide-slate-700/70">
            <div className="px-5 py-3.5 flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-400">Course</span>
              <span className="font-bold text-slate-900 dark:text-white">{courseTitle}</span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-400">Course Enrollment &amp; Study Notes</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">FREE</span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-400">
                Examination Fee ({totalQuestions} Qs · {durationMinutes} min · {passingScore}% pass)
              </span>
              <span className="font-bold font-mono text-slate-900 dark:text-white">₹{displayFee}</span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-400">Certificate Fee (PDF Download + QR Verification)</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">FREE</span>
            </div>
            <div className="px-5 py-4 flex items-center justify-between text-base bg-white/70 dark:bg-slate-900/50">
              <span className="font-extrabold text-slate-900 dark:text-white">Total Payable</span>
              <span className="text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400">
                ₹{displayFee}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {noticeMsg && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs sm:text-sm text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{noticeMsg}</span>
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <div className="py-6 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              <span>Checking payment status...</span>
            </div>
          ) : hasActiveExam ? (
            /* Active Unexpired Exam Bypass */
            <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 space-y-3">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-extrabold text-amber-900 dark:text-amber-200">
                    Active Examination in Progress
                  </h2>
                  <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                    You have already paid for your current attempt ({activeExamRemainingMinutes || 1}m left). You do not need to pay again to resume.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onResumeActiveExam}
                className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
              >
                <Clock className="w-4 h-4" />
                Resume Active Examination
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : readyPayment ? (
            /* Already Paid & Unused Verified Payment */
            <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                    Payment Verified — Ready to Start
                  </h2>
                  <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90">
                    Your ₹{readyPayment.amountInr} examination payment is already confirmed and unused. You will not be charged again.
                  </p>
                  <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                    Order: {readyPayment.orderId}
                    {readyPayment.paymentId ? ` · Payment: ${readyPayment.paymentId}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleStartWithVerifiedPayment(readyPayment.orderId)}
                disabled={processing}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Launching Examination...
                  </>
                ) : (
                  <>
                    <Award className="w-4 h-4" />
                    Start Paid Examination
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          ) : !overview ? (
            /* Temporary API / Auth Loading Error — never falsely claim gateway is unconfigured */
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Unable to Verify Payment Status
              </div>
              <p>
                {publicConfigured
                  ? `The ₹${displayFee} Razorpay payment gateway is live, but your account payment status could not be loaded right now. Please tap retry below.`
                  : `Could not reach the payment service right now. Please check your connection or sign-in status and tap retry below.`}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void loadOverview()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry Loading Payment
                </button>
              </div>
            </div>
          ) : !overview.configured ? (
            /* Confirmed Missing Server Credentials Notice */
            <div className="p-5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Payment Gateway Setup Pending
              </div>
              <p>
                Online ₹{displayFee} examination payments are temporarily unavailable until the site administrator completes Razorpay gateway configuration on the server. All course study notes remain free to use.
              </p>
            </div>
          ) : (
            /* Standard Pay Now + Pending Order Recovery */
            <div className="space-y-4">
              {pendingOrder && (
                <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs">
                    <p className="font-bold text-amber-900 dark:text-amber-200">
                      Incomplete Order Found
                    </p>
                    <p className="font-mono text-[11px] text-amber-800 dark:text-amber-300">
                      {pendingOrder.orderId} · ₹{pendingOrder.amountInr}
                    </p>
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      If your payment was already deducted, check status before retrying.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCheckOrderStatus(pendingOrder.orderId)}
                    disabled={checkingOrderId === pendingOrder.orderId}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-xs font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-100/60 transition"
                  >
                    {checkingOrderId === pendingOrder.orderId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    Check Payment Status
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => void handlePayNow()}
                disabled={processing || verifying}
                className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 transition"
              >
                {verifying ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Verifying Payment...
                  </>
                ) : processing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Opening Secure Checkout...
                  </>
                ) : (
                  <>
                    <CreditCard className="w-5 h-5" />
                    Pay ₹{displayFee} &amp; Start Examination
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                Secured by Razorpay · UPI, Cards, Net Banking &amp; Wallets · 1 payment = 1 attempt
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Recent Payment Receipts */}
      {overview?.recentPayments && overview.recentPayments.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Your Recent Examination Payments
          </h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5 font-bold">Order ID</th>
                  <th className="px-3.5 py-2.5 font-bold">Date</th>
                  <th className="px-3.5 py-2.5 font-bold">Amount</th>
                  <th className="px-3.5 py-2.5 font-bold">Status</th>
                  <th className="px-3.5 py-2.5 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.recentPayments.slice(0, 6).map((p) => {
                  const badge = STATUS_BADGE[p.status] || STATUS_BADGE.created;
                  return (
                    <tr key={p.orderId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {p.orderId}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatDateTime(p.createdAt)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        ₹{p.amountInr}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        {(p.status === 'created' || p.status === 'pending') && !p.examAttemptId ? (
                          <button
                            type="button"
                            onClick={() => void handleCheckOrderStatus(p.orderId)}
                            disabled={checkingOrderId === p.orderId}
                            className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                          >
                            {checkingOrderId === p.orderId ? 'Checking...' : 'Check Status'}
                          </button>
                        ) : p.status === 'verified' && !p.examAttemptId ? (
                          <button
                            type="button"
                            onClick={() => void handleStartWithVerifiedPayment(p.orderId)}
                            disabled={processing}
                            className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                          >
                            Start Exam
                          </button>
                        ) : (
                          <span className="text-slate-400 font-mono text-[10px]">
                            {p.receiptReference}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
