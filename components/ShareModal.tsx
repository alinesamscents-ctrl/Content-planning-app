'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Copy, Check } from 'lucide-react';
import { BrandDoc } from '@/lib/types';

interface ShareModalProps {
  open: boolean;
  brand: BrandDoc | null;
  onClose: () => void;
}

function ShareModalBody({
  brand,
  onClose,
}: {
  brand: BrandDoc;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?brand=${encodeURIComponent(brand.id)}`
      : '';

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy automatically. Please copy the link manually.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, y: 8 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 w-full max-w-md rounded-xl border border-zinc-800 bg-[#121216] p-6 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
        <div>
          <h2 id="share-modal-title" className="font-display text-base font-semibold text-zinc-100">
            Share Link
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            {brand.name} · @{brand.handle}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
          aria-label="Close share dialog"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Public View Link
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="h-10 flex-1 rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 font-mono-tabular text-[11px] text-zinc-300 focus:outline-none"
            />
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-white whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-zinc-500">
            Anyone with this link can view this brand’s Instagram grid, stories, captions, and posting dates without signing in. Only you can add, edit, approve, or delete content.
          </p>
          {error && (
            <p className="mt-2 text-xs text-rose-400" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function ShareModal({ open, brand, onClose }: ShareModalProps) {
  return (
    <AnimatePresence>
      {open && brand && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />
          <ShareModalBody key={brand.id} brand={brand} onClose={onClose} />
        </div>
      )}
    </AnimatePresence>
  );
}
