import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { updateProfile as updateFirebaseAuthProfile, type User as FirebaseUser } from 'firebase/auth';
import {
  getSupabaseClient,
  hydrateSupabaseFromServer,
  isSupabaseConfigured,
  getSupabaseConfigError,
} from '../lib/supabase';
import { auth as firebaseAuth } from '../services/firebase';
import { firebaseService } from '../services/firebaseService';
import { authService } from '../services/authService';
import { syncStudentProfileToServer } from '../services/cmsService';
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
import { withTimeout } from '../utils/asyncHelpers';

export interface StudentProfile {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at?: string;
  updated_at?: string;
  // Optional telemetry columns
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
  firebaseUser: FirebaseUser | null;
  authProvider: 'firebase' | 'supabase' | null;
  session: Session | null;
  profile: StudentProfile | null;
  loading: boolean;
  profileLoading: boolean;
  isConfigured: boolean;
  isFirebaseConfigured: boolean;
  configError: string | null;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
  isRecoveryMode: boolean;
  clearRecoveryMode: () => void;
  authRedirectError: string | null;
  clearAuthRedirectError: () => void;
  checkUsernameAvailable: (username: string, excludeUserId?: string) => Promise<boolean>;
  fetchProfile: (targetUser?: User | null) => Promise<StudentProfile | null>;
  signUp: (params: SignUpParams) => Promise<SignUpResult>;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signInWithGoogle: () => Promise<void>;
  signInWithFirebaseGoogle: () => Promise<FirebaseUser | null>;
  signOut: () => Promise<void>;
  resendVerificationEmail: (email: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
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
  if (provider && provider !== 'email') return true;
  return false;
}

function checkIsFirebaseVerified(fbUser: FirebaseUser | null): boolean {
  if (!fbUser) return false;
  if (fbUser.emailVerified) return true;
  return Boolean(fbUser.providerData?.some((p) => p.providerId === 'google.com'));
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
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => firebaseAuth.currentUser);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(false);
  const [authRedirectError, setAuthRedirectError] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean>(() => isSupabaseConfigured());
  const [configErr, setConfigErr] = useState<string | null>(() => getSupabaseConfigError());

  const fetchRequestIdRef = useRef<number>(0);
  const supabaseUserRef = useRef<User | null>(null);

  const syncFirebaseProfile = useCallback(async (fbUser: FirebaseUser): Promise<StudentProfile | null> => {
    const requestId = ++fetchRequestIdRef.current;
    setProfileLoading(true);
    try {
      const verified = checkIsFirebaseVerified(fbUser);
      let existingDoc = null;
      if (verified) {
        try {
          existingDoc = await withTimeout(
            firebaseService.getUserProfile(fbUser.uid),
            5000,
            'Profile sync timed out.'
          );
        } catch {
          // Fallback cleanly if profile doc hasn't been created yet or connection is slow
        }
      }
      if (requestId !== fetchRequestIdRef.current) return null;

      const syncedUser = authService.syncFirebaseUser(fbUser, existingDoc);
      if (!existingDoc && verified) {
        firebaseService.saveUserProfile(syncedUser).catch(() => {});
      }

      const mapped: StudentProfile = {
        id: fbUser.uid,
        username: null,
        full_name: syncedUser.name,
        avatar_url: syncedUser.avatar || null,
        level: syncedUser.level,
        xp: syncedUser.xp,
        streak: syncedUser.streak,
        last_active_date: syncedUser.lastActiveDate,
        joined_date: syncedUser.joinedDate,
      };
      setProfile(mapped);
      if (fbUser.email) {
        syncStudentProfileToServer({
          id: fbUser.uid,
          firebaseUid: fbUser.uid,
          name: syncedUser.name || fbUser.displayName || fbUser.email.split('@')[0],
          email: fbUser.email,
          avatar: syncedUser.avatar || fbUser.photoURL || null,
          xp: syncedUser.xp,
          level: syncedUser.level,
          streak: syncedUser.streak,
          lastActiveDate: syncedUser.lastActiveDate || null,
        });
      }
      return mapped;
    } finally {
      if (requestId === fetchRequestIdRef.current) {
        setProfileLoading(false);
      }
    }
  }, []);

