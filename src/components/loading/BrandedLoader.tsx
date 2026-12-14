import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { Logo } from '../Logo';

export type BrandedLoaderVariant = 'fullscreen' | 'inline';

interface BrandedLoaderProps {
  message?: string;
  submessage?: string;
  variant?: BrandedLoaderVariant;
  isOffline?: boolean;
  timedOut?: boolean;
  isFadingOut?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const BrandedLoader: React.FC<BrandedLoaderProps> = ({
  message = 'Preparing your learning experience...',
  submessage,
  variant = 'inline',
  isOffline = false,
  timedOut = false,
  isFadingOut = false,
  onRetry,
  className = '',
}) => {
  const isFullscreen = variant === 'fullscreen';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={!timedOut}
      className={`${
        isFullscreen
          ? 'min-h-[100dvh] w-full bg-[#fafbfc] dark:bg-[#090d16]'
          : 'min-h-[55vh] w-full'
      } flex flex-col items-center justify-center px-4 py-10 text-center select-none transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      } ${className}`}
    >
      <div className="cv-loader-enter flex flex-col items-center max-w-sm w-full">
        {/* Official Codevaible Logo + Subtle Accent Glow + Circular Progress Ring */}
        <div className="relative flex items-center justify-center mb-6">
          <div
            aria-hidden="true"
            className="cv-brand-glow absolute -inset-4 rounded-full bg-indigo-500/20 dark:bg-indigo-500/25 blur-xl pointer-events-none"
          />

          <div className="relative w-24 h-24 flex items-center justify-center">
            {!timedOut && (
              <svg
                aria-hidden="true"
                viewBox="0 0 96 96"
                className="cv-ring-spin absolute inset-0 w-full h-full text-indigo-600 dark:text-indigo-400"
              >
                <circle
                  cx="48"
                  cy="48"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  className="opacity-15"
                />
                <path
                  d="M48 4 A44 44 0 0 1 92 48"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            )}

            <div className="relative z-10 rounded-2xl shadow-lg shadow-indigo-500/15">
              <Logo size={56} showText={false} />
            </div>
          </div>
        </div>

        {/* Brand Wordmark & Official Tagline */}
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-xl font-black tracking-tight text-slate-900 dark:text-white font-['Plus_Jakarta_Sans',sans-serif]">
            Codevaible
          </span>
          <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60">
            Lab
          </span>
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400 mb-5">
          Learn. Code. Build. Grow.
        </p>

        {/* Genuine Operational Status Message */}
        {isOffline ? (
          <div className="w-full p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 space-y-3">
            <div className="flex items-center justify-center gap-2 font-bold">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>You appear to be offline</span>
            </div>
            <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
              Check your internet connection to sync cloud features, or retry loading.
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        ) : timedOut ? (
          <div className="w-full p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-3 shadow-xs">
            <p className="font-semibold text-slate-900 dark:text-white">
              Taking longer than expected
            </p>
            <p className="leading-relaxed">
              The connection is slow or unresponsive right now. You can retry without losing local work.
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {message}
            </p>
            {submessage && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {submessage}
              </p>
            )}
            <div
              aria-hidden="true"
              className="w-40 h-1 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mx-auto mt-3"
            >
              <div className="cv-nav-progress-bar h-full w-1/2 bg-indigo-600 dark:bg-indigo-400 rounded-full" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
