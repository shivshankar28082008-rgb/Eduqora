import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Eye,
  EyeOff,
  Check,
} from 'lucide-react';
import { adminFetch, invalidateCmsBootstrap } from '../../services/cmsService';
import { useToast } from '../Toast';
import type {
  FooterContentRecord,
  NavigationItemRecord,
  NavigationLocation,
} from '../../server/types/cms';

const LOCATION_LABELS: Array<{ value: NavigationLocation; label: string }> = [
  { value: 'navbar', label: 'Primary Navbar' },
  { value: 'footer_learn', label: 'Footer: Learn & Reference' },
  { value: 'footer_tools', label: 'Footer: Labs & Game Zone' },
  { value: 'footer_company', label: 'Footer: Platform' },
  { value: 'footer_legal', label: 'Footer: Legal Bar' },
];

export const NavigationFooterTab: React.FC = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<NavigationItemRecord[]>([]);
  const [footer, setFooter] = useState<FooterContentRecord | null>(null);
  const [selectedLoc, setSelectedLoc] = useState<NavigationLocation>('navbar');
  const [newLabel, setNewLabel] = useState('');
  const [newHref, setNewHref] = useState('#/');
  const [newHighlight, setNewHighlight] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingFooter, setSavingFooter] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [navRes, footRes] = await Promise.all([
        adminFetch<{ items: NavigationItemRecord[] }>('/api/admin/navigation'),
        adminFetch<{ footer: FooterContentRecord }>('/api/admin/footer'),
      ]);
      setItems(navRes.items);
      setFooter(footRes.footer);
    } catch (err: any) {
      toast('Load Failed', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const locItems = items
    .filter((i) => i.location === selectedLoc)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newHref.trim()) return;
    try {
      await adminFetch('/api/admin/navigation', {
        method: 'POST',
        body: JSON.stringify({
          location: selectedLoc,
          label: newLabel.trim(),
          href: newHref.trim(),
          highlight: newHighlight,
          sortOrder: locItems.length + 1,
          isEnabled: true,
          isExternal: newHref.trim().startsWith('https://'),
        }),
      });
      setNewLabel('');
      setNewHref('#/');
      setNewHighlight(false);
      invalidateCmsBootstrap();
      toast('Link Added', 'Navigation item saved.', 'success');
      await loadAll();
    } catch (err: any) {
      toast('Failed to Add Link', err.message, 'error');
    }
  };

  const handleToggleEnabled = async (item: NavigationItemRecord) => {
    try {
      await adminFetch('/api/admin/navigation', {
        method: 'POST',
        body: JSON.stringify({ ...item, isEnabled: !item.isEnabled }),
      });
      invalidateCmsBootstrap();
      await loadAll();
    } catch (err: any) {
      toast('Update Failed', err.message, 'error');
    }
  };

  const handleUpdateInline = async (item: NavigationItemRecord) => {
    try {
      await adminFetch('/api/admin/navigation', {
        method: 'POST',
        body: JSON.stringify(item),
      });
      invalidateCmsBootstrap();
      toast('Updated Link', `${item.label} saved.`, 'success');
      await loadAll();
    } catch (err: any) {
      toast('Update Failed', err.message, 'error');
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= locItems.length) return;
    const copy = [...locItems];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    try {
      await adminFetch('/api/admin/navigation/reorder', {
        method: 'PUT',
        body: JSON.stringify({ orderedIds: copy.map((c) => c.id) }),
      });
      invalidateCmsBootstrap();
      await loadAll();
    } catch (err: any) {
      toast('Reorder Failed', err.message, 'error');
    }
  };

  const handleDeleteLink = async (id: number) => {
    try {
      await adminFetch(`/api/admin/navigation/${id}`, { method: 'DELETE' });
      invalidateCmsBootstrap();
      toast('Link Removed', 'Navigation item deleted.', 'info');
      await loadAll();
    } catch (err: any) {
      toast('Delete Failed', err.message, 'error');
    }
  };

  const handleSaveFooter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!footer) return;
    setSavingFooter(true);
    try {
      await adminFetch('/api/admin/footer', {
        method: 'PUT',
        body: JSON.stringify(footer),
      });
      invalidateCmsBootstrap();
      toast('Footer Updated', 'Published footer settings saved.', 'success');
    } catch (err: any) {
      toast('Footer Save Failed', err.message, 'error');
    } finally {
      setSavingFooter(false);
    }
  };

  if (loading || !footer) {
    return <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800/70 animate-pulse" />;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Navigation Links Manager */}
      <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Navigation &amp; Footer Links
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {LOCATION_LABELS.map((loc) => (
              <button
                key={loc.value}
                type="button"
                onClick={() => setSelectedLoc(loc.value)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                  selectedLoc === loc.value
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {loc.label}
              </button>
            ))}
          </div>
        </div>

        {/* Add Link Form */}
        <form onSubmit={handleAddLink} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
          <input
            type="text"
            placeholder="Label (e.g. Roadmap)"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            required
            className="sm:col-span-4 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
          <input
            type="text"
            placeholder="Destination (#/resources)"
            value={newHref}
            onChange={(e) => setNewHref(e.target.value)}
            required
            className="sm:col-span-5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
          <label className="sm:col-span-1 flex items-center gap-1 text-[11px] text-slate-500">
            <input
              type="checkbox"
              checked={newHighlight}
              onChange={(e) => setNewHighlight(e.target.checked)}
            />
            Bold
          </label>
          <button
            type="submit"
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </form>

        {/* Link Rows */}
        <div className="space-y-2">
          {locItems.map((item, idx) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center gap-2"
            >
              <input
                type="text"
                value={item.label}
                onChange={(e) => {
                  const val = e.target.value;
                  setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, label: val } : p)));
                }}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium"
              />
              <input
                type="text"
                value={item.href}
                onChange={(e) => {
                  const val = e.target.value;
                  setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, href: val } : p)));
                }}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono"
              />
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleUpdateInline(item)}
                  title="Save row"
                  className="p-1.5 rounded-lg bg-indigo-600/10 text-indigo-600 hover:bg-indigo-600/20"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleEnabled(item)}
                  title={item.isEnabled ? 'Disable link' : 'Enable link'}
                  className="p-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  {item.isEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, -1)}
                  disabled={idx === 0}
                  className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, 1)}
                  disabled={idx === locItems.length - 1}
                  className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteLink(item.id)}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Branding & Copy Editor */}
      <form
        onSubmit={handleSaveFooter}
        className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Footer Content Settings</h3>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Brand Tagline</label>
          <textarea
            rows={3}
            value={footer.brandTagline}
            onChange={(e) => setFooter({ ...footer, brandTagline: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Edition Badge</label>
            <input
              type="text"
              value={footer.editionBadge}
              onChange={(e) => setFooter({ ...footer, editionBadge: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Motto</label>
            <input
              type="text"
              value={footer.mottoText}
              onChange={(e) => setFooter({ ...footer, mottoText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Copyright Text</label>
          <input
            type="text"
            value={footer.copyrightText}
            onChange={(e) => setFooter({ ...footer, copyrightText: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Support Email</label>
            <input
              type="email"
              value={footer.supportEmail}
              onChange={(e) => setFooter({ ...footer, supportEmail: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Legal Slogan</label>
            <input
              type="text"
              value={footer.legalNote}
              onChange={(e) => setFooter({ ...footer, legalNote: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={savingFooter}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
        >
          <Save className="w-3.5 h-3.5" />
          {savingFooter ? 'Saving...' : 'Save & Publish Footer'}
        </button>
      </form>
    </div>
  );
};
