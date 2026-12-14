import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { BrandedLoader } from '../loading/BrandedLoader';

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
      <BrandedLoader
        variant="inline"
        message="Preparing your learning experience..."
        submessage="Checking sign-in status"
      />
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

    const isAuthRoute = ['/login', '/signup', '/register', '/forgot-password', '/auth'].some((p) =>
      rawTarget.startsWith(p)
    );
    const safeTarget = isAuthRoute ? '/dashboard' : rawTarget;

    return <Navigate to={safeTarget} replace />;
  }

  return <>{children}</>;
};
