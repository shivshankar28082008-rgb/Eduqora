import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Send,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { firebaseService } from '../services/firebaseService';
import { validateEmail } from '../utils/authValidation';
import { withTimeout, isOfflineError, useOnlineStatus } from '../utils/asyncHelpers';
import { Logo } from '../components/Logo';
import { useToast } from '../components/Toast';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const {
    signIn,
    signInWithFirebaseGoogle,
    resendVerificationEmail,
    loading,
    authRedirectError,
    clearAuthRedirectError,
  } = useAuth();

  const state = location.state as { from?: { pathname?: string; search?: string } } | null;
  const searchParams = new URLSearchParams(location.search);
  const redirectParam = searchParams.get('redirect');
  const safeRedirectParam =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? redirectParam
      : null;
  const intendedTarget = state?.from?.pathname
    ? `${state.from.pathname}${state.from.search || ''}`
    : safeRedirectParam || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    if (authRedirectError) {
      setErrorMsg(authRedirectError);
      clearAuthRedirectError();
    }
  }, [authRedirectError, clearAuthRedirectError]);

  useEffect(() => {
    let active = true;
    firebaseService.checkDomainAuthorization().then((status) => {
      if (active && !status.authorized && status.hostname) {
        setUnauthorizedDomain(status.hostname);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isGoogleLoading) return;
    setErrorMsg(null);
    setResendSuccess(false);

    if (!isOnline) {
      setErrorMsg('You are currently offline. Please reconnect to the internet and try signing in again.');
      return;
    }

    const emailErr = validateEmail(email);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await withTimeout(
        signIn(email.trim(), password),
        15000,
        'Sign-in timed out. Please check your internet connection and try again.'
      );
      if (result.needsEmailVerification) {
        setNeedsVerification(true);
        setErrorMsg(
          'Your email is not verified yet. Check your inbox or click Resend Verification Email below.'
        );
        return;
      }

      toast('Signed in to Codevaible!', undefined, 'success');
      const safeTarget =
        intendedTarget.startsWith('/login') ||
        intendedTarget.startsWith('/signup') ||
        intendedTarget.startsWith('/forgot-password')
          ? '/dashboard'
          : intendedTarget;
      navigate(safeTarget, { replace: true });
    } catch (err: any) {
      setNeedsVerification(false);
      setErrorMsg(
        isOfflineError(err)
          ? 'Connection lost while signing in. Please check your network and try again.'
          : err?.message || 'Unable to sign in. Please check your credentials.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (isResending) return;
    const emailErr = validateEmail(email);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }

    setIsResending(true);
    setResendSuccess(false);
    try {
      await withTimeout(
        resendVerificationEmail(email.trim()),
        15000,
        'Request timed out while sending verification email. Please try again.'
      );
      setResendSuccess(true);
      toast('Verification email sent! Check your inbox.', undefined, 'success');
    } catch (err: any) {
      setErrorMsg(
        isOfflineError(err)
          ? 'You appear to be offline. Reconnect and try resending the verification email.'
          : err?.message || 'Could not resend verification email.'
      );
    } finally {
      setIsResending(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isGoogleLoading || isSubmitting) return;
    setErrorMsg(null);
    if (!isOnline) {
      setErrorMsg('You are currently offline. Please reconnect to sign in with Google.');
      return;
    }
    setIsGoogleLoading(true);
    try {
      const fbUser = await withTimeout(
        signInWithFirebaseGoogle(),
        20000,
        'Google sign-in timed out. Please check your connection and try again.'
      );
      if (!fbUser) {
        if (firebaseService.isGoogleRedirectPending()) {
          return;
        }
        setErrorMsg('Google sign-in popup was closed before completing login. Please try again.');
        return;
      }
      toast('Signed in with Google!', undefined, 'success');
      const safeTarget =
        intendedTarget.startsWith('/login') ||
        intendedTarget.startsWith('/signup') ||
        intendedTarget.startsWith('/forgot-password')
          ? '/dashboard'
          : intendedTarget;
      navigate(safeTarget, { replace: true });
    } catch (err: any) {
      setErrorMsg(
        isOfflineError(err)
          ? 'Connection issue detected. Reconnect and try signing in with Google again.'
          : err?.message || 'Could not start Google sign-in.'
      );
    } finally {
      if (!firebaseService.isGoogleRedirectPending()) {
        setIsGoogleLoading(false);
      }
    }
  };

  return (
    <div className="min-h-[calc(100dvh-160px)] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="w-full max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-sm">
        <div className="text-center mb-6 sm:mb-7">
          <div className="inline-block mb-3">
            <Logo size={48} showText={false} />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Sign In to Codevaible
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Access your Student Dashboard, Code Lab, and Game Zone progress.
          </p>
        </div>

        {state?.from?.pathname && (
          <div className="mb-5 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-700 dark:text-indigo-300 break-words">
            Please sign in to continue to{' '}
            <code className="font-mono font-semibold">{intendedTarget}</code>.
          </div>
        )}

        {unauthorizedDomain && !errorMsg && (
          <div
            role="status"
            className="mb-5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span className="break-words">
              Domain <strong className="font-mono">{unauthorizedDomain}</strong> is not authorized for
              sign-in yet. Add it in Firebase Console (Authentication → Settings → Authorized domains)
              to activate sign-in here.
            </span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 space-y-2.5"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-words">{errorMsg}</span>
            </div>

            {needsVerification && (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={isResending}
                className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold transition disabled:opacity-50"
              >
                {isResending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                {isResending ? 'Sending...' : 'Resend Verification Email'}
              </button>
            )}
          </div>
        )}

        {resendSuccess && (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Verification email sent. Check your inbox and click the confirmation link.</span>
          </div>
        )}

        {/* Firebase Google OAuth Popup */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isGoogleLoading || isSubmitting}
          aria-busy={isGoogleLoading}
          className="w-full min-h-[44px] py-2.5 px-4 mb-5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2.5 transition shadow-2xs hover:shadow-xs disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          <span>{isGoogleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
        </button>

        <div className="relative flex py-2 items-center mb-5">
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
            Or sign in with email
          </span>
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                placeholder="Enter your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline py-0.5"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 min-w-[36px] min-h-[36px] flex items-center justify-center"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || isGoogleLoading || loading}
            aria-busy={isSubmitting}
            className="w-full min-h-[46px] py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-md shadow-indigo-500/20 transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              <>
                <span>Sign In to Codevaible</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            New to Codevaible?{' '}
            <Link
              to="/signup"
              state={location.state}
              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Create a student account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
