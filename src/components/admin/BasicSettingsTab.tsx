import React, { useState, useEffect } from 'react';
import { UserCheck, KeyRound, Globe, Save, RotateCcw } from 'lucide-react';
import { adminFetch, invalidateCmsBootstrap } from '../../services/cmsService';
import { useToast } from '../Toast';
import { LOGO_URL } from '../Logo';
import type { AdminUserRecord } from '../../server/types/cms';

interface BasicSettingsTabProps {
  adminUser: AdminUserRecord;
  onDataChanged?: () => void;
}

export const BasicSettingsTab: React.FC<BasicSettingsTabProps> = ({ adminUser, onDataChanged }) => {
  const { toast } = useToast();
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

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
        <div className="lg:col-span-5 h-72 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
        <div className="lg:col-span-7 h-72 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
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
  );
};
