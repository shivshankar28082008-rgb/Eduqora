import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, supabaseConfigError } from '../lib/supabase';
import { authService } from '../services/authService';
import {
  formatSupabaseAuthError,
  normalizeUsername,
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validateSafeHttpUrl,
  validateUsername,
  evaluatePasswordStrength,
} from '../utils/authValidation';

export interface StudentProfile {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at?: string;
  updated_at?: string;
  // Optional existing Codevaible telemetry columns if present in public.profiles
  level?: number;
  xp?: number;
  streak?: number;
  last_active_date?: string;
  joined_date?: string;
}

export interface SignUpParams {
  fullName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface SignUpResult {
  user: User | null;
  session: Session | null;
  needsEmailVerification: boolean;
}

export interface SignInResult {
  user: User | null;
  session: Session | null;
  needsEmailVerification: boolean;
}

export interface UpdateProfileParams {
  fullName: string;
  username: string;
  avatarUrl?: string;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: StudentProfile | null;
  loading: boolean;
  profileLoading: boolean;
  isConfigured: boolean;
  configError: string | null;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
  isRecoveryMode: boolean;
  clearRecoveryMode: () => void;
  checkUsernameAvailable: (username: string, excludeUserId?: string) => Promise<boolean>;
  fetchProfile: (targetUser?: User | null) => Promise<StudentProfile | null>;
  signUp: (params: SignUpParams) => Promise<SignUpResult>;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resendVerificationEmail: (email: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string, confirmPassword: string) => Promise<void>;
  updateProfile: (params: UpdateProfileParams) => Promise<StudentProfile>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getAuthCallbackUrl(nextRoute?: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const base = `${window.location.origin}/auth/callback`;
  return nextRoute ? `${base}?next=${encodeURIComponent(nextRoute)}` : base;
}

function checkIsEmailVerified(user: User | null): boolean {
  if (!user) return false;
  if (user.email_confirmed_at || user.confirmed_at) return true;
  const provider = user.app_metadata?.provider;
  // OAuth providers such as Google verify email upstream
  if (provider && provider !== 'email') return true;
  return false;
}

function mapRawProfileRow(row: Record<string, any>): StudentProfile {
  return {
    id: String(row.id),
    username: typeof row.username === 'string' ? row.username : null,
    full_name:
      typeof row.full_name === 'string'
        ? row.full_name
        : typeof row.name === 'string'
        ? row.name
        : null,
    avatar_url:
      typeof row.avatar_url === 'string'
        ? row.avatar_url
        : typeof row.avatar === 'string'
        ? row.avatar
        : null,
    created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : undefined,
    level: typeof row.level === 'number' ? row.level : undefined,
    xp: typeof row.xp === 'number' ? row.xp : undefined,
    streak: typeof row.streak === 'number' ? row.streak : undefined,
    last_active_date: typeof row.last_active_date === 'string' ? row.last_active_date : undefined,
    joined_date: typeof row.joined_date === 'string' ? row.joined_date : undefined,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(false);

  const fetchRequestIdRef = useRef<number>(0);
  const configured = isSupabaseConfigured() && supabase !== null;

  const fetchProfile = useCallback(async (targetUser?: User | null): Promise<StudentProfile | null> => {
    const activeUser = targetUser ?? user;
    if (!supabase || !activeUser) {
      setProfile(null);
      return null;
    }

    const requestId = ++fetchRequestIdRef.current;
    setProfileLoading(true);

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', activeUser.id)
        .maybeSingle();

      if (requestId !== fetchRequestIdRef.current) return null;

      if (error) {
        console.warn('[Codevaible Auth] Profile fetch warning:', error.message);
        authService.syncAuthenticatedUser(activeUser, null);
        return null;
      }

      if (!data) {
        setProfile(null);
        authService.syncAuthenticatedUser(activeUser, null);
        return null;
      }

      const mapped = mapRawProfileRow(data as Record<string, any>);
      setProfile(mapped);
      authService.syncAuthenticatedUser(activeUser, mapped);
      return mapped;
    } catch {
      return null;
    } finally {
      if (requestId === fetchRequestIdRef.current) {
        setProfileLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    let mounted = true;
    let initialResolved = false;

    if (!supabase) {
      authService.clearToGuest();
      setLoading(false);
      return () => {
        mounted = false;
      };
    }

    // 1. Register auth state change listener BEFORE resolving initial session to capture all events cleanly
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      } else if (event === 'SIGNED_OUT') {
        setIsRecoveryMode(false);
        setProfile(null);
        authService.clearToGuest();
      }

      if (nextSession?.user) {
        // Defer profile query to avoid running PostgREST requests synchronously inside Supabase auth callback
        window.setTimeout(() => {
          if (mounted) {
            void fetchProfile(nextSession.user);
          }
        }, 0);
      } else if (event !== 'INITIAL_SESSION') {
        setProfile(null);
        authService.clearToGuest();
      }

      if (event === 'INITIAL_SESSION') {
        initialResolved = true;
        setLoading(false);
      }
    });

    // 2. Resolve initial session accurately
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (!error) {
          setSession(data.session);
          setUser(data.session?.user ?? null);
          if (data.session?.user) {
            void fetchProfile(data.session.user);
          } else {
            setProfile(null);
            authService.clearToGuest();
          }
        }
        if (!initialResolved) {
          initialResolved = true;
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted && !initialResolved) {
          initialResolved = true;
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const checkUsernameAvailable = async (rawUsername: string, excludeUserId?: string): Promise<boolean> => {
    if (!supabase) return true;
    const normalized = normalizeUsername(rawUsername);
    if (!normalized) return false;

    try {
      const { data, error } = await supabase.rpc('is_username_available', {
        candidate_username: normalized,
        exclude_user_id: excludeUserId ?? null,
      });

      if (error) {
        // If RPC hasn't been installed yet in the live database, rely on unique index during write
        return true;
      }
      return Boolean(data);
    } catch {
      return true;
    }
  };

  const signUp = async (params: SignUpParams): Promise<SignUpResult> => {
    if (!supabase) {
      throw new Error(supabaseConfigError || 'Supabase authentication is not configured.');
    }

    const nameErr = validateFullName(params.fullName);
    if (nameErr) throw new Error(nameErr);

    const usernameErr = validateUsername(params.username);
    if (usernameErr) throw new Error(usernameErr);

    const emailErr = validateEmail(params.email);
    if (emailErr) throw new Error(emailErr);

    const passCheck = evaluatePasswordStrength(params.password);
    if (!passCheck.valid) throw new Error(passCheck.message || 'Password is too weak.');

    const confirmErr = validateConfirmPassword(params.password, params.confirmPassword);
    if (confirmErr) throw new Error(confirmErr);

    const cleanFullName = params.fullName.trim();
    const cleanUsername = normalizeUsername(params.username);
    const cleanEmail = params.email.trim().toLowerCase();

    const available = await checkUsernameAvailable(cleanUsername);
    if (!available) {
      throw new Error('This username is already taken. Please choose a different username.');
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: params.password,
      options: {
        emailRedirectTo: getAuthCallbackUrl('/dashboard'),
        data: {
          full_name: cleanFullName,
          name: cleanFullName,
          username: cleanUsername,
        },
      },
    });

    if (error) {
      throw new Error(formatSupabaseAuthError(error, 'Could not create your account.'));
    }

    // Supabase returns a user with an empty identities array when email is already registered (if confirmation is enabled)
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('An account with this email already exists. Please sign in or reset your password.');
    }

    const needsEmailVerification = Boolean(data.user && !data.session);
    return {
      user: data.user,
      session: data.session,
      needsEmailVerification,
    };
  };

  const signIn = async (email: string, password: string): Promise<SignInResult> => {
    if (!supabase) {
      throw new Error(supabaseConfigError || 'Supabase authentication is not configured.');
    }

    const emailErr = validateEmail(email);
    if (emailErr) throw new Error(emailErr);
    if (!password) throw new Error('Password is required.');

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      const msg = error.message || '';
      if (msg.toLowerCase().includes('email not confirmed')) {
        return {
          user: null,
          session: null,
          needsEmailVerification: true,
        };
      }
      throw new Error(formatSupabaseAuthError(error, 'Invalid email or password.'));
    }

    const verified = checkIsEmailVerified(data.user);
    return {
      user: data.user,
      session: data.session,
      needsEmailVerification: !verified,
    };
  };

