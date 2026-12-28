import type { Timestamp } from 'firebase/firestore';

export type VisualType = 'post' | 'story';
export type AspectRatioType = '3:4' | '4:5' | '1:1' | '9:16';
export type ApprovalStatus = 'draft' | 'pending' | 'approved' | 'changes_requested';
export type MediaSourceType = 'firestore' | 'url' | 'asset';
export type ViewMode = 'grid' | 'feed' | 'stories' | 'calendar';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  BRAND_NAME_MAX: 80,
  HANDLE_MAX: 40,
  BIO_MAX: 300,
  CATEGORY_MAX: 60,
  FOLLOWERS_MAX: 24,
  AVATAR_URL_MAX: 500,
  AVATAR_DATA_URL_MAX: 120000,
  STAKEHOLDER_MAX: 20,
  VISUAL_TITLE_MAX: 120,
  CAPTION_MAX: 2200,
  HASHTAGS_MAX: 500,
  MEDIA_URL_MAX: 1000,
  REVIEW_NOTE_MAX: 600,
  COMMENT_TEXT_MAX: 600,
  REVIEWED_BY_MAX: 120,
  DATA_URL_MAX: 850000,
  ORDER_INDEX_MAX: 100000,
  CAROUSEL_MAX_SLIDES: 10,
} as const;

export const PATTERNS = {
  ID: /^[a-zA-Z0-9_\-]+$/,
  HANDLE: /^[a-zA-Z0-9._]+$/,
  HEX_COLOR: /^#[0-9a-fA-F]{3,8}$/,
  DATE: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  TIME: /^[0-9]{2}:[0-9]{2}$/,
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
} as const;

