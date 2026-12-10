'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  RefreshCw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  PREORDER_BUNDLES,
  PreorderBundleTierId,
  VibePresetId,
  matchAvatarAppearanceToVaultShades,
} from '@/data/preorderBundles';
import {
  CharacterParameters,
  PIGGIE_ACCESSORY_OPTIONS,
  PIGGIE_COLLECTION_IDS,
  PIGGIE_EYE_COLORS,
  PIGGIE_HAIR_COLORS,
  PIGGIE_HAIRSTYLE_OPTIONS,
  PIGGIE_SKIN_TONES,
  PiggieCollectionId,
  createDefaultCharacterParameters,
} from '@/pretty-piggie/character/CharacterParameters';
import {
  randomizePiggieStyle,
  transformFaceToPiggie,
} from '@/pretty-piggie/character/CharacterMapper';
import {
  MAGAZINE_COVER_TEMPLATES,
  MagazineCoverConfig,
  PIGGIE_BEAUTY_ERA_OPTIONS,
  PIGGIE_ZODIAC_OPTIONS,
  VIRAL_COVER_HEADLINE_PRESETS,
  createDefaultMagazineCoverConfig,
} from '@/pretty-piggie/character/MagazineCoverConfig';
import {
  PIGGIE_BACKDROP_OPTIONS,
  PIGGIE_BLUSH_STYLE_OPTIONS,
  PIGGIE_BROW_SHAPE_OPTIONS,
  PIGGIE_EXPRESSION_OPTIONS,
  PIGGIE_EXTENDED_HAIRSTYLE_OPTIONS,
  PIGGIE_EXTRA_BLING_OPTIONS,
  PIGGIE_EYEWEAR_OPTIONS,
  PIGGIE_EYE_GLAM_OPTIONS,
  PIGGIE_FACE_FLAIR_OPTIONS,
  PIGGIE_HAIR_HIGHLIGHT_OPTIONS,
  PIGGIE_HAND_PROP_OPTIONS,
  PIGGIE_LIP_FINISH_OPTIONS,
  PIGGIE_NOSE_PIERCING_OPTIONS,
  PIGGIE_OUTFIT_OPTIONS,
  PiggieFaceFlairId,
  PiggieStyleExtras,
  computePiggiePersona,
  createDefaultStyleExtras,
  inferStyleExtrasFromSelfie,
  randomizeStyleExtras,
} from '@/pretty-piggie/character/StyleExtras';
import {
  MAKEUP_COLLECTION_PRESETS,
  getMakeupPreset,
} from '@/pretty-piggie/makeup/MakeupPresets';
import { exportBrandedPiggiePng } from '@/pretty-piggie/capture/ImageCapture';
import { PiggieFaceTracker } from '@/pretty-piggie/tracking/FaceTracker';
import {
  SampledSelfieAppearance,
  decodeUploadedFileToCanvas,
  sampleSelfieAppearance,
} from '@/pretty-piggie/tracking/SelfieAppearanceSampler';
import { LocalProcessingGuard } from '@/pretty-piggie/privacy/LocalProcessingHelper';
import type {
  CharacterStageHandle,
  LayeredPiggieSnapshots,
} from '@/pretty-piggie/rendering/CharacterRenderer';
import { ShareableCardModal } from './ShareableCardModal';

const CharacterRenderer = dynamic(
  () =>
    import('@/pretty-piggie/rendering/CharacterRenderer').then(
      (m) => m.CharacterRenderer
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-piggie-100 to-piggie-200 text-xs font-bold text-piggie-800">
        Illuminating Pretty Piggie Studio…
      </div>
    ),
  }
);

type InlineAvatarTab =
  | 'cover-name'
  | 'glam-vibe'
  | 'hair-skin'
  | 'outfits-stage'
  | 'face-flair'
  | 'headpieces';

const STUDIO_TABS: Array<{ id: InlineAvatarTab; label: string }> = [
  { id: 'cover-name', label: 'Cover & Name' },
  { id: 'glam-vibe', label: 'Glam & Pose' },
  { id: 'hair-skin', label: 'Hair & Face' },
  { id: 'outfits-stage', label: 'Outfits' },
  { id: 'face-flair', label: 'Flair & Nose' },
  { id: 'headpieces', label: 'Props & Bling' },
];

interface InlineGlamAvatarStudioProps {
  supportsWebGL: boolean;
  prefersReducedMotion: boolean;
  dpr: [number, number];
  embeddedInUnifiedHub?: boolean;
  initialCollectionId?: PiggieCollectionId | null;
  initialSharedParams?: CharacterParameters | null;
  initialSharedExtras?: PiggieStyleExtras | null;
  onMatchAvatarToVault: (
    tierId: PreorderBundleTierId,
    presetId: VibePresetId,
    collectionName: string,
    customShadeMap?: Record<string, string>,
    openBagImmediately?: boolean
  ) => void;
  onGlamBurst: (clientX: number, clientY: number, hex?: string) => void;
}