  const fetchProfile = useCallback(async (targetUser?: User | null): Promise<StudentProfile | null> => {
    const sb = getSupabaseClient();
    const activeUser = targetUser ?? user;
    if (!sb || !activeUser) {
      if (firebaseAuth.currentUser) {
        return syncFirebaseProfile(firebaseAuth.currentUser);
      }
      setProfile(null);
      return null;
    }

    const requestId = ++fetchRequestIdRef.current;
    setProfileLoading(true);

    try {
      const { data, error } = await withTimeout(
        Promise.resolve(
          sb
            .from('profiles')
            .select('*')
            .eq('id', activeUser.id)
            .maybeSingle()
        ),
        6000,
        'Profile request timed out.'
      );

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
      if (activeUser.email) {
        syncStudentProfileToServer({
          id: activeUser.id,
          firebaseUid: null,
          name: mapped.full_name || mapped.username || activeUser.email.split('@')[0],
          email: activeUser.email,
          avatar: mapped.avatar_url || null,
          xp: mapped.xp,
          level: mapped.level,
          streak: mapped.streak,
          lastActiveDate: mapped.last_active_date || null,
        });
      }
      return mapped;
    } catch {
      return null;
    } finally {
      if (requestId === fetchRequestIdRef.current) {
        setProfileLoading(false);
      }
    }
  }, [user, syncFirebaseProfile]);

