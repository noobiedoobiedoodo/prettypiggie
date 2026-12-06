'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, Wand2 } from 'lucide-react';
import {
  PreorderBundleTierId,
  VibePresetId,
} from '@/data/preorderBundles';
import { MakeoverPersonalityId } from '@/lib/makeoverStyles';
import {
  CharacterParameters,
  PiggieCollectionId,
} from '@/pretty-piggie/character/CharacterParameters';
import { PiggieStyleExtras } from '@/pretty-piggie/character/StyleExtras';
import { MakeoverStudioCore } from '@/components/makeover/MakeoverStudioCore';
import { InlineGlamAvatarStudio } from './InlineGlamAvatarStudio';

export type MakeoverHubEngineMode = 'instant-algorithm' | 'ai-pixar';

export interface UnifiedPreorderMakeoverSectionProps {
  supportsWebGL: boolean;
  prefersReducedMotion: boolean;
  dpr: [number, number];
  initialMode?: MakeoverHubEngineMode;
  initialChallengePersonality?: MakeoverPersonalityId | null;
  initialSharedAvatarParams?: CharacterParameters | null;
  initialSharedAvatarExtras?: PiggieStyleExtras | null;
  onMatchLookToVault: (
    tierId: PreorderBundleTierId,
    presetId: VibePresetId,
    lookName: string,
    customShadeMap?: Record<string, string>,
    openBagImmediately?: boolean
  ) => void;
  onGlamBurst: (clientX: number, clientY: number, hex?: string) => void;
}

export function UnifiedPreorderMakeoverSection({
  supportsWebGL,
  prefersReducedMotion,
  dpr,
  initialMode = 'instant-algorithm',
  initialChallengePersonality = null,
  initialSharedAvatarParams = null,
  initialSharedAvatarExtras = null,
  onMatchLookToVault,
  onGlamBurst,
}: UnifiedPreorderMakeoverSectionProps) {
  const [selectedEngineMode, setSelectedEngineMode] =
    useState<MakeoverHubEngineMode | null>(null);
  const [aiServerAvailable, setAiServerAvailable] = useState(false);

  // Silently check if an optional server AI key is configured; zero errors shown when unconfigured
  useEffect(() => {
    let active = true;
    const probe = async () => {
      try {
        const res = await fetch('/api/makeover/health', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { configured?: boolean };
        if (active && data.configured) {
          setAiServerAvailable(true);
        }
      } catch {
        // Stay purely on zero-cost on-device algorithm
      }
    };
    void probe();
    return () => {
      active = false;
    };
  }, []);

  // Always default to 100% zero-cost on-device algorithm unless user switches to an available AI mode
  const engineMode: MakeoverHubEngineMode =
    aiServerAvailable && selectedEngineMode === 'ai-pixar'
      ? 'ai-pixar'
      : selectedEngineMode === 'instant-algorithm'
      ? 'instant-algorithm'
      : initialMode === 'ai-pixar' && aiServerAvailable
      ? 'ai-pixar'
      : 'instant-algorithm';

  const challengeCollectionId =
    (initialChallengePersonality as PiggieCollectionId | null) ?? null;

  return (
    <section
      id="makeover-studio"
      className="reveal-section relative z-20 mx-auto max-w-7xl scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16 md:px-8 lg:py-20"
    >
      <div className="overflow-hidden rounded-[2rem] border-2 border-piggie-200/90 bg-white/95 shadow-luxury-glass backdrop-blur-xl">
        {/* Shared Studio Header */}
        <div className="flex flex-col gap-4 border-b border-piggie-100 bg-gradient-to-r from-piggie-50/95 via-white to-rosegold-light/45 px-5 py-5 sm:px-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-piggie-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-800">
              <Sparkles className="h-3.5 w-3.5 text-piggie-600" />
              <span>Pretty Piggie Makeover Studio • #MyPrettyPiggie</span>
            </span>
            <h2 className="mt-2 font-serif text-2xl font-bold leading-tight text-piggie-950 sm:text-3xl">
              Put Yourself on a Free Pretty Piggie Magazine Cover
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-piggie-800 sm:text-sm">
              Snap a quick selfie or type your name to create your personalized{' '}
              <strong className="text-piggie-950">PrettyPiggie.com</strong>{' '}
              cover in seconds—and automatically match your exact Batch #1
              Bronzer, Luminizer, Eyeshadow &amp; Brow shades.
            </p>
          </div>

          {/* Optional AI Mode Switcher — ONLY surfaced if a live server AI provider is configured */}
          {aiServerAvailable && (
            <div
              role="tablist"
              aria-label="Pretty Piggie transformation engine"
              className="grid shrink-0 grid-cols-2 gap-1.5 rounded-2xl border border-piggie-200/90 bg-piggie-100/80 p-1.5 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={engineMode === 'instant-algorithm'}
                onClick={() => setSelectedEngineMode('instant-algorithm')}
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
                onClick={() => setSelectedEngineMode('ai-pixar')}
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

        {/* Active Engine Stage */}
        {engineMode === 'ai-pixar' && aiServerAvailable ? (
          <MakeoverStudioCore
            variant="embedded"
            initialPersonalityId={initialChallengePersonality}
            onMatchPersonalityToVault={onMatchLookToVault}
            onSwitchToInstantAlgorithm={() =>
              setSelectedEngineMode('instant-algorithm')
            }
            onGlamBurst={onGlamBurst}
          />
        ) : (
          <InlineGlamAvatarStudio
            key={
              initialSharedAvatarParams
                ? `shared-avatar-${initialSharedAvatarExtras?.outfitId ?? 'def'}`
                : challengeCollectionId
                ? `challenge-${challengeCollectionId}`
                : 'default-avatar'
            }
            embeddedInUnifiedHub
            supportsWebGL={supportsWebGL}
            prefersReducedMotion={prefersReducedMotion}
            dpr={dpr}
            initialCollectionId={challengeCollectionId}
            initialSharedParams={initialSharedAvatarParams}
            initialSharedExtras={initialSharedAvatarExtras}
            onMatchAvatarToVault={onMatchLookToVault}
            onGlamBurst={onGlamBurst}
          />
        )}
      </div>
    </section>
  );
}
