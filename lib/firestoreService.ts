'use client';

import {
  collection,
  deleteField,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  addDaysIso,
  ApprovalStatus,
  AspectRatioType,
  BrandDoc,
  generateSafeId,
  getTodayIso,
  LIMITS,
  MediaSourceType,
  PATTERNS,
  sanitizeHandle,
  VisualCommentDoc,
  VisualDoc,
  VisualMediaDoc,
  VisualType,
} from './types';
import type { CompressedImageResult } from './imageUtils';

// In-memory cache prevents redundant Firestore reads for immutable media blobs
const mediaDataUrlCache = new Map<string, string>();

export function cacheMediaDataUrl(brandId: string, mediaId: string, dataUrl: string) {
  mediaDataUrlCache.set(`${brandId}/${mediaId}`, dataUrl);
}

export function getCachedMediaDataUrl(brandId: string, mediaId: string): string | undefined {
  return mediaDataUrlCache.get(`${brandId}/${mediaId}`);
}

export async function fetchMediaDataUrl(brandId: string, mediaId: string): Promise<string | null> {
  const key = `${brandId}/${mediaId}`;
  const cached = mediaDataUrlCache.get(key);
  if (cached) return cached;

  const path = `brands/${brandId}/media/${mediaId}`;
  try {
    const snap = await getDoc(doc(db, 'brands', brandId, 'media', mediaId));
    if (!snap.exists()) return null;
    const data = snap.data() as VisualMediaDoc;
    if (typeof data.dataUrl === 'string' && data.dataUrl.length > 0) {
      mediaDataUrlCache.set(key, data.dataUrl);
      return data.dataUrl;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadAllPublicBrands(): Promise<BrandDoc[]> {
  const path = 'brands';
  try {
    const q = query(collection(db, path), limit(30));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      ...(d.data() as Omit<BrandDoc, 'id'>),
      id: d.id,
      stakeholderEmails: [],
    }));
    return list.sort((a, b) => {
      const at = a.createdAt?.toMillis?.() ?? 0;
      const bt = b.createdAt?.toMillis?.() ?? 0;
      return at - bt;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateBrandInput {
  name: string;
  handle: string;
  bio: string;
  category: string;
  accentColor: string;
  avatarUrl: string;
  followersLabel: string;
  followingLabel: string;
  stakeholderEmails?: string[];
}

function normalizeStakeholderEmails(raw: string[] | undefined): string[] {
  if (!raw || raw.length === 0) return [];
  const unique = new Set<string>();
  for (const item of raw) {
    const clean = item.trim().toLowerCase();
    if (clean && PATTERNS.EMAIL.test(clean) && clean.length <= 160) {
      unique.add(clean);
    }
    if (unique.size >= LIMITS.STAKEHOLDER_MAX) break;
  }
  return Array.from(unique);
}

function sanitizeSafeUrl(raw: string, maxLen: number): string {
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (/^https:\/\/.+/.test(trimmed)) return trimmed;
  if (/^\/[a-zA-Z0-9_\-./]+$/.test(trimmed)) return trimmed;
  return '';
}

function sanitizeSafeAvatarUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.length <= LIMITS.AVATAR_DATA_URL_MAX &&
    /^data:image\/(jpeg|jpg|png|webp);base64,.+/.test(trimmed)
  ) {
    return trimmed;
  }
  return sanitizeSafeUrl(trimmed, LIMITS.AVATAR_URL_MAX);
}

export async function createBrand(uid: string, input: CreateBrandInput): Promise<string> {
  const brandId = generateSafeId('brand');
  const name = input.name.trim().slice(0, LIMITS.BRAND_NAME_MAX);
  const handle = sanitizeHandle(input.handle);
  if (!name) throw new Error('Brand name is required.');
  if (!handle || !PATTERNS.HANDLE.test(handle)) {
    throw new Error('Instagram handle may only contain letters, numbers, periods, and underscores.');
  }

  const accentColor = PATTERNS.HEX_COLOR.test(input.accentColor)
    ? input.accentColor
    : '#D4A373';

  const payload = {
    name,
    handle,
    bio: input.bio.trim().slice(0, LIMITS.BIO_MAX),
    category: input.category.trim().slice(0, LIMITS.CATEGORY_MAX),
    accentColor,
    avatarUrl: sanitizeSafeAvatarUrl(input.avatarUrl),
    followersLabel: input.followersLabel.trim().slice(0, LIMITS.FOLLOWERS_MAX),
    followingLabel: input.followingLabel.trim().slice(0, LIMITS.FOLLOWERS_MAX),
    ownerId: uid,
    stakeholderEmails: normalizeStakeholderEmails(input.stakeholderEmails),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `brands/${brandId}`;
  try {
    await setDoc(doc(db, 'brands', brandId), payload);
    return brandId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBrand(
  brandId: string,
  input: Partial<CreateBrandInput>
): Promise<void> {
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (input.name !== undefined) {
    const clean = input.name.trim().slice(0, LIMITS.BRAND_NAME_MAX);
    if (!clean) throw new Error('Brand name cannot be empty.');
    patch.name = clean;
  }
  if (input.handle !== undefined) {
    const clean = sanitizeHandle(input.handle);
    if (!clean || !PATTERNS.HANDLE.test(clean)) {
      throw new Error('Instagram handle may only contain letters, numbers, periods, and underscores.');
    }
    patch.handle = clean;
  }
  if (input.bio !== undefined) patch.bio = input.bio.trim().slice(0, LIMITS.BIO_MAX);
  if (input.category !== undefined) patch.category = input.category.trim().slice(0, LIMITS.CATEGORY_MAX);
  if (input.accentColor !== undefined && PATTERNS.HEX_COLOR.test(input.accentColor)) {
    patch.accentColor = input.accentColor;
  }
  if (input.avatarUrl !== undefined) {
    patch.avatarUrl = sanitizeSafeAvatarUrl(input.avatarUrl);
  }
  if (input.followersLabel !== undefined) {
    patch.followersLabel = input.followersLabel.trim().slice(0, LIMITS.FOLLOWERS_MAX);
  }
  if (input.followingLabel !== undefined) {
    patch.followingLabel = input.followingLabel.trim().slice(0, LIMITS.FOLLOWERS_MAX);
  }
  if (input.stakeholderEmails !== undefined) {
    patch.stakeholderEmails = normalizeStakeholderEmails(input.stakeholderEmails);
  }

  const path = `brands/${brandId}`;
  try {
    await updateDoc(doc(db, 'brands', brandId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBrandWithContents(brandId: string): Promise<void> {
  const visualsPath = `brands/${brandId}/visuals`;
  const mediaPath = `brands/${brandId}/media`;

  try {
    const visualsSnap = await getDocs(query(collection(db, visualsPath), limit(200)));
    const mediaSnap = await getDocs(query(collection(db, mediaPath), limit(200)));

    const refs = [...visualsSnap.docs.map((d) => d.ref), ...mediaSnap.docs.map((d) => d.ref)];
    // Delete subcollection docs in batches of 400 before removing parent brand doc
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }

    await deleteDoc(doc(db, 'brands', brandId));

    for (const key of Array.from(mediaDataUrlCache.keys())) {
      if (key.startsWith(`${brandId}/`)) {
        mediaDataUrlCache.delete(key);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `brands/${brandId}`);
  }
}

export async function loadBrandVisuals(brandId: string): Promise<VisualDoc[]> {
  const path = `brands/${brandId}/visuals`;
  try {
    const q = query(collection(db, path), limit(150));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      ...(d.data() as Omit<VisualDoc, 'id'>),
      id: d.id,
    }));
    return sortVisuals(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function sortVisuals(items: VisualDoc[]): VisualDoc[] {
  return [...items].sort((a, b) => {
    const aHasOrder = typeof a.gridOrder === 'number';
    const bHasOrder = typeof b.gridOrder === 'number';
    if (aHasOrder && bHasOrder) {
      if (a.gridOrder! !== b.gridOrder!) return a.gridOrder! - b.gridOrder!;
    } else if (aHasOrder !== bHasOrder) {
      // Unordered (newly uploaded) posts appear first at the top-left of the grid
      return aHasOrder ? 1 : -1;
    }

    const ad = a.postingDate || '9999-99-99';
    const bd = b.postingDate || '9999-99-99';
    const dateCompare = bd.localeCompare(ad);
    if (dateCompare !== 0) return dateCompare;
    const at = a.postingTime || '99:99';
    const bt = b.postingTime || '99:99';
    const timeCompare = bt.localeCompare(at);
    if (timeCompare !== 0) return timeCompare;
    return b.orderIndex - a.orderIndex;
  });
}

export async function savePostsGridOrder(
  brandId: string,
  orderedPostIds: string[],
  existingVisuals: VisualDoc[]
): Promise<Map<string, number>> {
  const byId = new Map(existingVisuals.map((v) => [v.id, v]));
  const updates: Array<{ id: string; gridOrder: number }> = [];
  const nextOrders = new Map<string, number>();

  orderedPostIds.forEach((id, idx) => {
    const safeOrder = Math.max(0, Math.min(LIMITS.ORDER_INDEX_MAX, idx));
    nextOrders.set(id, safeOrder);
    const current = byId.get(id);
    if (current && current.gridOrder !== safeOrder) {
      updates.push({ id, gridOrder: safeOrder });
    }
  });

  if (updates.length === 0) return nextOrders;

  const path = `brands/${brandId}/visuals`;
  try {
    for (let i = 0; i < updates.length; i += 400) {
      const batch = writeBatch(db);
      updates.slice(i, i + 400).forEach(({ id, gridOrder }) => {
        batch.update(doc(db, 'brands', brandId, 'visuals', id), {
          gridOrder,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    return nextOrders;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetPostsGridOrder(
  brandId: string,
  visuals: VisualDoc[]
): Promise<void> {
  const toClear = visuals.filter((v) => v.type === 'post' && typeof v.gridOrder === 'number');
  if (toClear.length === 0) return;

  const path = `brands/${brandId}/visuals`;
  try {
    for (let i = 0; i < toClear.length; i += 400) {
      const batch = writeBatch(db);
      toClear.slice(i, i + 400).forEach((v) => {
        batch.update(doc(db, 'brands', brandId, 'visuals', v.id), {
          gridOrder: deleteField(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface CreateVisualInput {
  brandId: string;
  ownerId: string;
  type: VisualType;
  title: string;
  caption: string;
  hashtags: string;
  postingDate: string;
  postingTime: string;
  aspectRatio: AspectRatioType;
  status: ApprovalStatus;
  mediaSource: MediaSourceType;
  mediaUrl?: string;
  mediaUrls?: string[];
  compressedImage?: CompressedImageResult;
  compressedImages?: CompressedImageResult[];
  orderIndex?: number;
}

export async function createVisual(input: CreateVisualInput): Promise<VisualDoc> {
  const visualId = generateSafeId(input.type === 'story' ? 'story' : 'post');
  const postingDate =
    input.postingDate && PATTERNS.DATE.test(input.postingDate) ? input.postingDate : '';
  const postingTime =
    input.postingTime && PATTERNS.TIME.test(input.postingTime) ? input.postingTime : '';
  const orderIndex = Math.max(
    0,
    Math.min(LIMITS.ORDER_INDEX_MAX, Math.floor(input.orderIndex ?? Date.now() % 100000))
  );

  let mediaId = '';
  let mediaUrl = '';
  let mediaIds: string[] | undefined;
  let mediaUrls: string[] | undefined;

  const batch = writeBatch(db);
  const visualRef = doc(db, 'brands', input.brandId, 'visuals', visualId);

  if (input.mediaSource === 'firestore') {
    const slides =
      input.compressedImages && input.compressedImages.length > 0
        ? input.compressedImages.slice(0, LIMITS.CAROUSEL_MAX_SLIDES)
        : input.compressedImage
          ? [input.compressedImage]
          : [];
    if (slides.length === 0) {
      throw new Error('Missing image data for upload.');
    }
    const createdIds: string[] = [];
    for (const img of slides) {
      const slideMediaId = generateSafeId('media');
      const mediaRef = doc(db, 'brands', input.brandId, 'media', slideMediaId);
      batch.set(mediaRef, {
        brandId: input.brandId,
        ownerId: input.ownerId,
        dataUrl: img.dataUrl,
        mimeType: img.mimeType,
        width: Math.max(1, Math.min(4096, Math.round(img.width))),
        height: Math.max(1, Math.min(4096, Math.round(img.height))),
        createdAt: serverTimestamp(),
      });
      cacheMediaDataUrl(input.brandId, slideMediaId, img.dataUrl);
      createdIds.push(slideMediaId);
    }
    mediaId = createdIds[0];
    if (createdIds.length > 1) {
      mediaIds = createdIds;
    }
  } else {
    const rawUrls =
      input.mediaUrls && input.mediaUrls.length > 0
        ? input.mediaUrls.slice(0, LIMITS.CAROUSEL_MAX_SLIDES)
        : input.mediaUrl
          ? [input.mediaUrl]
          : [];
    const safeUrls = rawUrls
      .map((u) => sanitizeSafeUrl(u, LIMITS.MEDIA_URL_MAX))
      .filter((u) => u.length > 0);
    if (safeUrls.length === 0) {
      throw new Error('Please provide a valid HTTPS image URL or upload an image file.');
    }
    mediaUrl = safeUrls[0];
    if (safeUrls.length > 1) {
      mediaUrls = safeUrls;
    }
  }

  const visualPayload: Record<string, unknown> = {
    brandId: input.brandId,
    ownerId: input.ownerId,
    type: input.type,
    title: input.title.trim().slice(0, LIMITS.VISUAL_TITLE_MAX),
    caption: input.caption.trim().slice(0, LIMITS.CAPTION_MAX),
    hashtags: input.hashtags.trim().slice(0, LIMITS.HASHTAGS_MAX),
    postingDate,
    postingTime,
    aspectRatio: input.aspectRatio,
    status: input.status,
    mediaSource: input.mediaSource,
    mediaId,
    mediaUrl,
    reviewNote: '',
    reviewedBy: input.status === 'approved' ? 'Admin' : '',
    reviewedAtIso: input.status === 'approved' ? new Date().toISOString() : '',
    orderIndex,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (mediaIds) {
    visualPayload.mediaIds = mediaIds;
  }
  if (mediaUrls) {
    visualPayload.mediaUrls = mediaUrls;
  }

  batch.set(visualRef, visualPayload);

  const path = `brands/${input.brandId}/visuals/${visualId}`;
  try {
    await batch.commit();
    return {
      brandId: input.brandId,
      ownerId: input.ownerId,
      type: input.type,
      title: visualPayload.title as string,
      caption: visualPayload.caption as string,
      hashtags: visualPayload.hashtags as string,
      postingDate,
      postingTime,
      aspectRatio: input.aspectRatio,
      status: input.status,
      mediaSource: input.mediaSource,
      mediaId,
      mediaUrl,
      ...(mediaIds ? { mediaIds } : {}),
      ...(mediaUrls ? { mediaUrls } : {}),
      reviewNote: '',
      reviewedBy: visualPayload.reviewedBy as string,
      reviewedAtIso: visualPayload.reviewedAtIso as string,
      orderIndex,
      id: visualId,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface UpdateVisualDetailsInput {
  type?: VisualType;
  title?: string;
  caption?: string;
  hashtags?: string;
  postingDate?: string;
  postingTime?: string;
  aspectRatio?: AspectRatioType;
  status?: ApprovalStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAtIso?: string;
}

export async function updateVisualDetails(
  brandId: string,
  visualId: string,
  input: UpdateVisualDetailsInput
): Promise<void> {
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (input.type !== undefined) patch.type = input.type;
  if (input.title !== undefined) patch.title = input.title.trim().slice(0, LIMITS.VISUAL_TITLE_MAX);
  if (input.caption !== undefined) patch.caption = input.caption.trim().slice(0, LIMITS.CAPTION_MAX);
  if (input.hashtags !== undefined) {
    patch.hashtags = input.hashtags.trim().slice(0, LIMITS.HASHTAGS_MAX);
  }
  if (
    input.postingDate !== undefined &&
    (input.postingDate === '' || PATTERNS.DATE.test(input.postingDate))
  ) {
    patch.postingDate = input.postingDate;
  }
  if (
    input.postingTime !== undefined &&
    (input.postingTime === '' || PATTERNS.TIME.test(input.postingTime))
  ) {
    patch.postingTime = input.postingTime;
  }
  if (input.aspectRatio !== undefined) patch.aspectRatio = input.aspectRatio;
  if (input.status !== undefined) patch.status = input.status;
  if (input.reviewNote !== undefined) {
    patch.reviewNote = input.reviewNote.trim().slice(0, LIMITS.REVIEW_NOTE_MAX);
  }
  if (input.reviewedBy !== undefined) {
    patch.reviewedBy = input.reviewedBy.trim().slice(0, LIMITS.REVIEWED_BY_MAX);
  }
  if (input.reviewedAtIso !== undefined) {
    patch.reviewedAtIso = input.reviewedAtIso.slice(0, 40);
  }

  const path = `brands/${brandId}/visuals/${visualId}`;
  try {
    await updateDoc(doc(db, 'brands', brandId, 'visuals', visualId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Tier-2 safe stakeholder update (touches strictly approval fields)
export async function updateVisualApproval(
  brandId: string,
  visualId: string,
  status: ApprovalStatus,
  reviewerLabel: string,
  reviewNote: string
): Promise<string> {
  const reviewedAtIso = new Date().toISOString();
  const path = `brands/${brandId}/visuals/${visualId}`;
  try {
    await updateDoc(doc(db, 'brands', brandId, 'visuals', visualId), {
      status,
      reviewNote: reviewNote.trim().slice(0, LIMITS.REVIEW_NOTE_MAX),
      reviewedBy: reviewerLabel.trim().slice(0, LIMITS.REVIEWED_BY_MAX),
      reviewedAtIso,
      updatedAt: serverTimestamp(),
    });
    return reviewedAtIso;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Stakeholder-safe caption update (touches strictly caption and updatedAt)
export async function updateVisualCaption(
  brandId: string,
  visualId: string,
  caption: string
): Promise<string> {
  const cleanCaption = caption.trim().slice(0, LIMITS.CAPTION_MAX);
  const path = `brands/${brandId}/visuals/${visualId}`;
  try {
    await updateDoc(doc(db, 'brands', brandId, 'visuals', visualId), {
      caption: cleanCaption,
      updatedAt: serverTimestamp(),
    });
    return cleanCaption;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadVisualIdsWithComments(
  brandId: string,
  visualIds: string[]
): Promise<Set<string>> {
  const result = new Set<string>();
  if (!brandId || visualIds.length === 0) return result;
  await Promise.all(
    visualIds.map(async (visualId) => {
      try {
        const snap = await getCountFromServer(
          collection(db, 'brands', brandId, 'visuals', visualId, 'comments')
        );
        if (snap.data().count > 0) {
          result.add(visualId);
        }
      } catch {
        // Skip individual count failures so the grid stays responsive
      }
    })
  );
  return result;
}

export async function loadVisualComments(
  brandId: string,
  visualId: string
): Promise<VisualCommentDoc[]> {
  const path = `brands/${brandId}/visuals/${visualId}/comments`;
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      ...(d.data() as Omit<VisualCommentDoc, 'id'>),
      id: d.id,
    }));
    return items.sort((a, b) => {
      const at = a.createdAt?.toMillis?.() ?? 0;
      const bt = b.createdAt?.toMillis?.() ?? 0;
      return at - bt;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createVisualComment(
  brandId: string,
  visualId: string,
  author: string,
  text: string,
  isAdmin: boolean
): Promise<VisualCommentDoc> {
  const cleanAuthor = author.trim().slice(0, LIMITS.REVIEWED_BY_MAX) || (isAdmin ? 'Admin' : 'Stakeholder');
  const cleanText = text.trim().slice(0, LIMITS.COMMENT_TEXT_MAX);
  if (!cleanText) {
    throw new Error('Comment cannot be empty.');
  }
  const commentId = generateSafeId('comment');
  const path = `brands/${brandId}/visuals/${visualId}/comments/${commentId}`;
  const payload = {
    brandId,
    visualId,
    author: cleanAuthor,
    text: cleanText,
    isAdmin,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'brands', brandId, 'visuals', visualId, 'comments', commentId), payload);
    return {
      id: commentId,
      brandId,
      visualId,
      author: cleanAuthor,
      text: cleanText,
      isAdmin,
      createdAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteVisualComment(
  brandId: string,
  visualId: string,
  commentId: string
): Promise<void> {
  const path = `brands/${brandId}/visuals/${visualId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'brands', brandId, 'visuals', visualId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteVisual(
  brandId: string,
  visual: Pick<VisualDoc, 'id' | 'mediaSource' | 'mediaId' | 'mediaIds'>
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'brands', brandId, 'visuals', visual.id));
  if (visual.mediaSource === 'firestore') {
    const idsToDelete = new Set<string>();
    if (visual.mediaId) idsToDelete.add(visual.mediaId);
    if (Array.isArray(visual.mediaIds)) {
      for (const id of visual.mediaIds) {
        if (id) idsToDelete.add(id);
      }
    }
    for (const id of idsToDelete) {
      batch.delete(doc(db, 'brands', brandId, 'media', id));
      mediaDataUrlCache.delete(`${brandId}/${id}`);
    }
  }

  const path = `brands/${brandId}/visuals/${visual.id}`;
  try {
    const commentsSnap = await getDocs(
      query(collection(db, `brands/${brandId}/visuals/${visual.id}/comments`), limit(150))
    );
    commentsSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Explicit user-triggered sample brand creation (7 docs total <= 10 doc cap)
export async function seedSampleBrand(uid: string): Promise<string> {
  const brandId = generateSafeId('brand');
  const today = getTodayIso();

  const batch = writeBatch(db);
  const brandRef = doc(db, 'brands', brandId);
  batch.set(brandRef, {
    name: 'Maison Verre',
    handle: 'maisonverre.studio',
    bio: 'Architectural fine fragrance & quiet home objects. Small-batch botanical extracts composed in Grasse.',
    category: 'Fine Fragrance',
    accentColor: '#D4A373',
    avatarUrl: '/images/sample_post_perfume.jpg',
    followersLabel: '42.8K',
    followingLabel: '184',
    ownerId: uid,
    stakeholderEmails: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const sampleItems: Array<{
    type: VisualType;
    aspectRatio: AspectRatioType;
    title: string;
    caption: string;
    hashtags: string;
    daysOffset: number;
    time: string;
    status: ApprovalStatus;
    mediaUrl: string;
    reviewNote: string;
    reviewedBy: string;
  }> = [
    {
      type: 'post',
      aspectRatio: '3:4',
      title: 'Amber Flacon Hero',
      caption:
        'No. 04 Basalt Amber settles softly into smoked cedar, dry resin, and warm skin. Crafted to linger from dusk until morning.',
      hashtags: '#MaisonVerre #NicheFragrance #ScentOfTheSeason #LuxuryPerfume',
      daysOffset: 1,
      time: '11:00',
      status: 'approved',
      mediaUrl: '/images/sample_post_perfume.jpg',
      reviewNote: 'Lighting and crop feel right for the Q1 launch grid.',
      reviewedBy: 'Creative Director',
    },
    {
      type: 'post',
      aspectRatio: '3:4',
      title: 'Raw Ingredients Flatlay',
      caption:
        'Sourced whole: charred cedarwood chips, wild vetiver root, and cold-pressed botanical oils before sixty days of maceration.',
      hashtags: '#BotanicalExtracts #PerfumeCraft #Grasse #RawIngredients',
      daysOffset: 3,
      time: '14:30',
      status: 'pending',
      mediaUrl: '/images/sample_post_botanical.jpg',
      reviewNote: '',
      reviewedBy: '',
    },
    {
      type: 'post',
      aspectRatio: '3:4',
      title: 'Flagship Counter Reveal',
      caption:
        'Smoked oak, brushed bronze, and unhurried scent consultations. Our winter salon opens Friday by private appointment.',
      hashtags: '#FlagshipSpace #RetailDesign #ScentSalon #MinimalArchitecture',
      daysOffset: 5,
      time: '17:00',
      status: 'approved',
      mediaUrl: '/images/sample_post_atelier.jpg',
      reviewNote: 'Approved for launch announcement.',
      reviewedBy: 'Brand Lead',
    },
    {
      type: 'post',
      aspectRatio: '3:4',
      title: 'Obsidian Candle Evening',
      caption:
        'Notes of black fig, dry incense, and warm beeswax. Poured in matte stoneware designed to outlast the final burn.',
      hashtags: '#HomeFragrance #ScentedCandle #EveningRitual #ObsidianEdition',
      daysOffset: 8,
      time: '19:00',
      status: 'changes_requested',
      mediaUrl: '/images/sample_post_ceramics.jpg',
      reviewNote: 'Consider mentioning the 65-hour burn time in the first sentence.',
      reviewedBy: 'Marketing Lead',
    },
    {
      type: 'story',
      aspectRatio: '9:16',
      title: 'Holiday Gift Unboxing',
      caption: 'Complimentary silk ribbon wrapping on all 100ml flacons this week. Tap to reserve.',
      hashtags: '#GiftEdit #Unboxing',
      daysOffset: 2,
      time: '10:00',
      status: 'pending',
      mediaUrl: '/images/sample_story_unboxing.jpg',
      reviewNote: '',
      reviewedBy: '',
    },
    {
      type: 'story',
      aspectRatio: '9:16',
      title: 'Oil Dropper Teaser',
      caption: '30% extrait concentration. Launching Thursday at noon.',
      hashtags: '#ExtraitDeParfum #Teaser',
      daysOffset: 4,
      time: '12:00',
      status: 'approved',
      mediaUrl: '/images/sample_story_ingredients.jpg',
      reviewNote: 'Strong visual hook for countdown sticker.',
      reviewedBy: 'Creative Director',
    },
  ];

  sampleItems.forEach((item, idx) => {
    const visualId = generateSafeId(item.type);
    const visualRef = doc(db, 'brands', brandId, 'visuals', visualId);
    batch.set(visualRef, {
      brandId,
      ownerId: uid,
      type: item.type,
      title: item.title,
      caption: item.caption,
      hashtags: item.hashtags,
      postingDate: addDaysIso(today, item.daysOffset),
      postingTime: item.time,
      aspectRatio: item.aspectRatio,
      status: item.status,
      mediaSource: 'asset',
      mediaId: '',
      mediaUrl: item.mediaUrl,
      reviewNote: item.reviewNote,
      reviewedBy: item.reviewedBy,
      reviewedAtIso: item.reviewedBy ? new Date().toISOString() : '',
      orderIndex: 100 + idx,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
    return brandId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `brands/${brandId}`);
  }
}
