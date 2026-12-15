import React, { useState, useEffect } from 'react';
import {
  Save,
  Eye,
  Send,
  RotateCcw,
  Archive,
  Clock,
  CheckCircle2,
  X,
} from 'lucide-react';
import { adminFetch, invalidateCmsBootstrap } from '../../services/cmsService';
import { useToast } from '../Toast';
import type { HomepageContentData, HomepageVersionRecord } from '../../server/types/cms';

export const HomepageCmsTab: React.FC = () => {
  const { toast } = useToast();
  const [content, setContent] = useState<HomepageContentData | null>(null);
  const [versions, setVersions] = useState<HomepageVersionRecord[]>([]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [activeSubSection, setActiveSubSection] = useState<
    'hero' | 'dsa' | 'tracks' | 'features' | 'steps' | 'cta' | 'announcement'
  >('hero');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{
        published: HomepageContentData;
        versions: HomepageVersionRecord[];
      }>('/api/admin/homepage');
      const draft = res.versions.find((v) => v.status === 'draft');
      setContent(draft ? draft.content : res.published);
      setVersions(res.versions);
    } catch (err: any) {
      toast('Failed to load Homepage CMS', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveDraft = async () => {
    if (!content) return;
    setSaving(true);
    try {
      const res = await adminFetch<{ version: HomepageVersionRecord }>('/api/admin/homepage/draft', {
        method: 'POST',
        body: JSON.stringify({ content, notes: notes || 'Draft update' }),
      });
      toast('Draft Saved', `Saved as version v${res.version.version}.`, 'success');
      await loadData();
    } catch (err: any) {
      toast('Save Draft Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!content) return;
    setSaving(true);
    try {
      const res = await adminFetch<{ version: HomepageVersionRecord }>('/api/admin/homepage/publish', {
        method: 'POST',
        body: JSON.stringify({ content, notes: notes || 'Published from Admin CMS' }),
      });
      invalidateCmsBootstrap();
      toast('Homepage Published', `Version v${res.version.version} is now live on Codevaible.`, 'success');
      setNotes('');
      await loadData();
    } catch (err: any) {
      toast('Publish Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUnpublish = async () => {
    setSaving(true);
    try {
      await adminFetch('/api/admin/homepage/unpublish', { method: 'POST' });
      invalidateCmsBootstrap();
      toast('Homepage Reverted to Defaults', 'Published CMS override has been unpublished.', 'info');
      await loadData();
    } catch (err: any) {
      toast('Unpublish Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (versionId: number) => {
    setSaving(true);
    try {
      const res = await adminFetch<{ version: HomepageVersionRecord }>('/api/admin/homepage/restore', {
        method: 'POST',
        body: JSON.stringify({ versionId }),
      });
      setContent(res.version.content);
      toast('Version Restored to Draft', `Loaded into draft v${res.version.version}. Review and Publish when ready.`, 'success');
      await loadData();
    } catch (err: any) {
      toast('Restore Failed', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !content) {
    return <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800/70 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Top Action Toolbar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {([
            ['hero', 'Hero Section'],
            ['dsa', 'DSA Spotlight'],
            ['tracks', 'Tracks & Quick Lab'],
            ['features', 'Why Codevaible'],
            ['steps', 'How It Works'],
            ['cta', 'Bottom CTA'],
            ['announcement', 'Hero Banner'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSubSection(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeSubSection === key
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            Save Draft
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Publish Live
          </button>
          <button
            type="button"
            onClick={handleUnpublish}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            <Archive className="w-3.5 h-3.5" />
            Unpublish
          </button>
        </div>
      </div>

      {/* Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          {activeSubSection === 'hero' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Hero Copy &amp; CTAs</h3>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Eyebrow Label
                </label>
                <input
                  type="text"
                  value={content.hero.eyebrow}
                  onChange={(e) =>
                    setContent({ ...content, hero: { ...content.hero, eyebrow: e.target.value } })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Heading Prefix
                  </label>
                  <input
                    type="text"
                    value={content.hero.headingPrefix}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, headingPrefix: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Highlighted Heading
                  </label>
                  <input
                    type="text"
                    value={content.hero.headingHighlight}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, headingHighlight: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Hero Description
                </label>
                <textarea
                  rows={3}
                  value={content.hero.description}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      hero: { ...content.hero, description: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Primary CTA Text
                  </label>
                  <input
                    type="text"
                    value={content.hero.primaryCtaText}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, primaryCtaText: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Primary CTA URL
                  </label>
                  <input
                    type="text"
                    value={content.hero.primaryCtaUrl}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, primaryCtaUrl: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Secondary CTA Text
                  </label>
                  <input
                    type="text"
                    value={content.hero.secondaryCtaText}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, secondaryCtaText: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Secondary CTA URL
                  </label>
                  <input
                    type="text"
                    value={content.hero.secondaryCtaUrl}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, secondaryCtaUrl: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Optional Hero Illustration / Banner Image URL (leave empty to show Live Code Lab IDE preview)
                </label>
                <input
                  type="url"
                  placeholder="https://codevaible.in/assets/..."
                  value={content.hero.heroImageUrl || ''}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      hero: { ...content.hero, heroImageUrl: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Trust Badges (comma-separated)
                </label>
                <input
                  type="text"
                  value={content.hero.trustBadges.join(', ')}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      hero: {
                        ...content.hero,
                        trustBadges: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            </div>
          )}

          {activeSubSection === 'dsa' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">DSA Spotlight Section</h3>
              <input
                type="text"
                value={content.dsaSpotlight.eyebrow}
                onChange={(e) =>
                  setContent({
                    ...content,
                    dsaSpotlight: { ...content.dsaSpotlight, eyebrow: e.target.value },
                  })
                }
                placeholder="Eyebrow"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="text"
                value={content.dsaSpotlight.heading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    dsaSpotlight: { ...content.dsaSpotlight, heading: e.target.value },
                  })
                }
                placeholder="Heading"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <textarea
                rows={3}
                value={content.dsaSpotlight.description}
                onChange={(e) =>
                  setContent({
                    ...content,
                    dsaSpotlight: { ...content.dsaSpotlight, description: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={content.dsaSpotlight.primaryCtaText}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      dsaSpotlight: { ...content.dsaSpotlight, primaryCtaText: e.target.value },
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <input
                  type="text"
                  value={content.dsaSpotlight.secondaryCtaText}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      dsaSpotlight: { ...content.dsaSpotlight, secondaryCtaText: e.target.value },
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            </div>
          )}

          {activeSubSection === 'tracks' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Language Tracks &amp; Quick Code Lab Headings
              </h3>
              <input
                type="text"
                value={content.tracksSection.heading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    tracksSection: { ...content.tracksSection, heading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <textarea
                rows={2}
                value={content.tracksSection.subheading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    tracksSection: { ...content.tracksSection, subheading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="text"
                value={content.quickLabSection.heading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    quickLabSection: { ...content.quickLabSection, heading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <textarea
                rows={2}
                value={content.quickLabSection.subheading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    quickLabSection: { ...content.quickLabSection, subheading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
          )}

          {activeSubSection === 'features' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Why Codevaible Section</h3>
              <input
                type="text"
                value={content.whySection.heading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    whySection: { ...content.whySection, heading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                type="text"
                value={content.whySection.subheading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    whySection: { ...content.whySection, subheading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <div className="space-y-3">
                {content.whySection.features.map((feat, idx) => (
                  <div
                    key={feat.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <input
                      type="text"
                      value={feat.title}
                      onChange={(e) => {
                        const next = [...content.whySection.features];
                        next[idx] = { ...feat, title: e.target.value };
                        setContent({ ...content, whySection: { ...content.whySection, features: next } });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    />
                    <textarea
                      rows={2}
                      value={feat.description}
                      onChange={(e) => {
                        const next = [...content.whySection.features];
                        next[idx] = { ...feat, description: e.target.value };
                        setContent({ ...content, whySection: { ...content.whySection, features: next } });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSubSection === 'steps' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">How It Works Steps</h3>
              <input
                type="text"
                value={content.howItWorksSection.heading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    howItWorksSection: { ...content.howItWorksSection, heading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <div className="space-y-3">
                {content.howItWorksSection.steps.map((step, idx) => (
                  <div
                    key={step.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <input
                      type="text"
                      value={step.title}
                      onChange={(e) => {
                        const next = [...content.howItWorksSection.steps];
                        next[idx] = { ...step, title: e.target.value };
                        setContent({
                          ...content,
                          howItWorksSection: { ...content.howItWorksSection, steps: next },
                        });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    />
                    <textarea
                      rows={2}
                      value={step.description}
                      onChange={(e) => {
                        const next = [...content.howItWorksSection.steps];
                        next[idx] = { ...step, description: e.target.value };
                        setContent({
                          ...content,
                          howItWorksSection: { ...content.howItWorksSection, steps: next },
                        });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSubSection === 'cta' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Bottom CTA Section</h3>
              <input
                type="text"
                value={content.finalCtaSection.heading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    finalCtaSection: { ...content.finalCtaSection, heading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <textarea
                rows={2}
                value={content.finalCtaSection.subheading}
                onChange={(e) =>
                  setContent({
                    ...content,
                    finalCtaSection: { ...content.finalCtaSection, subheading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={content.finalCtaSection.primaryCtaText}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      finalCtaSection: {
                        ...content.finalCtaSection,
                        primaryCtaText: e.target.value,
                      },
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <input
                  type="text"
                  value={content.finalCtaSection.secondaryCtaText}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      finalCtaSection: {
                        ...content.finalCtaSection,
                        secondaryCtaText: e.target.value,
                      },
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            </div>
          )}

          {activeSubSection === 'announcement' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Homepage Inline Announcement Strip
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={content.homepageAnnouncement.enabled}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        homepageAnnouncement: {
                          ...content.homepageAnnouncement,
                          enabled: e.target.checked,
                        },
                      })
                    }
                  />
                  Show on Homepage
                </label>
              </div>
              <input
                type="text"
                placeholder="Badge (e.g. New Track)"
                value={content.homepageAnnouncement.badge}
                onChange={(e) =>
                  setContent({
                    ...content,
                    homepageAnnouncement: { ...content.homepageAnnouncement, badge: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <textarea
                rows={2}
                placeholder="Announcement copy..."
                value={content.homepageAnnouncement.text}
                onChange={(e) =>
                  setContent({
                    ...content,
                    homepageAnnouncement: { ...content.homepageAnnouncement, text: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="CTA Label"
                  value={content.homepageAnnouncement.ctaText}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      homepageAnnouncement: {
                        ...content.homepageAnnouncement,
                        ctaText: e.target.value,
                      },
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <input
                  type="text"
                  placeholder="CTA URL (#/learn)"
                  value={content.homepageAnnouncement.ctaUrl}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      homepageAnnouncement: {
                        ...content.homepageAnnouncement,
                        ctaUrl: e.target.value,
                      },
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Version Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Updated hero headline for spring launch"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
        </div>

        {/* Version History Sidebar */}
        <div className="lg:col-span-4 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            Version History
          </h3>
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
            {versions.map((v) => (
              <div
                key={v.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Version v{v.version}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                      v.status === 'published'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : v.status === 'draft'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {v.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-2">{v.notes || 'No notes'}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-400">
                    {new Date(v.updatedAt).toLocaleDateString()}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setContent(v.content)}
                      className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Load
                    </button>
                    {v.status !== 'draft' && (
                      <button
                        type="button"
                        onClick={() => handleRestore(v.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restore
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090d16] border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-indigo-500" />
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Live Draft Preview
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {content.homepageAnnouncement.enabled && content.homepageAnnouncement.text && (
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-indigo-600 mr-2">
                    [{content.homepageAnnouncement.badge}]
                  </span>
                  <span>{content.homepageAnnouncement.text}</span>
                </div>
                <span className="font-semibold text-indigo-600">
                  {content.homepageAnnouncement.ctaText}
                </span>
              </div>
            )}

            <div className="space-y-4">
              <p className="text-xs font-semibold text-indigo-600">{content.hero.eyebrow}</p>
              <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
                {content.hero.headingPrefix}{' '}
                <span className="text-indigo-600">{content.hero.headingHighlight}</span>
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">{content.hero.description}</p>
              <div className="flex flex-wrap gap-3">
                <span className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
                  {content.hero.primaryCtaText}
                </span>
                <span className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                  {content.hero.secondaryCtaText}
                </span>
              </div>
              <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-500">
                {content.hero.trustBadges.map((badge) => (
                  <span key={badge} className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> {badge}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-2">
              <p className="text-xs text-indigo-300">{content.dsaSpotlight.eyebrow}</p>
              <h2 className="text-xl font-black">{content.dsaSpotlight.heading}</h2>
              <p className="text-xs text-slate-300">{content.dsaSpotlight.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {content.whySection.features.map((f) => (
                <div
                  key={f.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <h4 className="text-sm font-bold">{f.title}</h4>
                  <p className="text-xs text-slate-500 mt-1">{f.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
