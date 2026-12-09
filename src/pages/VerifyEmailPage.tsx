import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mail,
  CheckCircle2,
  AlertCircle,
  Send,
  Loader2,
  LogOut,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { validateEmail } from '../utils/authValidation';
import { Logo } from '../components/Logo';
import { useToast } from '../components/Toast';

export const VerifyEmailPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const {
    user,
    isAuthenticated,
    isEmailVerified,
    resendVerificationEmail,
    signOut,
    loading,
  } = useAuth();

  const initialError = searchParams.get('error');
  const [emailInput, setEmailInput] = useState(
    () => user?.email || searchParams.get('email') || ''
  );
  const [isResending, setIsResending] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(initialError);
  const [resendOk, setResendOk] = useState(false);

  const state = location.state as { from?: { pathname?: string; search?: string } } | null;
  const targetAfterVerify = state?.from?.pathname
    ? `${state.from.pathname}${state.from.search || ''}`
    : '/dashboard';

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setResendOk(false);

    const targetEmail = (user?.email || emailInput).trim();
    const err = validateEmail(targetEmail);
    if (err) {
      setStatusError(err);
      return;
    }

    setIsResending(true);
    try {
      await resendVerificationEmail(targetEmail);
      setResendOk(true);
      toast('Verification email sent! Please check your inbox.', undefined, 'success');
    } catch (errObj: any) {
      setStatusError(errObj?.message || 'Unable to resend verification email.');
    } finally {
      setIsResending(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  if (loading) {
    return (
      <div className="min-h-[55vh] flex flex-col items-center justify-center px-4">
        <Loader2 className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin mb-3" />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Checking verification status...
        </p>
      </div>
    );
  }

  if (isAuthenticated && isEmailVerified) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Email Verified
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Your email <strong>{user?.email}</strong> is verified. You have full access to Code Lab,
            Game Zone, and your Student Dashboard.
          </p>
          <button
            type="button"
            onClick={() => navigate(targetAfterVerify, { replace: true })}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <span>Continue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm">
        <div className="text-center mb-6">
          <div className="inline-block mb-3">
            <Logo size={46} showText={false} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Verify Your Email
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            Email verification is required before accessing protected learning features such as Code
            Lab, Game Zone, and your Dashboard.
          </p>
        </div>

        {statusError && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusError}</span>
          </div>
        )}

        {resendOk && (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Fresh verification link sent! Open your email inbox to confirm.</span>
          </div>
        )}

        <form onSubmit={handleResend} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="verify-email-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Student Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="verify-email-input"
                type="email"
                value={user?.email || emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                disabled={Boolean(user?.email)}
                placeholder="student@example.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition disabled:opacity-75"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isResending}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {isResending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>{isResending ? 'Sending Link...' : 'Resend Verification Email'}</span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <Link
            to="/login"
            className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline no-underline"
          >
            Back to Sign In
          </Link>

          {isAuthenticated && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
