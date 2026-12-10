import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface GuestRouteProps {
  children: React.ReactNode;
}

/**
 * Redirects already authenticated & verified students away from guest-only screens
 * (/login, /signup, /forgot-password) back to their requested destination or Dashboard.
 */
export const GuestRoute: React.FC<GuestRouteProps> = ({ children }) => {
  const { loading, isAuthenticated, isEmailVerified } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        className="min-h-[55vh] flex flex-col items-center justify-center px-4 text-center"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin mb-3" />
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Checking authentication status...
        </p>
      </div>
    );
  }

  if (isAuthenticated && isEmailVerified) {
    const state = location.state as { from?: { pathname?: string; search?: string } } | null;
    const redirectParam = new URLSearchParams(location.search).get('redirect');
    const safeRedirect =
      redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
        ? redirectParam
        : null;
    const rawTarget = state?.from?.pathname
      ? `${state.from.pathname}${state.from.search || ''}`
      : safeRedirect || '/dashboard';

    // Prevent redirect loops back into auth screens
    const isAuthRoute = ['/login', '/signup', '/register', '/forgot-password', '/auth'].some((p) =>
      rawTarget.startsWith(p)
    );
    const safeTarget = isAuthRoute ? '/dashboard' : rawTarget;

    return <Navigate to={safeTarget} replace />;
  }

  return <>{children}</>;
};
