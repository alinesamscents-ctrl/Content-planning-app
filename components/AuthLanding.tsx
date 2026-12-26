'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Clock, Copy, Check, ExternalLink } from 'lucide-react';
import { useFirebaseAuth } from './FirebaseProvider';
import { FIREBASE_AUTH_SETTINGS_URL } from '@/lib/firebase';

const SHOWCASE_POSTS = [
  {
    src: '/images/sample_post_perfume.jpg',
    label: 'Approved',
    date: 'Jan 12',
    status: 'approved' as const,
  },
  {
    src: '/images/sample_post_botanical.jpg',
    label: 'Pending',
    date: 'Jan 14',
    status: 'pending' as const,
  },
  {
    src: '/images/sample_post_atelier.jpg',
    label: 'Approved',
    date: 'Jan 16',
    status: 'approved' as const,
  },
  {
    src: '/images/sample_post_ceramics.jpg',
    label: 'Pending',
    date: 'Jan 19',
    status: 'pending' as const,
  },
];

export function AuthLanding() {
  const { signIn, signingIn, authError, unauthorizedHost } = useFirebaseAuth();
  const [copiedHost, setCopiedHost] = useState(false);

  const copyHost = async () => {
    if (!unauthorizedHost) return;
    try {
      await navigator.clipboard.writeText(unauthorizedHost);
      setCopiedHost(true);
      setTimeout(() => setCopiedHost(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      {/* Top Bar Contract: clean wordmark + single action */}
      <header className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 border-b border-zinc-900 px-6 py-5 lg:px-12">
        <span className="font-display text-lg font-semibold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
          Cadence
        </span>
        <button
          type="button"
          onClick={signIn}
          disabled={signingIn}
          className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition-colors hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Signing in…' : 'Sign in'}
        </button>
      </header>

      <main className="mx-auto grid max-w-[1360px] grid-cols-1 items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:gap-16 lg:px-12 lg:py-24">
        {/* Left: Calm editorial headline & primary sign-in */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5"
        >
          <p className="text-xs font-medium tracking-wide text-zinc-400">
            Multi-brand Instagram studio
          </p>
          <h1 className="mt-4 max-w-xl font-display text-[clamp(2.25rem,4vw,3.5rem)] font-semibold leading-[1.08] tracking-tight text-zinc-50 [text-wrap:balance]">
            Plan every grid, share for sign-off.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-zinc-400">
            Organize posts and stories across all your brands, schedule posting dates and captions, and collect stakeholder approvals in one quiet workspace saved in Firebase.
          </p>

          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={signIn}
              disabled={signingIn}
              className="inline-flex h-11 items-center justify-center gap-2.5 rounded-lg bg-zinc-100 px-6 text-sm font-medium text-zinc-950 transition-all hover:bg-white active:scale-[0.99] disabled:opacity-60 whitespace-nowrap"
            >
              <span>{signingIn ? 'Connecting to Google…' : 'Continue with Google'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {authError && (
            <div
              className="mt-4 max-w-md rounded-lg border border-rose-500/25 bg-rose-500/10 p-3.5 text-xs text-rose-200"
              role="alert"
            >
              <p className="leading-relaxed">{authError}</p>
              {unauthorizedHost && (
                <div className="mt-3 space-y-2 border-t border-rose-500/20 pt-2.5 text-[11px] text-zinc-300">
                  <p>
                    Add this domain under Firebase Console → Authentication → Settings → Authorized domains:
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate rounded bg-black/40 px-2 py-1 font-mono-tabular text-[11px] text-zinc-100">
                      {unauthorizedHost}
                    </code>
                    <button
                      type="button"
                      onClick={copyHost}
                      className="inline-flex shrink-0 items-center gap-1 rounded bg-zinc-100 px-2 py-1 text-[11px] font-medium text-zinc-950 hover:bg-white"
                    >
                      {copiedHost ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedHost ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <a
                    href={FIREBASE_AUTH_SETTINGS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-zinc-100 underline underline-offset-2 hover:text-white"
                  >
                    Open Firebase Authentication Settings
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          )}

          <div className="mt-12 grid grid-cols-3 gap-6 border-t border-zinc-900 pt-7">
            <div>
              <p className="font-display text-sm font-semibold text-zinc-100">Brand Tabs</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Add and switch between client accounts effortlessly.
              </p>
            </div>
            <div>
              <p className="font-display text-sm font-semibold text-zinc-100">Grid & Stories</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Preview 3:4 feeds, 9:16 stories, and monthly schedules.
              </p>
            </div>
            <div>
              <p className="font-display text-sm font-semibold text-zinc-100">Approvals</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Invite stakeholders to review and mark visuals approved.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Right: Authentic dark Instagram preview frame using generated studio assets */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7"
        >
          <div className="overflow-hidden rounded-xl border border-zinc-800/80 bg-[#101014] p-5 sm:p-6">
            {/* Mock brand profile header */}
            <div className="flex items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2 ring-[#D4A373]/70 ring-offset-2 ring-offset-[#101014]">
                  <img
                    src="/images/sample_post_perfume.jpg"
                    alt="Maison Verre"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-zinc-100">
                    Maison Verre
                  </p>
                  <p className="truncate text-xs text-zinc-400">
                    @maisonverre.studio · Fine Fragrance
                  </p>
                </div>
              </div>
              <div className="hidden items-center gap-4 text-xs text-zinc-400 sm:flex font-mono-tabular">
                <span>4 posts</span>
                <span aria-hidden="true" className="text-zinc-700">·</span>
                <span className="text-emerald-400">2 approved</span>
              </div>
            </div>

            {/* Grid + Story preview */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="grid grid-cols-2 gap-1.5 sm:col-span-8">
                {SHOWCASE_POSTS.map((post) => (
                  <div
                    key={post.src}
                    className="group relative aspect-[3/4] overflow-hidden rounded-md bg-zinc-900"
                  >
                    <img
                      src={post.src}
                      alt={`Editorial preview scheduled for ${post.date}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2.5 pb-2 pt-8 text-[11px]">
                      <span className="font-mono-tabular text-zinc-200">{post.date}</span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          post.status === 'approved' ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {post.status === 'approved' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {post.label}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-4">
                <div className="relative aspect-[9/16] flex-1 overflow-hidden rounded-md bg-zinc-900">
                  <img
                    src="/images/sample_story_ingredients.jpg"
                    alt="Vertical Instagram story preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-0 top-0 flex gap-1 p-2.5">
                    <span className="h-0.5 flex-1 rounded-full bg-white/90" />
                    <span className="h-0.5 flex-1 rounded-full bg-white/30" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3">
                    <p className="text-[11px] font-medium text-zinc-100">Story · Jan 15</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-zinc-300">
                      30% extrait concentration launching Thursday.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
