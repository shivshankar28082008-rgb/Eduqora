import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import type { User as FirebaseUser } from 'firebase/auth';
import { UserProfile } from '../types';
import { storageService } from './storageService';
import { supabaseService } from './supabaseService';
import { firebaseService } from './firebaseService';
import { auth as firebaseAuth } from './firebase';

type AuthListener = (user: UserProfile) => void;

const authListeners = new Set<AuthListener>();
let realtimeCleanup: (() => void) | null = null;

function notifyAuthListeners(user: UserProfile): void {
  authListeners.forEach((listener) => {
    try {
      listener(user);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function createGuestUser(): UserProfile {
  return {
    id: 'usr_guest',
    name: 'Guest Learner',
    email: '',
    level: 1,
    xp: 0,
    streak: 0,
    lastActiveDate: new Date().toISOString().split('T')[0],
    joinedDate: new Date().toISOString().split('T')[0],
    settings: {
      theme: storageService.getTheme(),
      editorFontSize: 14,
      editorTheme: 'dark',
      autoRun: true,
    },
  };
}

function stopUserRealtime(): void {
  if (realtimeCleanup) {
    realtimeCleanup();
    realtimeCleanup = null;
  }
}

function startUserRealtime(userId: string): void {
  stopUserRealtime();
  if (!supabaseService.isConfigured()) return;

  realtimeCleanup = supabaseService.subscribeToUserRealtime(userId, {
    onProfileChange: (updatedProfile) => {
      const current = storageService.getUser();
      const merged: UserProfile = {
        ...updatedProfile,
        email: updatedProfile.email || current.email,
      };
      storageService.saveUser(merged);
      notifyAuthListeners(merged);
    },
    onProjectsChange: () => {
      import('./projectService')
        .then(({ projectService }) => projectService.fetchCloudProjects(userId))
        .catch(() => {});
    },
  });
}

function persistActiveProfile(updated: UserProfile): void {
  if (firebaseAuth.currentUser && firebaseAuth.currentUser.uid === updated.id) {
    firebaseService.saveUserProfile(updated).catch(() => {});
  }
  if (supabaseService.isConfigured() && updated.id !== 'usr_guest') {
    supabaseService.saveUserProfile(updated).catch(() => {});
  }
}

export const authService = {
  getCurrentUser(): UserProfile {
    return storageService.getUser();
  },

  isLoggedIn(): boolean {
    const user = storageService.getUser();
    return Boolean(
      firebaseAuth.currentUser ||
        (user && user.email !== '' && user.id !== 'usr_guest')
    );
  },

  subscribeAuthState(listener: AuthListener): () => void {
    authListeners.add(listener);
    return () => {
      authListeners.delete(listener);
    };
  },

  /**
   * Synchronizes an authenticated Supabase user + database profile into app storage/subscribers.
   * Called strictly by AuthContext after real Supabase session verification.
   */
  syncAuthenticatedUser(
    sbUser: SupabaseAuthUser,
    dbProfile?: {
      username?: string | null;
      full_name?: string | null;
      avatar_url?: string | null;
      level?: number;
      xp?: number;
      streak?: number;
      last_active_date?: string;
      joined_date?: string;
      settings?: UserProfile['settings'];
    } | null
  ): UserProfile {
    const existingLocal = storageService.getUser();
    const isSameUser = existingLocal.id === sbUser.id;
    const base = supabaseService.buildProfileFromAuthUser(
      sbUser,
      isSameUser ? existingLocal : undefined
    );

    const synced: UserProfile = {
      ...base,
      name: dbProfile?.full_name || dbProfile?.username || base.name,
      email: sbUser.email || base.email,
      avatar: dbProfile?.avatar_url || base.avatar,
      level: typeof dbProfile?.level === 'number' ? dbProfile.level : base.level,
      xp: typeof dbProfile?.xp === 'number' ? dbProfile.xp : base.xp,
      streak: typeof dbProfile?.streak === 'number' ? dbProfile.streak : base.streak,
      lastActiveDate: dbProfile?.last_active_date || new Date().toISOString().split('T')[0],
      joinedDate: dbProfile?.joined_date || base.joinedDate,
      settings: dbProfile?.settings ? { ...base.settings, ...dbProfile.settings } : base.settings,
    };

    storageService.saveUser(synced);
    notifyAuthListeners(synced);
    startUserRealtime(sbUser.id);

    import('./projectService')
      .then(({ projectService }) => projectService.fetchCloudProjects(sbUser.id))
      .catch(() => {});

    return synced;
  },

  /**
   * Synchronizes an authenticated Firebase user + Firestore profile into app storage/subscribers.
   */
  syncFirebaseUser(fbUser: FirebaseUser, dbProfile?: UserProfile | null): UserProfile {
    const existingLocal = storageService.getUser();
    const isSameUser = existingLocal.id === fbUser.uid;
    const base = firebaseService.buildProfileFromAuthUser(
      fbUser,
      isSameUser ? existingLocal : undefined
    );

    const synced: UserProfile = {
      ...base,
      name: dbProfile?.name || base.name,
      email: dbProfile?.email || fbUser.email || base.email,
      avatar: dbProfile?.avatar || fbUser.photoURL || base.avatar,
      level: typeof dbProfile?.level === 'number' ? dbProfile.level : base.level,
      xp: typeof dbProfile?.xp === 'number' ? dbProfile.xp : base.xp,
      streak: typeof dbProfile?.streak === 'number' ? dbProfile.streak : base.streak,
      lastActiveDate: dbProfile?.lastActiveDate || new Date().toISOString().split('T')[0],
      joinedDate: dbProfile?.joinedDate || base.joinedDate,
      settings: dbProfile?.settings ? { ...base.settings, ...dbProfile.settings } : base.settings,
    };

    storageService.saveUser(synced);
    notifyAuthListeners(synced);

    import('./projectService')
      .then(({ projectService }) => projectService.fetchCloudProjects(fbUser.uid))
      .catch(() => {});

    return synced;
  },

  clearToGuest(): UserProfile {
    stopUserRealtime();
    const guest = createGuestUser();
    storageService.saveUser(guest);
    notifyAuthListeners(guest);
    return guest;
  },

  async loginWithGoogle(): Promise<void> {
    await firebaseService.signInWithGoogle();
  },

  async logout(): Promise<void> {
    stopUserRealtime();
    await Promise.allSettled([supabaseService.signOut(), firebaseService.signOut()]);
    this.clearToGuest();
  },

  addXP(amount: number, _reason: string): { newXp: number; newLevel: number; leveledUp: boolean } {
    const user = storageService.getUser();
    const prevLevel = user.level;
    const newXp = user.xp + amount;
    const newLevel = Math.max(1, Math.floor(newXp / 100) + 1);
    const leveledUp = newLevel > prevLevel;

    const updated: UserProfile = {
      ...user,
      xp: newXp,
      level: newLevel,
    };
    storageService.saveUser(updated);
    notifyAuthListeners(updated);

    if (this.isLoggedIn()) {
      persistActiveProfile(updated);
    }

    return { newXp, newLevel, leveledUp };
  },

  checkStreak(): number {
    const user = storageService.getUser();
    const today = new Date().toISOString().split('T')[0];
    if (user.lastActiveDate === today) {
      return user.streak;
    }
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    let newStreak = user.streak;
    if (user.lastActiveDate === yesterday) {
      newStreak += 1;
    } else {
      newStreak = 1;
    }
    const updated: UserProfile = {
      ...user,
      streak: newStreak,
      lastActiveDate: today,
    };
    storageService.saveUser(updated);
    notifyAuthListeners(updated);

    if (this.isLoggedIn()) {
      persistActiveProfile(updated);
    }

    return newStreak;
  },

  updateSettings(settings: Partial<UserProfile['settings']>): UserProfile {
    const user = storageService.getUser();
    const updated: UserProfile = {
      ...user,
      settings: {
        ...user.settings,
        ...settings,
      },
    };
    storageService.saveUser(updated);
    notifyAuthListeners(updated);
    if (settings.theme) {
      storageService.saveTheme(settings.theme);
    }
    if (this.isLoggedIn()) {
      persistActiveProfile(updated);
    }
    return updated;
  },
};