  const signInWithGoogle = async (): Promise<void> => {
    if (!supabase) {
      throw new Error(supabaseConfigError || 'Supabase authentication is not configured.');
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getAuthCallbackUrl('/dashboard'),
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      throw new Error(formatSupabaseAuthError(error, 'Google sign-in failed.'));
    }
  };

  const signOut = async (): Promise<void> => {
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw new Error(formatSupabaseAuthError(error, 'Could not complete sign out.'));
      }
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setIsRecoveryMode(false);
    authService.clearToGuest();
  };

  const resendVerificationEmail = async (email: string): Promise<void> => {
    if (!supabase) {
      throw new Error(supabaseConfigError || 'Supabase authentication is not configured.');
    }
    const emailErr = validateEmail(email);
    if (emailErr) throw new Error(emailErr);

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: getAuthCallbackUrl('/dashboard'),
      },
    });

    if (error) {
      throw new Error(formatSupabaseAuthError(error, 'Could not resend verification email.'));
    }
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    if (!supabase) {
      throw new Error(supabaseConfigError || 'Supabase authentication is not configured.');
    }
    const emailErr = validateEmail(email);
    if (emailErr) throw new Error(emailErr);

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: getAuthCallbackUrl('/reset-password'),
    });

    if (error) {
      throw new Error(formatSupabaseAuthError(error, 'Could not send password reset email.'));
    }
  };

  const updatePassword = async (newPassword: string, confirmPassword: string): Promise<void> => {
    if (!supabase) {
      throw new Error(supabaseConfigError || 'Supabase authentication is not configured.');
    }

    const passCheck = evaluatePasswordStrength(newPassword);
    if (!passCheck.valid) {
      throw new Error(passCheck.message || 'Password does not meet requirements.');
    }

    const confirmErr = validateConfirmPassword(newPassword, confirmPassword);
    if (confirmErr) throw new Error(confirmErr);

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      throw new Error(formatSupabaseAuthError(error, 'Could not update your password.'));
    }

    setIsRecoveryMode(false);
  };

  const updateProfile = async (params: UpdateProfileParams): Promise<StudentProfile> => {
    if (!supabase || !user) {
      throw new Error('You must be signed in to update your profile.');
    }

    const nameErr = validateFullName(params.fullName);
    if (nameErr) throw new Error(nameErr);

    const usernameErr = validateUsername(params.username);
    if (usernameErr) throw new Error(usernameErr);

    const avatarErr = validateSafeHttpUrl(params.avatarUrl || '');
    if (avatarErr) throw new Error(avatarErr);

    const cleanFullName = params.fullName.trim();
    const cleanUsername = normalizeUsername(params.username);
    const cleanAvatar = (params.avatarUrl || '').trim() || null;

    const available = await checkUsernameAvailable(cleanUsername, user.id);
    if (!available) {
      throw new Error('This username is already taken. Please choose another.');
    }

    const updatePayload = {
      full_name: cleanFullName,
      username: cleanUsername,
      avatar_url: cleanAvatar,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', user.id)
      .select('*')
      .maybeSingle();

    if (error) {
      throw new Error(formatSupabaseAuthError(error, 'Could not save profile changes.'));
    }

    let updatedRow = data as Record<string, any> | null;

    // Handle missing profile row gracefully (owner-scoped upsert allowed by RLS auth.uid() = id)
    if (!updatedRow) {
      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            ...updatePayload,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

      if (insertError) {
        throw new Error(formatSupabaseAuthError(insertError, 'Could not create profile record.'));
      }
      updatedRow = inserted as Record<string, any>;
    }

    // Keep auth metadata synced cleanly without granting any privileges
    await supabase.auth
      .updateUser({
        data: {
          full_name: cleanFullName,
          name: cleanFullName,
          username: cleanUsername,
          avatar_url: cleanAvatar,
        },
      })
      .catch(() => {});

    const mapped = mapRawProfileRow(updatedRow);
    setProfile(mapped);
    authService.syncAuthenticatedUser(user, mapped);
    return mapped;
  };

  const value: AuthContextValue = {
    user,
    session,
    profile,
    loading,
    profileLoading,
    isConfigured: configured,
    configError: supabaseConfigError,
    isAuthenticated: Boolean(session && user),
    isEmailVerified: checkIsEmailVerified(user),
    isRecoveryMode,
    clearRecoveryMode: () => setIsRecoveryMode(false),
    checkUsernameAvailable,
    fetchProfile,
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
    resendVerificationEmail,
    sendPasswordReset,
    updatePassword,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
