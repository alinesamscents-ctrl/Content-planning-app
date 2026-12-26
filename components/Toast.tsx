'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, AlertCircle, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'success' | 'error' | 'neutral';
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-[100] flex max-w-sm flex-col gap-2"
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const isError = toast.tone === 'error';
          const isSuccess = toast.tone === 'success';
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-auto flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm shadow-2xl ${
                isError
                  ? 'border-rose-500/30 bg-[#171214] text-rose-200'
                  : isSuccess
                    ? 'border-emerald-500/25 bg-[#111714] text-emerald-100'
                    : 'border-zinc-800 bg-[#141418] text-zinc-100'
              }`}
            >
              {isError ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              ) : isSuccess ? (
                <Check className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : null}
              <span className="flex-1 text-xs leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="shrink-0 rounded p-0.5 text-zinc-500 transition-colors hover:text-zinc-200"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
