import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { resolveSafeApiUrl } from '../config/siteConfig';
import { toCrawlableHref } from '../services/seoService';
import { subscribeCmsBootstrap } from '../services/cmsService';

export interface PublicHeroAdBanner {
  id: number;
  title: string;
  altText: string;
  targetUrl: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
  updatedAt: string;
}

interface HeroAdBannerProps {
  banners: PublicHeroAdBanner[];
  onNavigate: (route: string) => void;
  onDismiss?: () => void;
}

export function usePublicHeroAds(): PublicHeroAdBanner[] {
  const [banners, setBanners] = useState<PublicHeroAdBanner[]>([]);

  useEffect(() => {
    let active = true;
    const fetchAds = async () => {
      try {
        const res = await fetch(resolveSafeApiUrl('/api/public/hero-ads'), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        if (active && Array.isArray(json?.items)) {
          setBanners(json.items);
        }
      } catch {
        // Silently ignore if offline
      }
    };
    void fetchAds();
    const unsub = subscribeCmsBootstrap(() => {
      void fetchAds();
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  return banners;
}

export const HeroAdBanner: React.FC<HeroAdBannerProps> = ({
  banners,
  onNavigate,
  onDismiss,
}) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [banners.length]);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % banners.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [banners.length]);

  const current = banners[index] || banners[0];
  if (!current) return null;

  const target = current.targetUrl || '#/courses';
  const isExternal = target.startsWith('https://') || target.startsWith('http://');
  const href = isExternal ? target : toCrawlableHref(target);

  return (
    <div className="relative group w-full max-w-[260px] mx-auto">
      <div className="relative rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-xl shadow-slate-900/10 dark:shadow-indigo-950/40 transition-transform duration-300 group-hover:-translate-y-0.5">
        {/* Subtle Corner Label */}
        <span className="pointer-events-none absolute top-2 left-2 z-10 px-2 py-0.5 rounded-md bg-slate-950/70 backdrop-blur-xs text-white text-[9px] font-bold uppercase tracking-wider">
          Ad
        </span>

        {onDismiss && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDismiss();
            }}
            aria-label="Hide course banner"
            className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-slate-950/65 hover:bg-slate-950/90 text-white flex items-center justify-center opacity-80 hover:opacity-100 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        <a
          href={href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          onClick={(e) => {
            if (!isExternal) {
              e.preventDefault();
              onNavigate(target);
            }
          }}
          className="block no-underline"
          title={current.title || current.altText}
        >
          <img
            src={resolveSafeApiUrl(current.imageUrl)}
            alt={current.altText || current.title || 'Codevaible Course'}
            className="w-full h-auto max-h-[380px] object-cover block"
            loading="eager"
          />
          {current.title && (
            <div className="px-3 py-2 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate text-center">
                {current.title}
              </p>
            </div>
          )}
        </a>
      </div>

      {banners.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-2">
          {banners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show banner ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === index
                  ? 'w-5 bg-indigo-600'
                  : 'w-1.5 bg-slate-300 dark:bg-slate-600 hover:bg-indigo-400'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
