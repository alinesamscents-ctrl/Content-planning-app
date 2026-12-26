'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Copy, Check, UserPlus, Trash2 } from 'lucide-react';
import { BrandDoc, LIMITS, PATTERNS } from '@/lib/types';

interface ShareModalProps {
  open: boolean;
  brand: BrandDoc | null;
  isOwner: boolean;
  onClose: () => void;
  onUpdateStakeholders: (brandId: string, emails: string[]) => Promise<void>;
}

function ShareModalBody({
  brand,
  isOwner,
  onClose,
  onUpdateStakeholders,
}: {
  brand: BrandDoc;
  isOwner: boolean;
  onClose: () => void;
  onUpdateStakeholders: (brandId: string, emails: string[]) => Promise<void>;
}) {
  const [emailInput, setEmailInput] = useState('');
  const [emails, setEmails] = useState<string[]>(brand.stakeholderEmails || []);
  const [saving, setSaving] = useState(false);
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

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setError(null);
    const clean = emailInput.trim().toLowerCase();
    if (!PATTERNS.EMAIL.test(clean)) {
      setError('Enter a valid stakeholder email address.');
      return;
    }
    if (emails.includes(clean)) {
      setError('This email already has stakeholder access.');
      return;
    }
    if (emails.length >= LIMITS.STAKEHOLDER_MAX) {
      setError(`You can invite up to ${LIMITS.STAKEHOLDER_MAX} stakeholders per brand.`);
      return;
    }

    const next = [...emails, clean];
    setSaving(true);
    try {
      await onUpdateStakeholders(brand.id, next);
      setEmails(next);
      setEmailInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to invite stakeholder.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveEmail = async (target: string) => {
    if (!isOwner) return;
    const next = emails.filter((e) => e !== target);
    setSaving(true);
    setError(null);
    try {
      await onUpdateStakeholders(brand.id, next);
      setEmails(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove stakeholder.');
    } finally {
      setSaving(false);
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
            Share for Approval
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

      <div className="mt-5 space-y-5">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Direct Review Link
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
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
            Invited stakeholders sign in with their Google account to view the grid, watch stories, and mark visuals approved without edit or delete permissions.
          </p>
        </div>

        {isOwner && (
          <div>
            <label htmlFor="stakeholder-email" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Invited Stakeholders
            </label>
            <form onSubmit={handleAddEmail} className="flex items-center gap-2">
              <input
                id="stakeholder-email"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="stakeholder@company.com"
                className="h-10 flex-1 rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Invite
              </button>
            </form>

            {error && (
              <p className="mt-2 text-xs text-rose-400" role="alert">
                {error}
              </p>
            )}

            <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto">
              {emails.length === 0 ? (
                <p className="rounded-lg border border-dashed border-zinc-800 px-3 py-4 text-center text-xs text-zinc-500">
                  No stakeholders invited yet.
                </p>
              ) : (
                emails.map((email) => (
                  <div
                    key={email}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-[#0D0D11] px-3 py-2"
                  >
                    <span className="truncate text-xs text-zinc-200">{email}</span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleRemoveEmail(email)}
                      className="shrink-0 rounded p-1 text-zinc-500 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                      aria-label={`Remove ${email}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function ShareModal({
  open,
  brand,
  isOwner,
  onClose,
  onUpdateStakeholders,
}: ShareModalProps) {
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
          <ShareModalBody
            key={brand.id}
            brand={brand}
            isOwner={isOwner}
            onClose={onClose}
            onUpdateStakeholders={onUpdateStakeholders}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
