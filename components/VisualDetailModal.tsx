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
  XCircle,
  MessageSquare,
  Send,
  Loader2,
} from 'lucide-react';
import {
  ApprovalStatus,
  AspectRatioType,
  BrandDoc,
  formatScheduleLabel,
  getVisualSlides,
  LIMITS,
  STATUS_LONG_LABELS,
  STATUS_TEXT_CLASSES,
  VisualCommentDoc,
  VisualDoc,
  VisualType,
} from '@/lib/types';
import {
  createVisualComment,
  deleteVisualComment,
  loadVisualComments,
  type UpdateVisualDetailsInput,
} from '@/lib/firestoreService';
import { CarouselFrame } from './CarouselFrame';
import { MediaImage } from './MediaImage';

const COMMENTER_NAME_KEY = 'cadence_commenter_name';

function formatCommentTime(comment: VisualCommentDoc): string {
  const ms = comment.createdAt?.toMillis?.();
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface VisualDetailModalProps {
  visual: VisualDoc | null;
  brand: BrandDoc | null;
  isOwner: boolean;
  reviewerLabel: string;
  onClose: () => void;
  onSaveOwnerChanges: (visualId: string, patch: UpdateVisualDetailsInput) => Promise<void>;
  onSaveCaption: (visualId: string, caption: string) => Promise<void>;
  onUpdateApproval: (
    visualId: string,
    status: ApprovalStatus,
    note?: string
  ) => Promise<void>;
  onDelete: (visual: VisualDoc) => Promise<void>;
  onOpenStoryViewer?: (visual: VisualDoc) => void;
  onCommentsPresenceChange?: (visualId: string, hasComments: boolean) => void;
}

function VisualDetailBody({
  visual,
  brand,
  isOwner,
  reviewerLabel,
  onClose,
  onSaveOwnerChanges,
  onSaveCaption,
  onUpdateApproval,
  onDelete,
  onOpenStoryViewer,
  onCommentsPresenceChange,
}: {
  visual: VisualDoc;
  brand: BrandDoc;
  isOwner: boolean;
  reviewerLabel: string;
  onClose: () => void;
  onSaveOwnerChanges: (visualId: string, patch: UpdateVisualDetailsInput) => Promise<void>;
  onSaveCaption: (visualId: string, caption: string) => Promise<void>;
  onUpdateApproval: (
    visualId: string,
    status: ApprovalStatus,
    note?: string
  ) => Promise<void>;
  onDelete: (visual: VisualDoc) => Promise<void>;
  onOpenStoryViewer?: (visual: VisualDoc) => void;
  onCommentsPresenceChange?: (visualId: string, hasComments: boolean) => void;
}) {
  const [caption, setCaption] = useState(visual.caption);
  const [hashtags, setHashtags] = useState(visual.hashtags);
  const [postingDate, setPostingDate] = useState(visual.postingDate);
  const [postingTime, setPostingTime] = useState(visual.postingTime);
  const [type, setType] = useState<VisualType>(visual.type);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioType>(visual.aspectRatio);
  const [saving, setSaving] = useState(false);
  const [savingCaption, setSavingCaption] = useState(false);
  const [approving, setApproving] = useState<ApprovalStatus | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Comments state
  const [comments, setComments] = useState<VisualCommentDoc[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [commentAuthor, setCommentAuthor] = useState(() => {
    if (isOwner) return reviewerLabel || 'Admin';
    if (typeof window !== 'undefined') {
      return window.localStorage.getItem(COMMENTER_NAME_KEY) || '';
    }
    return '';
  });
  const [postingComment, setPostingComment] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

  const slides = getVisualSlides(visual);
  const isCarousel = slides.length > 1;
  const captionDirty = caption.trim() !== visual.caption.trim();

  useEffect(() => {
    let cancelled = false;
    loadVisualComments(brand.id, visual.id)
      .then((list) => {
        if (!cancelled) {
          setComments(list);
          onCommentsPresenceChange?.(
            visual.id,
            list.length > 0 || visual.reviewNote.trim().length > 0
          );
        }
      })
      .catch(() => {
        // leave empty on transient load failure
      })
      .finally(() => {
        if (!cancelled) setCommentsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [brand.id, visual.id, visual.reviewNote, onCommentsPresenceChange]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (slides.length > 1) {
        if (e.key === 'ArrowRight') {
          setActiveSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
        } else if (e.key === 'ArrowLeft') {
          setActiveSlideIndex((prev) => Math.max(0, prev - 1));
        }
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, slides.length]);

  const handleSave = async () => {
    if (!isOwner) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveOwnerChanges(visual.id, {
        caption,
        hashtags,
        postingDate,
        postingTime,
        type,
        aspectRatio,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCaptionOnly = async () => {
    if (!captionDirty) return;
    setSavingCaption(true);
    setError(null);
    try {
      await onSaveCaption(visual.id, caption);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save caption.');
    } finally {
      setSavingCaption(false);
    }
  };

  const handleStatusAction = async (nextStatus: ApprovalStatus) => {
    setApproving(nextStatus);
    setError(null);
    try {
      await onUpdateApproval(visual.id, nextStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update approval status.');
    } finally {
      setApproving(null);
    }
  };

  const handlePostComment = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setPostingComment(true);
    setError(null);
    const authorLabel = isOwner
      ? reviewerLabel || 'Admin'
      : commentAuthor.trim() || reviewerLabel || 'Stakeholder';
    if (!isOwner && typeof window !== 'undefined' && commentAuthor.trim()) {
      try {
        window.localStorage.setItem(COMMENTER_NAME_KEY, commentAuthor.trim());
      } catch {
        // ignore storage errors
      }
    }
    try {
      const created = await createVisualComment(
        brand.id,
        visual.id,
        authorLabel,
        trimmed,
        isOwner
      );
      setComments((prev) => [...prev, created]);
      setCommentText('');
      onCommentsPresenceChange?.(visual.id, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment.');
    } finally {
      setPostingComment(false);
    }
  };

  const handleRemoveComment = async (commentId: string) => {
    if (!isOwner) return;
    setDeletingCommentId(commentId);
    setError(null);
    try {
      await deleteVisualComment(brand.id, visual.id, commentId);
      const next = comments.filter((c) => c.id !== commentId);
      setComments(next);
      onCommentsPresenceChange?.(
        visual.id,
        next.length > 0 || visual.reviewNote.trim().length > 0
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete comment.');
    } finally {
      setDeletingCommentId(null);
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
      {/* Left column: Post Media -> Caption -> Scheduled Date */}
      <div className="relative flex flex-col items-center bg-[#070709] p-4 sm:p-6 lg:col-span-6 lg:pt-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 rounded-full bg-black/70 p-2 text-zinc-200 backdrop-blur-md transition-colors hover:bg-black/90 lg:hidden"
          aria-label="Close detail view"
        >
          <X className="h-4 w-4" />
        </button>

        <div
          className={`mx-auto w-full ${
            visual.type === 'story' ? 'max-w-[340px]' : 'max-w-[460px]'
          }`}
        >
          <div className="relative w-full">
            {isCarousel ? (
              <CarouselFrame
                brandId={brand.id}
                slides={slides}
                alt={visual.caption || brand.name}
                activeIndex={activeSlideIndex}
                onIndexChange={setActiveSlideIndex}
                showThumbnails
                className="aspect-[3/4] w-full rounded-lg"
              />
            ) : (
              <div
                className={`relative w-full overflow-hidden rounded-lg bg-zinc-950 ${
                  visual.type === 'story' ? 'aspect-[9/16]' : 'aspect-[3/4]'
                }`}
              >
                <MediaImage
                  brandId={brand.id}
                  mediaSource={visual.mediaSource}
                  mediaId={visual.mediaId}
                  mediaUrl={visual.mediaUrl}
                  alt={visual.caption || brand.name}
                  className="h-full w-full object-cover"
                />
              </div>
            )}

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

          {/* Caption (editable for both admin and stakeholders) */}
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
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
              rows={4}
              maxLength={LIMITS.CAPTION_MAX}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write caption…"
              className="w-full resize-none rounded-lg border border-zinc-800 bg-[#0D0D11] px-3 py-2.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
            />
            {!isOwner && (
              <div className="flex items-center justify-between gap-3">
                {visual.hashtags ? (
                  <p className="min-w-0 truncate text-xs text-zinc-400">{visual.hashtags}</p>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={!captionDirty || savingCaption}
                  onClick={handleSaveCaptionOnly}
                  className="shrink-0 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                >
                  {savingCaption ? 'Saving…' : 'Save caption'}
                </button>
              </div>
            )}
          </div>

          {/* Scheduled Date & Time directly below the caption */}
          <div className="mt-4 border-t border-zinc-800/70 pt-3.5">
            {isOwner ? (
              <div className="space-y-2">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label htmlFor="detail-date" className="text-[11px] font-medium text-zinc-400">
                        Scheduled Date <span className="font-normal text-zinc-600">(optional)</span>
                      </label>
                      {postingDate && (
                        <button
                          type="button"
                          onClick={() => setPostingDate('')}
                          className="text-[10px] text-zinc-500 hover:text-zinc-200"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      id="detail-date"
                      type="date"
                      value={postingDate}
                      onChange={(e) => setPostingDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-800 bg-[#0D0D11] px-3 font-mono-tabular text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label htmlFor="detail-time" className="text-[11px] font-medium text-zinc-400">
                        Scheduled Time <span className="font-normal text-zinc-600">(optional)</span>
                      </label>
                      {postingTime && (
                        <button
                          type="button"
                          onClick={() => setPostingTime('')}
                          className="text-[10px] text-zinc-500 hover:text-zinc-200"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      id="detail-time"
                      type="time"
                      value={postingTime}
                      onChange={(e) => setPostingTime(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-800 bg-[#0D0D11] px-3 font-mono-tabular text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                    />
                  </div>
                </div>
                {!postingDate && !postingTime && (
                  <p className="text-[11px] text-zinc-500">Unscheduled — no publish date or time set.</p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                <span className="font-mono-tabular">
                  {visual.postingDate || visual.postingTime
                    ? `Scheduled ${formatScheduleLabel(visual.postingDate, visual.postingTime, 'full')}`
                    : 'Unscheduled'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right column: Header -> Approval -> Comments -> Admin Metadata -> Footer */}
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
                <span className="capitalize">
                  {isCarousel ? `Carousel · ${slides.length} slides` : visual.type}
                </span>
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
          {/* Approval Controls */}
          <div className="rounded-lg border border-zinc-800/80 bg-[#0D0D11] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-300">Approval Status</span>
              {visual.reviewedBy && (
                <span className="text-[11px] text-zinc-500">
                  Last by {visual.reviewedBy}
                </span>
              )}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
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
              {isOwner ? (
                <button
                  type="button"
                  disabled={approving !== null}
                  onClick={() => handleStatusAction('pending')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    visual.status === 'pending'
                      ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40'
                      : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {approving === 'pending' ? 'Saving…' : 'Pending'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={approving !== null}
                  onClick={() => handleStatusAction('pending')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    visual.status === 'approved'
                      ? 'border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                      : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                  }`}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {approving === 'pending' ? 'Saving…' : 'Unapprove'}
                </button>
              )}
            </div>
          </div>

          {/* Comments Section (replaces Review Note) */}
          <div className="space-y-3 rounded-lg border border-zinc-800/80 bg-[#0D0D11] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <MessageSquare className="h-3.5 w-3.5 text-zinc-500" />
                Comments
              </span>
              <span className="font-mono-tabular text-[11px] text-zinc-500">
                {comments.length + (visual.reviewNote ? 1 : 0)}
              </span>
            </div>

            <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
              {commentsLoading ? (
                <div className="flex items-center gap-2 py-3 text-xs text-zinc-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading comments…
                </div>
              ) : (
                <>
                  {visual.reviewNote && (
                    <div className="rounded-lg border border-zinc-800/70 bg-[#09090B] px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-zinc-300">
                          {visual.reviewedBy || 'Reviewer'}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-zinc-300">
                        {visual.reviewNote}
                      </p>
                    </div>
                  )}

                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="group/comment rounded-lg border border-zinc-800/70 bg-[#09090B] px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-[11px] font-medium text-zinc-200">
                            {comment.author}
                          </span>
                          {comment.isAdmin && (
                            <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                              Admin
                            </span>
                          )}
                          <span className="shrink-0 font-mono-tabular text-[10px] text-zinc-500">
                            {formatCommentTime(comment)}
                          </span>
                        </div>
                        {isOwner && (
                          <button
                            type="button"
                            disabled={deletingCommentId === comment.id}
                            onClick={() => handleRemoveComment(comment.id)}
                            aria-label="Delete comment"
                            className="shrink-0 rounded p-1 text-zinc-600 opacity-0 transition-opacity hover:bg-zinc-800 hover:text-rose-400 group-hover/comment:opacity-100 focus-visible:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-zinc-300">
                        {comment.text}
                      </p>
                    </div>
                  ))}

                  {!visual.reviewNote && comments.length === 0 && (
                    <p className="py-2 text-xs text-zinc-500">No comments yet.</p>
                  )}
                </>
              )}
            </div>

            <form onSubmit={handlePostComment} className="space-y-2 border-t border-zinc-800/70 pt-3">
              {!isOwner && (
                <input
                  type="text"
                  maxLength={LIMITS.REVIEWED_BY_MAX}
                  value={commentAuthor}
                  onChange={(e) => setCommentAuthor(e.target.value)}
                  placeholder="Your name (optional)"
                  aria-label="Your name"
                  className="h-8 w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                />
              )}
              <div className="flex items-end gap-2">
                <textarea
                  rows={2}
                  maxLength={LIMITS.COMMENT_TEXT_MAX}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handlePostComment();
                    }
                  }}
                  placeholder="Add a comment…"
                  aria-label="Add a comment"
                  className="min-w-0 flex-1 resize-none rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim() || postingComment}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-3 text-xs font-medium text-zinc-950 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                >
                  {postingComment ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Post
                </button>
              </div>
            </form>
          </div>

          {/* Admin-only Format & Hashtags */}
          {isOwner && (
            <div className="space-y-4">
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
            <span className="text-[11px] text-zinc-500">Edit caption, approve, or comment</span>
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
  onSaveCaption,
  onUpdateApproval,
  onDelete,
  onOpenStoryViewer,
  onCommentsPresenceChange,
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
            onSaveCaption={onSaveCaption}
            onUpdateApproval={onUpdateApproval}
            onDelete={onDelete}
            onOpenStoryViewer={onOpenStoryViewer}
            onCommentsPresenceChange={onCommentsPresenceChange}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
