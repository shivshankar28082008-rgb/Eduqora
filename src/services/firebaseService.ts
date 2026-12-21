import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  reload,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  User as FirebaseUser,
  updateProfile,
  updatePassword,
} from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  limit,
  getDocFromServer,
} from 'firebase/firestore';
import { auth, db, firebaseConfig, FIREBASE_PROJECT_ID, FIREBASE_DATABASE_ID } from './firebase';
import { UserProfile, Project } from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || false,
      isAnonymous: auth.currentUser?.isAnonymous || false,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const DEFAULT_SETTINGS: UserProfile['settings'] = {
  theme: 'light',
  editorFontSize: 14,
  editorTheme: 'dark',
  autoRun: true,
};

// Google Auth Provider configured for popups
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function sanitizeUserProfilePayload(user: UserProfile): Record<string, unknown> {
  const today = new Date().toISOString().split('T')[0];
  const payload: Record<string, unknown> = {
    id: String(user.id).slice(0, 128),
    name: String(user.name || 'Student').trim().slice(0, 100) || 'Student',
    email: String(user.email || '').trim().slice(0, 150),
    level: Math.max(1, Math.min(500, Math.floor(Number(user.level) || 1))),
    xp: Math.max(0, Math.floor(Number(user.xp) || 0)),
    streak: Math.max(0, Math.floor(Number(user.streak) || 0)),
    lastActiveDate: String(user.lastActiveDate || today).slice(0, 30),
    joinedDate: String(user.joinedDate || today).slice(0, 30),
    settings: user.settings || DEFAULT_SETTINGS,
  };
  if (typeof user.avatar === 'string' && user.avatar.trim()) {
    payload.avatar = user.avatar.trim().slice(0, 500);
  }
  return payload;
}

let googleRedirectInitiated = false;

export interface DomainAuthorizationStatus {
  authorized: boolean;
  hostname: string;
  authorizedDomains: string[];
}

let cachedDomainAuthPromise: Promise<DomainAuthorizationStatus> | null = null;

function formatFirebaseAuthError(error: any, fallback: string): string {
  const code = String(error?.code || '');
  const msg = String(error?.message || '');
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in popup was closed before completing authentication.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser blocked the sign-in popup. Please allow popups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized in Firebase Console yet. Add "${host}" under Authentication -> Settings -> Authorized domains.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is currently disabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). Please use Continue with Google or enable Email/Password in Firebase Console.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email or password. Please check your credentials or continue with Google.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please sign in or reset your password.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Use at least 8 characters with letters, numbers, and symbols.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few moments before trying again.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For security, please sign in again before updating your password.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while connecting to Firebase Auth. Check your connection and retry.';
  }
  if (code === 'auth/internal-error') {
    return 'Authentication could not be completed. Ensure this domain is authorized in Firebase Console and popups/cookies are allowed.';
  }
  return msg || fallback;
}

