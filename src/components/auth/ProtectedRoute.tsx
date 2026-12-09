import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, Shield } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireVerifiedEmail?: boolean;
}

/**
 * Prevents unauthenticated or unverified access to private student routes.
 * Renders a loading screen until Supabase session check settles so protected UI never flashes prematurely.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireVerifiedEmail = true,
}) => {
  const { loading, isAuthenticated, isEmailVerified } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center mb-4">
          <Loader2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin" />
        </div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
          <Shield className="w-4 h-4 text-indigo-500" />
          Verifying your session...
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Securing your Codevaible workspace
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: { pathname: location.pathname, search: location.search } }}
      />
    );
  }

  if (requireVerifiedEmail && !isEmailVerified) {
    return (
      <Navigate
        to="/verify-email"
        replace
        state={{ from: { pathname: location.pathname, search: location.search } }}
      />
    );
  }

  return <>{children}</>;
};
