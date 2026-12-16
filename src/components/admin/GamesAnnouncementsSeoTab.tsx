import React, { useState, useEffect } from 'react';
import {
  Gamepad2,
  Bell,
  Globe,
  Settings,
  Mail,
  Save,
  Plus,
  Trash2,
  Trophy,
  KeyRound,
} from 'lucide-react';
import { adminFetch, invalidateCmsBootstrap } from '../../services/cmsService';
import { useToast } from '../Toast';
import type {
  AnnouncementRecord,
  GameConfigOverride,
  SeoOverrideRecord,
} from '../../server/types/cms';

interface GamesAnnouncementsSeoTabProps {
  section: 'games' | 'announcements' | 'seo' | 'settings';
  onSectionChange: (sec: 'games' | 'announcements' | 'seo' | 'settings') => void;
}

interface LeaderboardRow {
  userId: string;
  displayName: string;
  xp: number;
  coins: number;
  level: number;
  gamesPlayed: number;
  gamesWon: number;
  bestScore: number;
}

interface ContactMessageRow {
  id: number;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: 'new' | 'read' | 'replied' | 'archived';
  adminNotes: string;
  createdAt: string;
}

const EMPTY_ANNOUNCEMENT: Partial<AnnouncementRecord> = {
  title: '',
  message: '',
  badgeText: 'Update',
  ctaLabel: '',
  ctaUrl: '#/learn',
  placement: 'both',
  status: 'published',
  scheduledAt: null,
  expiresAt: null,
};

const EMPTY_SEO: SeoOverrideRecord = {
  routeKey: '/',
  title: '',
  description: '',
  keywords: '',
  ogTitle: '',
  ogDescription: '',
  socialImage: '',
  canonicalUrl: '',
  noindex: false,
};