export interface BrandDoc {
  id: string;
  name: string;
  handle: string;
  bio: string;
  category: string;
  accentColor: string;
  avatarUrl: string;
  followersLabel: string;
  followingLabel: string;
  ownerId: string;
  stakeholderEmails: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface VisualDoc {
  id: string;
  brandId: string;
  ownerId: string;
  type: VisualType;
  title: string;
  caption: string;
  hashtags: string;
  postingDate: string; // YYYY-MM-DD
  postingTime: string; // HH:MM
  aspectRatio: AspectRatioType;
  status: ApprovalStatus;
  mediaSource: MediaSourceType;
  mediaId: string;
  mediaUrl: string;
  mediaIds?: string[];
  mediaUrls?: string[];
  reviewNote: string;
  reviewedBy: string;
  reviewedAtIso: string;
  orderIndex: number;
  gridOrder?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface VisualCommentDoc {
  id: string;
  brandId: string;
  visualId: string;
  author: string;
  text: string;
  isAdmin: boolean;
  createdAt?: Timestamp | null;
}

export interface VisualSlide {
  mediaSource: MediaSourceType;
  mediaId: string;
  mediaUrl: string;
}

export function getVisualSlides(
  visual: Pick<VisualDoc, 'mediaSource' | 'mediaId' | 'mediaUrl' | 'mediaIds' | 'mediaUrls'>
): VisualSlide[] {
  if (visual.mediaSource === 'firestore' && Array.isArray(visual.mediaIds) && visual.mediaIds.length > 0) {
    return visual.mediaIds.filter(Boolean).map((id) => ({
      mediaSource: 'firestore' as const,
      mediaId: id,
      mediaUrl: '',
    }));
  }
  if (visual.mediaSource !== 'firestore' && Array.isArray(visual.mediaUrls) && visual.mediaUrls.length > 0) {
    return visual.mediaUrls.filter(Boolean).map((url) => ({
      mediaSource: visual.mediaSource,
      mediaId: '',
      mediaUrl: url,
    }));
  }
  return [
    {
      mediaSource: visual.mediaSource,
      mediaId: visual.mediaId,
      mediaUrl: visual.mediaUrl,
    },
  ];
}

export function isCarouselVisual(
  visual: Pick<VisualDoc, 'mediaSource' | 'mediaId' | 'mediaUrl' | 'mediaIds' | 'mediaUrls'>
): boolean {
  return getVisualSlides(visual).length > 1;
}

export interface VisualMediaDoc {
  id: string;
  brandId: string;
  ownerId: string;
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  width: number;
  height: number;
  createdAt?: Timestamp | null;
}

export const BRAND_ACCENT_SWATCHES = [
  '#D4A373', // Warm Amber
  '#A3B18A', // Muted Sage
  '#94A3B8', // Slate Mist
  '#C89F9C', // Dusty Rose
  '#8B9DC3', // Cool Periwinkle
  '#C4B5A0', // Stone Sand
  '#7FB3A8', // Seafoam Slate
  '#E4E4E7', // Pure Silver
] as const;

export const STATUS_LABELS: Record<ApprovalStatus, string> = {
  draft: 'Draft',
  pending: 'Pending',
  approved: 'Approved',
  changes_requested: 'Changes',
};

export const STATUS_LONG_LABELS: Record<ApprovalStatus, string> = {
  draft: 'Draft',
  pending: 'Pending Review',
  approved: 'Approved',
  changes_requested: 'Changes Requested',
};

export const STATUS_RING_CLASSES: Record<ApprovalStatus, string> = {
  approved: 'from-emerald-400 via-emerald-500 to-teal-400',
  pending: 'from-amber-300 via-amber-500 to-orange-400',
  changes_requested: 'from-rose-400 via-rose-500 to-red-400',
  draft: 'from-zinc-600 via-zinc-500 to-zinc-600',
};

export const STATUS_TEXT_CLASSES: Record<ApprovalStatus, string> = {
  approved: 'text-emerald-400',
  pending: 'text-amber-400',
  changes_requested: 'text-rose-400',
  draft: 'text-zinc-400',
};

export function sanitizeHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._]/g, '')
    .slice(0, LIMITS.HANDLE_MAX);
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return 'Unscheduled';
  if (!PATTERNS.DATE.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatFullDate(isoDate: string): string {
  if (!isoDate) return 'Unscheduled';
  if (!PATTERNS.DATE.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatScheduleLabel(
  isoDate: string,
  timeStr: string,
  style: 'short' | 'full' = 'short'
): string {
  const hasDate = Boolean(isoDate && PATTERNS.DATE.test(isoDate));
  const hasTime = Boolean(timeStr && PATTERNS.TIME.test(timeStr));
  if (!hasDate && !hasTime) return 'Unscheduled';
  if (hasDate && !hasTime) {
    return style === 'full' ? formatFullDate(isoDate) : formatDisplayDate(isoDate);
  }
  if (!hasDate && hasTime) return timeStr;
  return style === 'full'
    ? `${formatFullDate(isoDate)} at ${timeStr}`
    : `${formatDisplayDate(isoDate)} · ${timeStr}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sortStoriesByClosestDate(stories: VisualDoc[]): VisualDoc[] {
  return [...stories].sort((a, b) => {
    const aHasDate = Boolean(a.postingDate && PATTERNS.DATE.test(a.postingDate));
    const bHasDate = Boolean(b.postingDate && PATTERNS.DATE.test(b.postingDate));

    // Scheduled stories always come before unscheduled stories (left to right)
    if (aHasDate !== bHasDate) {
      return aHasDate ? -1 : 1;
    }

    if (aHasDate && bHasDate) {
      const dateCmp = a.postingDate.localeCompare(b.postingDate);
      if (dateCmp !== 0) return dateCmp;
    }

    // Same date (or both unscheduled): earliest time first, no-time after timed
    const aHasTime = Boolean(a.postingTime && PATTERNS.TIME.test(a.postingTime));
    const bHasTime = Boolean(b.postingTime && PATTERNS.TIME.test(b.postingTime));
    if (aHasTime !== bHasTime) {
      return aHasTime ? -1 : 1;
    }
    if (aHasTime && bHasTime) {
      const timeCmp = a.postingTime.localeCompare(b.postingTime);
      if (timeCmp !== 0) return timeCmp;
    }

    // Tie-break: earliest created first (1st story on left, 2nd on right, etc.)
    const aCreated = a.createdAt?.toMillis?.() ?? 0;
    const bCreated = b.createdAt?.toMillis?.() ?? 0;
    if (aCreated && bCreated && aCreated !== bCreated) {
      return aCreated - bCreated;
    }

    return a.orderIndex - b.orderIndex;
  });
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'id';
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 18)
      : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  return `${cleanPrefix}_${rand}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'B';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function normalizeHexColor(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (!/^#[0-9a-fA-F]{3,8}$/.test(withHash)) return null;
  return withHash.toUpperCase();
}

export function expandHexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  const clean = normalized.slice(1);
  if (clean.length === 3 || clean.length === 4) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return { r, g, b };
  }
  if (clean.length === 6 || clean.length === 8) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return { r, g, b };
  }
  return null;
}

export function getReadableInk(hex: string): string {
  const rgb = expandHexToRgb(hex);
  if (!rgb) return '#09090B';
  // Relative luminance (sRGB)
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.58 ? '#09090B' : '#FAFAFA';
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const rgb = expandHexToRgb(hex);
  if (!rgb) return `rgba(212, 163, 115, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

