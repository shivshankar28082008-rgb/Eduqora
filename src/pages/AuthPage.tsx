import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LoginPage } from './LoginPage';
import { ProfilePage } from './ProfilePage';

interface AuthPageProps {
  onNavigate?: (route: string) => void;
}

/**
 * Legacy /auth route wrapper delegating cleanly to real Supabase Auth Login or Profile views.
 */
export const AuthPage: React.FC<AuthPageProps> = () => {
  const { isAuthenticated, isEmailVerified } = useAuth();
  return isAuthenticated && isEmailVerified ? <ProfilePage /> : <LoginPage />;
};
