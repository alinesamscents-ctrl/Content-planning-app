'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Plus,
  Upload,
  Share2,
  Settings2,
  LogOut,
  Grid3X3,
  Rows3,
  Smartphone,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileEdit,
  Search,
  Copy,
  Check,
  Sparkles,
  Trash2,
  LogIn,
  ExternalLink,
  X,
  Layers,
  ArrowUpDown,
  GripVertical,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { useFirebaseAuth } from './FirebaseProvider';
import { BrandModal } from './BrandModal';
import { UploadVisualModal } from './UploadVisualModal';
import { VisualDetailModal } from './VisualDetailModal';
import { StoryViewerModal } from './StoryViewerModal';
import { ShareModal } from './ShareModal';
import { CalendarView } from './CalendarView';
import { CarouselFrame } from './CarouselFrame';
import { MediaImage } from './MediaImage';
import { ToastViewport, type ToastItem } from './Toast';
import { FIREBASE_AUTH_SETTINGS_URL } from '@/lib/firebase';
import {
  createBrand,
  deleteBrandWithContents,
  deleteVisual,
  loadAllPublicBrands,
  loadBrandVisuals,
  loadVisualIdsWithComments,
  resetPostsGridOrder,
  savePostsGridOrder,
  seedSampleBrand,
  sortVisuals,
  updateBrand,
  updateVisualApproval,
  updateVisualCaption,
  updateVisualDetails,
  type CreateBrandInput,
  type UpdateVisualDetailsInput,
} from '@/lib/firestoreService';
import {
  ApprovalStatus,
  BrandDoc,
  formatDisplayDate,
  formatScheduleLabel,
  getInitials,
  getReadableInk,
  getVisualSlides,
  hexWithAlpha,
  normalizeHexColor,
  sortStoriesByClosestDate,
  STATUS_LABELS,
  STATUS_RING_CLASSES,
  STATUS_TEXT_CLASSES,
  ViewMode,
  VisualDoc,
  VisualType,
} from '@/lib/types';

const OWNER_EMAIL = 'ali.nesamscents@gmail.com';

function StatusIcon({ status, className = 'h-3.5 w-3.5' }: { status: ApprovalStatus; className?: string }) {
  if (status === 'approved') return <CheckCircle2 className={className} />;
  if (status === 'changes_requested') return <AlertCircle className={className} />;
  if (status === 'pending') return <Clock className={className} />;
  return <FileEdit className={className} />;
}

