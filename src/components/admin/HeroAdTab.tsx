import React, { useState, useEffect, useRef } from 'react';
import {
  ImagePlus,
  Upload,
  Trash2,
  Eye,
  EyeOff,
  Save,
  X,
  Pencil,
  ExternalLink,
  Loader2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { adminFetch, invalidateCmsBootstrap } from '../../services/cmsService';
import { resolveSafeApiUrl } from '../../config/siteConfig';
import { useToast } from '../Toast';

export interface HeroAdBannerItem {
  id: number;
  title: string;
  altText: string;
  targetUrl: string;
  imageMime: string;
  imageSizeBytes: number;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface HeroAdTabProps {
  onDataChanged?: () => void;
}

const MAX_FILE_BYTES = 3 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

const LINK_PRESETS = [
  { label: 'Java Developer (₹9)', url: '#/java-developer-course' },
  { label: 'Web Dev (FREE)', url: '#/web-development-course' },
  { label: 'All Courses', url: '#/courses' },
];

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const HeroAdTab: React.FC<HeroAdTabProps> = ({ onDataChanged }) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [banners, setBanners] = useState<HeroAdBannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [altText, setAltText] = useState('');
  const [targetUrl, setTargetUrl] = useState('#/java-developer-course');
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [existingPreviewUrl, setExistingPreviewUrl] = useState<string>('');
  const [fileInfo, setFileInfo] = useState<string>('');

  const [deleteTarget, setDeleteTarget] = useState<HeroAdBannerItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBanners = async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: HeroAdBannerItem[] }>('/api/admin/hero-ads');
      setBanners(res.items || []);
    } catch (err: any) {
      toast('Load Failed', err?.message || 'Could not load course ad banners.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBanners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setAltText('');
    setTargetUrl('#/java-developer-course');
    setSortOrder(0);
    setIsActive(true);
    setImageDataUrl('');
    setExistingPreviewUrl('');
    setFileInfo('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelected = (file: File | null | undefined) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast('Invalid File Type', 'Please upload a PNG, JPG, WebP, or GIF image.', 'error');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast('File Too Large', 'Please choose an image smaller than 3 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      setImageDataUrl(result);
      setFileInfo(`${file.name} · ${formatBytes(file.size)}`);
    };
    reader.onerror = () => {
      toast('Read Error', 'Could not read the selected image file.', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleEdit = (item: HeroAdBannerItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setAltText(item.altText);
    setTargetUrl(item.targetUrl);
    setSortOrder(item.sortOrder);
    setIsActive(item.isActive);
    setImageDataUrl('');
    setExistingPreviewUrl(resolveSafeApiUrl(item.imageUrl));
    setFileInfo(`Current: ${item.imageMime.replace('image/', '').toUpperCase()} · ${formatBytes(item.imageSizeBytes)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId && !imageDataUrl) {
      toast('Image Required', 'Please select a course photo/banner to upload.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await adminFetch(`/api/admin/hero-ads/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: title.trim(),
            altText: (altText || title || 'Codevaible Course').trim(),
            targetUrl: targetUrl.trim() || '#/courses',
            sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
            isActive,
            ...(imageDataUrl ? { imageDataUrl } : {}),
          }),
        });
        toast('Banner Updated', 'Homepage ad banner updated live.', 'success');
      } else {
        await adminFetch('/api/admin/hero-ads', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            altText: (altText || title || 'Codevaible Course').trim(),
            targetUrl: targetUrl.trim() || '#/courses',
            sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
            isActive,
            imageDataUrl,
          }),
        });
        toast('Banner Uploaded', 'Your course photo is now live on the left side of the homepage!', 'success');
      }
      await invalidateCmsBootstrap();
      resetForm();
      await loadBanners();
      onDataChanged?.();
    } catch (err: any) {
      toast('Save Failed', err?.message || 'Unable to save course ad banner.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: HeroAdBannerItem) => {
    try {
      await adminFetch(`/api/admin/hero-ads/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      await invalidateCmsBootstrap();
      toast(
        !item.isActive ? 'Banner Activated' : 'Banner Hidden',
        `"${item.title || `Banner #${item.id}`}" is now ${!item.isActive ? 'visible' : 'hidden'} on the homepage.`,
        'info'
      );
      await loadBanners();
      onDataChanged?.();
    } catch (err: any) {
      toast('Update Failed', err?.message || 'Could not update status.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminFetch(`/api/admin/hero-ads/${deleteTarget.id}`, { method: 'DELETE' });
      await invalidateCmsBootstrap();
      toast('Banner Deleted', 'Course ad banner removed from database.', 'info');
      if (editingId === deleteTarget.id) resetForm();
      setDeleteTarget(null);
      await loadBanners();
      onDataChanged?.();
    } catch (err: any) {
      toast('Delete Failed', err?.message || 'Could not delete banner.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const previewSrc = imageDataUrl || existingPreviewUrl;

  return (
    <div className="space-y-6">
      {/* Upload / Edit Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ImagePlus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              {editingId ? `Edit Course Ad Banner #${editingId}` : 'Upload Homepage Course Ad Banner'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Appears cleanly on the <strong>left side of the homepage hero section</strong>. Recommended size: vertical / square poster (e.g. 600×750 px or 4:5 ratio, PNG/JPG/WebP/GIF up to 3 MB). Stored safely in Hostinger MySQL so it stays live across deployments.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: File picker + preview */}
          <div className="lg:col-span-5 space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className="w-full min-h-[240px] rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-500 bg-slate-50 dark:bg-slate-800/40 p-4 flex flex-col items-center justify-center gap-3 text-center transition overflow-hidden"
            >
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt={title || 'Course ad preview'}
                  className="max-h-[280px] w-auto rounded-xl shadow-md object-contain"
                />
              ) : (
                <>
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      Click to upload course photo
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      or drag &amp; drop PNG, JPG, WebP, GIF (max 3 MB)
                    </p>
                  </div>
                </>
              )}
            </button>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="truncate">{fileInfo || 'No file selected yet'}</span>
              {previewSrc && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
                >
                  Change Photo
                </button>
              )}
            </div>
          </div>

          {/* Right: Metadata fields */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Banner Title (optional)
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                  placeholder="e.g. The Complete Java Developer"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm outline-none focus:border-indigo-500"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Display Order
                </span>
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                  min={-999}
                  max={999}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono outline-none focus:border-indigo-500"
                />
              </label>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Click Link (Where students go when clicking the ad)
              </span>
              <input
                type="text"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                maxLength={255}
                placeholder="#/java-developer-course or https://..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono outline-none focus:border-indigo-500"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {LINK_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setTargetUrl(preset.url)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      targetUrl === preset.url
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Image Description / Alt Text (optional)
              </span>
              <input
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                maxLength={180}
                placeholder="e.g. Join The Complete Java Developer Course for just ₹9"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm outline-none focus:border-indigo-500"
              />
            </label>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Show this ad live on the Homepage
              </span>
            </label>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {editingId ? 'Save Changes' : 'Upload & Publish Banner'}
              </button>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Multiple active banners auto-rotate on the homepage
              </span>
            </div>
          </div>
        </div>
      </form>

      {/* Uploaded Banners List */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
            Uploaded Course Ad Banners ({banners.length})
          </h3>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
            Loading uploaded banners...
          </div>
        ) : banners.length === 0 ? (
          <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500">
            No course ad banner uploaded yet. Upload your first course photo above to display it on the left side of the homepage hero.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {banners.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-800/40 ${
                  item.isActive
                    ? 'border-emerald-300 dark:border-emerald-700'
                    : 'border-slate-200 dark:border-slate-700 opacity-80'
                }`}
              >
                <div className="aspect-[4/5] bg-slate-100 dark:bg-slate-900 flex items-center justify-center overflow-hidden relative">
                  <img
                    src={resolveSafeApiUrl(item.imageUrl)}
                    alt={item.altText}
                    className="w-full h-full object-cover"
                  />
                  <span
                    className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                      item.isActive
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-700 text-slate-100'
                    }`}
                  >
                    {item.isActive ? 'Live' : 'Hidden'}
                  </span>
                </div>

                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {item.title || `Course Banner #${item.id}`}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 truncate flex items-center gap-1">
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      {item.targetUrl}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Order: {item.sortOrder} · {formatBytes(item.imageSizeBytes)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {item.isActive ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> Hide
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-emerald-600" /> Show
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600"
                      title="Edit banner"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Delete banner"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Delete Course Ad Banner?
                </h4>
                <p className="text-xs text-slate-500">
                  &ldquo;{deleteTarget.title || `Banner #${deleteTarget.id}`}&rdquo; will be permanently removed from the homepage.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