export const GamesAnnouncementsSeoTab: React.FC<GamesAnnouncementsSeoTabProps> = ({
  section,
  onSectionChange,
}) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [gameConfigs, setGameConfigs] = useState<GameConfigOverride[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);

  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [annForm, setAnnForm] = useState<Partial<AnnouncementRecord>>(EMPTY_ANNOUNCEMENT);

  const [seoList, setSeoList] = useState<SeoOverrideRecord[]>([]);
  const [seoForm, setSeoForm] = useState<SeoOverrideRecord>(EMPTY_SEO);

  const [settingsMap, setSettingsMap] = useState<Record<string, string>>({});
  const [newSettingKey, setNewSettingKey] = useState('');
  const [newSettingVal, setNewSettingVal] = useState('');
  const [newSettingPublic, setNewSettingPublic] = useState(true);
  const [messages, setMessages] = useState<ContactMessageRow[]>([]);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  const loadSectionData = async () => {
    setLoading(true);
    try {
      if (section === 'games') {
        const res = await adminFetch<{ configs: GameConfigOverride[]; leaderboard: LeaderboardRow[] }>(
          '/api/admin/games'
        );
        setGameConfigs(res.configs || []);
        setLeaderboard(res.leaderboard || []);
      } else if (section === 'announcements') {
        const res = await adminFetch<{ items: AnnouncementRecord[] }>('/api/admin/announcements');
        setAnnouncements(res.items || []);
      } else if (section === 'seo') {
        const res = await adminFetch<{ items: SeoOverrideRecord[] }>('/api/admin/seo');
        setSeoList(res.items || []);
      } else {
        const [setRes, msgRes] = await Promise.all([
          adminFetch<{ settings: Record<string, string> }>('/api/admin/settings'),
          adminFetch<{ items: ContactMessageRow[] }>('/api/admin/messages'),
        ]);
        setSettingsMap(setRes.settings || {});
        setMessages(msgRes.items || []);
      }
    } catch (err: any) {
      toast('Load Failed', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSectionData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const handleSaveGames = async () => {
    setSaving(true);
    try {
      await adminFetch('/api/admin/games', {
        method: 'PUT',
        body: JSON.stringify({ configs: gameConfigs }),
      });
      invalidateCmsBootstrap();
      toast('Game Zone Saved', 'Difficulties, multipliers, and daily bonuses updated.', 'success');
    } catch (err: any) {
      toast('Save Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(annForm),
      });
      setAnnForm(EMPTY_ANNOUNCEMENT);
      invalidateCmsBootstrap();
      toast('Announcement Saved', 'Announcement status updated.', 'success');
      await loadSectionData();
    } catch (err: any) {
      toast('Save Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    try {
      await adminFetch(`/api/admin/announcements/${id}`, { method: 'DELETE' });
      invalidateCmsBootstrap();
      toast('Announcement Deleted', 'Removed from schedule.', 'info');
      await loadSectionData();
    } catch (err: any) {
      toast('Delete Failed', err.message, 'error');
    }
  };

  const handleSaveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminFetch<{ items: SeoOverrideRecord[] }>('/api/admin/seo', {
        method: 'POST',
        body: JSON.stringify(seoForm),
      });
      setSeoList(res.items || []);
      setSeoForm(EMPTY_SEO);
      invalidateCmsBootstrap();
      toast('SEO Saved', `Route SEO updated for ${seoForm.routeKey}`, 'success');
    } catch (err: any) {
      toast('SEO Save Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSeo = async (routeKey: string) => {
    try {
      const res = await adminFetch<{ items: SeoOverrideRecord[] }>(
        `/api/admin/seo?routeKey=${encodeURIComponent(routeKey)}`,
        { method: 'DELETE' }
      );
      setSeoList(res.items || []);
      invalidateCmsBootstrap();
      toast('SEO Override Removed', `Reset ${routeKey} to default SEO.`, 'info');
    } catch (err: any) {
      toast('Delete Failed', err.message, 'error');
    }
  };

  const handleSaveSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSettingKey.trim()) return;
    setSaving(true);
    try {
      await adminFetch('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify({
          key: newSettingKey.trim(),
          value: newSettingVal,
          category: 'general',
          isPublic: newSettingPublic,
        }),
      });
      setNewSettingKey('');
      setNewSettingVal('');
      invalidateCmsBootstrap();
      toast('Setting Saved', 'Platform configuration updated.', 'success');
      await loadSectionData();
    } catch (err: any) {
      toast('Setting Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateMessageStatus = async (
    id: number,
    status: ContactMessageRow['status'],
    notes = ''
  ) => {
    try {
      await adminFetch(`/api/admin/messages/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      toast('Inbox Updated', `Message marked ${status}.`, 'success');
      await loadSectionData();
    } catch (err: any) {
      toast('Update Failed', err.message, 'error');
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 8) {
      toast('Invalid Password', 'New password must be at least 8 characters.', 'error');
      return;
    }
    if (newPwd !== confirmPwd) {
      toast('Mismatch', 'New password and confirmation do not match.', 'error');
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

  return (
    <div className="space-y-5">
      {/* Section Tabs */}
      <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
        {[
          { id: 'games', label: 'Game Zone & Leaderboard', icon: Gamepad2 },
          { id: 'announcements', label: 'Announcements', icon: Bell },
          { id: 'seo', label: 'SEO Manager', icon: Globe },
          { id: 'settings', label: 'Site Settings & Inbox', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSectionChange(tab.id as GamesAnnouncementsSeoTabProps['section'])}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                section === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800/70 animate-pulse" />
      ) : section === 'games' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  12 Interactive Coding Games
                </h3>
                <p className="text-[11px] text-slate-500">
                  Adjust difficulty labels, XP/Coin reward multipliers, daily challenge bonus, or toggle availability.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveGames}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Game Settings'}
              </button>
            </div>
            <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1 text-xs">
              {gameConfigs.map((g, idx) => (
                <div
                  key={g.gameId}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-4">
                    <p className="font-bold text-slate-900 dark:text-white">{g.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">{g.subtitle}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <select
                      value={g.difficulty}
                      onChange={(e) => {
                        const copy = [...gameConfigs];
                        copy[idx] = { ...g, difficulty: e.target.value as GameConfigOverride['difficulty'] };
                        setGameConfigs(copy);
                      }}
                      className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-slate-500">XP x</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="5"
                      value={g.xpMultiplier}
                      onChange={(e) => {
                        const copy = [...gameConfigs];
                        copy[idx] = { ...g, xpMultiplier: parseFloat(e.target.value) || 1 };
                        setGameConfigs(copy);
                      }}
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-slate-500">Daily Bonus XP</label>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      value={g.dailyBonusXp}
                      onChange={(e) => {
                        const copy = [...gameConfigs];
                        copy[idx] = { ...g, dailyBonusXp: parseInt(e.target.value, 10) || 0 };
                        setGameConfigs(copy);
                      }}
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                  <label className="sm:col-span-2 flex items-center justify-end gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={g.isEnabled}
                      onChange={(e) => {
                        const copy = [...gameConfigs];
                        copy[idx] = { ...g, isEnabled: e.target.checked };
                        setGameConfigs(copy);
                      }}
                    />
                    Active
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              Game Leaderboard
            </h3>
            {leaderboard.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No player scores recorded in MySQL yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-[520px] overflow-y-auto">
                {leaderboard.map((row, idx) => (
                  <div key={row.userId} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        #{idx + 1} {row.displayName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {row.gamesWon}/{row.gamesPlayed} won · Best {row.bestScore}
                      </p>
                    </div>
                    <span className="font-bold text-indigo-600 dark:text-indigo-400 tabular-nums shrink-0">
                      {row.xp} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : section === 'announcements' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveAnnouncement}
            className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {annForm.id ? 'Edit Announcement' : 'Create Announcement'}
            </h3>
            <input
              required
              value={annForm.title || ''}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              placeholder="Announcement Title"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <textarea
              required
              rows={3}
              value={annForm.message || ''}
              onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
              placeholder="Announcement message shown on homepage or student dashboard..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={annForm.badgeText || ''}
                onChange={(e) => setAnnForm({ ...annForm, badgeText: e.target.value })}
                placeholder="Badge (e.g. New)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <select
                value={annForm.placement || 'both'}
                onChange={(e) =>
                  setAnnForm({ ...annForm, placement: e.target.value as AnnouncementRecord['placement'] })
                }
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <option value="both">Homepage &amp; Dashboard</option>
                <option value="homepage">Homepage Only</option>
                <option value="dashboard">Dashboard Only</option>
              </select>
              <input
                value={annForm.ctaLabel || ''}
                onChange={(e) => setAnnForm({ ...annForm, ctaLabel: e.target.value })}
                placeholder="CTA Label (optional)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <input
                value={annForm.ctaUrl || ''}
                onChange={(e) => setAnnForm({ ...annForm, ctaUrl: e.target.value })}
                placeholder="CTA URL (#/learn)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <select
                value={annForm.status || 'published'}
                onChange={(e) =>
                  setAnnForm({ ...annForm, status: e.target.value as AnnouncementRecord['status'] })
                }
                className="col-span-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <option value="published">Published (Live Immediately)</option>
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="unpublished">Unpublished</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                {annForm.id ? 'Update Announcement' : 'Publish / Save'}
              </button>
              {annForm.id && (
                <button
                  type="button"
                  onClick={() => setAnnForm(EMPTY_ANNOUNCEMENT)}
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold"
                >
                  Reset
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Scheduled &amp; Published Announcements ({announcements.length})
            </h3>
            {announcements.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No announcements created yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 text-[10px] font-bold">
                          {a.badgeText}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">{a.title}</span>
                        <span className="text-[10px] uppercase font-semibold text-slate-400">
                          {a.status} · {a.placement}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 mt-1">{a.message}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAnnForm(a)}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAnnouncement(a.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : section === 'seo' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveSeo}
            className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Route SEO Override
            </h3>
            <input
              required
              value={seoForm.routeKey}
              onChange={(e) => setSeoForm({ ...seoForm, routeKey: e.target.value })}
              placeholder="Route Key (e.g. /, /learn, /code-lab)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
            />
            <input
              required
              value={seoForm.title}
              onChange={(e) => setSeoForm({ ...seoForm, title: e.target.value })}
              placeholder="Meta Title"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <textarea
              required
              rows={2}
              value={seoForm.description}
              onChange={(e) => setSeoForm({ ...seoForm, description: e.target.value })}
              placeholder="Meta Description"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              value={seoForm.keywords}
              onChange={(e) => setSeoForm({ ...seoForm, keywords: e.target.value })}
              placeholder="Keywords (comma separated)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              value={seoForm.ogTitle}
              onChange={(e) => setSeoForm({ ...seoForm, ogTitle: e.target.value })}
              placeholder="OpenGraph Title (optional)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              value={seoForm.socialImage}
              onChange={(e) => setSeoForm({ ...seoForm, socialImage: e.target.value })}
              placeholder="Social Image URL (optional)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <input
              value={seoForm.canonicalUrl}
              onChange={(e) => setSeoForm({ ...seoForm, canonicalUrl: e.target.value })}
              placeholder="Canonical URL override (optional)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={seoForm.noindex}
                onChange={(e) => setSeoForm({ ...seoForm, noindex: e.target.checked })}
              />
              Set noindex, nofollow
            </label>
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              <Save className="w-3.5 h-3.5" />
              Save SEO Override
            </button>
          </form>

          <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Active Route Overrides ({seoList.length})
            </h3>
            {seoList.length === 0 ? (
              <p className="text-slate-500 py-8 text-center">
                No custom SEO overrides configured. All routes use Codevaible default metadata.
              </p>
            ) : (
              <div className="space-y-2.5">
                {seoList.map((item) => (
                  <div
                    key={item.routeKey}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {item.routeKey} {item.noindex ? '(noindex)' : ''}
                      </p>
                      <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{item.title}</p>
                      <p className="text-slate-500 mt-0.5">{item.description}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSeoForm(item)}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSeo(item.routeKey)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Site Settings & Contact Inbox */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-6 text-xs">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Site Settings</h3>
              <form onSubmit={handleSaveSetting} className="space-y-2.5">
                <input
                  required
                  value={newSettingKey}
                  onChange={(e) => setNewSettingKey(e.target.value)}
                  placeholder="Setting Key (e.g. support_hours)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
                <input
                  required
                  value={newSettingVal}
                  onChange={(e) => setNewSettingVal(e.target.value)}
                  placeholder="Setting Value"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={newSettingPublic}
                    onChange={(e) => setNewSettingPublic(e.target.checked)}
                  />
                  Expose in Public Bootstrap
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Setting
                </button>
              </form>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
                {Object.entries(settingsMap).map(([k, v]) => (
                  <div key={k} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-500">{k}</span>
                    <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[200px]">
                      {v}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleChangeAdminPassword}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-500" />
                Change Admin Password
              </h3>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                placeholder="Current Password"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="New Password (min 8 characters)"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="Confirm New Password"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
              <button
                type="submit"
                disabled={changingPwd}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:opacity-90 disabled:opacity-60 text-white font-semibold"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {changingPwd ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-indigo-500" />
              Contact Support Inbox ({messages.length})
            </h3>
            {messages.length === 0 ? (
              <p className="text-slate-500 py-8 text-center">No contact form submissions yet.</p>
            ) : (
              <div className="space-y-3 max-h-[520px] overflow-y-auto">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          {m.name} · <span className="text-indigo-500">{m.topic}</span>
                        </p>
                        <p className="text-[11px] text-slate-500">{m.email}</p>
                      </div>
                      <select
                        value={m.status}
                        onChange={(e) =>
                          handleUpdateMessageStatus(
                            m.id,
                            e.target.value as ContactMessageRow['status'],
                            m.adminNotes
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                      >
                        <option value="new">New</option>
                        <option value="read">Read</option>
                        <option value="replied">Replied</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{m.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
