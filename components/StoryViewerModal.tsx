'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Pencil,
} from 'lucide-react';
import {
  ApprovalStatus,
  BrandDoc,
  formatDisplayDate,
  STATUS_LABELS,
  STATUS_TEXT_CLASSES,
  VisualDoc,
} from '@/lib/types';
import { MediaImage } from './MediaImage';

interface StoryViewerModalProps {
  stories: VisualDoc[];
  activeIndex: number | null;
  brand: BrandDoc | null;
  isOwner: boolean;
  onChangeIndex: (index: number | null) => void;
  onApprove: (visualId: string, status: ApprovalStatus) => Promise<void>;
  onOpenDetail: (visual: VisualDoc) => void;
}

export function StoryViewerModal({
  stories,
  activeIndex,
  brand,
  isOwner,
  onChangeIndex,
  onApprove,
  onOpenDetail,
}: StoryViewerModalProps) {
  const isOpen = activeIndex !== null && stories[activeIndex] !== undefined && brand !== null;
  const activeStory = activeIndex !== null ? stories[activeIndex] : null;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChangeIndex(null);
      if (e.key === 'ArrowRight' && activeIndex < stories.length - 1) {
        onChangeIndex(activeIndex + 1);
      }
      if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onChangeIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, activeIndex, stories.length, onChangeIndex]);

  return (
    <AnimatePresence>
      {isOpen && activeStory && brand && activeIndex !== null && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/92 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Instagram story preview"
        >
          {/* Close button */}
          <button
            type="button"
            onClick={() => onChangeIndex(null)}
            className="absolute right-5 top-5 z-20 rounded-full bg-zinc-900/80 p-2 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
            aria-label="Close story viewer"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Desktop Prev / Next */}
          {activeIndex > 0 && (
            <button
              type="button"
              onClick={() => onChangeIndex(activeIndex - 1)}
              className="absolute left-6 top-1/2 z-20 hidden -translate-y-1/2 rounded-full border border-zinc-800 bg-zinc-950/80 p-2.5 text-zinc-200 transition-colors hover:bg-zinc-900 md:inline-flex"
              aria-label="Previous story"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          {activeIndex < stories.length - 1 && (
            <button
              type="button"
              onClick={() => onChangeIndex(activeIndex + 1)}
              className="absolute right-6 top-1/2 z-20 hidden -translate-y-1/2 rounded-full border border-zinc-800 bg-zinc-950/80 p-2.5 text-zinc-200 transition-colors hover:bg-zinc-900 md:inline-flex"
              aria-label="Next story"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}

          <motion.div
            key={activeStory.id}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex aspect-[9/16] max-h-[86vh] w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
          >
            <MediaImage
              brandId={brand.id}
              mediaSource={activeStory.mediaSource}
              mediaId={activeStory.mediaId}
              mediaUrl={activeStory.mediaUrl}
              alt={activeStory.title || activeStory.caption || 'Story visual'}
              className="h-full w-full object-cover"
            />

            {/* Top Progress & Brand Overlay */}
            <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 via-black/35 to-transparent p-3.5 pb-10">
              <div className="mb-3 flex gap-1">
                {stories.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onChangeIndex(idx)}
                    aria-label={`Jump to story ${idx + 1}`}
                    className={`h-0.5 flex-1 rounded-full transition-colors ${
                      idx <= activeIndex ? 'bg-white' : 'bg-white/30'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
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
                    <p className="truncate text-xs font-semibold text-white">@{brand.handle}</p>
                    <p className="font-mono-tabular text-[11px] text-zinc-300">
                      {formatDisplayDate(activeStory.postingDate)} · {activeStory.postingTime}
                    </p>
                  </div>
                </div>
                <span className={`text-[11px] font-medium ${STATUS_TEXT_CLASSES[activeStory.status]}`}>
                  {STATUS_LABELS[activeStory.status]}
                </span>
              </div>
            </div>

            {/* Tap left / right navigation zones */}
            <button
              type="button"
              onClick={() => activeIndex > 0 && onChangeIndex(activeIndex - 1)}
              className="absolute bottom-36 left-0 top-20 w-1/3 cursor-pointer"
              aria-label="Previous story"
            />
            <button
              type="button"
              onClick={() =>
                activeIndex < stories.length - 1
                  ? onChangeIndex(activeIndex + 1)
                  : onChangeIndex(null)
              }
              className="absolute bottom-36 right-0 top-20 w-1/3 cursor-pointer"
              aria-label="Next story"
            />

            {/* Bottom Caption & Approval Dock */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent p-4 pt-12">
              {activeStory.title && (
                <p className="text-xs font-semibold text-white">{activeStory.title}</p>
              )}
              {activeStory.caption && (
                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-zinc-200">
                  {activeStory.caption}
                </p>
              )}

              {isOwner && (
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApprove(activeStory.id, 'approved')}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      activeStory.status === 'approved'
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'bg-white/15 text-white backdrop-blur-md hover:bg-emerald-500/80 hover:text-zinc-950'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {activeStory.status === 'approved' ? 'Approved' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onApprove(activeStory.id, 'changes_requested')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      activeStory.status === 'changes_requested'
                        ? 'bg-rose-500 text-white'
                        : 'bg-white/15 text-white backdrop-blur-md hover:bg-rose-500/80'
                    }`}
                  >
                    <AlertCircle className="h-3.5 w-3.5" />
                    Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeStory;
                      onChangeIndex(null);
                      onOpenDetail(target);
                    }}
                    className="inline-flex items-center justify-center rounded-lg bg-white/15 p-2 text-white backdrop-blur-md transition-colors hover:bg-white/25"
                    aria-label="Edit story details"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
