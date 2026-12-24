import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Users,
  FolderGit2,
  Bell,
  Mail,
  Settings,
  LogOut,
  ExternalLink,
  RefreshCw,
  Menu,
  X,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Database,
  AlertTriangle,
  ImagePlus,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import {
  adminFetch,
  setAdminMemoryToken,
} from '../services/cmsService';
import { useToast } from '../components/Toast';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { CoursesLessonsTab } from '../components/admin/CoursesLessonsTab';
import { StudentsProjectsTab } from '../components/admin/StudentsProjectsTab';
import { AnnouncementsTab } from '../components/admin/AnnouncementsTab';
import { ContactMessagesTab } from '../components/admin/ContactMessagesTab';
import { BasicSettingsTab } from '../components/admin/BasicSettingsTab';
import { WebDevCertificatesTab } from '../components/admin/WebDevCertificatesTab';
import { HeroAdTab } from '../components/admin/HeroAdTab';
import type { AdminUserRecord } from '../server/types/cms';

interface AdminPageProps {
  onNavigate: (route: string) => void;
}

type AdminTabId =
  | 'dashboard'
  | 'courses-lessons'
  | 'hero-ads'
  | 'students'
  | 'projects'
  | 'announcements'
  | 'messages'
  | 'settings';

const NAV_ITEMS: Array<{ id: AdminTabId; label: string; icon: React.ComponentType<any> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'courses-lessons', label: 'Courses & Lessons', icon: BookOpen },
  { id: 'hero-ads', label: 'Course Ad Banner', icon: ImagePlus },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'announcements', label: 'Announcements', icon: Bell },
  { id: 'messages', label: 'Contact Messages', icon: Mail },
  { id: 'settings', label: 'Basic Settings', icon: Settings },
];