export function InlineGlamAvatarStudio({
  supportsWebGL,
  prefersReducedMotion,
  dpr,
  embeddedInUnifiedHub = false,
  initialCollectionId = null,
  initialSharedParams = null,
  initialSharedExtras = null,
  onMatchAvatarToVault,
  onGlamBurst,
}: InlineGlamAvatarStudioProps) {
  const [params, setParams] = useState<CharacterParameters>(
    () =>
      initialSharedParams ??
      createDefaultCharacterParameters(initialCollectionId ?? 'glam-piggie')
  );
  const [extras, setExtras] = useState<PiggieStyleExtras>(
    () =>
      initialSharedExtras ??
      createDefaultStyleExtras(
        initialSharedParams?.collectionId ??
          initialCollectionId ??
          'glam-piggie'
      )
  );
  const [coverConfig, setCoverConfig] = useState<MagazineCoverConfig>(() =>
    createDefaultMagazineCoverConfig()
  );
  const [debouncedCoverText, setDebouncedCoverText] = useState({
    displayName: coverConfig.displayName,
    coverHeadline: coverConfig.coverHeadline,
    issueNumber: coverConfig.issueNumber,
  });

  const [activeTab, setActiveTab] = useState<InlineAvatarTab>('cover-name');
  const [stageViewMode, setStageViewMode] = useState<'doll' | 'cover'>('cover');
  const [selectedCoverKitTier, setSelectedCoverKitTier] = useState<
    'glow-trio' | 'signature-glam-vault'
  >('signature-glam-vault');
  const [showFaceSliders, setShowFaceSliders] = useState<boolean>(false);
  const [use3DStage, setUse3DStage] = useState<boolean>(false);
  const [showBeforeAfterStage, setShowBeforeAfterStage] =
    useState<boolean>(false);
  const [isScanningSelfie, setIsScanningSelfie] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [selfiePreviewUrl, setSelfiePreviewUrl] = useState<string | null>(null);
  const [matchedSummary, setMatchedSummary] =
    useState<SampledSelfieAppearance | null>(null);
  const [revealTriggerKey, setRevealTriggerKey] = useState<number>(0);

  const [liveCoverRendered, setLiveCoverRendered] = useState<{
    key: string;
    dataUrl: string;
  } | null>(null);

  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [shareLayeredSnapshots, setShareLayeredSnapshots] =
    useState<LayeredPiggieSnapshots | null>(null);

  const stageHandleRef = useRef<CharacterStageHandle | null>(null);
  const faceTrackerRef = useRef<PiggieFaceTracker | null>(null);
  const privacyGuardRef = useRef<LocalProcessingGuard | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const t = setTimeout(
      () =>
        setDebouncedCoverText({
          displayName: coverConfig.displayName,
          coverHeadline: coverConfig.coverHeadline,
          issueNumber: coverConfig.issueNumber,
        }),
      180
    );
    return () => clearTimeout(t);
  }, [coverConfig.displayName, coverConfig.coverHeadline, coverConfig.issueNumber]);

  const debouncedCoverConfig = useMemo<MagazineCoverConfig>(
    () => ({
      templateId: coverConfig.templateId,
      zodiacId: coverConfig.zodiacId,
      beautyEraId: coverConfig.beautyEraId,
      displayName: debouncedCoverText.displayName,
      coverHeadline: debouncedCoverText.coverHeadline,
      issueNumber: debouncedCoverText.issueNumber,
    }),
    [
      coverConfig.templateId,
      coverConfig.zodiacId,
      coverConfig.beautyEraId,
      debouncedCoverText.displayName,
      debouncedCoverText.coverHeadline,
      debouncedCoverText.issueNumber,
    ]
  );

  useEffect(() => {
    const tracker = faceTrackerRef;
    const guard = privacyGuardRef;
    return () => {
      tracker.current?.dispose();
      guard.current?.releaseAll();
    };
  }, []);

  const activePreset = getMakeupPreset(params.collectionId);
  const persona = useMemo(
    () => computePiggiePersona(params, extras),
    [params, extras]
  );

  // Real VERIFIED_IN_STOCK Shopify Vault Shade Match derived from selfie/avatar skin, hair & vibe!
  const avatarVaultMatch = useMemo(
    () =>
      matchAvatarAppearanceToVaultShades({
        skinToneId: params.skinToneId,
        hairColorId: params.hairColorId,
        collectionId: params.collectionId,
      }),
    [params.skinToneId, params.hairColorId, params.collectionId]
  );

  const selectedKitBundle = useMemo(
    () =>
      PREORDER_BUNDLES.find((b) => b.id === selectedCoverKitTier) ??
      PREORDER_BUNDLES[1],
    [selectedCoverKitTier]
  );

  const matchedSwatches = useMemo(
    () =>
      avatarVaultMatch.matchedShades.length >= 4
        ? avatarVaultMatch.matchedShades.slice(0, 4).map((s) => ({
            name: s.shadeName,
            hex: s.shadeHex,
          }))
        : [
            { name: 'Lid Pigment', hex: activePreset.eyeshadowPrimaryHex },
            { name: 'Cheek Flush', hex: activePreset.blushHex },
            {
              name:
                activePreset.lipShades[params.lipShadeIndex]?.label ||
                'Lip Glaze',
              hex:
                activePreset.lipShades[params.lipShadeIndex]?.hex || '#C84673',
            },
            { name: 'Highlight', hex: activePreset.highlighterHex },
          ],
    [avatarVaultMatch.matchedShades, activePreset, params.lipShadeIndex]
  );

  // Live Magazine Cover preview key & asynchronous offscreen synthesis (zero-cost!)
  const liveCoverKey =
    stageViewMode === 'cover'
      ? JSON.stringify({
          p: params,
          x: extras,
          c: debouncedCoverConfig,
          s: Boolean(selfiePreviewUrl),
        })
      : null;

  useEffect(() => {
    if (!liveCoverKey) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const layers = stageHandleRef.current?.captureLayeredSnapshots();
        const fallbackFull =
          layers?.fullDataUrl ??
          stageHandleRef.current?.captureSnapshotDataUrl() ??
          '';
        const out = await exportBrandedPiggiePng({
          characterSnapshotDataUrl: fallbackFull,
          backdropSnapshotDataUrl: layers?.backdropDataUrl ?? null,
          characterTransparentDataUrl: layers?.characterDataUrl ?? null,
          characterParams: params,
          format: '4:5',
          extras,
          coverConfig: debouncedCoverConfig,
          matchedSwatches,
          originalSelfieDataUrl: selfiePreviewUrl ?? null,
          includeBeforeAfter: false,
        });
        if (!cancelled) {
          setLiveCoverRendered({ key: liveCoverKey, dataUrl: out.dataUrl });
        }
      } catch {
        // Keep previous preview smoothly if browser canvas is busy
      }
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    liveCoverKey,
    params,
    extras,
    debouncedCoverConfig,
    matchedSwatches,
    selfiePreviewUrl,
  ]);

  const isUpdatingLiveCover =
    Boolean(liveCoverKey) && liveCoverRendered?.key !== liveCoverKey;

  const handleSelectTab = (tabId: InlineAvatarTab) => {
    setActiveTab(tabId);
    if (tabId === 'cover-name') {
      setStageViewMode('cover');
    }
  };

  const handleSelectCollection = (
    cid: PiggieCollectionId,
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    const preset = getMakeupPreset(cid);
    const nextExtras = createDefaultStyleExtras(cid);
    setParams((prev) => ({
      ...prev,
      collectionId: cid,
      accessoryId: preset.defaultAccessoryId,
      lipShadeIndex: 0,
    }));
    setExtras((prev) => ({
      ...nextExtras,
      expressionId: prev.expressionId,
    }));
    setRevealTriggerKey((k) => k + 1);
    if (e) {
      onGlamBurst(e.clientX, e.clientY, preset.eyeshadowPrimaryHex);
    }
  };

  const handleToggleFlair = (flairId: PiggieFaceFlairId) => {
    setExtras((prev) => ({
      ...prev,
      faceFlair: prev.faceFlair.includes(flairId)
        ? prev.faceFlair.filter((f) => f !== flairId)
        : [...prev.faceFlair, flairId],
    }));
  };

  const handleRandomize = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextParams = randomizePiggieStyle(params);
    setParams(nextParams);
    setExtras(randomizeStyleExtras(nextParams.collectionId));
    setRevealTriggerKey((k) => k + 1);
    onGlamBurst(e.clientX, e.clientY, '#DF648F');
  };

  const handleClearSelfie = () => {
    setSelfiePreviewUrl(null);
    setMatchedSummary(null);
    setShowBeforeAfterStage(false);
    setStatusNote('Local selfie preview cleared from browser memory.');
    privacyGuardRef.current?.releaseAll();
  };

  const handleSelfieUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (file.type && !file.type.startsWith('image/')) {
        setStatusNote(
          'Please select a photo (JPEG, PNG, WebP, or camera selfie).'
        );
        return;
      }

      if (!privacyGuardRef.current) {
        privacyGuardRef.current = new LocalProcessingGuard();
      }
      const guard = privacyGuardRef.current;

      setIsScanningSelfie(true);
      setStatusNote(
        'Matching your expression, complexion, hair, brows, eyes & glam persona locally…'
      );

      let scratchCanvas: HTMLCanvasElement | null = null;
      try {
        const { canvas, previewDataUrl } = await decodeUploadedFileToCanvas(
          file,
          1080
        );
        scratchCanvas = canvas;
        setSelfiePreviewUrl(previewDataUrl);
        setShowBeforeAfterStage(true);

        const initialMatch = sampleSelfieAppearance(canvas, null);
        const initialPreset = getMakeupPreset(
          initialMatch.recommendedCollectionId
        );
        setParams((prev) => ({
          ...prev,
          collectionId: initialMatch.recommendedCollectionId,
          skinToneId: initialMatch.skinToneId,
          hairColorId: initialMatch.hairColorId,
          hairstyleId: initialMatch.hairstyleId,
          eyeColorId: initialMatch.eyeColorId,
          accessoryId: initialPreset.defaultAccessoryId,
        }));
        setExtras({
          ...createDefaultStyleExtras(initialMatch.recommendedCollectionId),
          expressionId: 'sweet-smile',
          eyewearId: 'none',
          extendedHairstyleId: 'none',
        });
        setMatchedSummary(initialMatch);

        try {
          if (!faceTrackerRef.current) {
            faceTrackerRef.current = new PiggieFaceTracker();
          }
          const { extraction } =
            await faceTrackerRef.current.analyzeImage(canvas);
          if (extraction.valid) {
            const refinedMatch = sampleSelfieAppearance(canvas, extraction);
            const refinedPreset = getMakeupPreset(
              refinedMatch.recommendedCollectionId
            );
            setParams(
              transformFaceToPiggie(
                extraction,
                refinedMatch.recommendedCollectionId,
                {
                  skinToneId: refinedMatch.skinToneId,
                  hairColorId: refinedMatch.hairColorId,
                  hairstyleId: refinedMatch.hairstyleId,
                  eyeColorId: refinedMatch.eyeColorId,
                  accessoryId: refinedPreset.defaultAccessoryId,
                }
              )
            );
            const inferredExtras = inferStyleExtrasFromSelfie(
              extraction,
              refinedMatch.recommendedCollectionId
            );
            setExtras(inferredExtras);
            setMatchedSummary(refinedMatch);
            const exprName =
              PIGGIE_EXPRESSION_OPTIONS.find(
                (o) => o.id === inferredExtras.expressionId
              )?.label ?? 'Radiant Smile';
            setStatusNote(
              `Matched ${exprName}, ${refinedMatch.eyeColorLabel} eyes, ${refinedMatch.skinToneLabel} skin & ${refinedMatch.hairColorLabel} hair!`
            );
          } else {
            setStatusNote(
              `Matched ${initialMatch.skinToneLabel} skin, ${initialMatch.hairColorLabel} hair & ${initialMatch.eyeColorLabel} eyes! Personalize your cover & traits below.`
            );
          }
        } catch {
          setStatusNote(
            `Matched ${initialMatch.skinToneLabel} skin, ${initialMatch.hairColorLabel} hair & ${initialMatch.eyeColorLabel} eyes locally! Customize every detail below.`
          );
        }

        setRevealTriggerKey((k) => k + 1);
        onGlamBurst(window.innerWidth / 2, window.innerHeight / 2, '#DF648F');
      } catch {
        setStatusNote(
          'Could not read that image format (if using iPhone HEIC, try a standard JPG/PNG screenshot or photo).'
        );
      } finally {
        if (scratchCanvas) {
          guard.releaseCanvas(scratchCanvas);
        }
        setIsScanningSelfie(false);
      }
    },
    [onGlamBurst]
  );

  const handleOpenShareCard = useCallback(() => {
    const layers = stageHandleRef.current?.captureLayeredSnapshots();
    if (!layers) {
      setStatusNote(
        'Studio is warming up — tap Export & Share Cover again in a second.'
      );
      return;
    }
    setShareLayeredSnapshots(layers);
    setIsShareModalOpen(true);
  }, []);

  const studioInner = (
    <>
      <input
        id="inline-selfie-camera-input"
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleSelfieUpload}
        className="sr-only"
        aria-label="Take a selfie to transform into your Pretty Piggie locally"
      />
      <input
        id="inline-selfie-upload-input"
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleSelfieUpload}
        className="sr-only"
        aria-label="Upload a selfie to match your Glam Avatar locally"
      />

      {initialSharedParams && !selfiePreviewUrl && (
        <div className="border-b border-piggie-200 bg-gradient-to-r from-piggie-100/90 via-rosegold-light/60 to-piggie-100/90 px-5 py-2.5 text-center text-xs font-bold text-piggie-950">
          Remixing a Friend&apos;s Pretty Piggie! Add your own name &amp;
          headline in Cover &amp; Name or upload a selfie to make yours.
        </div>
      )}

      {/* Makeover Quick-Start Bar (Zero Engineering Jargon) */}
      <div className="flex flex-col gap-3 border-b border-piggie-100 bg-gradient-to-r from-piggie-50/90 via-white to-rosegold-light/45 px-5 py-4 sm:px-7 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-emerald-800 ring-1 ring-emerald-200">
            <Wand2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>Free Instant Makeover • Stays Private on Your Phone</span>
          </span>
          {!embeddedInUnifiedHub && (
            <h2 className="mt-2 font-serif text-2xl font-bold leading-tight text-piggie-950 sm:text-3xl">
              Put Yourself on a Custom Pretty Piggie Magazine Cover
            </h2>
          )}
          <p className="mt-1 text-xs leading-relaxed text-piggie-800 sm:text-sm">
            Snap a selfie or type your name — style 14 hairstyles, glam liner,
            brows, nose piercings &amp; props, and auto-match your real Batch #1
            Vault shades in seconds!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="inline-selfie-camera-input"
            className={`btn-luxury-sheen flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-piggie-950 to-piggie-800 px-4 text-xs font-extrabold text-white shadow-md transition hover:from-piggie-900 hover:to-piggie-700 active:scale-95 ${
              isScanningSelfie ? 'pointer-events-none opacity-65' : ''
            }`}
          >
            <Camera className="h-3.5 w-3.5 text-rosegold-champagne" />
            <span>{isScanningSelfie ? 'Transforming…' : 'Take Selfie'}</span>
          </label>

          <label
            htmlFor="inline-selfie-upload-input"
            className={`flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border-2 border-piggie-300 bg-white px-4 text-xs font-extrabold text-piggie-950 shadow-sm transition hover:border-piggie-500 hover:bg-piggie-50 active:scale-95 ${
              isScanningSelfie ? 'pointer-events-none opacity-65' : ''
            }`}
          >
            <Upload className="h-3.5 w-3.5 text-piggie-600" />
            <span>{selfiePreviewUrl ? 'New Photo' : 'Upload Photo'}</span>
          </label>

          <button
            type="button"
            onClick={handleRandomize}
            className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-piggie-200 bg-white px-3.5 text-xs font-bold text-piggie-950 shadow-sm transition hover:border-piggie-400 hover:bg-piggie-50 active:scale-95"
          >
            <RefreshCw className="h-3.5 w-3.5 text-piggie-600" />
            <span>Surprise Me</span>
          </button>

          {supportsWebGL && stageViewMode === 'doll' && (
            <button
              type="button"
              onClick={() => setUse3DStage((prev) => !prev)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-piggie-200 bg-white px-3.5 text-xs font-bold text-piggie-900 shadow-sm transition hover:border-piggie-400 active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5 text-piggie-600" />
              <span>{use3DStage ? 'Glossy Doll' : '3D Stage'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Interactive Split: Left Live Stage (Doll OR Live Magazine Cover) / Right 6-Tab Couture Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Live Animated Doll & Real-Time Personalized Magazine Cover Preview */}
        <div className="flex flex-col justify-between border-b border-piggie-100 bg-piggie-50/40 p-4 sm:p-6 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div>
            {/* Front-and-Center Stage View Toggle: Live Doll vs. Magazine Cover */}
            <div className="mx-auto mb-3 grid max-w-[400px] grid-cols-2 gap-1.5 rounded-full border border-piggie-200 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setStageViewMode('doll')}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-extrabold transition ${
                  stageViewMode === 'doll'
                    ? 'bg-piggie-950 text-white shadow'
                    : 'text-piggie-800 hover:bg-piggie-50'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-rosegold-champagne" />
                <span>Live Doll</span>
              </button>
              <button
                type="button"
                onClick={() => setStageViewMode('cover')}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-extrabold transition ${
                  stageViewMode === 'cover'
                    ? 'bg-gradient-to-r from-piggie-600 to-piggie-500 text-white shadow'
                    : 'text-piggie-800 hover:bg-piggie-50'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Magazine Cover</span>
              </button>
            </div>

            {/* Stage Frame */}
            <div
              className={`relative mx-auto w-full max-w-[400px] overflow-hidden rounded-[1.75rem] border-2 border-white shadow-card-lift ring-1 ring-piggie-200/80 transition-all duration-300 ${
                stageViewMode === 'cover' ? 'aspect-[4/5] bg-piggie-950/5' : 'aspect-square'
              }`}
            >
              {/* Keep CharacterRenderer mounted so switching modes & capturing layers is instantaneous */}
              <div
                className={
                  stageViewMode === 'cover'
                    ? 'pointer-events-none absolute inset-0 opacity-0'
                    : 'h-full w-full'
                }
              >
                <CharacterRenderer
                  params={params}
                  extras={extras}
                  revealTriggerKey={revealTriggerKey}
                  supportsWebGL={supportsWebGL}
                  forceCanvas2D={!use3DStage}
                  dpr={dpr}
                  prefersReducedMotion={prefersReducedMotion}
                  stageHandleRef={stageHandleRef}
                  onFallbackActivated={() => setUse3DStage(false)}
                />
              </div>

              {/* Live Real-Time 3D-Depth Magazine Cover Layer */}
              {stageViewMode === 'cover' && (
                <div className="relative flex h-full w-full items-center justify-center bg-piggie-100/60">
                  {liveCoverRendered ? (
                    <img
                      src={liveCoverRendered.dataUrl}
                      alt="Live personalized Pretty Piggie magazine cover preview"
                      className={`h-full w-full object-contain transition-opacity duration-200 ${
                        isUpdatingLiveCover ? 'opacity-85' : 'opacity-100'
                      }`}
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-center">
                      <Sparkles className="h-6 w-6 animate-pulse text-piggie-600" />
                      <p className="text-xs font-bold text-piggie-800">
                        Printing your live Magazine Cover…
                      </p>
                    </div>
                  )}
                  {isUpdatingLiveCover && liveCoverRendered && (
                    <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-piggie-950/85 px-2.5 py-1 text-[10px] font-bold text-rosegold-champagne backdrop-blur-sm">
                      Updating cover…
                    </span>
                  )}
                </div>
              )}

              {/* Overlays shown only in Live Doll mode so Cover mode stays crisp & unobstructed */}
              {stageViewMode === 'doll' && (
                <>
                  <div className="pointer-events-none absolute left-3 top-3 rounded-full border border-white/85 bg-white/92 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-piggie-950 shadow-sm backdrop-blur-md">
                    {activePreset.name}
                  </div>

                  {selfiePreviewUrl && (
                    <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5 rounded-full border-2 border-white bg-white/95 py-1 pl-1 pr-2 shadow-lg backdrop-blur-md">
                      <img
                        src={selfiePreviewUrl}
                        alt="Your uploaded selfie (local only)"
                        className="h-10 w-10 rounded-full object-cover ring-1 ring-piggie-300"
                      />
                      <div className="hidden text-left sm:block">
                        <span className="block text-[9px] font-extrabold uppercase tracking-wider text-emerald-700">
                          Matched
                        </span>
                        <span className="block text-[10px] font-bold text-piggie-900">
                          Your Photo
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearSelfie}
                        aria-label="Clear local selfie preview"
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-piggie-100 text-piggie-800 hover:bg-piggie-200"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {isScanningSelfie && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-piggie-950/45 text-center text-white backdrop-blur-[2px]">
                      <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-rosegold-champagne bg-piggie-900/90 shadow-rose-glow">
                        <Sparkles className="h-6 w-6 animate-pulse text-rosegold-champagne" />
                      </div>
                      <p className="mt-2.5 rounded-full bg-piggie-950/85 px-3.5 py-1 text-xs font-extrabold tracking-wide">
                        Sculpting Your Pretty Piggie…
                      </p>
                    </div>
                  )}

                  <div className="absolute inset-x-2 bottom-2.5 flex items-center justify-center gap-1 overflow-x-auto px-1 no-scrollbar">
                    {PIGGIE_COLLECTION_IDS.map((cid) => {
                      const p = MAKEUP_COLLECTION_PRESETS[cid];
                      const active = params.collectionId === cid;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={(e) => handleSelectCollection(cid, e)}
                          className={`min-h-[34px] shrink-0 rounded-full px-2.5 text-[11px] font-bold shadow-sm backdrop-blur-md transition active:scale-95 ${
                            active
                              ? 'bg-piggie-950 text-white'
                              : 'bg-white/92 text-piggie-900 hover:bg-white'
                          }`}
                        >
                          {p.shortName}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Live Collectible Persona Archetype & Glam Stats Card */}
            <div className="mx-auto mt-3.5 max-w-[400px] rounded-2xl border border-rosegold/70 bg-gradient-to-r from-piggie-950 via-[#4D142A] to-piggie-900 px-4 py-3 text-center text-white shadow-md">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-rosegold-champagne">
                {coverConfig.displayName.trim()
                  ? `Starring ${coverConfig.displayName.trim()} • ${persona.glamScore}`
                  : `Your Pretty Piggie Persona • ${persona.glamScore}`}
              </p>
              <p className="mt-0.5 font-serif text-base font-bold tracking-wide text-white sm:text-lg">
                ✦ {persona.title} ✦
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-bold text-rosegold-champagne ring-1 ring-white/15">
                  Glam {persona.stats.glam}
                </span>
                <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-bold text-piggie-100 ring-1 ring-white/15">
                  Radiance {persona.stats.radiance}
                </span>
                <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-bold text-piggie-100 ring-1 ring-white/15">
                  Main Character {persona.stats.mainCharacter}
                </span>
              </div>
            </div>

            {/* Matched Selfie Before/After & Trait Chips */}
            {selfiePreviewUrl && (
              <div className="mt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBeforeAfterStage((v) => !v)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-piggie-200 bg-white px-3 text-[11px] font-bold text-piggie-900 shadow-sm transition hover:bg-piggie-50"
                >
                  <span>
                    {showBeforeAfterStage
                      ? 'Hide Before Photo'
                      : 'Show Before & After'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleClearSelfie}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 text-[11px] font-bold text-piggie-700 underline hover:text-piggie-950"
                >
                  <span>Delete My Photo</span>
                </button>
              </div>
            )}

            {selfiePreviewUrl && showBeforeAfterStage && (
              <div className="mx-auto mt-2.5 flex max-w-[400px] items-center gap-2.5 rounded-2xl border border-piggie-200 bg-white p-2.5 shadow-sm">
                <img
                  src={selfiePreviewUrl}
                  alt="Your original selfie (local only)"
                  className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-piggie-200"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold text-piggie-950">
                    Your Photo → {persona.title}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-snug text-piggie-700">
                    Tap <strong>Export &amp; Share Magazine Cover</strong> below
                    to pin a Before Polaroid inset on your poster!
                  </p>
                </div>
              </div>
            )}

            {matchedSummary && (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                  <Check className="h-3 w-3" />
                  <span>Skin: {matchedSummary.skinToneLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-piggie-100 px-2.5 py-1 text-[10px] font-bold text-piggie-900">
                  <span>Hair: {matchedSummary.hairColorLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-piggie-800 ring-1 ring-piggie-200">
                  <span>Eyes: {matchedSummary.eyeColorLabel}</span>
                </span>
              </div>
            )}

            {statusNote && (
              <div
                role="status"
                aria-live="polite"
                className="mx-auto mt-2.5 max-w-[400px] rounded-xl border border-piggie-200 bg-white px-3.5 py-2 text-center text-[11px] font-semibold text-piggie-800"
              >
                {statusNote}
              </div>
            )}
          </div>

          {/* Primary Viral Export & Share Magazine Cover CTA */}
          <div className="mx-auto mt-4 flex w-full max-w-[400px] flex-col gap-2">
            <button
              type="button"
              onClick={handleOpenShareCard}
              className="btn-luxury-sheen flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-600 via-piggie-500 to-rosegold-medium px-5 text-xs font-extrabold text-white shadow-md transition hover:brightness-105 active:scale-95 sm:text-sm"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span>Export &amp; Share Magazine Cover</span>
            </button>

            <span className="flex items-center justify-center gap-1 text-[10px] font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>Zero photos or names uploaded • 4 Cover Styles • 9:16 / 4:5 / 1:1</span>
            </span>
          </div>
        </div>

        {/* Right: 6-Tab Personalized Couture & Magazine Studio */}
        <div className="flex flex-col justify-between p-4 sm:p-6 lg:col-span-7">
          <div>
            {/* 6-Tab Responsive Grid (3x2 on mobile, 6-across on sm+ — zero hidden tabs!) */}
            <div
              role="tablist"
              aria-label="Pretty Piggie customization and magazine cover tabs"
              className="grid grid-cols-3 gap-1.5 rounded-2xl bg-piggie-100/85 p-1.5 sm:grid-cols-6"
            >
              {STUDIO_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`min-h-[42px] rounded-xl px-1.5 text-[11px] font-extrabold leading-tight transition ${
                    activeTab === tab.id
                      ? 'bg-piggie-950 text-white shadow'
                      : 'text-piggie-800 hover:bg-white/60 hover:text-piggie-950'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: COVER & NAME PERSONALIZATION */}
            {activeTab === 'cover-name' && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="studio-cover-name-input"
                      className="block text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600"
                    >
                      Your Name or @Handle on the Cover
                    </label>
                    <input
                      id="studio-cover-name-input"
                      type="text"
                      maxLength={24}
                      value={coverConfig.displayName}
                      onChange={(e) =>
                        setCoverConfig((prev) => ({
                          ...prev,
                          displayName: e.target.value,
                        }))
                      }
                      placeholder="e.g. Maya or @mayaglam"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-piggie-200 bg-white px-3.5 text-sm font-bold text-piggie-950 placeholder:font-normal placeholder:text-piggie-400 focus:border-piggie-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="studio-issue-num-input"
                      className="block text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600"
                    >
                      Collector Issue Nº
                    </label>
                    <input
                      id="studio-issue-num-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={3}
                      value={coverConfig.issueNumber}
                      onChange={(e) =>
                        setCoverConfig((prev) => ({
                          ...prev,
                          issueNumber: e.target.value
                            .replace(/\D/g, '')
                            .slice(0, 3),
                        }))
                      }
                      placeholder="001"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-piggie-200 bg-white px-3 text-center text-sm font-extrabold text-piggie-950 focus:border-piggie-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* 4 Switchable Magazine Cover Templates */}
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Magazine Cover Style (4 Switchable Editions)
                  </p>
                  <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {MAGAZINE_COVER_TEMPLATES.map((tpl) => {
                      const active = coverConfig.templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={(e) => {
                            setCoverConfig((prev) => ({
                              ...prev,
                              templateId: tpl.id,
                            }));
                            setStageViewMode('cover');
                            onGlamBurst(e.clientX, e.clientY, tpl.accentHex);
                          }}
                          className={`flex min-h-[52px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-left transition active:scale-[0.98] ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-md'
                              : 'border-piggie-200 bg-white text-piggie-950 hover:border-piggie-400'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold">{tpl.label}</p>
                            <p
                              className={`mt-0.5 line-clamp-1 text-[10px] ${
                                active
                                  ? 'text-rosegold-light'
                                  : 'text-piggie-600'
                              }`}
                            >
                              {tpl.tagline}
                            </p>
                          </div>
                          <span
                            className="h-4 w-4 shrink-0 rounded-full ring-2 ring-white/70"
                            style={{ backgroundColor: tpl.accentHex }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Cover Headline + 8 1-Tap Viral Quotes */}
                <div>
                  <label
                    htmlFor="studio-cover-headline-input"
                    className="block text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600"
                  >
                    Custom Cover Headline Quote (Type Yours or Tap a Preset)
                  </label>
                  <input
                    id="studio-cover-headline-input"
                    type="text"
                    maxLength={36}
                    value={coverConfig.coverHeadline}
                    onChange={(e) =>
                      setCoverConfig((prev) => ({
                        ...prev,
                        coverHeadline: e.target.value,
                      }))
                    }
                    placeholder="CEO of Soft Life & Lip Gloss"
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-piggie-200 bg-white px-3.5 text-xs font-bold text-piggie-950 focus:border-piggie-600 focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {VIRAL_COVER_HEADLINE_PRESETS.map((quote) => {
                      const active = coverConfig.coverHeadline === quote;
                      return (
                        <button
                          key={quote}
                          type="button"
                          onClick={() =>
                            setCoverConfig((prev) => ({
                              ...prev,
                              coverHeadline: quote,
                            }))
                          }
                          className={`min-h-[34px] rounded-full border px-2.5 text-[11px] font-bold transition ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white'
                              : 'border-piggie-200 bg-piggie-50/70 text-piggie-900 hover:border-piggie-400 hover:bg-white'
                          }`}
                        >
                          {quote}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 12 Zodiac Signs */}
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Zodiac Cover Edition (Optional)
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {PIGGIE_ZODIAC_OPTIONS.map((z) => {
                      const active = coverConfig.zodiacId === z.id;
                      return (
                        <button
                          key={z.id}
                          type="button"
                          onClick={() =>
                            setCoverConfig((prev) => ({
                              ...prev,
                              zodiacId: z.id,
                            }))
                          }
                          className={`min-h-[36px] rounded-full border px-2.5 text-[11px] font-bold transition ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          <span aria-hidden="true">{z.symbol}</span> {z.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Beauty Era / City Edition */}
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Beauty Era / City Issue Tag
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_BEAUTY_ERA_OPTIONS.map((era) => {
                      const active = coverConfig.beautyEraId === era.id;
                      return (
                        <button
                          key={era.id}
                          type="button"
                          onClick={() =>
                            setCoverConfig((prev) => ({
                              ...prev,
                              beautyEraId: era.id,
                            }))
                          }
                          className={`min-h-[38px] rounded-xl border px-2.5 text-[11px] font-bold transition ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          {era.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: GLAM, POSE, GRAPHIC EYE LINER, LIP FINISHES & BLUSH STYLES */}
            {activeTab === 'glam-vibe' && (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Expression &amp; Pose (Auto-Matched From Your Selfie!)
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_EXPRESSION_OPTIONS.map((exp) => {
                      const active = extras.expressionId === exp.id;
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          onClick={(e) => {
                            setExtras((prev) => ({
                              ...prev,
                              expressionId: exp.id,
                            }));
                            onGlamBurst(e.clientX, e.clientY, '#DF648F');
                          }}
                          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition active:scale-95 ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-950 hover:border-piggie-400 hover:bg-piggie-50'
                          }`}
                        >
                          <span aria-hidden="true">{exp.emoji}</span>
                          <span>{exp.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Makeup Personality Collection
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_COLLECTION_IDS.map((cid) => {
                      const p = MAKEUP_COLLECTION_PRESETS[cid];
                      const active = params.collectionId === cid;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={(e) => handleSelectCollection(cid, e)}
                          className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 text-left transition active:scale-[0.98] ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-piggie-50/60 text-piggie-950 hover:border-piggie-400 hover:bg-white'
                          }`}
                        >
                          <span className="truncate text-xs font-extrabold">
                            {p.name}
                          </span>
                          <span
                            className="h-4 w-4 shrink-0 rounded-full ring-2 ring-white/80"
                            style={{ backgroundColor: p.eyeshadowPrimaryHex }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Graphic Eye Glam & Liner Styles */}
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Graphic Eye Liner &amp; Glam Style
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_EYE_GLAM_OPTIONS.map((eg) => {
                      const active = extras.eyeGlamId === eg.id;
                      return (
                        <button
                          key={eg.id}
                          type="button"
                          onClick={() =>
                            setExtras((prev) => ({
                              ...prev,
                              eyeGlamId: eg.id,
                            }))
                          }
                          className={`min-h-[38px] rounded-xl border px-2.5 text-[11px] font-bold transition ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          {eg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Lip Finish + Lip Shades */}
                <div className="space-y-2.5">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                      Lip Finish &amp; Liner Style
                    </p>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {PIGGIE_LIP_FINISH_OPTIONS.map((lf) => {
                        const active = extras.lipFinishId === lf.id;
                        return (
                          <button
                            key={lf.id}
                            type="button"
                            onClick={() =>
                              setExtras((prev) => ({
                                ...prev,
                                lipFinishId: lf.id,
                              }))
                            }
                            className={`min-h-[38px] rounded-xl border px-2.5 text-[11px] font-bold transition ${
                              active
                                ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                                : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                            }`}
                          >
                            {lf.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                      Lip Shade ({activePreset.lipShades[params.lipShadeIndex]?.label})
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {activePreset.lipShades.map((lip, idx) => {
                        const selected = params.lipShadeIndex === idx;
                        return (
                          <button
                            key={lip.label}
                            type="button"
                            onClick={(e) => {
                              setParams((prev) => ({
                                ...prev,
                                lipShadeIndex: idx,
                              }));
                              onGlamBurst(e.clientX, e.clientY, lip.hex);
                            }}
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition active:scale-95 ${
                              selected
                                ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                                : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full ring-1 ring-white/80"
                              style={{ backgroundColor: lip.hex }}
                            />
                            <span>{lip.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Cheek & Blush Placement */}
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Cheek &amp; Blush Placement
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_BLUSH_STYLE_OPTIONS.map((bl) => {
                      const active = extras.blushStyleId === bl.id;
                      return (
                        <button
                          key={bl.id}
                          type="button"
                          onClick={() =>
                            setExtras((prev) => ({
                              ...prev,
                              blushStyleId: bl.id,
                            }))
                          }
                          className={`min-h-[38px] rounded-xl border px-2.5 text-[11px] font-bold transition ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          {bl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: HAIR (14 STYLES!), SKIN TONES, EYEBROW SHAPES & FINE-TUNE SLIDERS */}
            {activeTab === 'hair-skin' && (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Complexion Tone
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {PIGGIE_SKIN_TONES.map((tone) => {
                      const selected = params.skinToneId === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          aria-label={tone.label}
                          title={tone.label}
                          onClick={() =>
                            setParams((prev) => ({
                              ...prev,
                              skinToneId: tone.id,
                            }))
                          }
                          className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition active:scale-90 ${
                            selected
                              ? 'scale-105 border-piggie-950 bg-white shadow-md'
                              : 'border-piggie-200 bg-white hover:border-piggie-400'
                          }`}
                        >
                          <span
                            className="h-7 w-7 rounded-full ring-1 ring-black/10"
                            style={{ backgroundColor: tone.skinHex }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Signature Hairstyles (14 Couture Cuts)
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_EXTENDED_HAIRSTYLE_OPTIONS.filter(
                      (s) => s.id !== 'none'
                    ).map((style) => {
                      const selected = extras.extendedHairstyleId === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() =>
                            setExtras((prev) => ({
                              ...prev,
                              extendedHairstyleId: style.id,
                            }))
                          }
                          className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-bold transition ${
                            selected
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-rosegold/70 bg-rosegold-light/30 text-piggie-950 hover:border-piggie-400'
                          }`}
                        >
                          ✦ {style.label}
                        </button>
                      );
                    })}
                    {PIGGIE_HAIRSTYLE_OPTIONS.map((style) => {
                      const selected =
                        extras.extendedHairstyleId === 'none' &&
                        params.hairstyleId === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => {
                            setExtras((prev) => ({
                              ...prev,
                              extendedHairstyleId: 'none',
                            }));
                            setParams((prev) => ({
                              ...prev,
                              hairstyleId: style.id,
                            }));
                          }}
                          className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-bold transition ${
                            selected
                              ? 'border-piggie-950 bg-piggie-950 text-white'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          {style.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                      Base Hair Color
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {PIGGIE_HAIR_COLORS.map((hc) => {
                        const selected = params.hairColorId === hc.id;
                        return (
                          <button
                            key={hc.id}
                            type="button"
                            aria-label={hc.label}
                            title={hc.label}
                            onClick={() =>
                              setParams((prev) => ({
                                ...prev,
                                hairColorId: hc.id,
                              }))
                            }
                            className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition ${
                              selected
                                ? 'scale-105 border-piggie-950 bg-white shadow-md'
                                : 'border-piggie-200 bg-white hover:border-piggie-400'
                            }`}
                          >
                            <span
                              className="h-6 w-6 rounded-full ring-1 ring-black/15"
                              style={{ backgroundColor: hc.hex }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                      Ombré / Money-Piece / Tinsel
                    </p>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {PIGGIE_HAIR_HIGHLIGHT_OPTIONS.map((hl) => {
                        const selected = extras.hairHighlightId === hl.id;
                        return (
                          <button
                            key={hl.id}
                            type="button"
                            onClick={() =>
                              setExtras((prev) => ({
                                ...prev,
                                hairHighlightId: hl.id,
                              }))
                            }
                            className={`flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2 text-[11px] font-bold transition ${
                              selected
                                ? 'border-piggie-950 bg-piggie-950 text-white'
                                : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                            }`}
                          >
                            <span
                              className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15"
                              style={{ backgroundColor: hl.accentHex }}
                            />
                            <span className="truncate">{hl.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 6 Eyebrow Shapes */}
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Sculpted Eyebrow Shape
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_BROW_SHAPE_OPTIONS.map((br) => {
                      const active = extras.browShapeId === br.id;
                      return (
                        <button
                          key={br.id}
                          type="button"
                          onClick={() =>
                            setExtras((prev) => ({
                              ...prev,
                              browShapeId: br.id,
                            }))
                          }
                          className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-bold transition ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          {br.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Collapsible Fine-Tune Face Fit Micro-Sliders */}
                <div className="rounded-2xl border border-piggie-200 bg-piggie-50/50">
                  <button
                    type="button"
                    onClick={() => setShowFaceSliders((v) => !v)}
                    aria-expanded={showFaceSliders}
                    className="flex min-h-[42px] w-full items-center justify-between px-3.5 text-xs font-extrabold text-piggie-950"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-piggie-600" />
                      <span>Fine-Tune Face Fit Sliders</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-piggie-600 transition-transform ${
                        showFaceSliders ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {showFaceSliders && (
                    <div className="grid grid-cols-1 gap-3 border-t border-piggie-200/70 px-3.5 py-3 sm:grid-cols-2">
                      {[
                        {
                          key: 'faceWidth' as const,
                          label: 'Face Shape Width',
                          val: params.proportions.faceWidth,
                          min: -0.8,
                          max: 0.8,
                          pct: Math.round(((params.proportions.faceWidth + 1) / 2) * 100),
                        },
                        {
                          key: 'eyeScale' as const,
                          label: 'Doll Eye Size',
                          val: params.proportions.eyeScale,
                          min: -0.6,
                          max: 0.85,
                          pct: Math.round(((params.proportions.eyeScale + 1) / 2) * 100),
                        },
                        {
                          key: 'eyeTilt' as const,
                          label: 'Eye Tilt & Shape',
                          val: params.proportions.eyeTilt,
                          min: -0.85,
                          max: 0.85,
                          pct: Math.round(((params.proportions.eyeTilt + 1) / 2) * 100),
                        },
                        {
                          key: 'snoutScale' as const,
                          label: 'Button Snout Scale',
                          val: params.proportions.snoutScale,
                          min: -0.7,
                          max: 0.7,
                          pct: Math.round(((params.proportions.snoutScale + 1) / 2) * 100),
                        },
                        {
                          key: 'smileCurve' as const,
                          label: 'Smile Lift',
                          val: params.proportions.smileCurve,
                          min: 0.05,
                          max: 0.95,
                          pct: Math.round(params.proportions.smileCurve * 100),
                        },
                      ].map((sl) => (
                        <label
                          key={sl.key}
                          className="flex flex-col gap-1 text-[11px] font-bold text-piggie-900"
                        >
                          <span className="flex justify-between">
                            <span>{sl.label}</span>
                            <span className="text-piggie-600">{sl.pct}%</span>
                          </span>
                          <input
                            type="range"
                            min={sl.min}
                            max={sl.max}
                            step={0.05}
                            value={sl.val}
                            onChange={(e) => {
                              const nextVal = parseFloat(e.target.value);
                              setParams((prev) => ({
                                ...prev,
                                proportions: {
                                  ...prev.proportions,
                                  [sl.key]: nextVal,
                                },
                              }));
                            }}
                            className="h-2 w-full cursor-pointer accent-piggie-700"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: COUTURE OUTFITS & LUXURY STUDIO BACKDROPS */}
            {activeTab === 'outfits-stage' && (
              <div className="mt-4 space-y-5">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Couture Outfit &amp; Jewelry
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {PIGGIE_OUTFIT_OPTIONS.map((outfit) => {
                      const selected = extras.outfitId === outfit.id;
                      return (
                        <button
                          key={outfit.id}
                          type="button"
                          onClick={(e) => {
                            setExtras((prev) => ({
                              ...prev,
                              outfitId: outfit.id,
                            }));
                            onGlamBurst(e.clientX, e.clientY, outfit.swatchHex);
                          }}
                          className={`flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 text-left text-xs font-bold transition active:scale-95 ${
                            selected
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-md'
                              : 'border-piggie-200 bg-white text-piggie-950 hover:border-piggie-400'
                          }`}
                        >
                          <span
                            className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/15"
                            style={{ backgroundColor: outfit.swatchHex }}
                          />
                          <span className="truncate">{outfit.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Animated Luxury Studio Backdrop
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {PIGGIE_BACKDROP_OPTIONS.map((bd) => {
                      const selected = extras.backdropId === bd.id;
                      return (
                        <button
                          key={bd.id}
                          type="button"
                          onClick={() =>
                            setExtras((prev) => ({
                              ...prev,
                              backdropId: bd.id,
                            }))
                          }
                          className={`flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 text-left text-xs font-bold transition active:scale-95 ${
                            selected
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-md'
                              : 'border-piggie-200 bg-white text-piggie-950 hover:border-piggie-400'
                          }`}
                        >
                          <span
                            className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/15"
                            style={{ backgroundColor: bd.previewHex }}
                          />
                          <span className="truncate">{bd.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: NOSE PIERCINGS, FACE FLAIR, EYEWEAR & EYE COLOR */}
            {activeTab === 'face-flair' && (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Nose Piercings &amp; Snout Details
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_NOSE_PIERCING_OPTIONS.map((np) => {
                      const active = extras.nosePiercingId === np.id;
                      return (
                        <button
                          key={np.id}
                          type="button"
                          onClick={(e) => {
                            setExtras((prev) => ({
                              ...prev,
                              nosePiercingId: np.id,
                            }));
                            onGlamBurst(e.clientX, e.clientY, '#F3C07A');
                          }}
                          className={`min-h-[40px] rounded-xl border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-950 hover:border-piggie-400'
                          }`}
                        >
                          {np.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Signature Face Flair (Tap Multiple!)
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_FACE_FLAIR_OPTIONS.map((fl) => {
                      const active = extras.faceFlair.includes(fl.id);
                      return (
                        <button
                          key={fl.id}
                          type="button"
                          aria-pressed={active}
                          onClick={(e) => {
                            handleToggleFlair(fl.id);
                            onGlamBurst(e.clientX, e.clientY, '#E5A999');
                          }}
                          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          {active && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-rosegold-champagne" />
                          )}
                          <span className="truncate">{fl.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Designer Eyewear
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_EYEWEAR_OPTIONS.map((ew) => {
                      const selected = extras.eyewearId === ew.id;
                      return (
                        <button
                          key={ew.id}
                          type="button"
                          onClick={() =>
                            setExtras((prev) => ({
                              ...prev,
                              eyewearId: ew.id,
                            }))
                          }
                          className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-bold transition ${
                            selected
                              ? 'border-piggie-950 bg-piggie-950 text-white'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          {ew.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Glassy Doll Eye Color
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {PIGGIE_EYE_COLORS.map((ec) => {
                      const selected = params.eyeColorId === ec.id;
                      return (
                        <button
                          key={ec.id}
                          type="button"
                          onClick={() =>
                            setParams((prev) => ({
                              ...prev,
                              eyeColorId: ec.id,
                            }))
                          }
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition ${
                            selected
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full ring-1 ring-white/80"
                            style={{ backgroundColor: ec.irisHex }}
                          />
                          <span>{ec.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: ICONIC HAND PROPS, EXTRA BLING & COUTURE HEADPIECES */}
            {activeTab === 'headpieces' && (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Iconic Hand Props
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_HAND_PROP_OPTIONS.map((prop) => {
                      const active = extras.handPropId === prop.id;
                      return (
                        <button
                          key={prop.id}
                          type="button"
                          onClick={(e) => {
                            setExtras((prev) => ({
                              ...prev,
                              handPropId: prop.id,
                            }));
                            onGlamBurst(e.clientX, e.clientY, '#EC76A5');
                          }}
                          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-950 hover:border-piggie-400'
                          }`}
                        >
                          <span aria-hidden="true">{prop.emoji}</span>
                          <span className="truncate">{prop.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Headphones, Angel Halo, Butterflies &amp; Chains
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_EXTRA_BLING_OPTIONS.map((bl) => {
                      const active = extras.extraBlingId === bl.id;
                      return (
                        <button
                          key={bl.id}
                          type="button"
                          onClick={(e) => {
                            setExtras((prev) => ({
                              ...prev,
                              extraBlingId: bl.id,
                            }));
                            onGlamBurst(e.clientX, e.clientY, '#F2BE79');
                          }}
                          className={`min-h-[40px] rounded-xl border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                            active
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-950 hover:border-piggie-400'
                          }`}
                        >
                          {bl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                    Couture Headpiece &amp; Crown Bling
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {PIGGIE_ACCESSORY_OPTIONS.map((acc) => {
                      const selected = params.accessoryId === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={(e) => {
                            setParams((prev) => ({
                              ...prev,
                              accessoryId: acc.id,
                            }));
                            onGlamBurst(e.clientX, e.clientY, '#E5A999');
                          }}
                          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-bold transition active:scale-95 ${
                            selected
                              ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                              : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                          }`}
                        >
                          {selected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-rosegold-champagne" />
                          )}
                          <span className="truncate">{acc.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Conversion Bridge: Selfie/Avatar Auto-Matched Verified Shades + 1-Click Add to Bag! */}
          <div className="mt-5 rounded-2xl border border-rosegold/70 bg-gradient-to-r from-piggie-950 via-[#471427] to-piggie-900 p-4 text-white shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-rosegold-champagne">
                Auto-Matched Batch #1 Shades for Your Look
              </span>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-400/30">
                Code {selectedKitBundle.discountCode} ({selectedKitBundle.discountPercent}% Off + Free Ship)
              </span>
            </div>

            {/* Real Verified-In-Stock Matched Shade Chips */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {avatarVaultMatch.matchedShades.map((ms) => (
                <span
                  key={ms.productHandle}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-piggie-50 ring-1 ring-white/15"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-1 ring-white/60"
                    style={{ backgroundColor: ms.shadeHex }}
                  />
                  <span>
                    {ms.productTitle.replace('Single Pan ', '').replace('Automatic ', '')}:{' '}
                    <strong className="text-white">{ms.shadeName}</strong>
                  </span>
                </span>
              ))}
            </div>

            {/* 2-Tier Entry Picker (Low-Friction Trio $78.03 vs. Recommended Signature Vault $112.37) */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(['glow-trio', 'signature-glam-vault'] as const).map((tid) => {
                const b = PREORDER_BUNDLES.find((x) => x.id === tid);
                if (!b) return null;
                const active = selectedCoverKitTier === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => setSelectedCoverKitTier(tid)}
                    className={`flex min-h-[42px] items-center justify-between rounded-xl border px-3 py-1.5 text-left transition ${
                      active
                        ? 'border-rosegold-champagne bg-white/18 text-white shadow-sm'
                        : 'border-white/15 bg-white/5 text-piggie-200 hover:bg-white/10'
                    }`}
                  >
                    <span className="truncate text-[11px] font-extrabold">
                      {b.shortName}
                      {b.isHeroTier ? ' ★' : ''}
                    </span>
                    <span className="ml-1.5 shrink-0 text-[11px] font-bold tabular-nums text-rosegold-champagne">
                      ${b.preorderPrice.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={(e) => {
                  onGlamBurst(
                    e.clientX,
                    e.clientY,
                    activePreset.eyeshadowPrimaryHex
                  );
                  onMatchAvatarToVault(
                    selectedKitBundle.id,
                    avatarVaultMatch.fallbackPresetId,
                    persona.title,
                    avatarVaultMatch.shadeMap,
                    true
                  );
                }}
                className="btn-luxury-sheen flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-400 via-piggie-300 to-rosegold-champagne px-5 text-xs font-extrabold text-piggie-950 shadow-rose-glow transition hover:brightness-105 active:scale-[0.98] sm:text-sm"
              >
                <span>
                  Add My Matched Kit to Bag — $
                  {selectedKitBundle.preorderPrice.toFixed(2)}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() =>
                  onMatchAvatarToVault(
                    selectedKitBundle.id,
                    avatarVaultMatch.fallbackPresetId,
                    persona.title,
                    avatarVaultMatch.shadeMap,
                    false
                  )
                }
                className="min-h-[40px] shrink-0 rounded-full border border-white/25 bg-white/10 px-4 text-[11px] font-bold text-piggie-100 transition hover:bg-white/20"
              >
                Tweak Shades
              </button>
            </div>
          </div>
        </div>
      </div>

      <ShareableCardModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        characterSnapshotDataUrl={shareLayeredSnapshots?.fullDataUrl ?? null}
        layeredSnapshots={shareLayeredSnapshots}
        characterParams={params}
        extras={extras}
        coverConfig={coverConfig}
        onChangeCoverConfig={setCoverConfig}
        matchedSwatches={matchedSwatches}
        selfiePreviewUrl={selfiePreviewUrl}
        matchedVaultLabel={`${selectedKitBundle.name} ($${selectedKitBundle.preorderPrice.toFixed(2)})`}
        matchedDiscountCode={selectedKitBundle.discountCode}
        matchedDiscountPercent={selectedKitBundle.discountPercent}
        onPreorderMatchedVault={() =>
          onMatchAvatarToVault(
            selectedKitBundle.id,
            avatarVaultMatch.fallbackPresetId,
            persona.title,
            avatarVaultMatch.shadeMap,
            true
          )
        }
      />
    </>
  );

  if (embeddedInUnifiedHub) {
    return studioInner;
  }

  return (
    <section
      id="glam-avatar-studio"
      className="reveal-section relative z-20 mx-auto max-w-7xl scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16 md:px-8 lg:py-20"
    >
      <div className="overflow-hidden rounded-[2rem] border-2 border-piggie-200/90 bg-white/95 shadow-luxury-glass backdrop-blur-xl">
        {studioInner}
      </div>
    </section>
  );
}
