import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  AtSign,
  Link2,
  ShieldCheck,
  LogOut,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Flame,
  Award,
  Code2,
  Database,
  RefreshCw,
  ArrowRight,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { authService } from '../services/authService';
import { storageService } from '../services/storageService';
import { projectService } from '../services/projectService';
import {
  normalizeUsername,
  validateFullName,
  validateSafeHttpUrl,
  validateUsername,
} from '../utils/authValidation';
import { useToast } from '../components/Toast';
import { ProfileSkeleton } from '../components/loading/Skeletons';
import { isOfflineError, withTimeout } from '../utils/asyncHelpers';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    user,
    firebaseUser,
    authProvider,
    profile,
    profileLoading,
    isEmailVerified,
    updateProfile,
    checkUsernameAvailable,
    fetchProfile,
    signOut,
  } = useAuth();

  const activeUserId = user?.id || firebaseUser?.uid || '';
  const activeEmail = user?.email || firebaseUser?.email || '';

  const [appStats, setAppStats] = useState(() => authService.getCurrentUser());
  const progress = storageService.getProgress();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarImgError, setAvatarImgError] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    setFullName(
      profile?.full_name ||
        (user?.user_metadata?.full_name as string | undefined) ||
        firebaseUser?.displayName ||
        appStats.name ||
        ''
    );
    setUsername(
      profile?.username ||
        (user?.user_metadata?.username as string | undefined) ||
        ''
    );
    setAvatarUrl(profile?.avatar_url || firebaseUser?.photoURL || '');
    setAvatarImgError(false);
  }, [profile, user, firebaseUser]);

  useEffect(() => {
    return authService.subscribeAuthState((updated) => {
      setAppStats(updated);
    });
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError(null);
    setSaveSuccess(false);

    const nameErr = validateFullName(fullName);
    if (nameErr) return setFormError(nameErr);

    if (authProvider !== 'firebase') {
      const usernameErr = validateUsername(username);
      if (usernameErr) return setFormError(usernameErr);
    }

    const avatarErr = validateSafeHttpUrl(avatarUrl);
    if (avatarErr) return setFormError(avatarErr);

    setIsSaving(true);
    try {
      if (authProvider !== 'firebase') {
        const available = await withTimeout(
          checkUsernameAvailable(username, user?.id),
          10000,
          'Username check timed out. Please retry.'
        );
        if (!available) {
          setFormError('This username is already taken. Please choose another.');
          return;
        }
      }

      await withTimeout(
        updateProfile({
          fullName,
          username: username ? normalizeUsername(username) : '',
          avatarUrl: avatarUrl.trim(),
        }),
        12000,
        'Saving your profile took too long. Please check your connection and try again.'
      );
      setSaveSuccess(true);
      toast('Profile saved cleanly!', undefined, 'success');
    } catch (err: any) {
      setFormError(
        isOfflineError(err)
          ? 'You appear to be offline. Reconnect to save your profile changes.'
          : err?.message || 'Unable to update profile.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCloudSync = async () => {
    if (!activeUserId || isSyncing) return;
    setIsSyncing(true);
    setSyncMessage('Syncing projects with cloud workspace...');
    try {
      const result = await withTimeout(
        projectService.syncAllToCloud(activeUserId),
        15000,
        'Cloud sync timed out. Please try again.'
      );
      await withTimeout(fetchProfile(user), 10000);
      setSyncMessage(`Synced ${result.syncedCount} project(s) with cloud workspace.`);
      toast('Cloud workspace synced!', undefined, 'success');
    } catch (err: any) {
      const msg = isOfflineError(err)
        ? 'You are offline. Reconnect and tap Sync Projects to try again.'
        : err?.message || 'Could not sync projects right now.';
      setSyncMessage(msg);
      toast('Cloud sync interrupted', msg, 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await signOut();
      toast('Signed out safely.', undefined, 'info');
      navigate('/', { replace: true });
    } catch (err: any) {
      toast(err?.message || 'Could not complete sign out.', undefined, 'error');
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (profileLoading && !profile && !fullName) {
    return <ProfileSkeleton />;
  }

  const displayInitial = (fullName || username || activeEmail || 'C').charAt(0).toUpperCase();
  const safeAvatarPreview =
    avatarUrl.trim() && !validateSafeHttpUrl(avatarUrl.trim()) && !avatarImgError
      ? avatarUrl.trim()
      : null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
      {/* Header Profile Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            {safeAvatarPreview ? (
              <img
                src={safeAvatarPreview}
                alt={fullName || 'Student Avatar'}
                onError={() => setAvatarImgError(true)}
                className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shadow-md"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-600 flex items-center justify-center text-white text-3xl font-black shadow-lg shadow-indigo-500/25">
                {displayInitial}
              </div>
            )}

            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-xs font-semibold mb-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isEmailVerified ? 'Verified Student Account' : 'Verification Pending'}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {fullName || 'Student Profile'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {username ? `@${username} · ` : ''}
                {activeEmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition disabled:opacity-50"
          >
            {isLoggingOut ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            Sign Out
          </button>
        </div>

        {/* Learning Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500">Level</span>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              Lvl {appStats.level}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500">Total XP</span>
            <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1 flex items-center gap-1.5">
              <Award className="w-5 h-5" />
              {appStats.xp}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500">Streak</span>
            <p className="text-2xl font-black text-amber-500 mt-1 flex items-center gap-1.5">
              <Flame className="w-5 h-5 fill-amber-500" />
              {appStats.streak}d
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500">Lessons Done</span>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {progress.completedLessons.length}
            </p>
          </div>
        </div>

        {/* Supabase Cloud Connection Banner */}
        <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Cloud Workspace Sync Active
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Your profile, progress, and saved Code Lab projects stay synced across sessions.
              </p>
              {syncMessage && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1">
                  {syncMessage}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloudSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-indigo-500 text-xs font-semibold transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-500 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync Projects'}
          </button>
        </div>
      </div>

      {/* Edit Profile Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Edit Student Profile
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Update your public display name, unique username, and avatar URL.
              </p>
            </div>
            {profileLoading && <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />}
          </div>

          {!profile && !profileLoading && authProvider !== 'firebase' && (
            <div className="mb-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
              Your cloud profile details are not initialized yet. Fill in your details and click Save Profile Changes to set up your profile.
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {saveSuccess && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Your profile changes were saved to cloud storage.</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="profile-fullname"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="profile-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-username"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Username (unique)
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="profile-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/\s+/g, '').toLowerCase())}
                  placeholder="your_username"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition font-mono"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-avatar"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Avatar Image URL (optional)
              </label>
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="profile-avatar"
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => {
                    setAvatarUrl(e.target.value);
                    setAvatarImgError(false);
                  }}
                  placeholder="https://example.com/avatar.png"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition"
                />
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {isSaving ? 'Saving...' : 'Save Profile Changes'}
              </button>

              {authProvider !== 'firebase' && (
                <Link
                  to="/reset-password"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline no-underline"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Change Password
                </Link>
              )}
            </div>
          </form>
        </div>

        {/* Account Metadata & Certificates Readiness */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Account Details
            </h2>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100 dark:border-slate-800">
                <dt className="text-slate-500">User ID</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                  {activeUserId}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100 dark:border-slate-800">
                <dt className="text-slate-500">Created</dt>
                <dd className="text-slate-700 dark:text-slate-300">
                  {profile?.created_at
                    ? new Date(profile.created_at).toLocaleDateString()
                    : appStats.joinedDate || 'Active'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-slate-500">Last Updated</dt>
                <dd className="text-slate-700 dark:text-slate-300">
                  {profile?.updated_at
                    ? new Date(profile.updated_at).toLocaleDateString()
                    : 'Today'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Certificates & Milestones
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Complete lessons across HTML5, CSS3, JavaScript, Python, and DSA tracks to unlock
              verified milestone completion status.
            </p>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Lessons Completed
              </span>
              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {progress.completedLessons.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition no-underline"
              >
                Dashboard <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/code-lab"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition no-underline"
              >
                <Code2 className="w-3.5 h-3.5 text-indigo-500" />
                Open Code Lab
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
