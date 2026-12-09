import type { AuthChangeEvent, Session, User as SupabaseAuthUser, RealtimeChannel } from '@supabase/supabase-js';
import {
  getSupabaseClient,
  getSupabaseConfigError,
  isSupabaseConfigured,
  SUPABASE_PROJECT_ID,
  SUPABASE_REGION,
  SUPABASE_URL,
} from '../lib/supabase';
import { Project, UserProfile } from '../types';

const DEFAULT_SETTINGS: UserProfile['settings'] = {
  theme: 'dark',
  editorFontSize: 14,
  editorTheme: 'dark',
  autoRun: true,
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function mapSupabaseUserToProfile(sbUser: SupabaseAuthUser, fallback?: Partial<UserProfile>): UserProfile {
  const today = new Date().toISOString().split('T')[0];
  const metaName =
    (sbUser.user_metadata?.full_name as string | undefined) ||
    (sbUser.user_metadata?.name as string | undefined) ||
    (sbUser.user_metadata?.username as string | undefined);
  const avatar = (sbUser.user_metadata?.avatar_url as string | undefined) || fallback?.avatar;

  return {
    id: sbUser.id,
    name: metaName || fallback?.name || sbUser.email?.split('@')[0] || 'Learner',
    email: sbUser.email || fallback?.email || '',
    avatar,
    level: typeof fallback?.level === 'number' ? fallback.level : 1,
    xp: typeof fallback?.xp === 'number' ? fallback.xp : 50,
    streak: typeof fallback?.streak === 'number' ? fallback.streak : 1,
    lastActiveDate: fallback?.lastActiveDate || today,
    joinedDate: fallback?.joinedDate || today,
    settings: fallback?.settings ? { ...DEFAULT_SETTINGS, ...fallback.settings } : DEFAULT_SETTINGS,
  };
}

function mapRowToProfile(row: Record<string, any>): UserProfile {
  const today = new Date().toISOString().split('T')[0];
  return {
    id: String(row.id),
    name: String(row.full_name || row.name || row.username || 'Learner'),
    email: String(row.email || ''),
    avatar:
      typeof row.avatar_url === 'string'
        ? row.avatar_url
        : typeof row.avatar === 'string'
        ? row.avatar
        : undefined,
    level: Number.isFinite(row.level) ? Number(row.level) : 1,
    xp: Number.isFinite(row.xp) ? Number(row.xp) : 50,
    streak: Number.isFinite(row.streak) ? Number(row.streak) : 1,
    lastActiveDate: String(row.last_active_date || today),
    joinedDate: String(row.joined_date || today),
    settings:
      row.settings && typeof row.settings === 'object'
        ? { ...DEFAULT_SETTINGS, ...row.settings }
        : DEFAULT_SETTINGS,
  };
}

function mapRowToProject(row: Record<string, any>): Project {
  return {
    id: String(row.id),
    title: String(row.title || 'Untitled Project'),
    description: String(row.description || ''),
    language: (row.language || 'html') as Project['language'],
    files: Array.isArray(row.files) ? row.files : [],
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

export const supabaseService = {
  isConfigured(): boolean {
    return isSupabaseConfigured();
  },

  getConfigInfo() {
    return {
      projectId: SUPABASE_PROJECT_ID,
      region: SUPABASE_REGION,
      url: SUPABASE_URL,
      configured: this.isConfigured(),
    };
  },

  async testConnection(): Promise<{ connected: boolean; configured: boolean; projectId: string; region: string; message: string }> {
    const sb = getSupabaseClient();
    if (!sb) {
      return {
        connected: false,
        configured: false,
        projectId: SUPABASE_PROJECT_ID,
        region: SUPABASE_REGION,
        message:
          getSupabaseConfigError() ||
          'Add VITE_SUPABASE_PUBLISHABLE_KEY in environment secrets to enable live Supabase connection.',
      };
    }

    try {
      const { error } = await sb.auth.getSession();
      if (error) {
        return {
          connected: false,
          configured: true,
          projectId: SUPABASE_PROJECT_ID,
          region: SUPABASE_REGION,
          message: error.message,
        };
      }
      return {
        connected: true,
        configured: true,
        projectId: SUPABASE_PROJECT_ID,
        region: SUPABASE_REGION,
        message: `Connected to Supabase (${SUPABASE_PROJECT_ID} • ${SUPABASE_REGION})`,
      };
    } catch (err: any) {
      return {
        connected: false,
        configured: true,
        projectId: SUPABASE_PROJECT_ID,
        region: SUPABASE_REGION,
        message: err?.message || 'Unable to reach Supabase',
      };
    }
  },

  async getCurrentSession(): Promise<Session | null> {
    const sb = getSupabaseClient();
    if (!sb) return null;
    const { data, error } = await sb.auth.getSession();
    if (error) return null;
    return data.session;
  },

  onAuthStateChanged(
    callback: (user: SupabaseAuthUser | null, event: AuthChangeEvent | 'INITIAL_SESSION') => void
  ): () => void {
    const sb = getSupabaseClient();
    if (!sb) return () => {};

    const { data } = sb.auth.onAuthStateChange((event, session) => {
      callback(session?.user ?? null, event);
    });

    return () => {
      data.subscription.unsubscribe();
    };
  },

  async signInWithGoogle(): Promise<void> {
    const sb = getSupabaseClient();
    if (!sb) {
      throw new Error(getSupabaseConfigError() || 'Supabase configuration is missing.');
    }

    const redirectTo =
      typeof window !== 'undefined'
        ? `${window.location.origin}/auth/callback`
        : undefined;

    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      throw error;
    }
  },

  async signOut(): Promise<void> {
    const sb = getSupabaseClient();
    if (!sb) return;
    const { error } = await sb.auth.signOut();
    if (error) throw error;
  },

  buildProfileFromAuthUser(sbUser: SupabaseAuthUser, existing?: Partial<UserProfile>): UserProfile {
    return mapSupabaseUserToProfile(sbUser, existing);
  },

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    const sb = getSupabaseClient();
    if (!sb || !isValidUuid(userId)) return null;

    const { data, error } = await sb
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) return null;
    return mapRowToProfile(data);
  },

  async saveUserProfile(user: UserProfile): Promise<void> {
    const sb = getSupabaseClient();
    if (!sb || !isValidUuid(user.id)) return;

    // Inspect existing columns gently so updates never fail if only strict profile columns exist
    const { data: existingRow } = await sb
      .from('profiles')
      .select('id, level, xp, streak')
      .eq('id', user.id)
      .maybeSingle();

    if (!existingRow) return;

    const payload: Record<string, any> = {
      full_name: user.name.slice(0, 120),
      updated_at: new Date().toISOString(),
    };

    if ('xp' in existingRow) {
      payload.name = user.name.slice(0, 120);
      payload.level = Math.max(1, Math.floor(user.level || 1));
      payload.xp = Math.max(0, Math.floor(user.xp || 0));
      payload.streak = Math.max(0, Math.floor(user.streak || 0));
      payload.last_active_date = user.lastActiveDate;
      payload.settings = user.settings || DEFAULT_SETTINGS;
    }

    const { error } = await sb
      .from('profiles')
      .update(payload)
      .eq('id', user.id);

    if (error) {
      throw error;
    }
  },

  async saveProject(project: Project, userId: string): Promise<void> {
    const sb = getSupabaseClient();
    if (!sb || !isValidUuid(userId)) return;

    const payload = {
      id: project.id,
      user_id: userId,
      title: project.title.slice(0, 200),
      description: (project.description || '').slice(0, 1000),
      language: project.language,
      files: project.files || [],
      created_at: project.createdAt || Date.now(),
      updated_at: project.updatedAt || Date.now(),
    };

    const { error } = await sb.from('projects').upsert(payload, { onConflict: 'id' });
    if (error) {
      throw error;
    }
  },

  async getUserProjects(userId: string): Promise<Project[]> {
    const sb = getSupabaseClient();
    if (!sb || !isValidUuid(userId)) return [];

    const { data, error } = await sb
      .from('projects')
      .select('id, title, description, language, files, created_at, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error || !data) {
      if (error) throw error;
      return [];
    }

    return data.map(mapRowToProject);
  },

  async deleteProject(projectId: string, userId: string): Promise<void> {
    const sb = getSupabaseClient();
    if (!sb || !isValidUuid(userId)) return;

    const { error } = await sb
      .from('projects')
      .delete()
      .eq('id', projectId)
      .eq('user_id', userId);

    if (error) {
      throw error;
    }
  },

  subscribeToUserRealtime(
    userId: string,
    handlers: {
      onProfileChange?: (profile: UserProfile) => void;
      onProjectsChange?: () => void;
    }
  ): () => void {
    const sb = getSupabaseClient();
    if (!sb || !isValidUuid(userId)) return () => {};

    const channels: RealtimeChannel[] = [];

    if (handlers.onProfileChange) {
      const profileChannel = sb
        .channel(`realtime-profile-${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'profiles',
            filter: `id=eq.${userId}`,
          },
          (payload) => {
            if (payload.new && typeof payload.new === 'object') {
              handlers.onProfileChange?.(mapRowToProfile(payload.new as Record<string, any>));
            }
          }
        )
        .subscribe();

      channels.push(profileChannel);
    }

    if (handlers.onProjectsChange) {
      const projectsChannel = sb
        .channel(`realtime-projects-${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'projects',
            filter: `user_id=eq.${userId}`,
          },
          () => {
            handlers.onProjectsChange?.();
          }
        )
        .subscribe();

      channels.push(projectsChannel);
    }

    return () => {
      channels.forEach((ch) => {
        sb.removeChannel(ch);
      });
    };
  },
};
