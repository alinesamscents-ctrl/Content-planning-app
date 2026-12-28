'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, CheckCircle2, Clock, AlertCircle, Layers } from 'lucide-react';
import { BrandDoc, getVisualSlides, VisualDoc } from '@/lib/types';
import { MediaImage } from './MediaImage';

interface CalendarViewProps {
  brand: BrandDoc;
  visuals: VisualDoc[];
  isOwner: boolean;
  onSelectVisual: (visual: VisualDoc) => void;
  onQuickAddDate: (isoDate: string) => void;
  hasComment?: (visual: VisualDoc) => boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({
  brand,
  visuals,
  isOwner,
  onSelectVisual,
  onQuickAddDate,
  hasComment,
}: CalendarViewProps) {
  const initialDate = useMemo(() => {
    if (visuals.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(visuals[0].postingDate)) {
      const [y, m] = visuals[0].postingDate.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [visuals]);

  const [cursor, setCursor] = useState(initialDate);

  const monthLabel = useMemo(() => {
    const dt = new Date(Date.UTC(cursor.year, cursor.month, 1));
    return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }, [cursor]);

  const { groupedByDate, unscheduledCount } = useMemo(() => {
    const map = new Map<string, VisualDoc[]>();
    let unscheduled = 0;
    for (const v of visuals) {
      if (!v.postingDate) {
        unscheduled++;
        continue;
      }
      const list = map.get(v.postingDate) ?? [];
      list.push(v);
      map.set(v.postingDate, list);
    }
    return { groupedByDate: map, unscheduledCount: unscheduled };
  }, [visuals]);

  const cells = useMemo(() => {
    const firstDay = new Date(Date.UTC(cursor.year, cursor.month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(cursor.year, cursor.month + 1, 0)).getUTCDate();
    const total = Math.ceil((firstDay + daysInMonth) / 7) * 7;

    const result: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < total; i++) {
      const dayNum = i - firstDay + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        result.push({ iso: null, day: null });
      } else {
        const mm = String(cursor.month + 1).padStart(2, '0');
        const dd = String(dayNum).padStart(2, '0');
        result.push({ iso: `${cursor.year}-${mm}-${dd}`, day: dayNum });
      }
    }
    return result;
  }, [cursor]);

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const dt = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() };
    });
  };

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800/80 bg-[#0E0E12]">
      {/* Calendar Header */}
      <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-3.5">
        <h3 className="font-display text-sm font-semibold text-zinc-100">{monthLabel}</h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
            }}
            className="rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-100 whitespace-nowrap"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 border-b border-zinc-800/80 bg-[#121216]">
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            className="px-2 py-2.5 text-center text-[11px] font-medium text-zinc-500"
          >
            {wd}
          </div>
        ))}
      </div>

      {/* Day Grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-zinc-800/60">
        {cells.map((cell, idx) => {
          if (!cell.iso || cell.day === null) {
            return <div key={`empty-${idx}`} className="min-h-[112px] bg-[#0A0A0D]" />;
          }
          const items = groupedByDate.get(cell.iso) ?? [];
          const isToday = cell.iso === todayIso;

          return (
            <div
              key={cell.iso}
              className="group relative flex min-h-[112px] flex-col gap-1.5 p-2 transition-colors hover:bg-zinc-900/40"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`font-mono-tabular text-[11px] font-medium ${
                    isToday
                      ? 'flex h-5 w-5 items-center justify-center rounded-full bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400'
                  }`}
                >
                  {cell.day}
                </span>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => onQuickAddDate(cell.iso!)}
                    className="rounded p-0.5 text-zinc-600 opacity-0 transition-opacity hover:bg-zinc-800 hover:text-zinc-200 group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label={`Schedule visual for ${cell.iso}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-1">
                {items.slice(0, 3).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectVisual(item)}
                    className="flex w-full items-center gap-2 rounded-md border border-zinc-800/80 bg-[#141418] p-1 text-left transition-colors hover:border-zinc-600"
                  >
                    <div
                      className={`h-8 shrink-0 overflow-hidden rounded bg-zinc-900 ${
                        item.type === 'story' ? 'w-5' : 'w-7'
                      }`}
                    >
                      <MediaImage
                        brandId={brand.id}
                        mediaSource={item.mediaSource}
                        mediaId={item.mediaId}
                        mediaUrl={item.mediaUrl}
                        alt={item.type === 'story' ? 'Story' : 'Post'}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 truncate text-[10px] font-medium text-zinc-200">
                        {item.type === 'story' ? (
                          'Story'
                        ) : getVisualSlides(item).length > 1 ? (
                          <>
                            <Layers className="h-2.5 w-2.5 shrink-0 text-zinc-400" />
                            <span>Carousel ({getVisualSlides(item).length})</span>
                          </>
                        ) : (
                          'Post'
                        )}
                      </p>
                      <div className="flex items-center gap-1 text-[10px] text-zinc-500">
                        {item.postingTime && (
                          <span className="font-mono-tabular">{item.postingTime}</span>
                        )}
                        {item.status === 'approved' ? (
                          <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" />
                        ) : item.status === 'changes_requested' ? (
                          <AlertCircle className="h-2.5 w-2.5 text-rose-400" />
                        ) : item.status === 'pending' ? (
                          <Clock className="h-2.5 w-2.5 text-amber-400" />
                        ) : null}
                        {hasComment?.(item) && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full bg-yellow-400"
                            title="Has comments"
                            aria-label="Has comments"
                          />
                        )}
                      </div>
                    </div>
                  </button>
                ))}
                {items.length > 3 && (
                  <span className="px-1 font-mono-tabular text-[10px] text-zinc-500">
                    +{items.length - 3} more
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {unscheduledCount > 0 && (
        <div className="border-t border-zinc-800/80 bg-[#0B0B0F] px-5 py-2.5 text-[11px] text-zinc-500 font-mono-tabular">
          {unscheduledCount} unscheduled visual{unscheduledCount === 1 ? '' : 's'} not shown on calendar
        </div>
      )}
    </div>
  );
}