export const firebaseService = {
  getConfigInfo() {
    return {
      projectId: FIREBASE_PROJECT_ID,
      databaseId: FIREBASE_DATABASE_ID,
    };
  },

  isGoogleRedirectPending(): boolean {
    return googleRedirectInitiated;
  },

  /**
   * Checks whether the current deployed hostname is listed in Firebase Auth authorized domains.
   * Never throws; returns authorized: true on network failure to avoid false warnings offline.
   */
  async checkDomainAuthorization(): Promise<DomainAuthorizationStatus> {
    if (typeof window === 'undefined') {
      return { authorized: true, hostname: '', authorizedDomains: [] };
    }
    if (cachedDomainAuthPromise) {
      return cachedDomainAuthPromise;
    }

    const hostname = window.location.hostname.toLowerCase();
    if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
      return { authorized: true, hostname, authorizedDomains: ['localhost'] };
    }

    cachedDomainAuthPromise = (async () => {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 4500);
        const res = await fetch(
          `https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig?key=${encodeURIComponent(
            firebaseConfig.apiKey
          )}`,
          { signal: controller.signal }
        );
        window.clearTimeout(timer);
        if (!res.ok) {
          return { authorized: true, hostname, authorizedDomains: [] };
        }
        const data = (await res.json()) as { authorizedDomains?: unknown };
        const domains = Array.isArray(data.authorizedDomains)
          ? data.authorizedDomains.map((d) => String(d).toLowerCase())
          : [];
        if (domains.length === 0) {
          return { authorized: true, hostname, authorizedDomains: [] };
        }
        const isAuthorized = domains.some(
          (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`)
        );
        return { authorized: isAuthorized, hostname, authorizedDomains: domains };
      } catch {
        return { authorized: true, hostname, authorizedDomains: [] };
      }
    })();

    return cachedDomainAuthPromise;
  },

  /**
   * Validates connection to Firestore backend
   */
  async testConnection(): Promise<{ connected: boolean; message?: string }> {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return { connected: true, message: 'Connected to Firebase Firestore' };
    } catch (error: any) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.warn('Please check your Firebase configuration or internet connection.');
        return { connected: false, message: 'Client is offline' };
      }
      return { connected: true, message: 'Firebase reached' };
    }
  },

  /**
   * Listen to Firebase auth state changes
   */
  onAuthStateChanged(callback: (user: FirebaseUser | null) => void) {
    return onAuthStateChanged(auth, callback);
  },

  /**
   * Resolves any pending Google OAuth redirect result after returning from signInWithRedirect.
   */
  async handleGoogleRedirectResult(): Promise<{ user: FirebaseUser | null; error?: string }> {
    try {
      const result = await getRedirectResult(auth);
      googleRedirectInitiated = false;
      return { user: result?.user ?? null };
    } catch (error: any) {
      googleRedirectInitiated = false;
      const code = String(error?.code || '');
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { user: null };
      }
      return {
        user: null,
        error: formatFirebaseAuthError(error, 'Google sign-in redirect could not complete.'),
      };
    }
  },

  /**
   * Sign in with Google Popup (recommended for iframe environments), with automatic
   * signInWithRedirect fallback on standalone deployed browsers that block popups.
   * Returns null silently if the user closes the popup or a redirect was started.
   */
  async signInWithGoogle(): Promise<FirebaseUser | null> {
    googleRedirectInitiated = false;
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error: any) {
      const code = String(error?.code || '');
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return null;
      }
      const isTopWindow = typeof window !== 'undefined' && window.self === window.top;
      if (
        isTopWindow &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        googleRedirectInitiated = true;
        await signInWithRedirect(auth, googleProvider);
        return null;
      }
      throw new Error(formatFirebaseAuthError(error, 'Google sign-in failed.'));
    }
  },

  /**
   * Sign in with Email and Password
   */
  async signInWithEmail(email: string, pass: string): Promise<FirebaseUser> {
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim(), pass);
      return result.user;
    } catch (error: any) {
      throw new Error(formatFirebaseAuthError(error, 'Unable to sign in.'));
    }
  },

  /**
   * Create account with Email, Password, and Display Name + trigger verification email
   */
  async signUpWithEmail(name: string, email: string, pass: string): Promise<FirebaseUser> {
    try {
      const result = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      if (result.user && name) {
        await updateProfile(result.user, { displayName: name.trim().slice(0, 100) });
      }
      if (result.user && !result.user.emailVerified) {
        await sendEmailVerification(result.user).catch(() => {});
      }
      return result.user;
    } catch (error: any) {
      throw new Error(formatFirebaseAuthError(error, 'Unable to create account.'));
    }
  },

  /**
   * Send password reset email via Firebase Auth
   */
  async sendPasswordReset(email: string): Promise<void> {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error: any) {
      throw new Error(formatFirebaseAuthError(error, 'Unable to send password reset email.'));
    }
  },

  /**
   * Resend verification email to active Firebase user
   */
  async sendVerificationEmail(): Promise<void> {
    if (!auth.currentUser) {
      throw new Error('Please sign in first to resend your verification email.');
    }
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (error: any) {
      throw new Error(formatFirebaseAuthError(error, 'Could not resend verification email.'));
    }
  },

  /**
   * Reload current Firebase user to check updated emailVerified status
   */
  async reloadCurrentUser(): Promise<FirebaseUser | null> {
    if (!auth.currentUser) return null;
    await reload(auth.currentUser);
    return auth.currentUser;
  },

  /**
   * Update password for active Firebase user
   */
  async updateUserPassword(newPassword: string): Promise<void> {
    if (!auth.currentUser) {
      throw new Error('Please sign in first to update your password.');
    }
    try {
      await updatePassword(auth.currentUser, newPassword);
    } catch (error: any) {
      throw new Error(formatFirebaseAuthError(error, 'Could not update your password.'));
    }
  },

  /**
   * Sign out current Firebase user
   */
  async signOut(): Promise<void> {
    await signOut(auth);
  },

  buildProfileFromAuthUser(
    fbUser: FirebaseUser,
    fallback?: Partial<UserProfile>
  ): UserProfile {
    const today = new Date().toISOString().split('T')[0];
    return {
      id: fbUser.uid,
      name:
        (fbUser.displayName || fallback?.name || fbUser.email?.split('@')[0] || 'Student')
          .trim()
          .slice(0, 100),
      email: (fbUser.email || fallback?.email || '').trim().slice(0, 150),
      avatar: fbUser.photoURL || fallback?.avatar,
      level: typeof fallback?.level === 'number' ? fallback.level : 1,
      xp: typeof fallback?.xp === 'number' ? fallback.xp : 50,
      streak: typeof fallback?.streak === 'number' ? fallback.streak : 1,
      lastActiveDate: fallback?.lastActiveDate || today,
      joinedDate: fallback?.joinedDate || today,
      settings: fallback?.settings
        ? { ...DEFAULT_SETTINGS, ...fallback.settings }
        : DEFAULT_SETTINGS,
    };
  },

  /**
   * Sync user profile to Firestore with schema-compliant payload bounds
   */
  async saveUserProfile(user: UserProfile): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== user.id) return;
    const path = `users/${user.id}`;
    try {
      const sanitized = sanitizeUserProfilePayload(user);
      await setDoc(doc(db, 'users', user.id), sanitized, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  /**
   * Fetch user profile from Firestore
   */
  async getUserProfile(userId: string): Promise<UserProfile | null> {
    const path = `users/${userId}`;
    try {
      const snapshot = await getDoc(doc(db, 'users', userId));
      if (snapshot.exists()) {
        return snapshot.data() as UserProfile;
      }
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  /**
   * Save a project to Firestore for logged in user
   */
  async saveProject(project: Project, ownerId: string): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== ownerId || !auth.currentUser.emailVerified) return;
    const path = `projects/${project.id}`;
    try {
      const safeFiles = Array.isArray(project.files)
        ? project.files.slice(0, 50).map((f) => ({
            id: String(f.id || '').slice(0, 128),
            name: String(f.name || 'file.txt').slice(0, 120),
            language: String(f.language || 'text').slice(0, 30),
            content: String(f.content || '').slice(0, 100000),
            ...(typeof f.isEntry === 'boolean' ? { isEntry: f.isEntry } : {}),
          }))
        : [];

      const payload = {
        id: String(project.id).slice(0, 128),
        title: String(project.title || 'Untitled Project').slice(0, 200),
        description: String(project.description || '').slice(0, 1000),
        language: String(project.language || 'html').slice(0, 30),
        files: safeFiles,
        ownerId,
        createdAt: Number(project.createdAt) || Date.now(),
        updatedAt: Number(project.updatedAt) || Date.now(),
      };
      await setDoc(doc(db, 'projects', project.id), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  /**
   * Fetch all projects belonging to user from Firestore (bounded query)
   */
  async getUserProjects(ownerId: string): Promise<Project[]> {
    const path = 'projects';
    try {
      const q = query(
        collection(db, 'projects'),
        where('ownerId', '==', ownerId),
        limit(50)
      );
      const querySnapshot = await getDocs(q);
      const projects: Project[] = [];
      querySnapshot.forEach((d) => {
        projects.push(d.data() as Project);
      });
      return projects;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  /**
   * Delete a project from Firestore
   */
  async deleteProject(projectId: string): Promise<void> {
    const path = `projects/${projectId}`;
    try {
      await deleteDoc(doc(db, 'projects', projectId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
};
