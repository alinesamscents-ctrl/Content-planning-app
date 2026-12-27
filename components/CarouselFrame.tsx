'use client';

import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MediaImage } from './MediaImage';
import type { VisualSlide } from '@/lib/types';

interface CarouselFrameProps {
  brandId: string;
  slides: VisualSlide[];
  alt: string;
  activeIndex?: number;
  onIndexChange?: (index: number) => void;
  onSlideClick?: () => void;
  showThumbnails?: boolean;
  className?: string;
}

export function CarouselFrame({
  brandId,
  slides,
  alt,
  activeIndex: controlledIndex,
  onIndexChange,
  onSlideClick,
  showThumbnails = false,
  className = 'h-full w-full',
}: CarouselFrameProps) {
  const [internalIndex, setInternalIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    locked: 'horizontal' | 'vertical' | null;
    didDrag: boolean;
  } | null>(null);

  const count = slides.length;
  const rawIndex = controlledIndex ?? internalIndex;
  const index = Math.max(0, Math.min(count - 1, rawIndex));

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(count - 1, next));
    if (controlledIndex === undefined) {
      setInternalIndex(clamped);
    }
    onIndexChange?.(clamped);
  };

  if (count === 0) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if ((e.target as HTMLElement).closest('button')) return;
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      locked: null,
      didDrag: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        g.locked = 'horizontal';
        g.didDrag = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore pointer capture issues in synthetic events
        }
      } else {
        g.locked = 'vertical';
        return;
      }
    }

    if (g.locked !== 'horizontal') return;

    const atStart = index === 0 && dx > 0;
    const atEnd = index === count - 1 && dx < 0;
    setDragOffset(atStart || atEnd ? dx * 0.28 : dx);
  };

  const finishGesture = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const elapsed = Math.max(1, performance.now() - g.startTime);
    const width = viewportRef.current?.clientWidth || 320;
    const didHorizontal = g.locked === 'horizontal' && !cancelled;

    if (didHorizontal) {
      const distanceThreshold = width * 0.18;
      const isQuickFlick = elapsed < 260 && Math.abs(dx) > 36;
      if ((dx < -distanceThreshold || (isQuickFlick && dx < 0)) && index < count - 1) {
        goTo(index + 1);
      } else if ((dx > distanceThreshold || (isQuickFlick && dx > 0)) && index > 0) {
        goTo(index - 1);
      }
    }

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    setIsDragging(false);
    setDragOffset(0);

    // Keep didDrag briefly so the subsequent click event doesn't open the detail modal after swiping
    if (g.didDrag) {
      setTimeout(() => {
        if (gestureRef.current === g) gestureRef.current = null;
      }, 0);
    } else {
      gestureRef.current = null;
    }
  };

  const handleClick = () => {
    if (gestureRef.current?.didDrag) {
      gestureRef.current = null;
      return;
    }
    onSlideClick?.();
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div
        ref={viewportRef}
        className={`group/carousel relative touch-pan-y select-none overflow-hidden bg-zinc-950 ${
          count > 1 ? 'cursor-grab active:cursor-grabbing' : ''
        } ${className}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishGesture(e, false)}
        onPointerCancel={(e) => finishGesture(e, true)}
        onClick={handleClick}
      >
        <div
          className={`flex h-full w-full will-change-transform ${
            isDragging ? 'transition-none' : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{
            transform: `translate3d(calc(-${index * 100}% + ${dragOffset}px), 0, 0)`,
          }}
        >
          {slides.map((slide, idx) => (
            <div
              key={`${slide.mediaSource}_${slide.mediaId || slide.mediaUrl}_${idx}`}
              className="h-full w-full min-w-full shrink-0"
            >
              <MediaImage
                brandId={brandId}
                mediaSource={slide.mediaSource}
                mediaId={slide.mediaId}
                mediaUrl={slide.mediaUrl}
                alt={idx === 0 ? alt : `${alt} (slide ${idx + 1})`}
                draggable={false}
                className="pointer-events-none h-full w-full select-none object-cover"
              />
            </div>
          ))}
        </div>

        {count > 1 && (
          <>
            <span className="pointer-events-none absolute right-2.5 top-2.5 z-10 rounded-full bg-black/65 px-2 py-0.5 font-mono-tabular text-[11px] font-medium text-zinc-100 backdrop-blur-md">
              {index + 1}/{count}
            </span>

            {index > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goTo(index - 1);
                }}
                aria-label="Previous slide"
                className="absolute left-2.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-zinc-900 shadow-md backdrop-blur-sm transition-all hover:bg-white sm:opacity-0 sm:group-hover/carousel:opacity-100 focus-visible:opacity-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}

            {index < count - 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goTo(index + 1);
                }}
                aria-label="Next slide"
                className="absolute right-2.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-zinc-900 shadow-md backdrop-blur-sm transition-all hover:bg-white sm:opacity-0 sm:group-hover/carousel:opacity-100 focus-visible:opacity-100"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex items-center justify-center">
              <div className="flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1.5 backdrop-blur-sm">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goTo(idx);
                    }}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`pointer-events-auto h-1.5 w-1.5 rounded-full transition-all duration-200 ${
                      idx === index
                        ? 'scale-125 bg-white'
                        : 'bg-white/45 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {showThumbnails && count > 1 && (
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          {slides.map((slide, idx) => (
            <button
              key={`${slide.mediaId || slide.mediaUrl}_${idx}`}
              type="button"
              onClick={() => goTo(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`relative h-14 w-11 shrink-0 overflow-hidden rounded-md border transition-all ${
                idx === index
                  ? 'border-zinc-100 ring-1 ring-zinc-100/60 opacity-100'
                  : 'border-zinc-800 opacity-55 hover:opacity-90'
              }`}
            >
              <MediaImage
                brandId={brandId}
                mediaSource={slide.mediaSource}
                mediaId={slide.mediaId}
                mediaUrl={slide.mediaUrl}
                alt={`Slide ${idx + 1}`}
                draggable={false}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
