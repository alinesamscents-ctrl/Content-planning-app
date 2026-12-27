'use client';

import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  Upload,
  Link2,
  Image as ImageIcon,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Plus,
} from 'lucide-react';
import {
  addDaysIso,
  ApprovalStatus,
  AspectRatioType,
  BrandDoc,
  getTodayIso,
  LIMITS,
  VisualDoc,
  VisualType,
} from '@/lib/types';
import {
  compressImageForFirestore,
  formatBytes,
  type CompressedImageResult,
} from '@/lib/imageUtils';
import { createVisual } from '@/lib/firestoreService';

interface UploadVisualModalProps {
  open: boolean;
  brand: BrandDoc | null;
  userId: string;
  defaultType?: VisualType;
  defaultDate?: string;
  onClose: () => void;
  onUploaded: (created: VisualDoc[]) => void;
  onToast: (message: string, tone?: 'success' | 'error' | 'neutral') => void;
}

interface QueuedFile {
  id: string;
  file: File;
  compressed: CompressedImageResult | null;
  error?: string;
  caption: string;
  postingDate: string;
  postingTime: string;
}

function UploadVisualBody({
  brand,
  userId,
  defaultType = 'post',
  defaultDate,
  onClose,
  onUploaded,
  onToast,
}: {
  brand: BrandDoc;
  userId: string;
  defaultType?: VisualType;
  defaultDate?: string;
  onClose: () => void;
  onUploaded: (created: VisualDoc[]) => void;
  onToast: (message: string, tone?: 'success' | 'error' | 'neutral') => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sourceMode, setSourceMode] = useState<'file' | 'url'>('file');
  const [type, setType] = useState<VisualType>(defaultType);
  const [isCarousel, setIsCarousel] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioType>(
    defaultType === 'story' ? '9:16' : '3:4'
  );
  const [status, setStatus] = useState<ApprovalStatus>('pending');
  const [hashtags, setHashtags] = useState('');
  const [postingDate, setPostingDate] = useState(defaultDate || getTodayIso());
  const [postingTime, setPostingTime] = useState('12:00');
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [carouselUrls, setCarouselUrls] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleModeChange = (mode: 'post' | 'carousel' | 'story') => {
    setError(null);
    if (mode === 'story') {
      setType('story');
      setIsCarousel(false);
      setAspectRatio('9:16');
    } else if (mode === 'carousel') {
      setType('post');
      setIsCarousel(true);
      setAspectRatio((prev) => (prev === '9:16' ? '3:4' : prev));
    } else {
      setType('post');
      setIsCarousel(false);
      setAspectRatio((prev) => (prev === '9:16' ? '3:4' : prev));
    }
    setPreviewIndex(0);
  };

  const processFiles = async (fileList: FileList | File[]) => {
    const isPostUpload = type === 'post';
    const maxItems = isPostUpload ? LIMITS.CAROUSEL_MAX_SLIDES : 8;
    const remaining = Math.max(0, maxItems - queue.length);
    if (remaining === 0) {
      setError(`Maximum of ${maxItems} images reached.`);
      return;
    }
    const files = Array.from(fileList).slice(0, remaining);
    if (files.length === 0) return;

    const willBecomeCarousel = isPostUpload && queue.length + files.length >= 2;
    if (willBecomeCarousel && !isCarousel) {
      setIsCarousel(true);
    }

    setCompressing(true);
    setError(null);

    const added: QueuedFile[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const itemDate =
        !isPostUpload && postingDate ? addDaysIso(postingDate, queue.length + i) : postingDate;
      try {
        const compressed = await compressImageForFirestore(file, type);
        added.push({
          id: `${Date.now()}_${i}_${file.name}`,
          file,
          compressed,
          caption,
          postingDate: itemDate,
          postingTime,
        });
      } catch (err) {
        added.push({
          id: `${Date.now()}_${i}_${file.name}`,
          file,
          compressed: null,
          error: err instanceof Error ? err.message : 'Compression failed.',
          caption: '',
          postingDate: itemDate,
          postingTime,
        });
      }
    }

    setQueue((prev) => [...prev, ...added]);
    setCompressing(false);
  };

  const removeQueueItem = (id: string) => {
    const next = queue.filter((item) => item.id !== id);
    setQueue(next);
    setPreviewIndex((idx) => Math.max(0, Math.min(next.length - 1, idx)));
  };

  const moveQueueItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= queue.length) return;
    const next = [...queue];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setQueue(next);
    setPreviewIndex((curr) => {
      if (curr === index) return target;
      if (curr === target) return index;
      return curr;
    });
  };

  const addCarouselUrl = (rawInput?: string) => {
    const raw = (rawInput ?? imageUrl).trim();
    if (!raw) return;
    const candidates = raw
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const valid = candidates.filter((u) => u.startsWith('https://'));
    if (valid.length === 0) {
      setError('Please enter valid HTTPS image URLs.');
      return;
    }
    const remaining = LIMITS.CAROUSEL_MAX_SLIDES - carouselUrls.length;
    if (remaining <= 0) {
      setError(`A carousel can have up to ${LIMITS.CAROUSEL_MAX_SLIDES} slides.`);
      return;
    }
    const toAdd = valid.slice(0, remaining);
    setError(null);
    const nextIndex = carouselUrls.length;
    setCarouselUrls([...carouselUrls, ...toAdd]);
    setPreviewIndex(nextIndex);
    setImageUrl('');
  };

  const removeCarouselUrl = (idx: number) => {
    const next = carouselUrls.filter((_, i) => i !== idx);
    setCarouselUrls(next);
    setPreviewIndex((curr) => Math.max(0, Math.min(next.length - 1, curr)));
  };

  const moveCarouselUrl = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= carouselUrls.length) return;
    const next = [...carouselUrls];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setCarouselUrls(next);
    setPreviewIndex((curr) => {
      if (curr === index) return target;
      if (curr === target) return index;
      return curr;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (sourceMode === 'url') {
      if (isCarousel) {
        const pendingUrl = imageUrl.trim();
        const finalUrls =
          pendingUrl && pendingUrl.startsWith('https://') && carouselUrls.length < LIMITS.CAROUSEL_MAX_SLIDES
            ? [...carouselUrls, pendingUrl]
            : carouselUrls;
        if (finalUrls.length < 2) {
          setError('Add at least 2 HTTPS image URLs for a carousel post (or switch to Post).');
          return;
        }
        setUploading(true);
        try {
          const created = await createVisual({
            brandId: brand.id,
            ownerId: userId,
            type: 'post',
            title: '',
            caption: caption.trim(),
            hashtags: hashtags.trim(),
            postingDate,
            postingTime,
            aspectRatio,
            status,
            mediaSource: 'url',
            mediaUrls: finalUrls,
          });
          onUploaded([created]);
          onToast(`Saved carousel (${finalUrls.length} slides) to ${brand.name}.`, 'success');
          onClose();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to save carousel.');
        } finally {
          setUploading(false);
        }
        return;
      }

      const trimmedUrl = imageUrl.trim();
      if (!trimmedUrl.startsWith('https://')) {
        setError('Please enter a valid HTTPS image URL.');
        return;
      }
      setUploading(true);
      try {
        const created = await createVisual({
          brandId: brand.id,
          ownerId: userId,
          type,
          title: '',
          caption: caption.trim(),
          hashtags: hashtags.trim(),
          postingDate,
          postingTime,
          aspectRatio,
          status,
          mediaSource: 'url',
          mediaUrl: trimmedUrl,
        });
        onUploaded([created]);
        onToast(`Saved ${type} to ${brand.name}.`, 'success');
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save visual.');
      } finally {
        setUploading(false);
      }
      return;
    }

    const ready = queue.filter((q) => q.compressed !== null);
    if (ready.length === 0) {
      setError('Please select at least one image to upload.');
      return;
    }

    if (type === 'post' && (isCarousel || ready.length > 1)) {
      if (isCarousel && ready.length < 2) {
        setError('Add at least 2 images for a carousel post (or switch to Post for a single image).');
        return;
      }
      setUploading(true);
      try {
        const created = await createVisual({
          brandId: brand.id,
          ownerId: userId,
          type: 'post',
          title: '',
          caption: caption.trim(),
          hashtags: hashtags.trim(),
          postingDate,
          postingTime,
          aspectRatio,
          status,
          mediaSource: 'firestore',
          compressedImages: ready.map((item) => item.compressed!),
        });
        onUploaded([created]);
        onToast(`Uploaded carousel (${ready.length} slides) as 1 post.`, 'success');
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Carousel upload failed.');
      } finally {
        setUploading(false);
      }
      return;
    }

    setUploading(true);
    const createdList: VisualDoc[] = [];
    try {
      for (let i = 0; i < ready.length; i++) {
        const item = ready[i];
        const useSingleFields = ready.length === 1;
        const created = await createVisual({
          brandId: brand.id,
          ownerId: userId,
          type,
          title: '',
          caption: (useSingleFields ? caption : item.caption || caption).trim(),
          hashtags: hashtags.trim(),
          postingDate: useSingleFields ? postingDate : item.postingDate,
          postingTime: useSingleFields ? postingTime : item.postingTime,
          aspectRatio,
          status,
          mediaSource: 'firestore',
          compressedImage: item.compressed!,
          orderIndex: (Date.now() % 90000) + i,
        });
        createdList.push(created);
      }
      onUploaded(createdList);
      onToast(
        createdList.length === 1
          ? `Uploaded 1 ${type} to Firebase.`
          : `Uploaded ${createdList.length} ${type === 'story' ? 'stories' : 'posts'} to Firebase.`,
        'success'
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const previewItems: string[] =
    sourceMode === 'url'
      ? isCarousel
        ? carouselUrls
        : imageUrl.trim().startsWith('https://')
          ? [imageUrl.trim()]
          : []
      : queue.map((q) => q.compressed?.dataUrl).filter((v): v is string => Boolean(v));

  const safePreviewIndex = Math.max(0, Math.min(previewItems.length - 1, previewIndex));
  const previewSrc = previewItems[safePreviewIndex] ?? null;

  const previewAspectClass =
    aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[380px] mx-auto'
      : aspectRatio === '1:1'
        ? 'aspect-square'
        : aspectRatio === '4:5'
          ? 'aspect-[4/5]'
          : 'aspect-[3/4]';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, y: 8 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#121216] shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 border-b border-zinc-800/80 px-6 py-4">
        <div className="min-w-0">
          <h2 id="upload-modal-title" className="font-display text-base font-semibold text-zinc-100">
            Upload Visual
          </h2>
          <p className="mt-0.5 truncate text-xs text-zinc-500">
            {brand.name} · @{brand.handle}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
          aria-label="Close upload modal"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12"
      >
        <div className="flex flex-col gap-4 border-b border-zinc-800/80 bg-[#0D0D11] p-6 md:col-span-5 md:border-b-0 md:border-r">
          <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => handleModeChange('post')}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                type === 'post' && !isCarousel
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Post
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('carousel')}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                isCarousel
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Carousel
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('story')}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                type === 'story'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Story (9:16)
            </button>
          </div>

          <div className="flex items-center gap-4 border-b border-zinc-800/80 pb-2 text-xs">
            <button
              type="button"
              onClick={() => setSourceMode('file')}
              className={`inline-flex items-center gap-1.5 pb-1 font-medium transition-colors whitespace-nowrap ${
                sourceMode === 'file'
                  ? 'border-b border-zinc-100 text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload file
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('url')}
              className={`inline-flex items-center gap-1.5 pb-1 font-medium transition-colors whitespace-nowrap ${
                sourceMode === 'url'
                  ? 'border-b border-zinc-100 text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Image URL
            </button>
          </div>

          {sourceMode === 'file' ? (
            <>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  processFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed transition-colors ${
                  dragging
                    ? 'border-zinc-300 bg-zinc-800/50'
                    : 'border-zinc-700/80 bg-zinc-900/40 hover:border-zinc-500 hover:bg-zinc-900/70'
                } ${previewSrc ? 'p-3' : 'min-h-[260px] p-6'}`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) => {
                    if (e.target.files) processFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />

                {previewSrc ? (
                  <div className={`relative w-full overflow-hidden rounded-md bg-zinc-950 ${previewAspectClass}`}>
                    <img
                      src={previewSrc}
                      alt="Upload preview"
                      className="h-full w-full object-cover"
                    />
                    {isCarousel && previewItems.length > 1 && (
                      <>
                        <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-black/70 px-2 py-0.5 font-mono-tabular text-[11px] font-medium text-zinc-100">
                          {safePreviewIndex + 1}/{previewItems.length}
                        </span>
                        {safePreviewIndex > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewIndex(safePreviewIndex - 1);
                            }}
                            aria-label="Previous slide preview"
                            className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-zinc-100 hover:bg-black/90"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                        )}
                        {safePreviewIndex < previewItems.length - 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewIndex(safePreviewIndex + 1);
                            }}
                            aria-label="Next slide preview"
                            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-zinc-100 hover:bg-black/90"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400">
                      {compressing ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <ImageIcon className="h-5 w-5" />
                      )}
                    </div>
                    <p className="text-sm font-medium text-zinc-200">
                      {isCarousel ? 'Drop 2–10 carousel slides' : 'Drop images or click to browse'}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      JPEG, PNG, or WebP · Auto-optimized for Firebase
                    </p>
                  </div>
                )}
              </div>

              {queue.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>
                      {isCarousel
                        ? `${queue.length}/${LIMITS.CAROUSEL_MAX_SLIDES} slides ordered`
                        : `${queue.length} file${queue.length > 1 ? 's' : ''} queued`}
                    </span>
                    {queue.length < (isCarousel ? LIMITS.CAROUSEL_MAX_SLIDES : 8) && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="font-medium text-zinc-200 hover:underline"
                      >
                        + Add more
                      </button>
                    )}
                  </div>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {queue.map((item, idx) => (
                      <div
                        key={item.id}
                        onClick={() => setPreviewIndex(idx)}
                        className={`flex cursor-pointer items-center gap-2 rounded-md border p-2 transition-colors ${
                          isCarousel && idx === safePreviewIndex
                            ? 'border-zinc-500 bg-zinc-800/70'
                            : 'border-zinc-800/80 bg-zinc-900/60 hover:border-zinc-700'
                        }`}
                      >
                        {item.compressed ? (
                          <img
                            src={item.compressed.dataUrl}
                            alt="Queued visual"
                            className="h-9 w-9 shrink-0 rounded object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-rose-950/60 text-rose-400">
                            <X className="h-3.5 w-3.5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          {isCarousel && (
                            <p className="text-[10px] font-medium text-zinc-300">
                              Slide {idx + 1}
                              {idx === 0 ? ' · Cover' : ''}
                            </p>
                          )}
                          <p className="truncate font-mono-tabular text-[11px] text-zinc-400">
                            {item.compressed
                              ? `${item.compressed.width}×${item.compressed.height} · ${formatBytes(item.compressed.byteEstimate)}`
                              : item.error}
                          </p>
                        </div>
                        {isCarousel && queue.length > 1 && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveQueueItem(idx, -1);
                              }}
                              className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
                              aria-label="Move slide earlier"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === queue.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveQueueItem(idx, 1);
                              }}
                              className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
                              aria-label="Move slide later"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeQueueItem(item.id);
                          }}
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                          aria-label="Remove queued image"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="visual-url" className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {isCarousel ? `Add Slide Image URL (${carouselUrls.length}/${LIMITS.CAROUSEL_MAX_SLIDES})` : 'HTTPS Image URL'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="visual-url"
                    type="url"
                    maxLength={LIMITS.MEDIA_URL_MAX}
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (isCarousel && e.key === 'Enter') {
                        e.preventDefault();
                        addCarouselUrl();
                      }
                    }}
                    onPaste={(e) => {
                      if (!isCarousel) return;
                      const pasted = e.clipboardData.getData('text');
                      if (pasted && /[\s,]/.test(pasted.trim()) && pasted.includes('https://')) {
                        e.preventDefault();
                        addCarouselUrl(pasted);
                      }
                    }}
                    placeholder="https://example.com/campaign.jpg"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
                  />
                  {isCarousel && (
                    <button
                      type="button"
                      onClick={() => addCarouselUrl()}
                      className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  )}
                </div>
              </div>
              {previewSrc && (
                <div className={`relative w-full overflow-hidden rounded-md bg-zinc-950 ${previewAspectClass}`}>
                  <img
                    src={previewSrc}
                    alt="URL preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  {isCarousel && carouselUrls.length > 1 && (
                    <>
                      <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-black/70 px-2 py-0.5 font-mono-tabular text-[11px] font-medium text-zinc-100">
                        {safePreviewIndex + 1}/{carouselUrls.length}
                      </span>
                      {safePreviewIndex > 0 && (
                        <button
                          type="button"
                          onClick={() => setPreviewIndex(safePreviewIndex - 1)}
                          aria-label="Previous slide preview"
                          className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-zinc-100 hover:bg-black/90"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                      )}
                      {safePreviewIndex < carouselUrls.length - 1 && (
                        <button
                          type="button"
                          onClick={() => setPreviewIndex(safePreviewIndex + 1)}
                          aria-label="Next slide preview"
                          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-zinc-100 hover:bg-black/90"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
              {isCarousel && carouselUrls.length > 0 && (
                <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {carouselUrls.map((url, idx) => (
                    <div
                      key={`${url}_${idx}`}
                      onClick={() => setPreviewIndex(idx)}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border p-2 transition-colors ${
                        idx === safePreviewIndex
                          ? 'border-zinc-500 bg-zinc-800/70'
                          : 'border-zinc-800/80 bg-zinc-900/60 hover:border-zinc-700'
                      }`}
                    >
                      <img
                        src={url}
                        alt={`Slide ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-8 w-8 shrink-0 rounded object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-medium text-zinc-300">
                          Slide {idx + 1}
                          {idx === 0 ? ' · Cover' : ''}
                        </p>
                        <p className="truncate font-mono-tabular text-[10px] text-zinc-500">{url}</p>
                      </div>
                      {carouselUrls.length > 1 && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveCarouselUrl(idx, -1);
                            }}
                            className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
                            aria-label="Move slide earlier"
                          >
                            <ArrowLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === carouselUrls.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveCarouselUrl(idx, 1);
                            }}
                            className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
                            aria-label="Move slide later"
                          >
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCarouselUrl(idx);
                        }}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                        aria-label="Remove slide URL"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {type === 'post' && (
            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="text-zinc-500">Frame ratio</span>
              <div className="flex items-center gap-1 rounded-md bg-zinc-900 p-0.5">
                {(['3:4', '1:1'] as AspectRatioType[]).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`rounded px-2.5 py-1 font-mono-tabular text-[11px] font-medium transition-colors ${
                      aspectRatio === ratio
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4 p-6 md:col-span-7">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-300">
                Publish Schedule <span className="font-normal text-zinc-500">(optional)</span>
              </span>
              {postingDate || postingTime ? (
                <button
                  type="button"
                  onClick={() => {
                    setPostingDate('');
                    setPostingTime('');
                    setQueue((prev) =>
                      prev.map((item) => ({ ...item, postingDate: '', postingTime: '' }))
                    );
                  }}
                  className="text-[11px] font-medium text-zinc-400 transition-colors hover:text-zinc-100 whitespace-nowrap"
                >
                  Clear date &amp; time
                </button>
              ) : (
                <span className="text-[11px] text-zinc-500">Unscheduled</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 flex items-center justify-between gap-1">
                  <label htmlFor="visual-date" className="text-[11px] text-zinc-400">
                    {queue.length > 1 ? 'Start Date' : 'Date'}
                  </label>
                  {postingDate && (
                    <button
                      type="button"
                      onClick={() => {
                        setPostingDate('');
                        setQueue((prev) => prev.map((item) => ({ ...item, postingDate: '' })));
                      }}
                      className="text-[10px] text-zinc-500 hover:text-zinc-200"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  id="visual-date"
                  type="date"
                  value={postingDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setPostingDate(nextDate);
                    setQueue((prev) =>
                      prev.map((item, idx) => ({
                        ...item,
                        postingDate: nextDate ? addDaysIso(nextDate, idx) : '',
                      }))
                    );
                  }}
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 font-mono-tabular text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-1">
                  <label htmlFor="visual-time" className="text-[11px] text-zinc-400">
                    Time
                  </label>
                  {postingTime && (
                    <button
                      type="button"
                      onClick={() => {
                        setPostingTime('');
                        setQueue((prev) => prev.map((item) => ({ ...item, postingTime: '' })));
                      }}
                      className="text-[10px] text-zinc-500 hover:text-zinc-200"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  id="visual-time"
                  type="time"
                  value={postingTime}
                  onChange={(e) => {
                    const nextTime = e.target.value;
                    setPostingTime(nextTime);
                    setQueue((prev) => prev.map((item) => ({ ...item, postingTime: nextTime })));
                  }}
                  className="h-10 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 font-mono-tabular text-xs text-zinc-100 focus:border-zinc-500 focus:outline-none"
                />
              </div>
            </div>
            {!postingDate && (
              <p className="text-[11px] text-zinc-500">
                No publish date set — this {type} will appear at the top of the grid and skip the calendar.
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="visual-caption" className="text-xs font-medium text-zinc-300">
                {type === 'story' ? 'Story Copy / Notes' : 'Caption'}
              </label>
              <span className="font-mono-tabular text-[11px] text-zinc-500">
                {caption.length}/{LIMITS.CAPTION_MAX}
              </span>
            </div>
            <textarea
              id="visual-caption"
              rows={5}
              maxLength={LIMITS.CAPTION_MAX}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={
                type === 'story'
                  ? 'Add overlay text, link sticker callout, or stakeholder notes…'
                  : 'Write the Instagram caption stakeholders will review…'
              }
              className="w-full resize-none rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 py-2.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="visual-hashtags" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Hashtags <span className="text-zinc-600">(optional)</span>
            </label>
            <input
              id="visual-hashtags"
              type="text"
              maxLength={LIMITS.HASHTAGS_MAX}
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="#Campaign #LaunchDay #BrandStudio"
              className="h-10 w-full rounded-lg border border-zinc-800 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-zinc-300">
              Initial Approval Status
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'pending', label: 'Pending Review' },
                  { id: 'draft', label: 'Draft' },
                  { id: 'approved', label: 'Approved' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatus(opt.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    status === opt.id
                      ? opt.id === 'approved'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : opt.id === 'pending'
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                          : 'border-zinc-500 bg-zinc-800 text-zinc-100'
                      : 'border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300" role="alert">
              {error}
            </p>
          )}

          <div className="mt-auto flex items-center justify-end gap-2.5 border-t border-zinc-800/80 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-100 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || compressing}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition-colors hover:bg-white disabled:opacity-60 whitespace-nowrap"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving to Firebase…
                </>
              ) : isCarousel ? (
                `Save carousel${previewItems.length > 0 ? ` (${previewItems.length})` : ''}`
              ) : sourceMode === 'file' && queue.length > 1 ? (
                `Upload ${queue.filter((q) => q.compressed).length} visuals`
              ) : (
                `Save ${type}`
              )}
            </button>
          </div>
        </div>
      </form>
    </motion.div>
  );
}

export function UploadVisualModal({
  open,
  brand,
  userId,
  defaultType = 'post',
  defaultDate,
  onClose,
  onUploaded,
  onToast,
}: UploadVisualModalProps) {
  return (
    <AnimatePresence>
      {open && brand && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          <UploadVisualBody
            key={`${brand.id}_${defaultType}_${defaultDate ?? 'today'}`}
            brand={brand}
            userId={userId}
            defaultType={defaultType}
            defaultDate={defaultDate}
            onClose={onClose}
            onUploaded={onUploaded}
            onToast={onToast}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
