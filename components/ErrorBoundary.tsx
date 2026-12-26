'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { FIREBASE_CONSOLE_DATA_URL } from '@/lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected error occurred.';
    let isQuotaError = false;
    let isPermissionError = false;

    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error;
        if (message.includes('Quota exceeded')) isQuotaError = true;
        if (message.includes('Missing or insufficient permissions') || message.includes('PERMISSION_DENIED')) {
          isPermissionError = true;
        }
      }
    } catch {
      if (message.includes('Quota exceeded')) isQuotaError = true;
      if (message.includes('Missing or insufficient permissions') || message.includes('PERMISSION_DENIED')) {
        isPermissionError = true;
      }
    }

    return { hasError: true, message, isQuotaError, isPermissionError };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] px-6 text-zinc-100">
        <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-[#121216] p-8">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-rose-500/20 bg-rose-500/10 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="font-display text-lg font-semibold tracking-tight text-zinc-100">
            {this.state.isQuotaError
              ? 'Database quota reached'
              : this.state.isPermissionError
                ? 'Access denied'
                : 'Something went wrong'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            {this.state.isQuotaError
              ? 'Your free daily Firestore quota has been reached. It resets daily at midnight Pacific time.'
              : this.state.isPermissionError
                ? 'You do not have permission to perform this action on the selected brand.'
                : this.state.message}
          </p>
          {this.state.isQuotaError && (
            <p className="mt-3 text-xs text-zinc-500">
              Upgrade options are available in the Firebase console:{' '}
              <span className="break-all font-mono-tabular text-zinc-400">
                {FIREBASE_CONSOLE_DATA_URL}
              </span>
            </p>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition-colors hover:bg-white whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reload workspace
          </button>
        </div>
      </div>
    );
  }
}