export const AdminPage: React.FC<AdminPageProps> = ({ onNavigate }) => {
  const { toast } = useToast();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUserRecord | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTabId>('dashboard');
  const [coursesSubTab, setCoursesSubTab] = useState<'tracks' | 'webdev-certs'>('tracks');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [overviewData, setOverviewData] = useState<any | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  const [backendError, setBackendError] = useState<string | null>(null);
  const [statusResolved, setStatusResolved] = useState(false);
  const [dbStatus, setDbStatus] = useState<{
    configured: boolean;
    connected: boolean;
    mode: string;
    lastError: string | null;
  } | null>(null);

  // Auth forms
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await adminFetch<{ data: any }>('/api/admin/overview');
      setOverviewData(res.data);
    } catch (err: any) {
      toast('Dashboard Error', err.message, 'error');
    } finally {
      setOverviewLoading(false);
    }
  }, [toast]);

  const checkSession = useCallback(async () => {
    setCheckingAuth(true);
    setBackendError(null);
    try {
      const res = await adminFetch<{
        authenticated: boolean;
        admin: AdminUserRecord | null;
        needsInitialSetup: boolean;
        database?: {
          configured: boolean;
          connected: boolean;
          mode: string;
          lastError: string | null;
        };
      }>('/api/admin/auth/status');
      setStatusResolved(true);
      setNeedsSetup(Boolean(res.needsInitialSetup));
      setDbStatus(res.database || null);
      if (res.authenticated && res.admin) {
        setAdminUser(res.admin);
        await loadOverview();
      } else {
        setAdminUser(null);
      }
    } catch (err: any) {
      setAdminUser(null);
      setStatusResolved(false);
      setBackendError(err?.message || 'Unable to reach Admin API backend.');
    } finally {
      setCheckingAuth(false);
    }
  }, [loadOverview]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await adminFetch<{ admin: AdminUserRecord; token: string }>(
        '/api/admin/auth/setup',
        {
          method: 'POST',
          body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
        }
      );
      if (!res?.admin) {
        throw new Error('Unexpected setup response from server. Please verify backend & database status.');
      }
      if (res.token) setAdminMemoryToken(res.token);
      setBackendError(null);
      setStatusResolved(true);
      setAdminUser(res.admin);
      setNeedsSetup(false);
      setPassword('');
      toast('Admin Account Created', 'Signed in to Codevaible Admin Panel.', 'success');
      await loadOverview();
    } catch (err: any) {
      setAuthError(err.message || 'Setup failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await adminFetch<{ admin: AdminUserRecord; token: string }>(
        '/api/admin/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password }),
        }
      );
      if (!res?.admin) {
        throw new Error('Unexpected login response from server. Please verify backend & database status.');
      }
      if (res.token) setAdminMemoryToken(res.token);
      setBackendError(null);
      setStatusResolved(true);
      setAdminUser(res.admin);
      setPassword('');
      toast('Signed In', `Welcome back, ${res.admin.name || 'Admin'}.`, 'success');
      await loadOverview();
    } catch (err: any) {
      setAuthError(err.message || 'Invalid credentials.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await adminFetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // Clear local token regardless
    }
    setAdminMemoryToken(null);
    setAdminUser(null);
    setOverviewData(null);
    toast('Signed Out', 'Admin session closed.', 'info');
  };

  if (checkingAuth) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 dark:bg-[#090d16] p-6">
        <div className="w-full max-w-md space-y-4 animate-pulse">
          <div className="h-12 w-48 mx-auto rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  // Admin Sign In / One-Time Initial Setup Gate
  if (!adminUser) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 dark:bg-[#090d16] px-4 py-12">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-7 space-y-5">
          <div className="flex items-center justify-between">
            <Logo size={32} />
            <button
              type="button"
              onClick={() => onNavigate('#/')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Back to Site
            </button>
          </div>

          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[11px] font-bold">
              {needsSetup ? <ShieldCheck className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {needsSetup ? 'Initial Super Admin Setup' : 'Codevaible Admin Panel'}
            </div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white pt-1">
              {needsSetup ? 'Create Primary Admin Account' : 'Admin Sign In'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {needsSetup
                ? 'No admin account exists yet. Complete this one-time setup to secure your admin panel.'
                : 'Sign in with your administrator email and password to manage Codevaible.'}
            </p>
          </div>

          {backendError ? (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 space-y-2">
              <div className="flex items-start gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{backendError}</span>
              </div>
              <button
                type="button"
                onClick={() => void checkSession()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold transition"
              >
                <RefreshCw className="w-3 h-3" />
                Retry Backend Connection
              </button>
            </div>
          ) : dbStatus ? (
            <div
              className={`px-3 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
                dbStatus.connected
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Database className="w-3.5 h-3.5 shrink-0" />
                {dbStatus.connected ? 'Database Connected' : 'Local Preview Active'}
              </span>
              <span className="opacity-80">
                {needsSetup ? 'Ready for setup' : 'Admin registered'}
              </span>
            </div>
          ) : null}

          {authError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 space-y-1.5">
              <p className="font-semibold">{authError}</p>
              {authError.toLowerCase().includes('invalid admin email or password') && (
                <p className="text-[11px] text-rose-600/90 dark:text-rose-300/90 leading-relaxed">
                  Verify you are using your registered Admin Email and current password. To reset
                  credentials on Hostinger or preview, set <code className="font-mono">ADMIN_EMAIL</code>{' '}
                  and <code className="font-mono">ADMIN_PASSWORD</code> (8+ characters) in
                  Environment Variables and redeploy/restart the server.
                </p>
              )}
            </div>
          )}

          <form
            onSubmit={needsSetup ? handleSetupSubmit : handleLoginSubmit}
            className="space-y-4 text-xs"
          >
            {needsSetup && (
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Administrator Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Platform Administrator"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@codevaible.in"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  minLength={needsSetup ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={needsSetup ? 'Minimum 8 characters' : 'Enter admin password'}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold transition cursor-pointer"
            >
              {authSubmitting
                ? 'Authenticating...'
                : needsSetup
                ? 'Create Admin & Open Console'
                : 'Sign In to Admin Panel'}
            </button>

            {!statusResolved && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthError('');
                    setNeedsSetup((prev) => !prev);
                  }}
                  className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {needsSetup
                    ? 'Already have an admin account? Switch to Sign In'
                    : 'First time setting up? Switch to Initial Admin Setup'}
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    );
  }

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Dashboard';
  const unreadMessagesCount = Number(overviewData?.metrics?.unreadMessages || 0);

  return (
    <div className="min-h-[100dvh] flex bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 sticky top-0 h-[100dvh]">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <Logo size={30} />
          <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase">
            Admin
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showUnread = item.id === 'messages' && unreadMessagesCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition text-left ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {showUnread && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          <div className="px-2">
            <p className="font-bold text-slate-900 dark:text-white truncate">{adminUser.name}</p>
            <p className="text-[11px] text-slate-500 truncate">{adminUser.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-semibold transition whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <Logo size={28} />
              <button type="button" onClick={() => setMobileNavOpen(false)} className="p-1.5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const showUnread = item.id === 'messages' && unreadMessagesCount > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-left ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {showUnread && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-[10px] font-bold tabular-nums shrink-0">
                        {unreadMessagesCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 text-rose-600 text-xs font-semibold whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800"
              aria-label="Open admin menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                {currentNavLabel}
              </h1>
              <p className="text-[11px] text-slate-500 truncate hidden sm:block">
                Manage courses, students, projects, announcements, and site settings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadOverview()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              View Live Site
            </button>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <AdminOverviewTab
              overview={overviewData}
              loading={overviewLoading}
              onJumpTab={(tab) => setActiveTab(tab as AdminTabId)}
            />
          )}

          {activeTab === 'courses-lessons' && (
            <div className="space-y-5">
              <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
                <button
                  type="button"
                  onClick={() => setCoursesSubTab('tracks')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    coursesSubTab === 'tracks'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Courses &amp; Lessons
                </button>
                <button
                  type="button"
                  onClick={() => setCoursesSubTab('webdev-certs')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    coursesSubTab === 'webdev-certs'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Web Dev Course &amp; Certificates
                </button>
              </div>
              {coursesSubTab === 'tracks' ? (
                <CoursesLessonsTab onDataChanged={loadOverview} />
              ) : (
                <WebDevCertificatesTab onDataChanged={loadOverview} />
              )}
            </div>
          )}

          {activeTab === 'students' && (
            <StudentsProjectsTab mode="students" onDataChanged={loadOverview} />
          )}

          {activeTab === 'projects' && (
            <StudentsProjectsTab mode="projects" onDataChanged={loadOverview} />
          )}

          {activeTab === 'hero-ads' && (
            <HeroAdTab onDataChanged={loadOverview} />
          )}

          {activeTab === 'announcements' && (
            <AnnouncementsTab onDataChanged={loadOverview} />
          )}

          {activeTab === 'messages' && (
            <ContactMessagesTab onDataChanged={loadOverview} />
          )}

          {activeTab === 'settings' && (
            <BasicSettingsTab adminUser={adminUser} onDataChanged={loadOverview} />
          )}
        </div>
      </div>
    </div>
  );
};
