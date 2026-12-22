import React, { useState, useEffect, useCallback } from 'react';
import {
  UserCheck,
  KeyRound,
  Globe,
  Save,
  RotateCcw,
  ShieldCheck,
  UserPlus,
  Trash2,
  Power,
  Loader2,
  X,
} from 'lucide-react';
import { adminFetch, invalidateCmsBootstrap } from '../../services/cmsService';
import { useToast } from '../Toast';
import { LOGO_URL } from '../Logo';
import type { AdminRole, AdminUserRecord } from '../../server/types/cms';

interface BasicSettingsTabProps {
  adminUser: AdminUserRecord;
  onDataChanged?: () => void;
}

export const BasicSettingsTab: React.FC<BasicSettingsTabProps> = ({ adminUser, onDataChanged }) => {
  const { toast } = useToast();
  const isSuperAdmin = adminUser.role === 'super_admin';

  const [loading, setLoading] = useState(true);
  const [savingSite, setSavingSite] = useState(false);

  // Website Basic Settings
  const [siteName, setSiteName] = useState('Codevaible');
  const [siteLogoUrl, setSiteLogoUrl] = useState('');
  const [siteTagline, setSiteTagline] = useState('Learn • Build • Grow');
  const [supportEmail, setSupportEmail] = useState('support@codevaible.in');
  const [siteDescription, setSiteDescription] = useState('');

  // Password Change
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  // Super Admin: Admin Accounts Management
  const [adminAccounts, setAdminAccounts] = useState<AdminUserRecord[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [newAdminForm, setNewAdminForm] = useState<{
    name: string;
    email: string;
    password: string;
    role: AdminRole;
  }>({
    name: '',
    email: '',
    password: '',
    role: 'editor',
  });
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [updatingAdminId, setUpdatingAdminId] = useState<number | null>(null);
  const [deletingAdmin, setDeletingAdmin] = useState<AdminUserRecord | null>(null);
  const [deletingAdminBusy, setDeletingAdminBusy] = useState(false);

  const loadAdminAccounts = useCallback(async () => {
    if (!isSuperAdmin) return;
    setAccountsLoading(true);
    try {
      const res = await adminFetch<{ data: AdminUserRecord[] }>('/api/admin/accounts');
      setAdminAccounts(res.data || []);
    } catch (err: any) {
      toast('Load Failed', err?.message || 'Unable to load admin accounts.', 'error');
    } finally {
      setAccountsLoading(false);
    }
  }, [isSuperAdmin, toast]);

  useEffect(() => {
    const loadSettings = async () => {
      setLoading(true);
      try {
        const res = await adminFetch<{ settings: Record<string, string> }>('/api/admin/settings');
        const s = res.settings || {};
        if (s.site_name) setSiteName(s.site_name);
        if (s.site_logo_url !== undefined) setSiteLogoUrl(s.site_logo_url);
        if (s.site_tagline) setSiteTagline(s.site_tagline);
        if (s.support_email) setSupportEmail(s.support_email);
        if (s.site_description !== undefined) setSiteDescription(s.site_description);
      } catch (err: any) {
        toast('Load Failed', err.message, 'error');
      } finally {
        setLoading(false);
      }
    };
    void loadSettings();
    void loadAdminAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim()) {
      toast('Website Name Required', 'Please enter a website name.', 'error');
      return;
    }
    setSavingSite(true);
    try {
      const entries = [
        { key: 'site_name', value: siteName.trim() },
        { key: 'site_logo_url', value: siteLogoUrl.trim() },
        { key: 'site_tagline', value: siteTagline.trim() },
        { key: 'support_email', value: supportEmail.trim() },
        { key: 'site_description', value: siteDescription.trim() },
      ];
      for (const entry of entries) {
        await adminFetch('/api/admin/settings', {
          method: 'POST',
          body: JSON.stringify({
            key: entry.key,
            value: entry.value,
            category: 'general',
            isPublic: true,
          }),
        });
      }
      await invalidateCmsBootstrap();
      toast('Settings Saved', 'Website name, logo, and basic info updated live.', 'success');
      onDataChanged?.();
    } catch (err: any) {
      toast('Save Failed', err.message, 'error');
    } finally {
      setSavingSite(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 8) {
      toast('Invalid Password', 'New password must be at least 8 characters.', 'error');
      return;
    }
    if (newPwd !== confirmPwd) {
      toast('Password Mismatch', 'New password and confirmation do not match.', 'error');
      return;
    }
    setChangingPwd(true);
    try {
      await adminFetch('/api/admin/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: currentPwd, newPassword: newPwd }),
      });
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      toast('Password Updated', 'Your admin password has been changed.', 'success');
    } catch (err: any) {
      toast('Password Change Failed', err.message, 'error');
    } finally {
      setChangingPwd(false);
    }
  };

  const handleCreateAdminAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminForm.password.length < 8) {
      toast('Invalid Password', 'Password must be at least 8 characters.', 'error');
      return;
    }
    setCreatingAdmin(true);
    try {
      await adminFetch('/api/admin/accounts', {
        method: 'POST',
        body: JSON.stringify({
          name: newAdminForm.name.trim(),
          email: newAdminForm.email.trim(),
          password: newAdminForm.password,
          role: newAdminForm.role,
        }),
      });
      toast('Admin Account Created', `${newAdminForm.email.trim()} can now sign in to the Admin Panel.`, 'success');
      setNewAdminForm({ name: '', email: '', password: '', role: 'editor' });
      await loadAdminAccounts();
      onDataChanged?.();
    } catch (err: any) {
      toast('Creation Failed', err?.message || 'Unable to create admin account.', 'error');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleToggleAdminActive = async (acc: AdminUserRecord) => {
    setUpdatingAdminId(acc.id);
    try {
      await adminFetch(`/api/admin/accounts/${acc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !acc.isActive }),
      });
      toast(
        acc.isActive ? 'Admin Deactivated' : 'Admin Activated',
        `${acc.email} is now ${acc.isActive ? 'inactive' : 'active'}.`,
        'success'
      );
      await loadAdminAccounts();
    } catch (err: any) {
      toast('Update Failed', err?.message || 'Unable to update admin status.', 'error');
    } finally {
      setUpdatingAdminId(null);
    }
  };

  const handleConfirmDeleteAdmin = async () => {
    if (!deletingAdmin) return;
    setDeletingAdminBusy(true);
    try {
      await adminFetch(`/api/admin/accounts/${deletingAdmin.id}`, { method: 'DELETE' });
      toast('Admin Deleted', `Removed admin account ${deletingAdmin.email}.`, 'success');
      setDeletingAdmin(null);
      await loadAdminAccounts();
    } catch (err: any) {
      toast('Delete Failed', err?.message || 'Unable to delete admin account.', 'error');
    } finally {
      setDeletingAdminBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
        <div className="lg:col-span-5 h-72 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
        <div className="lg:col-span-7 h-72 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
      </div>
    );
  }

  return (
    <div className="space-y-6 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Admin Profile + Change Password */}
        <div className="lg:col-span-5 space-y-6">
          <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <UserCheck className="w-4 h-4 text-indigo-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Admin Profile Information
              </h2>
            </div>

            <dl className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Name</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{adminUser.name}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{adminUser.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Role</dt>
                <dd className="font-semibold text-indigo-600 dark:text-indigo-400 uppercase">
                  {adminUser.role.replace('_', ' ')}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Last Sign In</dt>
                <dd className="text-slate-700 dark:text-slate-300 tabular-nums">
                  {adminUser.lastLoginAt ? new Date(adminUser.lastLoginAt).toLocaleString() : 'Active session'}
                </dd>
              </div>
            </dl>
          </section>

          <form
            onSubmit={handleChangePassword}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3.5"
          >
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <KeyRound className="w-4 h-4 text-indigo-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Change Admin Password
              </h2>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                placeholder="Enter current password"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={changingPwd}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:opacity-90 disabled:opacity-60 text-white font-semibold transition whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {changingPwd ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* Right Column: Website Information & Logo */}
        <form
          onSubmit={handleSaveSiteSettings}
          className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 self-start"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Globe className="w-4 h-4 text-indigo-500" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Website Information &amp; Logo
              </h2>
              <p className="text-[11px] text-slate-500">
                Updates navbar branding, footer information, and support contact details across the site.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Website Name
              </label>
              <input
                required
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                placeholder="Codevaible"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Website Tagline
              </label>
              <input
                value={siteTagline}
                onChange={(e) => setSiteTagline(e.target.value)}
                placeholder="Learn • Build • Grow"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Support Email
              </label>
              <input
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                placeholder="support@codevaible.in"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Website Logo URL
              </label>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                  <img
                    src={siteLogoUrl.trim() || LOGO_URL}
                    alt="Logo preview"
                    className="w-full h-full object-contain rounded-lg"
                  />
                </div>
                <input
                  type="text"
                  value={siteLogoUrl}
                  onChange={(e) => setSiteLogoUrl(e.target.value)}
                  placeholder="Leave blank for default Codevaible logo, or paste image URL"
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
                {siteLogoUrl && (
                  <button
                    type="button"
                    onClick={() => setSiteLogoUrl('')}
                    title="Reset to default logo"
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Default
                  </button>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Basic Website Information / Footer Summary
              </label>
              <textarea
                rows={3}
                value={siteDescription}
                onChange={(e) => setSiteDescription(e.target.value)}
                placeholder="Short description shown in the website footer..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingSite}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold transition whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              {savingSite ? 'Saving...' : 'Save Website Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* Super Admin Only: Admin Account Creation & Management */}
      {isSuperAdmin && (
        <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-indigo-500" />
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Admin Accounts Management (Super Admin)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Create new admin accounts so your team can fix student name mistakes, manage courses, and review certificates.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Create Admin Form */}
            <form
              onSubmit={handleCreateAdminAccount}
              className="lg:col-span-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-3"
            >
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-indigo-500" /> Create New Admin Account
              </h3>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Full Name</label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={newAdminForm.name}
                  onChange={(e) => setNewAdminForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Support Admin"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={newAdminForm.email}
                  onChange={(e) => setNewAdminForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="admin2@codevaible.in"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newAdminForm.password}
                  onChange={(e) => setNewAdminForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Role</label>
                <select
                  value={newAdminForm.role}
                  onChange={(e) => setNewAdminForm((p) => ({ ...p, role: e.target.value as AdminRole }))}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                >
                  <option value="editor">Editor (Manage Courses, Names &amp; Certificates)</option>
                  <option value="moderator">Moderator (Review Students, Messages &amp; Certificates)</option>
                  <option value="super_admin">Super Admin (Full Access + Admin Accounts)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={creatingAdmin}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-60"
              >
                {creatingAdmin ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                {creatingAdmin ? 'Creating...' : 'Create Admin Account'}
              </button>
            </form>

            {/* Existing Admin Accounts Table */}
            <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-bold">Admin</th>
                    <th className="px-3.5 py-2.5 font-bold">Role</th>
                    <th className="px-3.5 py-2.5 font-bold">Status</th>
                    <th className="px-3.5 py-2.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {accountsLoading ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                        Loading admin accounts...
                      </td>
                    </tr>
                  ) : adminAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                        No admin accounts found.
                      </td>
                    </tr>
                  ) : (
                    adminAccounts.map((acc) => {
                      const isSelf = acc.id === adminUser.id;
                      return (
                        <tr key={acc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="px-3.5 py-2.5">
                            <p className="font-bold text-slate-900 dark:text-white">
                              {acc.name} {isSelf && <span className="text-[10px] text-indigo-500 font-semibold">(You)</span>}
                            </p>
                            <p className="text-[11px] text-slate-500">{acc.email}</p>
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                              {acc.role.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                acc.isActive
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {acc.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-right whitespace-nowrap space-x-1.5">
                            {!isSelf && (
                              <>
                                <button
                                  type="button"
                                  disabled={updatingAdminId === acc.id}
                                  onClick={() => void handleToggleAdminActive(acc)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-200"
                                >
                                  <Power className="w-3 h-3" /> {acc.isActive ? 'Disable' : 'Enable'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingAdmin(acc)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold hover:bg-rose-500/20"
                                >
                                  <Trash2 className="w-3 h-3" /> Delete
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Modal: Confirm Delete Admin Account */}
      {deletingAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Delete Admin Account?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Permanently remove <strong>{deletingAdmin.name}</strong> ({deletingAdmin.email})? They will immediately lose access to the Admin Panel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeletingAdmin(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingAdmin(null)}
                disabled={deletingAdminBusy}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteAdmin()}
                disabled={deletingAdminBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {deletingAdminBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete Admin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
