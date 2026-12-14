import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  User,
  AtSign,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Send,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { firebaseService } from '../services/firebaseService';
import {
  evaluatePasswordStrength,
  normalizeUsername,
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validateUsername,
} from '../utils/authValidation';
import { Logo } from '../components/Logo';
import { useToast } from '../components/Toast';
import { withTimeout, isOfflineError, useOnlineStatus } from '../utils/asyncHelpers';

export const SignupPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const {
    signUp,
    signInWithFirebaseGoogle,
    checkUsernameAvailable,
    resendVerificationEmail,
    loading,
    authRedirectError,
    clearAuthRedirectError,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [verificationEmailSentTo, setVerificationEmailSentTo] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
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

  const passwordCheck = evaluatePasswordStrength(password);

  const handleUsernameBlur = async () => {
    const err = validateUsername(username);
    if (err) {
      setUsernameStatus('idle');
      return;
    }
    setUsernameStatus('checking');
    const available = await checkUsernameAvailable(username);
    setUsernameStatus(available ? 'available' : 'taken');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isGoogleLoading) return;
    setErrorMsg(null);

    if (!isOnline) {
      setErrorMsg('You are currently offline. Please reconnect to create your account.');
      return;
    }

    const nameErr = validateFullName(fullName);
    if (nameErr) return setErrorMsg(nameErr);

    const usernameErr = validateUsername(username);
    if (usernameErr) return setErrorMsg(usernameErr);

    const emailErr = validateEmail(email);
    if (emailErr) return setErrorMsg(emailErr);

    if (!passwordCheck.valid) {
      return setErrorMsg(passwordCheck.message || 'Please create a stronger password.');
    }

    const confirmErr = validateConfirmPassword(password, confirmPassword);
    if (confirmErr) return setErrorMsg(confirmErr);

    setIsSubmitting(true);
    try {
      const result = await withTimeout(
        signUp({
          fullName,
          username: normalizeUsername(username),
          email,
          password,
          confirmPassword,
        }),
        15000,
        'Account creation timed out. Please check your connection and try again.'
      );

      if (result.needsEmailVerification) {
        setVerificationEmailSentTo(email.trim().toLowerCase());
        toast('Account created! Verify your email to activate your workspace.', undefined, 'info');
        return;
      }

      toast('Account created! Welcome to Codevaible.', undefined, 'success');
      const state = location.state as { from?: { pathname?: string; search?: string } } | null;
      const redirectParam = new URLSearchParams(location.search).get('redirect');
      const safeRedirect =
        redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
          ? redirectParam
          : null;
      const target = state?.from?.pathname
        ? `${state.from.pathname}${state.from.search || ''}`
        : safeRedirect || '/dashboard';
      navigate(target, { replace: true });
    } catch (err: any) {
      setErrorMsg(
        isOfflineError(err)
          ? 'Connection lost during sign-up. Please reconnect and try again.'
          : err?.message || 'Registration failed. Please check your details.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!verificationEmailSentTo || isResending) return;
    setIsResending(true);
    try {
      await withTimeout(
        resendVerificationEmail(verificationEmailSentTo),
        15000,
        'Verification email request timed out. Please try again.'
      );
      toast('Verification email resent! Check your inbox.', undefined, 'success');
    } catch (err: any) {
      toast(
        isOfflineError(err)
          ? 'You appear to be offline. Reconnect and try again.'
          : err?.message || 'Could not resend verification email.',
        undefined,
        'error'
      );
    } finally {
      setIsResending(false);
    }
  };

  const handleGoogleSignup = async () => {
    if (isGoogleLoading || isSubmitting) return;
    setErrorMsg(null);
    if (!isOnline) {
      setErrorMsg('You are currently offline. Please reconnect to sign up with Google.');
      return;
    }
    setIsGoogleLoading(true);
    try {
      const fbUser = await withTimeout(
        signInWithFirebaseGoogle(),
        20000,
        'Google sign-up timed out. Please check your connection and try again.'
      );
      if (!fbUser) {
        if (firebaseService.isGoogleRedirectPending()) {
          return;
        }
        setErrorMsg('Google sign-in popup was closed before completing registration. Please try again.');
        return;
      }
      toast('Signed in with Google! Welcome to Codevaible.', undefined, 'success');
      const state = location.state as { from?: { pathname?: string; search?: string } } | null;
      const redirectParam = new URLSearchParams(location.search).get('redirect');
      const safeRedirect =
        redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
          ? redirectParam
          : null;
      const target = state?.from?.pathname
        ? `${state.from.pathname}${state.from.search || ''}`
        : safeRedirect || '/dashboard';
      navigate(target, { replace: true });
    } catch (err: any) {
      setErrorMsg(
        isOfflineError(err)
          ? 'Connection issue detected. Reconnect and try signing up with Google again.'
          : err?.message || 'Could not sign up with Google.'
      );
    } finally {
      if (!firebaseService.isGoogleRedirectPending()) {
        setIsGoogleLoading(false);
      }
    }
  };

  if (verificationEmailSentTo) {
    return (
      <div className="min-h-[calc(100dvh-160px)] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="w-full max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
            <Mail className="w-7 h-7" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Verify Your Email Address
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed break-words">
            We sent a verification link to{' '}
            <strong className="text-slate-900 dark:text-white">{verificationEmailSentTo}</strong>.
            Open the link in your inbox to activate your Codevaible account.
          </p>

          <div className="flex flex-col gap-3 pt-2">
            <button
              type="button"
              onClick={handleResend}
              disabled={isResending}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {isResending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {isResending ? 'Sending Verification Link...' : 'Resend Verification Email'}
            </button>

            <Link
              to="/login"
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold flex items-center justify-center transition no-underline"
            >
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-160px)] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="w-full max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-sm">
        <div className="text-center mb-6">
          <div className="inline-block mb-3">
            <Logo size={46} showText={false} />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Create Student Account
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Start learning HTML, CSS, JavaScript, Python, and DSA on Codevaible.
          </p>
        </div>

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
            className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words">{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignup}
          disabled={isGoogleLoading || isSubmitting}
          aria-busy={isGoogleLoading}
          className="w-full min-h-[44px] py-2.5 px-4 mb-5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2.5 transition shadow-2xs disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          <span>{isGoogleLoading ? 'Connecting...' : 'Sign up with Google'}</span>
        </button>

        <div className="relative flex py-2 items-center mb-5">
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
            Or register with email
          </span>
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Full Name */}
          <div>
            <label
              htmlFor="signup-fullname"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="signup-fullname"
                type="text"
                autoComplete="name"
                required
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition"
              />
            </div>
          </div>

          {/* Username */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="signup-username"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Username
              </label>
              {usernameStatus === 'checking' && (
                <span className="text-[11px] text-slate-400">Checking...</span>
              )}
              {usernameStatus === 'available' && (
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Available
                </span>
              )}
              {usernameStatus === 'taken' && (
                <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  Username taken
                </span>
              )}
            </div>
            <div className="relative">
              <AtSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="signup-username"
                type="text"
                autoComplete="username"
                required
                placeholder="your_username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.replace(/\s+/g, '').toLowerCase());
                  setUsernameStatus('idle');
                }}
                onBlur={handleUsernameBlur}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition font-mono"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              3–24 characters: lowercase letters, numbers, _ or -
            </p>
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="signup-email"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="signup-email"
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

          {/* Password */}
          <div>
            <label
              htmlFor="signup-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Strong password (min 8 chars)"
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

            {password.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2 text-[11px]">
                {[
                  { ok: passwordCheck.checks.minLength, label: '8+ characters' },
                  { ok: passwordCheck.checks.hasUpper, label: 'Uppercase letter' },
                  { ok: passwordCheck.checks.hasLower, label: 'Lowercase letter' },
                  { ok: passwordCheck.checks.hasNumber, label: 'Number (0-9)' },
                  { ok: passwordCheck.checks.hasSpecial, label: 'Symbol (!@#$...)' },
                ].map((rule) => (
                  <span
                    key={rule.label}
                    className={`flex items-center gap-1 ${
                      rule.ok
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    {rule.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label
              htmlFor="signup-confirm-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="signup-confirm-password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 min-w-[36px] min-h-[36px] flex items-center justify-center"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || isGoogleLoading || loading}
            aria-busy={isSubmitting}
            className="w-full min-h-[46px] py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-md shadow-indigo-500/20 transition disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <span>Create Student Account</span>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Already registered?{' '}
            <Link
              to="/login"
              state={location.state}
              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
