import React, { useState, useEffect } from 'react';
import {
  Bell,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Save,
  X,
  AlertTriangle,
} from 'lucide-react';
import { adminFetch, invalidateCmsBootstrap } from '../../services/cmsService';
import { useToast } from '../Toast';
import type { AnnouncementRecord } from '../../server/types/cms';

interface AnnouncementsTabProps {
  onDataChanged?: () => void;
}

const EMPTY_FORM: Partial<AnnouncementRecord> = {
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

export const AnnouncementsTab: React.FC<AnnouncementsTabProps> = ({ onDataChanged }) => {
  const { toast } = useToast();
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Partial<AnnouncementRecord>>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementRecord | null>(null);

  const loadAnnouncements = async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: AnnouncementRecord[] }>('/api/admin/announcements');
      setAnnouncements(res.items || []);
    } catch (err: any) {
      toast('Load Failed', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnnouncements();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      await invalidateCmsBootstrap();
      toast(
        form.id ? 'Announcement Updated' : 'Announcement Created',
        'Changes saved and synced to the live website.',
        'success'
      );
      setForm(EMPTY_FORM);
      await loadAnnouncements();
      onDataChanged?.();
    } catch (err: any) {
      toast('Save Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (item: AnnouncementRecord) => {
    const nextStatus: AnnouncementRecord['status'] =
      item.status === 'published' ? 'unpublished' : 'published';
    try {
      await adminFetch('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({
          id: item.id,
          title: item.title,
          message: item.message,
          badgeText: item.badgeText || 'Update',
          ctaLabel: item.ctaLabel || '',
          ctaUrl: item.ctaUrl || '',
          placement: item.placement || 'both',
          status: nextStatus,
          scheduledAt: item.scheduledAt || null,
          expiresAt: item.expiresAt || null,
        }),
      });
      await invalidateCmsBootstrap();
      toast(
        nextStatus === 'published' ? 'Announcement Published' : 'Announcement Unpublished',
        `"${item.title}" is now ${nextStatus}.`,
        'info'
      );
      await loadAnnouncements();
      onDataChanged?.();
    } catch (err: any) {
      toast('Update Failed', err.message, 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/api/admin/announcements/${deleteTarget.id}`, { method: 'DELETE' });
      await invalidateCmsBootstrap();
      toast('Announcement Deleted', `"${deleteTarget.title}" removed.`, 'info');
      if (form.id === deleteTarget.id) {
        setForm(EMPTY_FORM);
      }
      setDeleteTarget(null);
      await loadAnnouncements();
      onDataChanged?.();
    } catch (err: any) {
      toast('Delete Failed', err.message, 'error');
    }
  };

  if (loading && announcements.length === 0) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
        <div className="lg:col-span-5 h-80 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
        <div className="lg:col-span-7 h-80 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Create / Edit Form */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3.5 text-xs self-start"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-500" />
            {form.id ? 'Edit Announcement' : 'New Announcement'}
          </h2>
          {form.id && (
            <button
              type="button"
              onClick={() => setForm(EMPTY_FORM)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              <X className="w-3.5 h-3.5" />
              Cancel Edit
            </button>
          )}
        </div>

        <div>
          <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Title</label>
          <input
            required
            value={form.title || ''}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. New Python Track Live"
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Message</label>
          <textarea
            required
            rows={3}
            value={form.message || ''}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="Announcement message displayed to learners..."
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Badge Label</label>
            <input
              value={form.badgeText || ''}
              onChange={(e) => setForm({ ...form, badgeText: e.target.value })}
              placeholder="Update"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Show On</label>
            <select
              value={form.placement || 'both'}
              onChange={(e) =>
                setForm({ ...form, placement: e.target.value as AnnouncementRecord['placement'] })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="both">Homepage &amp; Dashboard</option>
              <option value="homepage">Homepage Banner</option>
              <option value="dashboard">Student Dashboard</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Button Text (optional)</label>
            <input
              value={form.ctaLabel || ''}
              onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
              placeholder="Explore Lessons"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Button Link</label>
            <input
              value={form.ctaUrl || ''}
              onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })}
              placeholder="#/learn"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Visibility</label>
          <select
            value={form.status || 'published'}
            onChange={(e) =>
              setForm({ ...form, status: e.target.value as AnnouncementRecord['status'] })
            }
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <option value="published">Published (Visible on Website)</option>
            <option value="unpublished">Unpublished (Hidden)</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold transition whitespace-nowrap"
        >
          {form.id ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create Announcement'}
        </button>
      </form>

      {/* Announcements List */}
      <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Announcements ({announcements.length})
            </h2>
            <p className="text-[11px] text-slate-500">
              Published announcements appear on the Homepage banner and Student Dashboard.
            </p>
          </div>
        </div>

        {announcements.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Bell className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="text-xs text-slate-500">No announcements created yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {announcements.map((item) => {
              const isPublished = item.status === 'published';
              const placementLabel =
                item.placement === 'both'
                  ? 'Homepage & Dashboard'
                  : item.placement === 'homepage'
                  ? 'Homepage'
                  : 'Dashboard';
              return (
                <div key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.badgeText && (
                        <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase">
                          {item.badgeText}
                        </span>
                      )}
                      <span className="font-bold text-slate-900 dark:text-white">{item.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          isPublished
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {isPublished ? 'Published' : item.status === 'draft' ? 'Draft' : 'Unpublished'}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.message}</p>
                    <p className="text-[11px] text-slate-400">
                      Placement: {placementLabel}
                      {item.ctaLabel ? ` · Link: ${item.ctaLabel}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(item)}
                      title={isPublished ? 'Unpublish' : 'Publish'}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold whitespace-nowrap shrink-0"
                    >
                      {isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm(item)}
                      title="Edit announcement"
                      className="p-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      title="Delete announcement"
                      className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Delete Announcement?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Are you sure you want to delete{' '}
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {deleteTarget.title}
                  </span>
                  ? It will be removed from the live website immediately.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Delete Announcement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
