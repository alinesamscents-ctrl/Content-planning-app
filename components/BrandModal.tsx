'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Trash2 } from 'lucide-react';
import {
  BRAND_ACCENT_SWATCHES,
  BrandDoc,
  getInitials,
  LIMITS,
  sanitizeHandle,
} from '@/lib/types';
import type { CreateBrandInput } from '@/lib/firestoreService';

interface BrandModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialBrand?: BrandDoc | null;
  onClose: () => void;
  onSubmit: (input: CreateBrandInput) => Promise<void>;
  onDelete?: (brandId: string) => Promise<void>;
}

function BrandModalBody({
  mode,
  initialBrand,
  onClose,
  onSubmit,
  onDelete,
}: Omit<BrandModalProps, 'open'>) {
  const isEdit = mode === 'edit' && Boolean(initialBrand);
  const [name, setName] = useState(isEdit ? initialBrand!.name : '');
  const [handle, setHandle] = useState(isEdit ? initialBrand!.handle : '');
  const [category, setCategory] = useState(isEdit ? initialBrand!.category : '');
  const [bio, setBio] = useState(isEdit ? initialBrand!.bio : '');
  const [accentColor, setAccentColor] = useState<string>(
    isEdit && initialBrand!.accentColor ? initialBrand!.accentColor : BRAND_ACCENT_SWATCHES[0]
  );
  const [avatarUrl, setAvatarUrl] = useState(isEdit ? initialBrand!.avatarUrl : '');
  const [followersLabel, setFollowersLabel] = useState(isEdit ? initialBrand!.followersLabel : '');
  const [followingLabel, setFollowingLabel] = useState(isEdit ? initialBrand!.followingLabel : '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    const cleanHandle = sanitizeHandle(handle || cleanName.toLowerCase().replace(/\s+/g, '.'));
    if (!cleanName) {
      setError('Please enter a brand name.');
      return;
    }
    if (!cleanHandle) {
      setError('Please enter a valid Instagram handle.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: cleanName,
        handle: cleanHandle,
        category: category.trim(),
        bio: bio.trim(),
        accentColor,
        avatarUrl: avatarUrl.trim(),
        followersLabel: followersLabel.trim(),
        followingLabel: followingLabel.trim(),
        stakeholderEmails: isEdit ? initialBrand!.stakeholderEmails : [],
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save brand.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialBrand || !onDelete) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(initialBrand.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete brand.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, y: 8 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-zinc-800 bg-[#121216] p-6 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
        <div>
          <h2 id="brand-modal-title" className="font-display text-base font-semibold text-zinc-100">
            {mode === 'create' ? 'Add Brand' : 'Edit Brand'}
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            {mode === 'create'
              ? 'Create a dedicated Instagram planning tab for this brand.'
              : 'Update profile preview details shown to stakeholders.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <div className="flex items-center gap-3.5 rounded-lg border border-zinc-800/80 bg-[#0D0D11] p-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold text-zinc-950 ring-2 ring-offset-2 ring-offset-[#0D0D11]"
            style={{
              backgroundColor: avatarUrl ? '#18181b' : accentColor,
              boxShadow: `0 0 0 2px ${accentColor}55`,
            }}
          >
            {avatarUrl && (avatarUrl.startsWith('https://') || avatarUrl.startsWith('/')) ? (
              <img
                src={avatarUrl}
                alt={name || 'Brand avatar'}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(name || 'NB')
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold text-zinc-100">
              {name.trim() || 'New Brand'}
            </p>
            <p className="truncate text-xs text-zinc-400">
              @{sanitizeHandle(handle || name.toLowerCase().replace(/\s+/g, '.')) || 'handle'}
              {category.trim() ? ` · ${category.trim()}` : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="brand-name" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Brand Name
            </label>
            <input
              id="brand-name"
              type="text"
              maxLength={LIMITS.BRAND_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Atelier Sol"
              className="h-10 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
              required
            />
          </div>
          <div>
            <label htmlFor="brand-handle" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Instagram Handle
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-500">
                @
              </span>
              <input
                id="brand-handle"
                type="text"
                maxLength={LIMITS.HANDLE_MAX}
                value={handle}
                onChange={(e) => setHandle(e.target.value.replace(/^@+/, ''))}
                placeholder="ateliersol"
                className="h-10 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] pl-7 pr-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                required
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="brand-category" className="mb-1.5 block text-xs font-medium text-zinc-300">
            Category <span className="text-zinc-600">(optional)</span>
          </label>
          <input
            id="brand-category"
            type="text"
            maxLength={LIMITS.CATEGORY_MAX}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Fine Fragrance, Skincare, Hospitality…"
            className="h-10 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="brand-bio" className="text-xs font-medium text-zinc-300">
              Bio Preview <span className="text-zinc-600">(optional)</span>
            </label>
            <span className="font-mono-tabular text-[11px] text-zinc-500">
              {bio.length}/{LIMITS.BIO_MAX}
            </span>
          </div>
          <textarea
            id="brand-bio"
            rows={2}
            maxLength={LIMITS.BIO_MAX}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Short description shown in the Instagram profile header."
            className="w-full resize-none rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="brand-followers" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Followers <span className="text-zinc-600">(optional)</span>
            </label>
            <input
              id="brand-followers"
              type="text"
              maxLength={LIMITS.FOLLOWERS_MAX}
              value={followersLabel}
              onChange={(e) => setFollowersLabel(e.target.value)}
              placeholder="e.g. 24.5K"
              className="h-10 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="brand-following" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Following <span className="text-zinc-600">(optional)</span>
            </label>
            <input
              id="brand-following"
              type="text"
              maxLength={LIMITS.FOLLOWERS_MAX}
              value={followingLabel}
              onChange={(e) => setFollowingLabel(e.target.value)}
              placeholder="e.g. 190"
              className="h-10 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="brand-avatar" className="mb-1.5 block text-xs font-medium text-zinc-300">
            Avatar URL <span className="text-zinc-600">(optional HTTPS link)</span>
          </label>
          <input
            id="brand-avatar"
            type="text"
            maxLength={LIMITS.AVATAR_URL_MAX}
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            placeholder="https://..."
            className="h-10 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
          />
        </div>

        <div>
          <span className="mb-2 block text-xs font-medium text-zinc-300">Accent Color</span>
          <div className="flex flex-wrap items-center gap-2">
            {BRAND_ACCENT_SWATCHES.map((swatch) => {
              const active = accentColor.toLowerCase() === swatch.toLowerCase();
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setAccentColor(swatch)}
                  aria-label={`Select accent color ${swatch}`}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    active ? 'scale-110 ring-2 ring-zinc-100 ring-offset-2 ring-offset-[#121216]' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              );
            })}
          </div>
        </div>

        {error && (
          <p className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300" role="alert">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-zinc-800/80 pt-4">
          {mode === 'edit' && onDelete && initialBrand ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-rose-500 disabled:opacity-60 whitespace-nowrap"
                >
                  {deleting ? 'Deleting…' : 'Confirm delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg px-2.5 py-2 text-xs text-zinc-400 hover:text-zinc-200 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-400 transition-colors hover:bg-rose-500/10 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete brand
              </button>
            )
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-100 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition-colors hover:bg-white disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? 'Saving…' : mode === 'create' ? 'Create brand' : 'Save changes'}
            </button>
          </div>
        </div>
      </form>
    </motion.div>
  );
}

export function BrandModal({
  open,
  mode,
  initialBrand,
  onClose,
  onSubmit,
  onDelete,
}: BrandModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="brand-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />
          <BrandModalBody
            key={mode === 'edit' ? initialBrand?.id ?? 'edit' : 'create'}
            mode={mode}
            initialBrand={initialBrand}
            onClose={onClose}
            onSubmit={onSubmit}
            onDelete={onDelete}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
