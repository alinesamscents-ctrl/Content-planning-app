'use client';

import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { fetchMediaDataUrl, getCachedMediaDataUrl } from '@/lib/firestoreService';
import type { MediaSourceType } from '@/lib/types';

interface MediaImageProps {
  brandId: string;
  mediaSource: MediaSourceType;
  mediaId: string;
  mediaUrl: string;
  alt: string;
  className?: string;
  draggable?: boolean;
}

function ImageFallback({ alt }: { alt: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 p-4 text-center text-zinc-500">
      <ImageOff className="h-5 w-5 opacity-60" />
      <span className="line-clamp-2 text-[11px] font-medium">{alt || 'Visual unavailable'}</span>
    </div>
  );
}

function DirectImage({
  src,
  alt,
  className,
  draggable,
}: {
  src: string;
  alt: string;
  className: string;
  draggable?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) return <ImageFallback alt={alt} />;
  return (
    <img
      src={src}
      alt={alt}
      draggable={draggable}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function FirestoreImage({
  brandId,
  mediaId,
  alt,
  className,
  draggable,
}: {
  brandId: string;
  mediaId: string;
  alt: string;
  className: string;
  draggable?: boolean;
}) {
  const [state, setState] = useState<{ src: string | null; failed: boolean }>(() => {
    if (!mediaId) return { src: null, failed: true };
    const cached = getCachedMediaDataUrl(brandId, mediaId);
    return { src: cached ?? null, failed: false };
  });

  useEffect(() => {
    if (!mediaId || getCachedMediaDataUrl(brandId, mediaId)) return;
    let cancelled = false;
    fetchMediaDataUrl(brandId, mediaId)
      .then((url) => {
        if (cancelled) return;
        setState({ src: url, failed: !url });
      })
      .catch(() => {
        if (!cancelled) setState({ src: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [brandId, mediaId]);

  if (state.failed) return <ImageFallback alt={alt} />;
  if (!state.src) return <div className="h-full w-full animate-pulse bg-zinc-900" aria-label={alt} />;

  return (
    <img
      src={state.src}
      alt={alt}
      draggable={draggable}
      referrerPolicy="no-referrer"
      onError={() => setState({ src: null, failed: true })}
      className={className}
    />
  );
}

export function MediaImage({
  brandId,
  mediaSource,
  mediaId,
  mediaUrl,
  alt,
  className = 'h-full w-full object-cover',
  draggable,
}: MediaImageProps) {
  if (mediaSource !== 'firestore') {
    return (
      <DirectImage
        key={mediaUrl}
        src={mediaUrl}
        alt={alt}
        className={className}
        draggable={draggable}
      />
    );
  }
  return (
    <FirestoreImage
      key={`${brandId}_${mediaId}`}
      brandId={brandId}
      mediaId={mediaId}
      alt={alt}
      className={className}
      draggable={draggable}
    />
  );
}