  useEffect(() => {
    let mounted = true;
    let sbResolved = false;
    let fbAuthEventReceived = false;
    let fbRedirectSettled = !firebaseService.isGoogleRedirectPending();
    let authSub: { unsubscribe: () => void } | null = null;
    let failsafeTimer: number | undefined;

    const finishIfReady = () => {
      if (mounted && sbResolved && fbAuthEventReceived && fbRedirectSettled) {
        if (failsafeTimer !== undefined) {
          window.clearTimeout(failsafeTimer);
          failsafeTimer = undefined;
        }
        setLoading(false);
      }
    };

    // Safety failsafe so initial app hydration never hangs indefinitely on slow or offline networks
    failsafeTimer = window.setTimeout(() => {
      if (!mounted) return;
      sbResolved = true;
      fbAuthEventReceived = true;
      fbRedirectSettled = true;
      setLoading(false);
    }, 2000);

    // Resolve any pending Google OAuth redirect result from standalone browser sessions
    const resolveRedirect = async () => {
      try {
        const redirectResult = await firebaseService.handleGoogleRedirectResult();
        if (!mounted) return;
        if (redirectResult.error) {
          setAuthRedirectError(redirectResult.error);
        }
        if (redirectResult.user) {
          setFirebaseUser(redirectResult.user);
          await syncFirebaseProfile(redirectResult.user);
        }
      } finally {
        fbRedirectSettled = true;
        finishIfReady();
      }
    };
    void resolveRedirect();

    // Subscribe to Firebase Auth state changes
    const unsubscribeFirebase = firebaseService.onAuthStateChanged((fbUser) => {
      if (!mounted) return;
      setFirebaseUser(fbUser);

      if (fbUser) {
        void syncFirebaseProfile(fbUser);
      } else if (!getSupabaseClient() || !supabaseUserRef.current) {
        // Only clear guest state if Supabase also isn't signed in
        if (fbAuthEventReceived && !supabaseUserRef.current) {
          setProfile(null);
          authService.clearToGuest();
        }
      }

      fbAuthEventReceived = true;
      finishIfReady();
    });

    // Subscribe to Supabase Auth state changes
    const initSupabase = async () => {
      if (!getSupabaseClient()) {
        await hydrateSupabaseFromServer();
      }
      if (!mounted) return;

      const sb = getSupabaseClient();
      setConfigured(isSupabaseConfigured());
      setConfigErr(getSupabaseConfigError());

      if (!sb) {
        supabaseUserRef.current = null;
        if (!firebaseAuth.currentUser) {
          authService.clearToGuest();
        }
        sbResolved = true;
        finishIfReady();
        return;
      }

      const {
        data: { subscription },
      } = sb.auth.onAuthStateChange((event, nextSession) => {
        if (!mounted) return;

        supabaseUserRef.current = nextSession?.user ?? null;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);

        if (event === 'PASSWORD_RECOVERY') {
          setIsRecoveryMode(true);
        } else if (event === 'SIGNED_OUT') {
          setIsRecoveryMode(false);
          if (!firebaseAuth.currentUser) {
            setProfile(null);
            authService.clearToGuest();
          }
        }

        if (nextSession?.user) {
          window.setTimeout(() => {
            if (mounted) {
              void fetchProfile(nextSession.user);
            }
          }, 0);
        } else if (event !== 'INITIAL_SESSION' && !firebaseAuth.currentUser) {
          setProfile(null);
          authService.clearToGuest();
        }

        if (event === 'INITIAL_SESSION') {
          sbResolved = true;
          finishIfReady();
        }
      });

      authSub = subscription;

      try {
        const { data, error } = await sb.auth.getSession();
        if (!mounted) return;
        if (!error) {
          supabaseUserRef.current = data.session?.user ?? null;
          setSession(data.session);
          setUser(data.session?.user ?? null);
          if (data.session?.user) {
            void fetchProfile(data.session.user);
          } else if (!firebaseAuth.currentUser) {
            setProfile(null);
            authService.clearToGuest();
          }
        }
      } catch {
        // Handled cleanly below
      } finally {
        if (mounted && !sbResolved) {
          sbResolved = true;
          finishIfReady();
        }
      }
    };

    void initSupabase();

    return () => {
      mounted = false;
      if (failsafeTimer !== undefined) {
        window.clearTimeout(failsafeTimer);
      }
      unsubscribeFirebase();
      authSub?.unsubscribe();
    };
  }, [syncFirebaseProfile]);

  const checkUsernameAvailable = async (rawUsername: string, excludeUserId?: string): Promise<boolean> => {
    const sb = getSupabaseClient();
    if (!sb) return true;
    const normalized = normalizeUsername(rawUsername);
    if (!normalized) return false;

    try {
      const { data, error } = await withTimeout(
        Promise.resolve(
          sb.rpc('is_username_available', {
            candidate_username: normalized,
            exclude_user_id: excludeUserId ?? null,
          })
        ),
        5000,
        'Username availability check timed out.'
      );

      if (error) {
        return true;
      }
      return Boolean(data);
    } catch {
      return true;
    }
  };

  const signUp = async (params: SignUpParams): Promise<SignUpResult> => {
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

    const sb = getSupabaseClient();
    if (!sb) {
      // Firebase Auth fallback when Supabase key is not configured
      const fbUser = await firebaseService.signUpWithEmail(cleanFullName, cleanEmail, params.password);
      setFirebaseUser(fbUser);
      await syncFirebaseProfile(fbUser);
      return {
        user: null,
        session: null,
        needsEmailVerification: !checkIsFirebaseVerified(fbUser),
      };
    }

    const available = await checkUsernameAvailable(cleanUsername);
    if (!available) {
      throw new Error('This username is already taken. Please choose a different username.');
    }

    const { data, error } = await sb.auth.signUp({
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
    const emailErr = validateEmail(email);
    if (emailErr) throw new Error(emailErr);
    if (!password) throw new Error('Password is required.');

    const sb = getSupabaseClient();
    if (!sb) {
      // Firebase Auth fallback when Supabase key is not configured
      const fbUser = await firebaseService.signInWithEmail(email.trim().toLowerCase(), password);
      setFirebaseUser(fbUser);
      await syncFirebaseProfile(fbUser);
      return {
        user: null,
        session: null,
        needsEmailVerification: !checkIsFirebaseVerified(fbUser),
      };
    }

    const { data, error } = await sb.auth.signInWithPassword({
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
    const sb = getSupabaseClient();
    if (!sb) {
      throw new Error(getSupabaseConfigError() || 'Supabase authentication is not configured.');
    }
    const { error } = await sb.auth.signInWithOAuth({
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

  const signInWithFirebaseGoogle = async (): Promise<FirebaseUser | null> => {
    const fbUser = await firebaseService.signInWithGoogle();
    if (!fbUser) return null;
    setFirebaseUser(fbUser);
    await syncFirebaseProfile(fbUser);
    return fbUser;
  };

  const signOut = async (): Promise<void> => {
    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb.auth.signOut();
      if (error) {
        throw new Error(formatSupabaseAuthError(error, 'Could not complete sign out.'));
      }
    }
    if (firebaseAuth.currentUser) {
      await firebaseService.signOut();
    }
    setFirebaseUser(null);
    setSession(null);
    setUser(null);
    setProfile(null);
    setIsRecoveryMode(false);
    authService.clearToGuest();
  };

  const resendVerificationEmail = async (email: string): Promise<void> => {
    const sb = getSupabaseClient();
    if (!sb) {
      await firebaseService.sendVerificationEmail();
      return;
    }
    const emailErr = validateEmail(email);
    if (emailErr) throw new Error(emailErr);

    const { error } = await sb.auth.resend({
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

  const refreshVerificationStatus = async (): Promise<boolean> => {
    if (firebaseAuth.currentUser) {
      const reloaded = await firebaseService.reloadCurrentUser();
      if (reloaded) {
        setFirebaseUser({ ...reloaded } as FirebaseUser);
        const verified = checkIsFirebaseVerified(reloaded);
        if (verified) {
          await syncFirebaseProfile(reloaded);
        }
        return verified;
      }
    }
    const sb = getSupabaseClient();
    if (sb) {
      const { data } = await sb.auth.getUser();
      if (data.user) {
        setUser(data.user);
        return checkIsEmailVerified(data.user);
      }
    }
    return false;
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    const emailErr = validateEmail(email);
    if (emailErr) throw new Error(emailErr);

    const sb = getSupabaseClient();
    if (!sb) {
      await firebaseService.sendPasswordReset(email.trim().toLowerCase());
      return;
    }

    const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: getAuthCallbackUrl('/reset-password'),
    });

    if (error) {
      throw new Error(formatSupabaseAuthError(error, 'Could not send password reset email.'));
    }
  };

  const updatePassword = async (newPassword: string, confirmPassword: string): Promise<void> => {
    const passCheck = evaluatePasswordStrength(newPassword);
    if (!passCheck.valid) {
      throw new Error(passCheck.message || 'Password does not meet requirements.');
    }

    const confirmErr = validateConfirmPassword(newPassword, confirmPassword);
    if (confirmErr) throw new Error(confirmErr);

    const sb = getSupabaseClient();
    if ((!sb || !session) && firebaseAuth.currentUser) {
      await firebaseService.updateUserPassword(newPassword);
      setIsRecoveryMode(false);
      return;
    }

    if (!sb) {
      throw new Error('Please sign in first before updating your password.');
    }

    const { error } = await sb.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      throw new Error(formatSupabaseAuthError(error, 'Could not update your password.'));
    }

    setIsRecoveryMode(false);
  };

  const updateProfile = async (params: UpdateProfileParams): Promise<StudentProfile> => {
    const nameErr = validateFullName(params.fullName);
    if (nameErr) throw new Error(nameErr);

    const avatarErr = validateSafeHttpUrl(params.avatarUrl || '');
    if (avatarErr) throw new Error(avatarErr);

    const cleanFullName = params.fullName.trim();
    const cleanAvatar = (params.avatarUrl || '').trim() || null;

    // Firebase Auth profile update path
    if (firebaseUser && (!user || !session)) {
      await updateFirebaseAuthProfile(firebaseUser, {
        displayName: cleanFullName,
        photoURL: cleanAvatar || undefined,
      });

      const currentAppUser = authService.getCurrentUser();
      const updatedUserProfile = {
        ...currentAppUser,
        id: firebaseUser.uid,
        name: cleanFullName,
        email: firebaseUser.email || currentAppUser.email,
        avatar: cleanAvatar || undefined,
      };
      await firebaseService.saveUserProfile(updatedUserProfile);
      authService.syncFirebaseUser(firebaseUser, updatedUserProfile);

      const mapped: StudentProfile = {
        id: firebaseUser.uid,
        username: normalizeUsername(params.username) || null,
        full_name: cleanFullName,
        avatar_url: cleanAvatar,
        level: updatedUserProfile.level,
        xp: updatedUserProfile.xp,
        streak: updatedUserProfile.streak,
        last_active_date: updatedUserProfile.lastActiveDate,
        joined_date: updatedUserProfile.joinedDate,
      };
      setProfile(mapped);
      return mapped;
    }

    const sb = getSupabaseClient();
    if (!sb || !user) {
      throw new Error('You must be signed in to update your profile.');
    }

    const usernameErr = validateUsername(params.username);
    if (usernameErr) throw new Error(usernameErr);

    const cleanUsername = normalizeUsername(params.username);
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

    const { data, error } = await sb
      .from('profiles')
      .update(updatePayload)
      .eq('id', user.id)
      .select('*')
      .maybeSingle();

    if (error) {
      throw new Error(formatSupabaseAuthError(error, 'Could not save profile changes.'));
    }

    let updatedRow = data as Record<string, any> | null;

    if (!updatedRow) {
      const { data: inserted, error: insertError } = await sb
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

    await sb.auth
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

  const hasSupabaseSession = Boolean(session && user);
  const hasFirebaseSession = Boolean(firebaseUser);
  const authProvider: 'firebase' | 'supabase' | null = hasSupabaseSession
    ? 'supabase'
    : hasFirebaseSession
    ? 'firebase'
    : null;

  const isAuthenticated = hasSupabaseSession || hasFirebaseSession;
  const isEmailVerified = hasSupabaseSession
    ? checkIsEmailVerified(user)
    : hasFirebaseSession
    ? checkIsFirebaseVerified(firebaseUser)
    : false;

  const value: AuthContextValue = {
    user,
    firebaseUser,
    authProvider,
    session,
    profile,
    loading,
    profileLoading,
    isConfigured: configured,
    isFirebaseConfigured: true,
    configError: configErr,
    isAuthenticated,
    isEmailVerified,
    isRecoveryMode,
    clearRecoveryMode: () => setIsRecoveryMode(false),
    authRedirectError,
    clearAuthRedirectError: () => setAuthRedirectError(null),
    checkUsernameAvailable,
    fetchProfile,
    signUp,
    signIn,
    signInWithGoogle,
    signInWithFirebaseGoogle,
    signOut,
    resendVerificationEmail,
    sendPasswordReset,
    refreshVerificationStatus,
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
