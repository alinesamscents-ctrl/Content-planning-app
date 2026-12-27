'use client';

import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Trash2, Upload, Loader2 } from 'lucide-react';
import {
  BRAND_ACCENT_SWATCHES,
  BrandDoc,
  getInitials,
  getReadableInk,
  hexWithAlpha,
  LIMITS,
  normalizeHexColor,
  sanitizeHandle,
} from '@/lib/types';
import { compressAvatarForFirestore } from '@/lib/imageUtils';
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
  const [themeHexInput, setThemeHexInput] = useState<string>(
    isEdit && initialBrand!.accentColor ? initialBrand!.accentColor.toUpperCase() : BRAND_ACCENT_SWATCHES[0]
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarUrl, setAvatarUrl] = useState(isEdit ? initialBrand!.avatarUrl : '');
  const [processingAvatar, setProcessingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAvatarFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setProcessingAvatar(true);
    try {
      const compressed = await compressAvatarForFirestore(file);
      setAvatarUrl(compressed.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process avatar image.');
    } finally {
      setProcessingAvatar(false);
    }
  };

  const normalizedTheme = normalizeHexColor(themeHexInput);
  const previewHex = normalizedTheme ?? BRAND_ACCENT_SWATCHES[0];
  const pickerValue = /^#[0-9A-F]{6}$/.test(previewHex)
    ? previewHex
    : previewHex.length === 4
      ? `#${previewHex[1]}${previewHex[1]}${previewHex[2]}${previewHex[2]}${previewHex[3]}${previewHex[3]}`
      : BRAND_ACCENT_SWATCHES[0];
  const previewInk = getReadableInk(previewHex);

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
    if (!normalizedTheme) {
      setError('Please enter a valid hex theme color (for example, #D4A373).');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: cleanName,
        handle: cleanHandle,
        category: isEdit ? initialBrand!.category : '',
        bio: isEdit ? initialBrand!.bio : '',
        accentColor: normalizedTheme,
        avatarUrl: avatarUrl.trim(),
        followersLabel: isEdit ? initialBrand!.followersLabel : '',
        followingLabel: isEdit ? initialBrand!.followingLabel : '',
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
              ? 'Create a dedicated tab with its own theme color.'
              : 'Update brand details and theme color.'}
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
        <div
          className="flex items-center justify-between gap-3.5 rounded-lg border p-3.5 transition-colors"
          style={{
            borderColor: hexWithAlpha(previewHex, 0.35),
            background: `linear-gradient(120deg, ${hexWithAlpha(previewHex, 0.14)}, #0D0D11 70%)`,
          }}
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold ring-2 ring-offset-2 ring-offset-[#0D0D11]"
              style={{
                backgroundColor: avatarUrl ? '#18181b' : previewHex,
                color: previewInk,
                boxShadow: `0 0 0 2px ${hexWithAlpha(previewHex, 0.5)}`,
              }}
            >
              {avatarUrl &&
              (avatarUrl.startsWith('https://') ||
                avatarUrl.startsWith('/') ||
                avatarUrl.startsWith('data:image/')) ? (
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
              </p>
            </div>
          </div>
          <span
            className="shrink-0 rounded-md px-2.5 py-1 font-mono-tabular text-[11px] font-medium"
            style={{ backgroundColor: previewHex, color: previewInk }}
          >
            {previewHex}
          </span>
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
          <span className="mb-1.5 block text-xs font-medium text-zinc-300">
            Brand Image <span className="text-zinc-600">(optional)</span>
          </span>
          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                handleAvatarFile(e.target.files?.[0]);
                e.target.value = '';
              }}
              className="sr-only"
            />
            <button
              type="button"
              disabled={processingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-[#0B0B0F] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-900 disabled:opacity-60"
            >
              {processingAvatar ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Processing image…
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5 text-zinc-400" />
                  {avatarUrl ? 'Replace image' : 'Upload image'}
                </>
              )}
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => setAvatarUrl('')}
                className="h-10 rounded-lg border border-zinc-800 px-3 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200 whitespace-nowrap"
              >
                Remove
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">
            JPEG, PNG, or WebP · Automatically cropped square and saved in Firebase
          </p>
        </div>

        <div>
          <label htmlFor="brand-theme-hex" className="mb-2 block text-xs font-medium text-zinc-300">
            Theme Color <span className="text-zinc-600">(hex code)</span>
          </label>
          <div className="flex items-center gap-2.5">
            <label className="relative h-10 w-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-zinc-700 bg-[#0B0B0F]">
              <input
                type="color"
                value={pickerValue}
                onChange={(e) => setThemeHexInput(e.target.value.toUpperCase())}
                aria-label="Pick theme color"
                className="absolute -inset-2 h-14 w-16 cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
            <input
              id="brand-theme-hex"
              type="text"
              maxLength={9}
              value={themeHexInput}
              onChange={(e) => setThemeHexInput(e.target.value)}
              placeholder="#D4A373"
              className={`h-10 flex-1 rounded-lg border bg-[#0B0B0F] px-3 font-mono-tabular text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none ${
                normalizedTheme
                  ? 'border-zinc-800 focus:border-zinc-500'
                  : 'border-rose-500/60 focus:border-rose-400'
              }`}
            />
          </div>
          {!normalizedTheme && themeHexInput.trim().length > 0 && (
            <p className="mt-1.5 text-[11px] text-rose-400">
              Use a valid hex code like #D4A373 or #4F46E5.
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {BRAND_ACCENT_SWATCHES.map((swatch) => {
              const active = previewHex.toLowerCase() === swatch.toLowerCase();
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setThemeHexInput(swatch.toUpperCase())}
                  aria-label={`Select theme color ${swatch}`}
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
