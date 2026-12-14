import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { BrandedLoader } from '../loading/BrandedLoader';
import { useOnlineStatus } from '../../utils/asyncHelpers';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireVerifiedEmail?: boolean;
}

/**
 * Prevents unauthenticated or unverified access to private student routes.
 * Renders a branded loading view until session check settles so protected UI never flashes prematurely.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireVerifiedEmail = true,
}) => {
  const { loading, isAuthenticated, isEmailVerified } = useAuth();
  const isOnline = useOnlineStatus();
  const location = useLocation();

  if (loading) {
    return (
      <BrandedLoader
        variant="inline"
        message="Loading your workspace..."
        submessage="Verifying your student session"
        isOffline={!isOnline}
        onRetry={() => window.location.reload()}
      />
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
