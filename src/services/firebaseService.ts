import {
  signInWithPopup,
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
import { auth, db, FIREBASE_PROJECT_ID, FIREBASE_DATABASE_ID } from './firebase';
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
    return `Domain "${host}" is not yet authorized in Firebase Console (Authentication -> Settings -> Authorized domains).`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled in Firebase Console yet (Authentication -> Sign-in method). Please use Continue with Google or enable Email/Password in Firebase Console.';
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
  if (code === 'auth/network-request-failed') {
    return 'Network error while connecting to Firebase Auth. Check your connection and retry.';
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
   * Sign in with Google Popup (recommended for iframe environments)
   * Returns null silently if the user closes or cancels the popup.
   */
  async signInWithGoogle(): Promise<FirebaseUser | null> {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error: any) {
      const code = String(error?.code || '');
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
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
    if (!auth.currentUser || auth.currentUser.uid !== ownerId) return;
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
