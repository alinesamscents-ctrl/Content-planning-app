'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileEdit,
  Trash2,
  Calendar,
  Copy,
  Check,
  Maximize2,
} from 'lucide-react';
import {
  ApprovalStatus,
  AspectRatioType,
  BrandDoc,
  formatFullDate,
  LIMITS,
  STATUS_LONG_LABELS,
  STATUS_TEXT_CLASSES,
  VisualDoc,
  VisualType,
} from '@/lib/types';
import { MediaImage } from './MediaImage';
import type { UpdateVisualDetailsInput } from '@/lib/firestoreService';

interface VisualDetailModalProps {
  visual: VisualDoc | null;
  brand: BrandDoc | null;
  isOwner: boolean;
  reviewerLabel: string;
  onClose: () => void;
  onSaveOwnerChanges: (visualId: string, patch: UpdateVisualDetailsInput) => Promise<void>;
  onUpdateApproval: (
    visualId: string,
    status: ApprovalStatus,
    note: string
  ) => Promise<void>;
  onDelete: (visual: VisualDoc) => Promise<void>;
  onOpenStoryViewer?: (visual: VisualDoc) => void;
}

function VisualDetailBody({
  visual,
  brand,
  isOwner,
  reviewerLabel,
  onClose,
  onSaveOwnerChanges,
  onUpdateApproval,
  onDelete,
  onOpenStoryViewer,
}: {
  visual: VisualDoc;
  brand: BrandDoc;
  isOwner: boolean;
  reviewerLabel: string;
  onClose: () => void;
  onSaveOwnerChanges: (visualId: string, patch: UpdateVisualDetailsInput) => Promise<void>;
  onUpdateApproval: (
    visualId: string,
    status: ApprovalStatus,
    note: string
  ) => Promise<void>;
  onDelete: (visual: VisualDoc) => Promise<void>;
  onOpenStoryViewer?: (visual: VisualDoc) => void;
}) {
  const [title, setTitle] = useState(visual.title);
  const [caption, setCaption] = useState(visual.caption);
  const [hashtags, setHashtags] = useState(visual.hashtags);
  const [postingDate, setPostingDate] = useState(visual.postingDate);
  const [postingTime, setPostingTime] = useState(visual.postingTime);
  const [type, setType] = useState<VisualType>(visual.type);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioType>(visual.aspectRatio);
  const [reviewNote, setReviewNote] = useState(visual.reviewNote);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState<ApprovalStatus | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const handleSave = async () => {
    if (!isOwner) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveOwnerChanges(visual.id, {
        title,
        caption,
        hashtags,
        postingDate,
        postingTime,
        type,
        aspectRatio,
        reviewNote,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusAction = async (nextStatus: ApprovalStatus) => {
    setApproving(nextStatus);
    setError(null);
    try {
      await onUpdateApproval(visual.id, nextStatus, reviewNote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update approval status.');
    } finally {
      setApproving(null);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await onDelete(visual);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove visual.');
    } finally {
      setDeleting(false);
    }
  };

  const copyCaptionText = async () => {
    const combined = [caption, hashtags].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(combined);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      // ignore clipboard errors inside restricted iframes
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, y: 8 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 grid max-h-[92vh] w-full max-w-5xl grid-cols-1 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-zinc-800 bg-[#121216] shadow-2xl lg:grid-cols-12"
    >
      <div className="relative flex items-start justify-center bg-[#070709] p-4 sm:p-6 lg:col-span-6 lg:pt-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 rounded-full bg-black/70 p-2 text-zinc-200 backdrop-blur-md transition-colors hover:bg-black/90 lg:hidden"
          aria-label="Close detail view"
        >
          <X className="h-4 w-4" />
        </button>

        <div
          className={`relative w-full overflow-hidden rounded-lg bg-zinc-950 ${
            visual.type === 'story'
              ? 'aspect-[9/16] max-h-[72vh] max-w-[340px]'
              : visual.aspectRatio === '1:1'
                ? 'aspect-square max-h-[72vh]'
                : 'aspect-[3/4] max-h-[72vh]'
          }`}
        >
          <MediaImage
            brandId={brand.id}
            mediaSource={visual.mediaSource}
            mediaId={visual.mediaId}
            mediaUrl={visual.mediaUrl}
            alt={visual.title || visual.caption || brand.name}
            className="h-full w-full object-cover"
          />

          {visual.type === 'story' && onOpenStoryViewer && (
            <button
              type="button"
              onClick={() => onOpenStoryViewer(visual)}
              className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-lg bg-black/65 px-2.5 py-1.5 text-[11px] font-medium text-zinc-100 backdrop-blur-md transition-colors hover:bg-black/85 lg:left-auto lg:right-3"
            >
              <Maximize2 className="h-3 w-3" />
              Preview Story
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col border-t border-zinc-800/80 lg:col-span-6 lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800/80 px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold text-zinc-950"
              style={{ backgroundColor: brand.accentColor }}
            >
              {brand.avatarUrl ? (
                <img
                  src={brand.avatarUrl}
                  alt={brand.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                brand.name.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <h2 id="detail-modal-title" className="truncate font-display text-sm font-semibold text-zinc-100">
                @{brand.handle}
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <span className="capitalize">{visual.type}</span>
                <span aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-1 font-medium ${STATUS_TEXT_CLASSES[visual.status]}`}>
                  {visual.status === 'approved' ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : visual.status === 'changes_requested' ? (
                    <AlertCircle className="h-3 w-3" />
                  ) : visual.status === 'pending' ? (
                    <Clock className="h-3 w-3" />
                  ) : (
                    <FileEdit className="h-3 w-3" />
                  )}
                  {STATUS_LONG_LABELS[visual.status]}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
            aria-label="Close detail view"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 px-6 py-5">
          {isOwner ? (
            <div className="rounded-lg border border-zinc-800/80 bg-[#0D0D11] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-300">Approval Status</span>
                {visual.reviewedBy && (
                  <span className="text-[11px] text-zinc-500">
                    Last by {visual.reviewedBy}
                  </span>
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={approving !== null}
                  onClick={() => handleStatusAction('approved')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    visual.status === 'approved'
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {approving === 'approved'
                    ? 'Saving…'
                    : visual.status === 'approved'
                      ? 'Approved'
                      : 'Approve'}
                </button>
                <button
                  type="button"
                  disabled={approving !== null}
                  onClick={() => handleStatusAction('changes_requested')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    visual.status === 'changes_requested'
                      ? 'bg-rose-500 text-white'
                      : 'border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                  }`}
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                  {approving === 'changes_requested' ? 'Saving…' : 'Needs changes'}
                </button>
                <button
                  type="button"
                  disabled={approving !== null}
                  onClick={() => handleStatusAction('pending')}
                  className={`col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:col-span-1 whitespace-nowrap ${
                    visual.status === 'pending'
                      ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40'
                      : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {approving === 'pending' ? 'Saving…' : 'Pending'}
                </button>
              </div>

              <div className="mt-3">
                <label htmlFor="review-note" className="mb-1 block text-[11px] text-zinc-400">
                  Review Note (as {reviewerLabel})
                </label>
                <textarea
                  id="review-note"
                  rows={2}
                  maxLength={LIMITS.REVIEW_NOTE_MAX}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Leave brief feedback on copy, timing, or crop…"
                  className="w-full resize-none rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-zinc-800/80 bg-[#0D0D11] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-300">Approval Status</span>
                <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${STATUS_TEXT_CLASSES[visual.status]}`}>
                  {visual.status === 'approved' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : visual.status === 'changes_requested' ? (
                    <AlertCircle className="h-3.5 w-3.5" />
                  ) : visual.status === 'pending' ? (
                    <Clock className="h-3.5 w-3.5" />
                  ) : (
                    <FileEdit className="h-3.5 w-3.5" />
                  )}
                  {STATUS_LONG_LABELS[visual.status]}
                </span>
              </div>
              {visual.reviewNote && (
                <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">
                  {visual.reviewNote}
                  {visual.reviewedBy && (
                    <span className="ml-1.5 text-zinc-500">— {visual.reviewedBy}</span>
                  )}
                </p>
              )}
            </div>
          )}

          {isOwner ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="detail-date" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Posting Date
                  </label>
                  <input
                    id="detail-date"
                    type="date"
                    value={postingDate}
                    onChange={(e) => setPostingDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 font-mono-tabular text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="detail-time" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Posting Time
                  </label>
                  <input
                    id="detail-time"
                    type="time"
                    value={postingTime}
                    onChange={(e) => setPostingTime(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 font-mono-tabular text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="detail-type" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Format
                  </label>
                  <select
                    id="detail-type"
                    value={type}
                    onChange={(e) => {
                      const next = e.target.value as VisualType;
                      setType(next);
                      setAspectRatio(next === 'story' ? '9:16' : '3:4');
                    }}
                    className="h-9 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-2.5 text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                  >
                    <option value="post">Feed Post</option>
                    <option value="story">Story (9:16)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="detail-title" className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Label
                  </label>
                  <input
                    id="detail-title"
                    type="text"
                    maxLength={LIMITS.VISUAL_TITLE_MAX}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Internal title"
                    className="h-9 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="detail-caption" className="text-xs font-medium text-zinc-300">
                    Caption
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={copyCaptionText}
                      className="inline-flex items-center gap-1 text-[11px] text-zinc-400 transition-colors hover:text-zinc-100"
                    >
                      {copiedCaption ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      {copiedCaption ? 'Copied' : 'Copy'}
                    </button>
                    <span className="font-mono-tabular text-[11px] text-zinc-500">
                      {caption.length}/{LIMITS.CAPTION_MAX}
                    </span>
                  </div>
                </div>
                <textarea
                  id="detail-caption"
                  rows={5}
                  maxLength={LIMITS.CAPTION_MAX}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full resize-none rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 py-2.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="detail-hashtags" className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Hashtags
                </label>
                <input
                  id="detail-hashtags"
                  type="text"
                  maxLength={LIMITS.HASHTAGS_MAX}
                  value={hashtags}
                  onChange={(e) => setHashtags(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                <span className="font-mono-tabular">
                  Scheduled {formatFullDate(visual.postingDate)} at {visual.postingTime}
                </span>
              </div>
              {visual.title && (
                <p className="font-display text-sm font-semibold text-zinc-100">
                  {visual.title}
                </p>
              )}
              <div className="space-y-2 rounded-lg border border-zinc-800/70 bg-[#0D0D11] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-zinc-500">Caption</span>
                  <button
                    type="button"
                    onClick={copyCaptionText}
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-100"
                  >
                    {copiedCaption ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedCaption ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
                  {visual.caption || 'No caption set yet.'}
                </p>
                {visual.hashtags && (
                  <p className="pt-1 text-xs leading-relaxed text-zinc-400">
                    {visual.hashtags}
                  </p>
                )}
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-zinc-800/80 px-6 py-4">
          {isOwner ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-rose-500 disabled:opacity-60 whitespace-nowrap"
                >
                  {deleting ? 'Removing…' : 'Confirm remove'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-400 transition-colors hover:bg-rose-500/10 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            )
          ) : (
            <span className="text-[11px] text-zinc-500">View-only access</span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-100 whitespace-nowrap"
            >
              Close
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition-colors hover:bg-white disabled:opacity-60 whitespace-nowrap"
              >
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function VisualDetailModal({
  visual,
  brand,
  isOwner,
  reviewerLabel,
  onClose,
  onSaveOwnerChanges,
  onUpdateApproval,
  onDelete,
  onOpenStoryViewer,
}: VisualDetailModalProps) {
  return (
    <AnimatePresence>
      {visual && brand && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          <VisualDetailBody
            key={visual.id}
            visual={visual}
            brand={brand}
            isOwner={isOwner}
            reviewerLabel={reviewerLabel}
            onClose={onClose}
            onSaveOwnerChanges={onSaveOwnerChanges}
            onUpdateApproval={onUpdateApproval}
            onDelete={onDelete}
            onOpenStoryViewer={onOpenStoryViewer}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
