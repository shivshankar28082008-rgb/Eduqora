import React from 'react';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';

interface AsyncStatePanelProps {
  title: string;
  message: string;
  isOffline?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
}

export const AsyncStatePanel: React.FC<AsyncStatePanelProps> = ({
  title,
  message,
  isOffline = false,
  onRetry,
  retryLabel = 'Try Again',
  compact = false,
}) => (
  <div
    role="alert"
    aria-live="assertive"
    className={`rounded-2xl border ${
      isOffline
        ? 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
        : 'bg-rose-50/90 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/70 text-rose-900 dark:text-rose-200'
    } ${compact ? 'p-4' : 'p-6 text-center'} space-y-2.5`}
  >
    <div className={`flex items-center gap-2 font-bold text-sm ${compact ? '' : 'justify-center'}`}>
      {isOffline ? (
        <WifiOff className="w-4 h-4 shrink-0" />
      ) : (
        <AlertTriangle className="w-4 h-4 shrink-0" />
      )}
      <span>{title}</span>
    </div>
    <p className="text-xs opacity-90 leading-relaxed">{message}</p>
    {onRetry && (
      <div className={compact ? 'pt-1' : 'pt-2'}>
        <button
          type="button"
          onClick={onRetry}
          className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold text-white transition ${
            isOffline
              ? 'bg-amber-600 hover:bg-amber-700'
              : 'bg-indigo-600 hover:bg-indigo-700'
          }`}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{retryLabel}</span>
        </button>
      </div>
    )}
  </div>
);