export function CadenceApp() {
  const { user, signIn, signingIn, authError, unauthorizedHost, signOutUser } = useFirebaseAuth();

  const [brands, setBrands] = useState<BrandDoc[]>([]);
  const [activeBrandId, setActiveBrandId] = useState<string | null>(null);
  const [brandsLoading, setBrandsLoading] = useState(true);

  const [visuals, setVisuals] = useState<VisualDoc[]>([]);
  const [visualsLoading, setVisualsLoading] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [statusFilter, setStatusFilter] = useState<'all' | ApprovalStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [brandModalMode, setBrandModalMode] = useState<'create' | 'edit'>('create');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadDefaultType, setUploadDefaultType] = useState<VisualType>('post');
  const [uploadDefaultDate, setUploadDefaultDate] = useState<string | undefined>(undefined);
  const [selectedVisualId, setSelectedVisualId] = useState<string | null>(null);
  const [storyViewerIndex, setStoryViewerIndex] = useState<number | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copiedHost, setCopiedHost] = useState(false);
  const [dismissedAuthError, setDismissedAuthError] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [draftOrderIds, setDraftOrderIds] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [commentedState, setCommentedState] = useState<{ brandId: string; ids: Set<string> }>({
    brandId: '',
    ids: new Set(),
  });

  const draggedIdRef = useRef<string | null>(null);
  const initialBrandParamRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      initialBrandParamRef.current = params.get('brand');
    }
  }, []);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'neutral') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load all public brands immediately for everyone with the link
  const refreshBrands = useCallback(async (preferredBrandId?: string | null) => {
    setBrandsLoading(true);
    setLoadError(null);
    try {
      const list = await loadAllPublicBrands();
      setBrands(list);
      setActiveBrandId((current) => {
        if (preferredBrandId && list.some((b) => b.id === preferredBrandId)) {
          if (current !== preferredBrandId) setVisualsLoading(true);
          return preferredBrandId;
        }
        const urlParam = initialBrandParamRef.current;
        if (urlParam && list.some((b) => b.id === urlParam)) {
          initialBrandParamRef.current = null;
          if (current !== urlParam) setVisualsLoading(true);
          return urlParam;
        }
        if (current && list.some((b) => b.id === current)) {
          return current;
        }
        const nextId = list[0]?.id ?? null;
        if (nextId && nextId !== current) setVisualsLoading(true);
        return nextId;
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load brands.');
    } finally {
      setBrandsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadAllPublicBrands()
      .then((list) => {
        if (cancelled) return;
        setBrands(list);
        setActiveBrandId((current) => {
          const urlParam = initialBrandParamRef.current;
          if (urlParam && list.some((b) => b.id === urlParam)) {
            initialBrandParamRef.current = null;
            if (current !== urlParam) setVisualsLoading(true);
            return urlParam;
          }
          if (current && list.some((b) => b.id === current)) {
            return current;
          }
          const nextId = list[0]?.id ?? null;
          if (nextId && nextId !== current) setVisualsLoading(true);
          return nextId;
        });
        setLoadError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load brands.');
        }
      })
      .finally(() => {
        if (!cancelled) setBrandsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load visuals when active brand changes
  useEffect(() => {
    if (!activeBrandId) return;
    let cancelled = false;

    loadBrandVisuals(activeBrandId)
      .then((items) => {
        if (!cancelled) setVisuals(items);
      })
      .catch((err) => {
        if (!cancelled) {
          pushToast(
            err instanceof Error ? err.message : 'Could not load visuals for this brand.',
            'error'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setVisualsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeBrandId, pushToast]);

  // Sync URL query param softly when switching brand tab
  useEffect(() => {
    if (typeof window === 'undefined' || !activeBrandId) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('brand') !== activeBrandId) {
      url.searchParams.set('brand', activeBrandId);
      window.history.replaceState({}, '', url.toString());
    }
  }, [activeBrandId]);

  const activeBrand = useMemo(
    () => brands.find((b) => b.id === activeBrandId) ?? null,
    [brands, activeBrandId]
  );

  const isOwner = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === OWNER_EMAIL
  );
  const reviewerLabel = user
    ? user.displayName || user.email || (isOwner ? 'Admin' : 'Stakeholder')
    : 'Stakeholder';

  const visualIdsKey = useMemo(
    () =>
      visuals
        .map((v) => v.id)
        .sort()
        .join(','),
    [visuals]
  );

  // Check which posts/stories have comments (admin only, using lightweight count queries)
  useEffect(() => {
    if (!isOwner || !activeBrandId || !visualIdsKey) return;
    let cancelled = false;
    const ids = visualIdsKey.split(',').filter(Boolean);
    loadVisualIdsWithComments(activeBrandId, ids).then((found) => {
      if (!cancelled) {
        setCommentedState({ brandId: activeBrandId, ids: found });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOwner, activeBrandId, visualIdsKey]);

  const hasComment = useCallback(
    (v: VisualDoc) => {
      if (!isOwner || !activeBrandId) return false;
      if (v.reviewNote && v.reviewNote.trim().length > 0) return true;
      return commentedState.brandId === activeBrandId && commentedState.ids.has(v.id);
    },
    [isOwner, activeBrandId, commentedState]
  );

  const handleCommentsPresenceChange = useCallback(
    (visualId: string, present: boolean) => {
      if (!activeBrandId) return;
      setCommentedState((prev) => {
        const baseIds = prev.brandId === activeBrandId ? prev.ids : new Set<string>();
        const alreadyHas = baseIds.has(visualId);
        if (present === alreadyHas && prev.brandId === activeBrandId) return prev;
        const nextIds = new Set(baseIds);
        if (present) nextIds.add(visualId);
        else nextIds.delete(visualId);
        return { brandId: activeBrandId, ids: nextIds };
      });
    },
    [activeBrandId]
  );

  const themeHex = useMemo(
    () => normalizeHexColor(activeBrand?.accentColor ?? '') ?? '#D4A373',
    [activeBrand?.accentColor]
  );
  const themeInk = useMemo(() => getReadableInk(themeHex), [themeHex]);

  const stats = useMemo(() => {
    let posts = 0;
    let stories = 0;
    let approved = 0;
    let pending = 0;
    let changes = 0;
    for (const v of visuals) {
      if (v.type === 'post') posts++;
      else stories++;
      if (v.status === 'approved') approved++;
      else if (v.status === 'pending') pending++;
      else if (v.status === 'changes_requested') changes++;
    }
    return { posts, stories, approved, pending, changes, total: visuals.length };
  }, [visuals]);

  const filteredVisuals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visuals.filter((v) => {
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.caption.toLowerCase().includes(q) ||
        v.hashtags.toLowerCase().includes(q) ||
        v.postingDate.includes(q)
      );
    });
  }, [visuals, statusFilter, searchQuery]);

  const allPostVisuals = useMemo(
    () => visuals.filter((v) => v.type === 'post'),
    [visuals]
  );

  const hasCustomGridOrder = useMemo(
    () => allPostVisuals.some((v) => typeof v.gridOrder === 'number'),
    [allPostVisuals]
  );

  const postVisuals = useMemo(
    () => filteredVisuals.filter((v) => v.type === 'post'),
    [filteredVisuals]
  );

  const displayedGridPosts = useMemo(() => {
    if (!reordering) return postVisuals;
    const byId = new Map(allPostVisuals.map((v) => [v.id, v]));
    const ordered: VisualDoc[] = [];
    const seen = new Set<string>();
    for (const id of draftOrderIds) {
      const item = byId.get(id);
      if (item && !seen.has(id)) {
        ordered.push(item);
        seen.add(id);
      }
    }
    // Always preserve every post even if the list updates while reordering
    for (const v of allPostVisuals) {
      if (!seen.has(v.id)) {
        ordered.push(v);
      }
    }
    return ordered;
  }, [reordering, postVisuals, allPostVisuals, draftOrderIds]);

  const hasOrderChanges = useMemo(() => {
    if (!reordering) return false;
    if (displayedGridPosts.length !== allPostVisuals.length) return false;
    return displayedGridPosts.some((v, idx) => v.id !== allPostVisuals[idx]?.id);
  }, [reordering, displayedGridPosts, allPostVisuals]);

  const storyVisuals = useMemo(
    () => sortStoriesByClosestDate(visuals.filter((v) => v.type === 'story')),
    [visuals]
  );

  const filteredStoryVisuals = useMemo(
    () => sortStoriesByClosestDate(filteredVisuals.filter((v) => v.type === 'story')),
    [filteredVisuals]
  );

  const selectedVisual = useMemo(
    () => visuals.find((v) => v.id === selectedVisualId) ?? null,
    [visuals, selectedVisualId]
  );

  // Handlers
  const handleCreateOrEditBrand = async (input: CreateBrandInput) => {
    if (!user || !isOwner) return;
    if (brandModalMode === 'create') {
      const newId = await createBrand(user.uid, input);
      await refreshBrands(newId);
      pushToast(`Created ${input.name}.`, 'success');
    } else if (activeBrand) {
      await updateBrand(activeBrand.id, input);
      await refreshBrands(activeBrand.id);
      pushToast(`Updated ${input.name}.`, 'success');
    }
  };

  const handleDeleteBrand = async (brandId: string) => {
    if (!isOwner) return;
    const name = brands.find((b) => b.id === brandId)?.name ?? 'brand';
    await deleteBrandWithContents(brandId);
    await refreshBrands();
    pushToast(`Removed ${name}.`, 'neutral');
  };

  const handleSeedSample = async () => {
    if (!user || !isOwner) return;
    setSeeding(true);
    try {
      const brandId = await seedSampleBrand(user.uid);
      await refreshBrands(brandId);
      pushToast('Loaded sample brand Maison Verre.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not load sample brand.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleUploaded = (created: VisualDoc[]) => {
    setVisuals((prev) => sortVisuals([...created, ...prev]));
    if (created[0]?.type === 'story' && viewMode === 'grid') {
      // keep user in grid so they immediately see the new story highlight ring
    }
  };

  const handleSaveVisualChanges = async (visualId: string, patch: UpdateVisualDetailsInput) => {
    if (!activeBrand || !isOwner) return;
    await updateVisualDetails(activeBrand.id, visualId, patch);
    setVisuals((prev) =>
      sortVisuals(prev.map((v) => (v.id === visualId ? { ...v, ...patch } : v)))
    );
    pushToast('Saved changes.', 'success');
  };

  const handleSaveCaption = async (visualId: string, caption: string) => {
    if (!activeBrand) return;
    const savedCaption = await updateVisualCaption(activeBrand.id, visualId, caption);
    setVisuals((prev) =>
      prev.map((v) => (v.id === visualId ? { ...v, caption: savedCaption } : v))
    );
    pushToast('Caption saved.', 'success');
  };

  const handleUpdateApproval = async (
    visualId: string,
    status: ApprovalStatus,
    note?: string
  ) => {
    if (!activeBrand) return;
    const current = visuals.find((v) => v.id === visualId);
    const nextNote = note !== undefined ? note : current?.reviewNote ?? '';
    const reviewedAtIso = await updateVisualApproval(
      activeBrand.id,
      visualId,
      status,
      reviewerLabel,
      nextNote
    );
    setVisuals((prev) =>
      prev.map((v) =>
        v.id === visualId
          ? {
              ...v,
              status,
              reviewNote: nextNote,
              reviewedBy: reviewerLabel,
              reviewedAtIso,
            }
          : v
      )
    );
    const wasApproved = current?.status === 'approved';
    pushToast(
      status === 'approved'
        ? 'Marked as approved.'
        : status === 'changes_requested'
          ? 'Requested changes.'
          : wasApproved && status === 'pending'
            ? 'Marked as unapproved.'
            : `Status set to ${STATUS_LABELS[status]}.`,
      status === 'approved' ? 'success' : 'neutral'
    );
  };

  const handleDeleteVisual = async (visual: VisualDoc) => {
    if (!activeBrand || !isOwner) return;
    await deleteVisual(activeBrand.id, visual);
    setVisuals((prev) => prev.filter((v) => v.id !== visual.id));
    if (selectedVisualId === visual.id) setSelectedVisualId(null);
    pushToast(`Removed ${visual.type}.`, 'neutral');
  };

  const cancelReorderMode = useCallback(() => {
    draggedIdRef.current = null;
    setReordering(false);
    setDraftOrderIds([]);
    setDraggedId(null);
    setDragOverId(null);
  }, []);

  const enterReorderMode = () => {
    if (!isOwner || allPostVisuals.length < 2) return;
    draggedIdRef.current = null;
    setStatusFilter('all');
    setSearchQuery('');
    setDraftOrderIds(allPostVisuals.map((v) => v.id));
    setDraggedId(null);
    setDragOverId(null);
    setReordering(true);
  };

  const buildCompleteOrderIds = useCallback(
    (prev: string[]) => {
      const validIds = new Set(allPostVisuals.map((v) => v.id));
      const result: string[] = [];
      const seen = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id) && !seen.has(id)) {
          result.push(id);
          seen.add(id);
        }
      }
      for (const v of allPostVisuals) {
        if (!seen.has(v.id)) {
          result.push(v.id);
        }
      }
      return result;
    },
    [allPostVisuals]
  );

  const moveDraftPost = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
    setDraftOrderIds((prev) => {
      const next = buildCompleteOrderIds(prev);
      if (fromIndex >= next.length || toIndex >= next.length) return next;
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleDropPost = (targetId: string, transferredId?: string) => {
    const sourceId = transferredId || draggedIdRef.current || draggedId;
    draggedIdRef.current = null;
    setDraggedId(null);
    setDragOverId(null);
    if (!sourceId || sourceId === targetId) return;
    setDraftOrderIds((prev) => {
      const next = buildCompleteOrderIds(prev);
      const fromIndex = next.indexOf(sourceId);
      const toIndex = next.indexOf(targetId);
      if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return next;
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleSaveGridOrder = async () => {
    if (!activeBrand || !isOwner || savingOrder) return;
    if (!hasOrderChanges) {
      cancelReorderMode();
      return;
    }
    const orderedIds = displayedGridPosts.map((v) => v.id);
    setSavingOrder(true);
    try {
      const nextOrders = await savePostsGridOrder(activeBrand.id, orderedIds, visuals);
      setVisuals((prev) =>
        sortVisuals(
          prev.map((v) =>
            nextOrders.has(v.id) ? { ...v, gridOrder: nextOrders.get(v.id) } : v
          )
        )
      );
      cancelReorderMode();
      pushToast('Grid order saved.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not save grid order.', 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleResetGridOrder = async () => {
    if (!activeBrand || !isOwner || savingOrder) return;
    setSavingOrder(true);
    try {
      await resetPostsGridOrder(activeBrand.id, visuals);
      setVisuals((prev) =>
        sortVisuals(
          prev.map((v) => {
            if (v.type !== 'post' || typeof v.gridOrder !== 'number') return v;
            const copy = { ...v };
            delete copy.gridOrder;
            return copy;
          })
        )
      );
      cancelReorderMode();
      pushToast('Reset to date order.', 'neutral');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not reset grid order.', 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const openUpload = (type: VisualType = 'post', date?: string) => {
    if (!isOwner) return;
    if (reordering) cancelReorderMode();
    setUploadDefaultType(type);
    setUploadDefaultDate(date);
    setUploadOpen(true);
  };

  const copyCaption = async (visual: VisualDoc) => {
    const text = [visual.caption, visual.hashtags].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(visual.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      pushToast('Clipboard unavailable in this browser context.', 'error');
    }
  };

  const selectBrandTab = useCallback(
    (brandId: string) => {
      if (brandId === activeBrandId) return;
      setActiveBrandId(brandId);
      setVisuals([]);
      setVisualsLoading(true);
      setSelectedVisualId(null);
      setStoryViewerIndex(null);
      cancelReorderMode();
    },
    [activeBrandId, cancelReorderMode]
  );

  const handleSignOut = async () => {
    setUploadOpen(false);
    setBrandModalOpen(false);
    cancelReorderMode();
    await signOutUser();
  };

  const handleOwnerSignIn = async () => {
    setDismissedAuthError(null);
    await signIn();
  };

  const handleCopyHost = async () => {
    if (!unauthorizedHost) return;
    try {
      await navigator.clipboard.writeText(unauthorizedHost);
      setCopiedHost(true);
      setTimeout(() => setCopiedHost(false), 1800);
    } catch {
      pushToast('Clipboard unavailable in this browser context.', 'error');
    }
  };

  const showAuthErrorBanner = Boolean(authError && dismissedAuthError !== authError);

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="min-h-screen bg-[#09090B] text-zinc-100 transition-colors duration-300"
        style={{
          backgroundImage: activeBrand
            ? `radial-gradient(ellipse 75% 42% at 50% 0%, ${hexWithAlpha(themeHex, 0.14)}, transparent 70%)`
            : undefined,
        }}
      >
        {/* Top Bar Contract: clean 3-zone header */}
        <header className="sticky top-0 z-30 border-b border-zinc-900 bg-[#09090B]/88 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-10">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Home"
              className="flex shrink-0 items-center transition-opacity hover:opacity-85"
            >
              <Image
                src="/assets/aistudio/logo-white_a463b195.png"
                alt="Logo"
                width={617}
                height={485}
                priority
                referrerPolicy="no-referrer"
                className="h-9 w-auto object-contain"
              />
            </button>

            <div className="hidden min-w-0 items-center gap-2 text-xs text-zinc-500 md:flex">
              {activeBrand ? (
                <>
                  <span className="truncate text-zinc-200">{activeBrand.name}</span>
                  <span aria-hidden="true">/</span>
                  <span>{isOwner ? 'Admin' : 'Review'}</span>
                </>
              ) : (
                <span>{isOwner ? 'Admin workspace' : 'Content review'}</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isOwner ? (
                <>
                  {activeBrand && (
                    <button
                      type="button"
                      onClick={() => openUpload(viewMode === 'stories' ? 'story' : 'post')}
                      style={{ backgroundColor: themeHex, color: themeInk }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title="Sign out"
                    aria-label="Sign out"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800/80 text-zinc-400 transition-colors hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100 shrink-0"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : user ? (
                <>
                  <span className="hidden text-xs text-zinc-500 sm:inline">Review access</span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title="Sign out"
                    aria-label="Sign out"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800/80 text-zinc-400 transition-colors hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100 shrink-0"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleOwnerSignIn}
                  disabled={signingIn}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#121216] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{signingIn ? 'Signing in…' : 'Admin sign in'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Brand Navigation Tabs Bar */}
          <div className="border-t border-zinc-900/90 bg-[#0B0B0E]/90">
            <div className="no-scrollbar mx-auto flex max-w-[1360px] items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-10">
              {brands.map((brand) => {
                const active = brand.id === activeBrandId;
                const brandHex = normalizeHexColor(brand.accentColor) ?? '#D4A373';
                const brandInk = getReadableInk(brandHex);
                return (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() => selectBrandTab(brand.id)}
                    className={`relative flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active ? 'text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full text-[10px] font-semibold"
                      style={{ backgroundColor: brandHex, color: brandInk }}
                    >
                      {brand.avatarUrl ? (
                        <img
                          src={brand.avatarUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(brand.name).slice(0, 1)
                      )}
                    </span>
                    <span className="max-w-[140px] truncate">{brand.name}</span>
                    {active && (
                      <motion.span
                        layoutId="active-brand-underline"
                        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                        className="absolute inset-x-0 bottom-0 h-0.5"
                        style={{ backgroundColor: brandHex }}
                      />
                    )}
                  </button>
                );
              })}

              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setBrandModalMode('create');
                    setBrandModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-100 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Brand
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-10">
          {showAuthErrorBanner && (
            <div className="mb-6 flex flex-col gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p>{authError}</p>
                {unauthorizedHost && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <code className="rounded bg-black/40 px-2 py-0.5 font-mono text-[11px] text-zinc-100">
                      {unauthorizedHost}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyHost}
                      className="inline-flex items-center gap-1 rounded border border-rose-400/30 px-2 py-0.5 text-[11px] font-medium text-rose-100 hover:bg-rose-500/20"
                    >
                      {copiedHost ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                      {copiedHost ? 'Copied' : 'Copy domain'}
                    </button>
                    <a
                      href={FIREBASE_AUTH_SETTINGS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-100 underline underline-offset-2 hover:text-white"
                    >
                      Authorized domains
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDismissedAuthError(authError)}
                aria-label="Dismiss sign-in notice"
                className="self-start rounded-md p-1 text-rose-200/80 hover:bg-rose-500/20 hover:text-white sm:self-center"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {user && !isOwner && (
            <div className="mb-6 rounded-xl border border-zinc-800 bg-[#101014] px-4 py-2.5 text-xs text-zinc-400">
              You can approve visuals and leave feedback. Adding or editing content is restricted to admin.
            </div>
          )}

          {loadError && (
            <div className="mb-6 rounded-lg border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
              {loadError}
            </div>
          )}

          {brandsLoading && brands.length === 0 ? (
            <div className="space-y-8">
              <div className="flex items-center gap-6">
                <div className="h-20 w-20 animate-pulse rounded-full bg-zinc-900" />
                <div className="space-y-2.5">
                  <div className="h-5 w-44 animate-pulse rounded bg-zinc-900" />
                  <div className="h-3.5 w-72 animate-pulse rounded bg-zinc-900" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="aspect-[3/4] animate-pulse rounded bg-zinc-900" />
                ))}
              </div>
            </div>
          ) : !activeBrand ? (
            /* Empty State: No brands yet */
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto mt-10 max-w-2xl rounded-2xl border border-zinc-800/80 bg-[#101014] p-8 text-center sm:p-12"
            >
              <div className="mx-auto mb-5 grid w-48 grid-cols-3 gap-1.5">
                {['/images/sample_post_perfume.jpg', '/images/sample_post_botanical.jpg', '/images/sample_post_atelier.jpg'].map((src) => (
                  <div key={src} className="aspect-[3/4] overflow-hidden rounded bg-zinc-900 opacity-85">
                    <img src={src} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  </div>
                ))}
              </div>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-50 [text-wrap:balance]">
                {isOwner ? 'Add your first brand to begin planning' : 'No brands published yet'}
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-400">
                {isOwner
                  ? 'Each brand gets its own tab, custom hex theme, 3:4 Instagram grid preview, story reel, posting calendar, and shareable link stored in Firebase.'
                  : 'Content planned and published by the admin will appear here automatically.'}
              </p>
              {isOwner && (
                <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      setBrandModalMode('create');
                      setBrandModalOpen(true);
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-100 px-5 text-xs font-medium text-zinc-950 transition-colors hover:bg-white whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Brand
                  </button>
                  <button
                    type="button"
                    onClick={handleSeedSample}
                    disabled={seeding}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    {seeding ? 'Creating sample…' : 'Load sample brand'}
                  </button>
                </div>
              )}
            </motion.div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeBrand.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-8"
              >
                {/* Instagram Profile Header */}
                <section className="flex flex-col gap-6 border-b border-zinc-900 pb-8 md:flex-row md:items-start md:justify-between">
                  <div className="flex items-start gap-5 sm:gap-7">
                    <div
                      className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full text-xl font-semibold ring-2 ring-offset-4 ring-offset-[#09090B] sm:h-24 sm:w-24"
                      style={{
                        backgroundColor: activeBrand.avatarUrl ? '#18181b' : themeHex,
                        color: themeInk,
                        boxShadow: `0 0 0 2px ${hexWithAlpha(themeHex, 0.65)}, 0 0 28px ${hexWithAlpha(themeHex, 0.18)}`,
                      }}
                    >
                      {activeBrand.avatarUrl ? (
                        <img
                          src={activeBrand.avatarUrl}
                          alt={activeBrand.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(activeBrand.name)
                      )}
                    </div>

                    <div className="min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h1 className="font-display text-xl font-semibold tracking-tight text-zinc-50 sm:text-2xl">
                          {activeBrand.name}
                        </h1>
                        <span className="text-sm text-zinc-400">@{activeBrand.handle}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 font-mono-tabular">
                        <span>
                          <strong className="font-semibold text-zinc-100">{stats.posts}</strong> posts
                        </span>
                        <span>
                          <strong className="font-semibold text-zinc-100">{stats.stories}</strong> stories
                        </span>
                        {activeBrand.followersLabel && (
                          <span>
                            <strong className="font-semibold text-zinc-100">
                              {activeBrand.followersLabel}
                            </strong>{' '}
                            followers
                          </span>
                        )}
                        <span aria-hidden="true" className="text-zinc-800">
                          |
                        </span>
                        <span className="text-emerald-400">{stats.approved} approved</span>
                        <span className="text-amber-400">{stats.pending} pending</span>
                      </div>

                      {activeBrand.category && (
                        <p className="text-xs font-medium text-zinc-500">
                          {activeBrand.category}
                        </p>
                      )}

                      {activeBrand.bio && (
                        <p className="max-w-xl text-sm leading-relaxed text-zinc-300">
                          {activeBrand.bio}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Brand Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShareOpen(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#121216] px-3.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 whitespace-nowrap"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </button>
                    {isOwner && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setBrandModalMode('edit');
                            setBrandModalOpen(true);
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#121216] px-3.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900 whitespace-nowrap"
                        >
                          <Settings2 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openUpload('post')}
                          style={{ backgroundColor: themeHex, color: themeInk }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Visual
                        </button>
                      </>
                    )}
                  </div>
                </section>

                {/* Instagram Story Highlights Strip */}
                {(storyVisuals.length > 0 || isOwner) && (
                  <section aria-label="Planned Instagram Stories">
                    <div className="no-scrollbar flex items-start gap-5 overflow-x-auto pb-1">
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => openUpload('story')}
                          className="group flex w-16 shrink-0 flex-col items-center gap-2 text-center"
                        >
                          <span className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-zinc-700 bg-zinc-900/60 text-zinc-400 transition-colors group-hover:border-zinc-400 group-hover:text-zinc-100">
                            <Plus className="h-5 w-5" />
                          </span>
                          <span className="w-full truncate text-[11px] text-zinc-400 group-hover:text-zinc-200">
                            New Story
                          </span>
                        </button>
                      )}

                      {storyVisuals.map((story, idx) => (
                        <button
                          key={story.id}
                          type="button"
                          onClick={() => setStoryViewerIndex(idx)}
                          className="group flex w-16 shrink-0 flex-col items-center gap-2 text-center"
                        >
                          <span className="relative inline-flex">
                            <span
                              className={`rounded-full bg-gradient-to-tr p-[2.5px] transition-transform duration-200 group-hover:scale-105 ${STATUS_RING_CLASSES[story.status]}`}
                            >
                              <span className="block h-[59px] w-[59px] overflow-hidden rounded-full border-2 border-[#09090B] bg-zinc-900">
                                <MediaImage
                                  brandId={activeBrand.id}
                                  mediaSource={story.mediaSource}
                                  mediaId={story.mediaId}
                                  mediaUrl={story.mediaUrl}
                                  alt="Story preview"
                                  className="h-full w-full object-cover"
                                />
                              </span>
                            </span>
                            {hasComment(story) && (
                              <span
                                className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-yellow-400 ring-2 ring-[#09090B]"
                                title="Has comments"
                                aria-label="Has comments"
                              />
                            )}
                          </span>
                          <div className="w-full space-y-0.5">
                            <p className="truncate text-[11px] font-medium text-zinc-200">
                              {formatDisplayDate(story.postingDate)}
                            </p>
                            <p className={`text-[10px] ${STATUS_TEXT_CLASSES[story.status]}`}>
                              {STATUS_LABELS[story.status]}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Toolbar: View Switcher, Filters, Search */}
                <section className="flex flex-col gap-3 border-b border-zinc-900 pb-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* View Mode Switcher */}
                  <div className="flex items-center gap-1 self-start rounded-lg bg-[#121216] p-1 border border-zinc-800/80">
                    {(
                      [
                        { id: 'grid', label: 'Grid', icon: Grid3X3 },
                        { id: 'feed', label: 'Feed', icon: Rows3 },
                        { id: 'stories', label: 'Stories', icon: Smartphone },
                        { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
                      ] as const
                    ).map((tab) => {
                      const Icon = tab.icon;
                      const active = viewMode === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            if (tab.id !== 'grid' && reordering) cancelReorderMode();
                            setViewMode(tab.id);
                          }}
                          className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            active ? '' : 'text-zinc-400 hover:text-zinc-100'
                          }`}
                          style={active ? { color: themeInk } : undefined}
                        >
                          {active && (
                            <motion.span
                              layoutId="view-switcher-pill"
                              transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                              className="absolute inset-0 rounded-md"
                              style={{ backgroundColor: themeHex }}
                            />
                          )}
                          <Icon className="relative z-10 h-3.5 w-3.5" />
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Filters & Search */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1 text-xs">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'pending', label: 'Pending' },
                          { id: 'approved', label: 'Approved' },
                          { id: 'draft', label: 'Draft' },
                        ] as const
                      ).map((f) => {
                        const active = statusFilter === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setStatusFilter(f.id)}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              active
                                ? 'text-zinc-50'
                                : 'border-transparent text-zinc-500 hover:text-zinc-300'
                            }`}
                            style={
                              active
                                ? {
                                    backgroundColor: hexWithAlpha(themeHex, 0.18),
                                    borderColor: hexWithAlpha(themeHex, 0.4),
                                  }
                                : undefined
                            }
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative flex-1 sm:w-48 sm:flex-none">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        disabled={reordering}
                        placeholder="Search captions…"
                        aria-label="Search visuals"
                        className="h-8 w-full rounded-lg border border-zinc-800/80 bg-[#121216] pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none disabled:opacity-50"
                      />
                    </div>

                    {isOwner && viewMode === 'grid' && allPostVisuals.length > 1 && (
                      <button
                        type="button"
                        onClick={reordering ? cancelReorderMode : enterReorderMode}
                        disabled={savingOrder}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                          reordering
                            ? 'text-zinc-50'
                            : 'border-zinc-800/80 bg-[#121216] text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100'
                        }`}
                        style={
                          reordering
                            ? {
                                backgroundColor: hexWithAlpha(themeHex, 0.18),
                                borderColor: hexWithAlpha(themeHex, 0.45),
                              }
                            : undefined
                        }
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" />
                        <span>{reordering ? 'Done' : 'Reorder'}</span>
                      </button>
                    )}
                  </div>
                </section>

                {/* Main View Body */}
                {visualsLoading ? (
                  <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="aspect-[3/4] animate-pulse rounded bg-zinc-900"
                      />
                    ))}
                  </div>
                ) : viewMode === 'calendar' ? (
                  <CalendarView
                    brand={activeBrand}
                    visuals={filteredVisuals}
                    isOwner={isOwner}
                    onSelectVisual={(v) => setSelectedVisualId(v.id)}
                    onQuickAddDate={(iso) => openUpload('post', iso)}
                    hasComment={isOwner ? hasComment : undefined}
                  />
                ) : viewMode === 'stories' ? (
                  filteredStoryVisuals.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-800 bg-[#0E0E12] px-6 py-16 text-center">
                      <p className="font-display text-sm font-semibold text-zinc-200">
                        No stories planned yet
                      </p>
                      <p className="mt-1.5 text-xs text-zinc-500">
                        Upload vertical 9:16 story frames to preview them with stakeholders.
                      </p>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => openUpload('story')}
                          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 hover:bg-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Upload Story
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                      {filteredStoryVisuals.map((story) => {
                        const viewerIdx = storyVisuals.findIndex((s) => s.id === story.id);
                        return (
                          <motion.div
                            layout
                            key={story.id}
                            className="group relative flex flex-col overflow-hidden rounded-xl border border-zinc-800/80 bg-[#101014]"
                          >
                            <button
                              type="button"
                              onClick={() => setStoryViewerIndex(viewerIdx >= 0 ? viewerIdx : 0)}
                              className="relative aspect-[9/16] w-full overflow-hidden bg-zinc-950 text-left"
                            >
                              <MediaImage
                                brandId={activeBrand.id}
                                mediaSource={story.mediaSource}
                                mediaId={story.mediaId}
                                mediaUrl={story.mediaUrl}
                                alt={story.caption || 'Story frame'}
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                              />
                              {hasComment(story) && (
                                <span
                                  className="pointer-events-none absolute left-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-yellow-400 shadow-sm ring-2 ring-black/60"
                                  title="Has comments"
                                  aria-label="Has comments"
                                />
                              )}
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-3 pt-10">
                                <p className="font-mono-tabular text-[11px] text-zinc-200">
                                  {formatScheduleLabel(story.postingDate, story.postingTime)}
                                </p>
                              </div>
                            </button>

                            <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-medium ${STATUS_TEXT_CLASSES[story.status]}`}
                              >
                                <StatusIcon status={story.status} className="h-3 w-3" />
                                {STATUS_LABELS[story.status]}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateApproval(story.id, 'approved')}
                                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                                    story.status === 'approved'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                                  }`}
                                >
                                  {story.status === 'approved' ? 'Approved' : 'Approve'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedVisualId(story.id)}
                                  className="rounded px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                                >
                                  Details
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )
                ) : viewMode === 'feed' ? (
                  postVisuals.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-800 bg-[#0E0E12] px-6 py-16 text-center">
                      <p className="font-display text-sm font-semibold text-zinc-200">
                        No posts match this view
                      </p>
                      <p className="mt-1.5 text-xs text-zinc-500">
                        Adjust your filter or upload a new Instagram post.
                      </p>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => openUpload('post')}
                          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 hover:bg-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Upload Post
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="mx-auto flex max-w-[500px] flex-col gap-8">
                      {postVisuals.map((post) => (
                        <article
                          key={post.id}
                          className="overflow-hidden rounded-xl border border-zinc-800/80 bg-[#101014]"
                        >
                          {/* IG Post Header */}
                          <div className="flex items-center justify-between gap-3 px-4 py-3">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold text-zinc-950"
                                style={{ backgroundColor: activeBrand.accentColor }}
                              >
                                {activeBrand.avatarUrl ? (
                                  <img
                                    src={activeBrand.avatarUrl}
                                    alt={activeBrand.name}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  getInitials(activeBrand.name).slice(0, 1)
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-zinc-100">
                                  @{activeBrand.handle}
                                </p>
                                <p className="font-mono-tabular text-[11px] text-zinc-500">
                                  {formatScheduleLabel(post.postingDate, post.postingTime)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {hasComment(post) && (
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-yellow-400"
                                  title="Has comments"
                                  aria-label="Has comments"
                                />
                              )}
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-medium ${STATUS_TEXT_CLASSES[post.status]}`}
                              >
                                <StatusIcon status={post.status} className="h-3.5 w-3.5" />
                                {STATUS_LABELS[post.status]}
                              </span>
                            </div>
                          </div>

                          {/* Image / Carousel */}
                          {(() => {
                            const postSlides = getVisualSlides(post);
                            const frameClass = 'aspect-[3/4]';
                            if (postSlides.length > 1) {
                              return (
                                <CarouselFrame
                                  brandId={activeBrand.id}
                                  slides={postSlides}
                                  alt={post.caption || activeBrand.name}
                                  onSlideClick={() => setSelectedVisualId(post.id)}
                                  className={`w-full cursor-pointer ${frameClass}`}
                                />
                              );
                            }
                            return (
                              <button
                                type="button"
                                onClick={() => setSelectedVisualId(post.id)}
                                className={`block w-full overflow-hidden bg-zinc-950 ${frameClass}`}
                              >
                                <MediaImage
                                  brandId={activeBrand.id}
                                  mediaSource={post.mediaSource}
                                  mediaId={post.mediaId}
                                  mediaUrl={post.mediaUrl}
                                  alt={post.caption || activeBrand.name}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            );
                          })()}

                          {/* Caption & Actions */}
                          <div className="space-y-3 px-4 py-4">
                            <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
                              <span className="mr-1.5 font-semibold text-zinc-50">
                                {activeBrand.handle}
                              </span>
                              {post.caption || (
                                <span className="text-zinc-500">No caption added yet.</span>
                              )}
                            </p>
                            {post.hashtags && (
                              <p className="text-xs leading-relaxed text-zinc-400">
                                {post.hashtags}
                              </p>
                            )}
                            {post.reviewNote && (
                              <div className="rounded-lg border border-zinc-800 bg-[#0A0A0D] px-3 py-2 text-xs text-zinc-300">
                                <span className="font-medium text-zinc-500">
                                  Comment ({post.reviewedBy || 'Reviewer'}):{' '}
                                </span>
                                {post.reviewNote}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateApproval(post.id, 'approved')}
                                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                                    post.status === 'approved'
                                      ? 'bg-emerald-500 text-zinc-950'
                                      : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                  }`}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {post.status === 'approved' ? 'Approved' : 'Approve'}
                                </button>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => copyCaption(post)}
                                  className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
                                  aria-label="Copy caption"
                                >
                                  {copiedId === post.id ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedVisualId(post.id)}
                                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                                >
                                  Open
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )
                ) : (
                  /* Default: Authentic 3-column Instagram Profile Grid */
                  displayedGridPosts.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-800 bg-[#0E0E12] px-6 py-20 text-center">
                      <p className="font-display text-sm font-semibold text-zinc-200">
                        {visuals.length === 0
                          ? isOwner
                            ? `Start building ${activeBrand.name}’s grid`
                            : `No posts published for ${activeBrand.name} yet`
                          : 'No posts match your current filter'}
                      </p>
                      <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-500">
                        {visuals.length === 0
                          ? isOwner
                            ? 'Upload posts and stories with posting dates and captions. Everything is saved in Firebase.'
                            : 'Scheduled posts added by the admin will appear here.'
                          : 'Try clearing the search query or selecting All statuses.'}
                      </p>
                      {isOwner && visuals.length === 0 && (
                        <div className="mt-5 flex items-center justify-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => openUpload('post')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition-colors hover:bg-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Upload Post
                          </button>
                          <button
                            type="button"
                            onClick={() => openUpload('story')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800"
                          >
                            Upload Story
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {reordering && (
                        <div className="flex flex-col gap-2.5 rounded-xl border border-zinc-800 bg-[#101014] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-2 text-xs text-zinc-300">
                            <GripVertical className="h-4 w-4 shrink-0 text-zinc-500" />
                            <span>Drag posts or use arrows to reorder your grid.</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {hasCustomGridOrder && (
                              <button
                                type="button"
                                onClick={handleResetGridOrder}
                                disabled={savingOrder}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 px-2.5 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100 disabled:opacity-50 whitespace-nowrap"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Reset order
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={cancelReorderMode}
                              disabled={savingOrder}
                              className="inline-flex h-8 items-center rounded-lg border border-zinc-800 px-3 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-900 disabled:opacity-50 whitespace-nowrap"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveGridOrder}
                              disabled={savingOrder || !hasOrderChanges}
                              style={{ backgroundColor: themeHex, color: themeInk }}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-opacity hover:opacity-90 disabled:opacity-45 whitespace-nowrap"
                            >
                              <Check className="h-3.5 w-3.5" />
                              {savingOrder ? 'Saving…' : 'Save order'}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
                        {displayedGridPosts.map((post, idx) => {
                          const slideCount = getVisualSlides(post).length;
                          const isCarousel = slideCount > 1;
                          const isDragging = reordering && draggedId === post.id;
                          const isDropTarget =
                            reordering && dragOverId === post.id && draggedId !== post.id;

                          return (
                            <div
                              key={post.id}
                              draggable={reordering && !savingOrder}
                              onDragStart={
                                reordering
                                  ? (e) => {
                                      e.dataTransfer.effectAllowed = 'move';
                                      e.dataTransfer.setData('text/plain', post.id);
                                      draggedIdRef.current = post.id;
                                      const id = post.id;
                                      requestAnimationFrame(() => {
                                        if (draggedIdRef.current === id) {
                                          setDraggedId(id);
                                        }
                                      });
                                    }
                                  : undefined
                              }
                              onDragEnter={
                                reordering
                                  ? (e) => {
                                      e.preventDefault();
                                      if (draggedIdRef.current !== post.id && dragOverId !== post.id) {
                                        setDragOverId(post.id);
                                      }
                                    }
                                  : undefined
                              }
                              onDragOver={
                                reordering
                                  ? (e) => {
                                      e.preventDefault();
                                      e.dataTransfer.dropEffect = 'move';
                                      if (draggedIdRef.current !== post.id && dragOverId !== post.id) {
                                        setDragOverId(post.id);
                                      }
                                    }
                                  : undefined
                              }
                              onDragLeave={
                                reordering
                                  ? (e) => {
                                      if (
                                        !e.currentTarget.contains(e.relatedTarget as Node | null) &&
                                        dragOverId === post.id
                                      ) {
                                        setDragOverId(null);
                                      }
                                    }
                                  : undefined
                              }
                              onDrop={
                                reordering
                                  ? (e) => {
                                      e.preventDefault();
                                      const transferred = e.dataTransfer.getData('text/plain');
                                      handleDropPost(post.id, transferred);
                                    }
                                  : undefined
                              }
                              onDragEnd={
                                reordering
                                  ? () => {
                                      draggedIdRef.current = null;
                                      setDraggedId(null);
                                      setDragOverId(null);
                                    }
                                  : undefined
                              }
                              className={`group relative aspect-[3/4] overflow-hidden bg-zinc-950 ${
                                reordering
                                  ? savingOrder
                                    ? 'select-none cursor-wait'
                                    : 'select-none cursor-grab active:cursor-grabbing'
                                  : ''
                              }`}
                            >
                              {/* Stable MediaImage keeps every post visible across mode changes and swaps */}
                              <MediaImage
                                brandId={activeBrand.id}
                                mediaSource={post.mediaSource}
                                mediaId={post.mediaId}
                                mediaUrl={post.mediaUrl}
                                alt={post.caption || activeBrand.name}
                                draggable={false}
                                className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
                                  reordering
                                    ? ''
                                    : 'transition-transform duration-500 ease-out group-hover:scale-[1.03]'
                                }`}
                              />

                              {reordering ? (
                                <>
                                  <div
                                    className={`pointer-events-none absolute inset-0 ${
                                      isDragging
                                        ? 'bg-black/55'
                                        : isDropTarget
                                          ? 'bg-black/20'
                                          : 'bg-black/25'
                                    }`}
                                    style={
                                      isDropTarget
                                        ? {
                                            boxShadow: `inset 0 0 0 3px ${themeHex}`,
                                          }
                                        : undefined
                                    }
                                  />

                                  <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-1.5 sm:p-2.5">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className="inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 font-mono-tabular text-[11px] font-semibold shadow-sm"
                                        style={{ backgroundColor: themeHex, color: themeInk }}
                                      >
                                        {idx + 1}
                                      </span>
                                      {hasComment(post) && (
                                        <span
                                          className="h-2.5 w-2.5 shrink-0 rounded-full bg-yellow-400 shadow-sm ring-2 ring-black/60"
                                          title="Has comments"
                                          aria-label="Has comments"
                                        />
                                      )}
                                    </div>
                                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-black/60 text-zinc-100 backdrop-blur-sm">
                                      <GripVertical className="h-3.5 w-3.5" />
                                    </span>
                                  </div>

                                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-1.5 pt-8 sm:p-2.5">
                                    <button
                                      type="button"
                                      draggable={false}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        moveDraftPost(idx, idx - 1);
                                      }}
                                      disabled={savingOrder || idx === 0}
                                      aria-label={`Move post ${idx + 1} earlier`}
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/75 text-zinc-100 backdrop-blur-sm transition-colors hover:bg-zinc-800 disabled:opacity-30 sm:h-8 sm:w-8"
                                    >
                                      <ChevronLeft className="h-4 w-4" />
                                    </button>
                                    <span className="hidden truncate font-mono-tabular text-[10px] text-zinc-200 sm:inline">
                                      {post.postingDate ? formatDisplayDate(post.postingDate) : 'Unscheduled'}
                                    </span>
                                    <button
                                      type="button"
                                      draggable={false}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        moveDraftPost(idx, idx + 1);
                                      }}
                                      disabled={savingOrder || idx === displayedGridPosts.length - 1}
                                      aria-label={`Move post ${idx + 1} later`}
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/75 text-zinc-100 backdrop-blur-sm transition-colors hover:bg-zinc-800 disabled:opacity-30 sm:h-8 sm:w-8"
                                    >
                                      <ChevronRight className="h-4 w-4" />
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedVisualId(post.id)}
                                    className="absolute inset-0 block h-full w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-100"
                                    aria-label={`Inspect ${isCarousel ? `carousel (${slideCount} slides)` : 'post'}${post.postingDate ? ` scheduled ${post.postingDate}` : ''}`}
                                  >
                                    {hasComment(post) && (
                                      <span
                                        className="pointer-events-none absolute left-2 top-2 h-2.5 w-2.5 rounded-full bg-yellow-400 shadow-sm ring-2 ring-black/60"
                                        title="Has comments"
                                        aria-label="Has comments"
                                      />
                                    )}
                                    {isCarousel && (
                                      <span
                                        className="pointer-events-none absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-0"
                                        aria-hidden="true"
                                      >
                                        <Layers className="h-3.5 w-3.5" />
                                      </span>
                                    )}

                                    {/* Resting subtle bottom scrim with date & approval state */}
                                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-2 pb-1.5 pt-6 text-[10px] transition-opacity duration-200 group-hover:opacity-0 sm:gap-2 sm:px-3 sm:pb-2.5 sm:pt-10 sm:text-[11px]">
                                      <span className="truncate font-mono-tabular text-zinc-200">
                                        {post.postingDate ? formatDisplayDate(post.postingDate) : 'Unscheduled'}
                                      </span>
                                      <span
                                        className={`inline-flex shrink-0 items-center gap-1 font-medium ${STATUS_TEXT_CLASSES[post.status]}`}
                                      >
                                        <StatusIcon status={post.status} className="h-3 w-3" />
                                        <span className="hidden sm:inline">
                                          {STATUS_LABELS[post.status]}
                                        </span>
                                      </span>
                                    </div>
                                  </button>

                                  {/* Hover Quick Review Scrim */}
                                  <div className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-black/65 p-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 sm:p-3.5">
                                    <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                                      <span className="truncate font-mono-tabular text-[10px] text-zinc-200 sm:text-[11px]">
                                        {formatScheduleLabel(post.postingDate, post.postingTime)}
                                      </span>
                                      <span
                                        className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-medium sm:text-[11px] ${STATUS_TEXT_CLASSES[post.status]}`}
                                      >
                                        <StatusIcon status={post.status} className="h-3 w-3" />
                                        <span className="hidden sm:inline">{STATUS_LABELS[post.status]}</span>
                                      </span>
                                    </div>

                                    <div className="space-y-1.5 sm:space-y-2.5">
                                      {isCarousel && (
                                        <p className="inline-flex items-center gap-1 font-mono-tabular text-[10px] text-zinc-300">
                                          <Layers className="h-3 w-3" />
                                          {slideCount} slides
                                        </p>
                                      )}
                                      <p
                                        onClick={() => setSelectedVisualId(post.id)}
                                        className="pointer-events-auto line-clamp-2 cursor-pointer text-[11px] leading-relaxed text-zinc-100 sm:line-clamp-3 sm:text-xs"
                                      >
                                        {post.caption || 'Click to open details.'}
                                      </p>
                                      <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleUpdateApproval(
                                              post.id,
                                              post.status === 'approved' ? 'pending' : 'approved'
                                            );
                                          }}
                                          className={`inline-flex flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-medium transition-colors whitespace-nowrap sm:px-2.5 sm:py-1.5 sm:text-[11px] ${
                                            post.status === 'approved'
                                              ? 'bg-emerald-500 text-zinc-950'
                                              : 'bg-zinc-100 text-zinc-950 hover:bg-white'
                                          }`}
                                        >
                                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                                          {post.status === 'approved' ? 'Approved' : 'Approve'}
                                        </button>
                                        {isOwner && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleDeleteVisual(post);
                                            }}
                                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-900/90 text-zinc-300 transition-colors hover:bg-rose-600 hover:text-white sm:h-7 sm:w-7"
                                            aria-label="Remove visual"
                                            title="Remove visual"
                                          >
                                            <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        {/* Modals */}
        <BrandModal
          open={brandModalOpen}
          mode={brandModalMode}
          initialBrand={brandModalMode === 'edit' ? activeBrand : null}
          onClose={() => setBrandModalOpen(false)}
          onSubmit={handleCreateOrEditBrand}
          onDelete={brandModalMode === 'edit' ? handleDeleteBrand : undefined}
        />

        <UploadVisualModal
          open={isOwner && uploadOpen}
          brand={activeBrand}
          userId={user?.uid ?? ''}
          defaultType={uploadDefaultType}
          defaultDate={uploadDefaultDate}
          onClose={() => setUploadOpen(false)}
          onUploaded={handleUploaded}
          onToast={pushToast}
        />

        <VisualDetailModal
          visual={selectedVisual}
          brand={activeBrand}
          isOwner={isOwner}
          reviewerLabel={reviewerLabel}
          onClose={() => setSelectedVisualId(null)}
          onSaveOwnerChanges={handleSaveVisualChanges}
          onSaveCaption={handleSaveCaption}
          onUpdateApproval={handleUpdateApproval}
          onDelete={handleDeleteVisual}
          onOpenStoryViewer={(v) => {
            const idx = storyVisuals.findIndex((s) => s.id === v.id);
            if (idx >= 0) {
              setSelectedVisualId(null);
              setStoryViewerIndex(idx);
            }
          }}
          onCommentsPresenceChange={handleCommentsPresenceChange}
        />

        <StoryViewerModal
          stories={storyVisuals}
          activeIndex={storyViewerIndex}
          brand={activeBrand}
          isOwner={isOwner}
          onChangeIndex={setStoryViewerIndex}
          onApprove={(visualId, status) => handleUpdateApproval(visualId, status)}
          onOpenDetail={(v) => setSelectedVisualId(v.id)}
        />

        <ShareModal
          open={shareOpen}
          brand={activeBrand}
          onClose={() => setShareOpen(false)}
        />

        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}
