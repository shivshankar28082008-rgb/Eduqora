import React from 'react';
import { AlertCircle, RefreshCw, Home, WifiOff } from 'lucide-react';
import { Logo } from './Logo';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isFirestoreError: boolean;
  isChunkOrNetworkError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isFirestoreError: false,
      isChunkOrNetworkError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error?.message || 'An unexpected error occurred.';
    let isFirestoreError = false;
    const isChunkOrNetworkError =
      /failed to fetch dynamically imported module|loading chunk|importing a module script failed|network/i.test(
        message
      );

    try {
      const parsed = JSON.parse(message);
      if (parsed && typeof parsed.operationType === 'string' && typeof parsed.error === 'string') {
        isFirestoreError = true;
        message = `Firestore ${parsed.operationType} failed${parsed.path ? ` (${parsed.path})` : ''}: ${parsed.error}`;
      }
    } catch {
      // Non-JSON standard error
    }

    return {
      hasError: true,
      errorMessage: isChunkOrNetworkError
        ? 'A page module could not be downloaded. Check your connection and reload.'
        : message,
      isFirestoreError,
      isChunkOrNetworkError,
    };
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      isFirestoreError: false,
      isChunkOrNetworkError: false,
    });
    window.location.hash = '#/';
  };

  render() {
    if (this.state.hasError) {
      const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#fafbfc] dark:bg-[#090d16] px-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-sm text-center space-y-4">
            <div className="flex justify-center">
              <Logo size={44} showText={false} />
            </div>
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto text-rose-600 dark:text-rose-400">
              {offlineNow || this.state.isChunkOrNetworkError ? (
                <WifiOff className="w-6 h-6" />
              ) : (
                <AlertCircle className="w-6 h-6" />
              )}
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {offlineNow
                ? 'Connection Lost'
                : this.state.isFirestoreError
                ? 'Database Access Issue'
                : this.state.isChunkOrNetworkError
                ? 'Unable to Load Page Module'
                : 'Something Went Wrong'}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed break-words">
              {this.state.errorMessage}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry &amp; Reload
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
              >
                <Home className="w-3.5 h-3.5" />
                Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
