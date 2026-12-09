import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { EmailOtpType } from '@supabase/supabase-js';
import {
  getSupabaseClient,
  hydrateSupabaseFromServer,
  getSupabaseConfigError,
} from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatSupabaseAuthError } from '../utils/authValidation';

interface AuthCallbackPageProps {
  onProcessedUrl?: () => void;
}

/**
 * Processes Supabase OAuth, Email Verification, and Password Recovery callbacks cleanly:
 * - PKCE ?code=...
 * - Token hash ?token_hash=...&type=signup|recovery|email
 * - Implicit URL hash errors / tokens (#access_token=...&type=recovery, #error=...)
 */
export const AuthCallbackPage: React.FC<AuthCallbackPageProps> = ({ onProcessedUrl }) => {
  const navigate = useNavigate();
  const { isRecoveryMode } = useAuth();
  const processedRef = useRef(false);

  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [message, setMessage] = useState('Completing authentication...');
  const [callbackType, setCallbackType] = useState<'recovery' | 'verify' | 'oauth'>('verify');

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    const processCallback = async () => {
      if (!getSupabaseClient()) {
        await hydrateSupabaseFromServer();
      }
      const sb = getSupabaseClient();
      if (!sb) {
        setStatus('error');
        setMessage(getSupabaseConfigError() || 'Supabase client is not configured.');
        return;
      }

      const url = new URL(window.location.href);
      const searchParams = url.searchParams;
      const hashRaw = window.location.hash.replace(/^#/, '');
      const hashParams = new URLSearchParams(
        hashRaw.startsWith('/') ? hashRaw.split('?')[1] || '' : hashRaw
      );

      const errorDesc =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');

      const typeParam = (searchParams.get('type') || hashParams.get('type') || '').toLowerCase();
      const nextParam = searchParams.get('next') || hashParams.get('next') || '';
      const code = searchParams.get('code');
      const tokenHash = searchParams.get('token_hash');

      const isRecoveryFlow =
        typeParam === 'recovery' || nextParam.startsWith('/reset-password') || isRecoveryMode;

      if (isRecoveryFlow) setCallbackType('recovery');

      if (errorDesc) {
        setStatus('error');
        setMessage(formatSupabaseAuthError(decodeURIComponent(errorDesc)));
        // Clear stale query/hash parameters safely
        window.history.replaceState(null, '', window.location.pathname);
        onProcessedUrl?.();
        return;
      }

      try {
        if (tokenHash && typeParam) {
          const { error } = await sb.auth.verifyOtp({
            token_hash: tokenHash,
            type: typeParam as EmailOtpType,
          });
          if (error) throw error;
        } else if (code) {
          // Verify whether Supabase detectSessionInUrl already exchanged the PKCE code
          const { data: existingSession } = await sb.auth.getSession();
          if (!existingSession.session) {
            const { error } = await sb.auth.exchangeCodeForSession(code);
            if (error) throw error;
          }
        } else {
          // Implicit fragment tokens (#access_token=...) handled by Supabase detectSessionInUrl
          await sb.auth.getSession();
        }

        const { data: finalSessionData } = await sb.auth.getSession();
        window.history.replaceState(null, '', '/');
        onProcessedUrl?.();

        if (!finalSessionData.session) {
          setStatus('error');
          setMessage('Verification link expired or already used. Please request a new link.');
          return;
        }

        setStatus('success');
        if (isRecoveryFlow) {
          setMessage('Recovery verified! Redirecting to set your new password...');
          navigate('/reset-password', { replace: true });
        } else {
          setMessage('Email verified and session active! Redirecting...');
          const target =
            nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')
              ? nextParam
              : '/dashboard';
          navigate(target, { replace: true });
        }
      } catch (err: any) {
        window.history.replaceState(null, '', '/');
        onProcessedUrl?.();
        setStatus('error');
        setMessage(
          formatSupabaseAuthError(
            err,
            'This authentication link is invalid or has expired.'
          )
        );
      }
    };

    void processCallback();
  }, [navigate, isRecoveryMode, onProcessedUrl]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-sm text-center space-y-4">
        {status === 'processing' && (
          <>
            <Loader2 className="w-8 h-8 text-indigo-600 dark:text-indigo-400 animate-spin mx-auto" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Verifying Link...
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{message}</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Verification Complete
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{message}</p>
          </>
        )}

        {status === 'error' && (
          <>
            <AlertCircle className="w-9 h-9 text-rose-500 mx-auto" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Link Invalid or Expired
            </h1>
            <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">{message}</p>
            <div className="flex flex-col gap-2.5 pt-2">
              {callbackType === 'recovery' ? (
                <Link
                  to="/forgot-password"
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition no-underline"
                >
                  Request New Password Reset Link
                </Link>
              ) : (
                <Link
                  to="/verify-email"
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition no-underline"
                >
                  Resend Verification Email
                </Link>
              )}
              <Link
                to="/login"
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition no-underline"
              >
                Return to Sign In
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
