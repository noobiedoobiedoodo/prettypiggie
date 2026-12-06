'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ShoppingBag, Sparkles, Wand2 } from 'lucide-react';
import {
  DEFAULT_MOBILE_CAPABILITY,
  detectDeviceCapability,
} from '@/lib/deviceCapability';
import {
  PreorderBundleTierId,
  VibePresetId,
} from '@/data/preorderBundles';
import { DeviceCapabilityProfile } from '@/types/boutique';
import { InlineGlamAvatarStudio } from '@/components/preorder/InlineGlamAvatarStudio';
import { MakeoverStudioCore } from './MakeoverStudioCore';

type StandaloneEngineMode = 'instant-algorithm' | 'ai-pixar';

export function MakeoverStudio() {
  const router = useRouter();
  const [engineMode, setEngineMode] =
    useState<StandaloneEngineMode>('instant-algorithm');
  const [aiServerAvailable, setAiServerAvailable] = useState(false);
  const [capability, setCapability] = useState<DeviceCapabilityProfile>(
    DEFAULT_MOBILE_CAPABILITY
  );

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setCapability(detectDeviceCapability());
    });
    const probe = async () => {
      try {
        const res = await fetch('/api/makeover/health', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { configured?: boolean };
        if (!cancelled && data.configured) {
          setAiServerAvailable(true);
        }
      } catch {
        // Stay on zero-cost on-device algorithm
      }
    };
    void probe();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleNavigateToMatchedVault = useCallback(
    (
      tierId: PreorderBundleTierId,
      presetId: VibePresetId,
      _lookName?: string,
      _customShadeMap?: Record<string, string>,
      _openBagImmediately?: boolean
    ) => {
      void _lookName;
      void _customShadeMap;
      void _openBagImmediately;
      router.push(
        `/?vault=${encodeURIComponent(tierId)}&vibe=${encodeURIComponent(
          presetId
        )}#bundle-studio`
      );
    },
    [router]
  );

  const noopBurst = useCallback(() => {}, []);

  return (
    <div className="atelier-porcelain-bg piggie-scrollbar h-[100dvh] w-full overflow-y-auto overflow-x-hidden text-piggie-950">
      {/* Standalone Header — Zero /boutique Links! Routes Directly Back to / Preorder Atelier */}
      <header className="sticky top-0 z-30 border-b border-piggie-200/80 bg-white/90 px-3 pb-2.5 pt-[max(0.6rem,env(safe-area-inset-top))] backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          <Link
            href="/"
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-piggie-200 bg-white px-3 text-xs font-bold text-piggie-950 shadow-sm transition hover:bg-piggie-50 active:scale-95 sm:px-3.5"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">Preorder</span>
            <span className="hidden sm:inline">Preorder Atelier</span>
          </Link>

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <img
              src="/brand/prettypiggie-logo.png"
              alt="Pretty Piggie Makeup"
              className="h-8 w-8 shrink-0 rounded-full border border-piggie-200 bg-white object-contain p-0.5 sm:h-9 sm:w-9"
            />
            <span className="truncate font-serif text-sm font-bold sm:text-base">
              <span className="sm:hidden">Makeover Studio</span>
              <span className="hidden sm:inline">
                Pretty Piggie Makeover Studio
              </span>
            </span>
          </div>

          <Link
            href="/#bundle-studio"
            className="btn-luxury-sheen flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-piggie-950 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-piggie-800 active:scale-95"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-rosegold-champagne" />
            <span className="hidden sm:inline">Preorder Vaults</span>
            <span className="sm:hidden">Vaults</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-8">
        <div className="overflow-hidden rounded-[2rem] border-2 border-piggie-200/90 bg-white/95 shadow-luxury-glass backdrop-blur-xl">
          {/* Studio Title Strip — Pure Zero-Cost On-Device Algorithm Default (Optional AI Tab Only When Configured) */}
          <div className="flex flex-col gap-3 border-b border-piggie-100 bg-gradient-to-r from-piggie-50/95 via-white to-rosegold-light/45 px-5 py-4 sm:px-7 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-piggie-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-800">
                <Sparkles className="h-3.5 w-3.5 text-piggie-600" />
                <span>What&apos;s Your Pretty Piggie? • #MyPrettyPiggie</span>
              </span>
              <h1 className="mt-1.5 font-serif text-xl font-bold text-piggie-950 sm:text-2xl">
                Create &amp; Share Your Personalized Pretty Piggie Free
              </h1>
            </div>

            {aiServerAvailable && (
              <div
                role="tablist"
                aria-label="Pretty Piggie transformation engine"
                className="grid shrink-0 grid-cols-2 gap-1.5 rounded-2xl border border-piggie-200/90 bg-piggie-100/80 p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={engineMode === 'instant-algorithm'}
                  onClick={() => setEngineMode('instant-algorithm')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition active:scale-95 ${
                    engineMode === 'instant-algorithm'
                      ? 'bg-piggie-950 text-white shadow-md'
                      : 'text-piggie-800 hover:bg-white/70 hover:text-piggie-950'
                  }`}
                >
                  <Wand2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      engineMode === 'instant-algorithm'
                        ? 'text-rosegold-champagne'
                        : 'text-piggie-600'
                    }`}
                  />
                  <span>Instant Algorithm</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={engineMode === 'ai-pixar'}
                  onClick={() => setEngineMode('ai-pixar')}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition active:scale-95 ${
                    engineMode === 'ai-pixar'
                      ? 'bg-piggie-950 text-white shadow-md'
                      : 'text-piggie-800 hover:bg-white/70 hover:text-piggie-950'
                  }`}
                >
                  <Sparkles
                    className={`h-3.5 w-3.5 shrink-0 ${
                      engineMode === 'ai-pixar'
                        ? 'text-rosegold-champagne'
                        : 'text-piggie-600'
                    }`}
                  />
                  <span>AI Pixar Mode</span>
                </button>
              </div>
            )}
          </div>

          {engineMode === 'ai-pixar' && aiServerAvailable ? (
            <MakeoverStudioCore
              variant="embedded"
              onMatchPersonalityToVault={handleNavigateToMatchedVault}
              onSwitchToInstantAlgorithm={() =>
                setEngineMode('instant-algorithm')
              }
            />
          ) : (
            <InlineGlamAvatarStudio
              embeddedInUnifiedHub
              supportsWebGL={capability.supportsWebGL}
              prefersReducedMotion={capability.prefersReducedMotion}
              dpr={capability.dpr}
              onMatchAvatarToVault={handleNavigateToMatchedVault}
              onGlamBurst={noopBurst}
            />
          )}
        </div>
      </main>
    </div>
  );
}
