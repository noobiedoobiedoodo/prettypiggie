'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  RefreshCw,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { CharacterParameters } from '@/pretty-piggie/character/CharacterParameters';
import {
  MAGAZINE_COVER_TEMPLATES,
  MagazineCoverConfig,
  PIGGIE_BEAUTY_ERA_OPTIONS,
  PIGGIE_ZODIAC_OPTIONS,
  VIRAL_COVER_HEADLINE_PRESETS,
  createDefaultMagazineCoverConfig,
} from '@/pretty-piggie/character/MagazineCoverConfig';
import {
  PiggieStyleExtras,
  computePiggiePersona,
  createDefaultStyleExtras,
} from '@/pretty-piggie/character/StyleExtras';
import {
  ExportedPiggieCreation,
  PiggieSocialFormat,
  exportBrandedPiggiePng,
} from '@/pretty-piggie/capture/ImageCapture';
import {
  buildShareableCreationUrl,
  buildViralShareCaption,
  sharePiggieCreation,
  triggerPngDownload,
} from '@/pretty-piggie/sharing/ShareController';
import type { LayeredPiggieSnapshots } from '@/pretty-piggie/rendering/CharacterRenderer';

const CARD_FORMATS: Array<{
  id: PiggieSocialFormat;
  label: string;
  hint: string;
}> = [
  { id: '9:16', label: '9:16 Story', hint: 'TikTok, IG Stories & Reels (1080×1920)' },
  { id: '4:5', label: '4:5 Cover', hint: 'Magazine Keepsake & IG Post (1200×1500)' },
  { id: '1:1', label: '1:1 Square', hint: 'Instagram Feed & Facebook (1080×1080)' },
];

export interface ShareableCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  characterSnapshotDataUrl: string | null;
  layeredSnapshots?: LayeredPiggieSnapshots | null;
  characterParams: CharacterParameters;
  extras?: PiggieStyleExtras;
  coverConfig?: MagazineCoverConfig;
  onChangeCoverConfig?: React.Dispatch<React.SetStateAction<MagazineCoverConfig>>;
  matchedSwatches?: Array<{ name: string; hex: string }>;
  selfiePreviewUrl?: string | null;
  matchedVaultLabel: string;
  matchedDiscountCode?: string;
  matchedDiscountPercent?: number;
  onPreorderMatchedVault: () => void;
}

export function ShareableCardModal({
  isOpen,
  onClose,
  characterSnapshotDataUrl,
  layeredSnapshots,
  characterParams,
  extras,
  coverConfig: controlledCoverConfig,
  onChangeCoverConfig,
  matchedSwatches,
  selfiePreviewUrl,
  matchedVaultLabel,
  matchedDiscountCode = 'PIGGIE15',
  matchedDiscountPercent = 15,
  onPreorderMatchedVault,
}: ShareableCardModalProps) {
  const [format, setFormat] = useState<PiggieSocialFormat>('9:16');
  const [localCoverConfig, setLocalCoverConfig] = useState<MagazineCoverConfig>(
    () => controlledCoverConfig ?? createDefaultMagazineCoverConfig()
  );
  const coverConfig = controlledCoverConfig ?? localCoverConfig;
  const updateCoverConfig = onChangeCoverConfig ?? setLocalCoverConfig;

  const [debouncedText, setDebouncedText] = useState({
    displayName: coverConfig.displayName,
    coverHeadline: coverConfig.coverHeadline,
    issueNumber: coverConfig.issueNumber,
  });
  const [includeBeforeAfter, setIncludeBeforeAfter] = useState(false);
  const [rendered, setRendered] = useState<
    (ExportedPiggieCreation & { key: string }) | null
  >(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [captionCopied, setCaptionCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [hasExportedCover, setHasExportedCover] = useState(false);

  const activeExtras =
    extras ?? createDefaultStyleExtras(characterParams.collectionId);
  const persona = computePiggiePersona(characterParams, activeExtras);

  // Only debounce free-text typing — template/zodiac/era/format switches update immediately!
  useEffect(() => {
    const t = setTimeout(
      () =>
        setDebouncedText({
          displayName: coverConfig.displayName,
          coverHeadline: coverConfig.coverHeadline,
          issueNumber: coverConfig.issueNumber,
        }),
      180
    );
    return () => clearTimeout(t);
  }, [coverConfig.displayName, coverConfig.coverHeadline, coverConfig.issueNumber]);

  const effectiveCoverConfig = React.useMemo<MagazineCoverConfig>(
    () => ({
      templateId: coverConfig.templateId,
      zodiacId: coverConfig.zodiacId,
      beautyEraId: coverConfig.beautyEraId,
      displayName: debouncedText.displayName,
      coverHeadline: debouncedText.coverHeadline,
      issueNumber: debouncedText.issueNumber,
    }),
    [
      coverConfig.templateId,
      coverConfig.zodiacId,
      coverConfig.beautyEraId,
      debouncedText.displayName,
      debouncedText.coverHeadline,
      debouncedText.issueNumber,
    ]
  );

  const effectiveSnapshot =
    layeredSnapshots?.fullDataUrl ?? characterSnapshotDataUrl;

  const renderKey =
    isOpen && effectiveSnapshot
      ? [
          effectiveSnapshot.length,
          effectiveSnapshot.slice(-24),
          characterParams.collectionId,
          format,
          effectiveCoverConfig.templateId,
          effectiveCoverConfig.displayName,
          effectiveCoverConfig.coverHeadline,
          effectiveCoverConfig.zodiacId,
          effectiveCoverConfig.beautyEraId,
          effectiveCoverConfig.issueNumber,
          includeBeforeAfter,
          Boolean(selfiePreviewUrl),
          activeExtras.expressionId,
          activeExtras.outfitId,
          activeExtras.backdropId,
          activeExtras.handPropId,
          activeExtras.extraBlingId,
        ].join('|')
      : null;

  const creation =
    renderKey && rendered?.key === renderKey ? rendered : null;
  const previewDataUrl = creation?.dataUrl ?? rendered?.dataUrl ?? null;
  const isRendering = Boolean(renderKey) && !creation;

  useEffect(() => {
    if (!isOpen || !effectiveSnapshot || !renderKey) return;
    let cancelled = false;
    const run = async () => {
      try {
        const out = await exportBrandedPiggiePng({
          characterSnapshotDataUrl: effectiveSnapshot,
          backdropSnapshotDataUrl: layeredSnapshots?.backdropDataUrl ?? null,
          characterTransparentDataUrl: layeredSnapshots?.characterDataUrl ?? null,
          characterParams,
          format,
          extras: activeExtras,
          coverConfig: effectiveCoverConfig,
          matchedSwatches,
          originalSelfieDataUrl: selfiePreviewUrl ?? null,
          includeBeforeAfter: includeBeforeAfter && Boolean(selfiePreviewUrl),
        });
        if (!cancelled) {
          setRendered({ ...out, key: renderKey });
        }
      } catch {
        if (!cancelled) {
          setFeedback('Could not render magazine cover preview on this browser.');
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    renderKey,
    effectiveSnapshot,
    layeredSnapshots,
    characterParams,
    activeExtras,
    effectiveCoverConfig,
    matchedSwatches,
    format,
    includeBeforeAfter,
    selfiePreviewUrl,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleNativeShare = useCallback(async () => {
    if (!creation) return;
    const outcome = await sharePiggieCreation(
      creation,
      characterParams,
      activeExtras,
      coverConfig
    );
    if (outcome.status === 'shared-native') {
      setHasExportedCover(true);
      setFeedback(
        'Shared! Tag #MyPrettyPiggie so friends can make their own cover at PrettyPiggie.com 💗'
      );
    } else if (outcome.status === 'fallback-downloaded') {
      setHasExportedCover(true);
      setFeedback(outcome.message);
    }
  }, [creation, characterParams, activeExtras, coverConfig]);

  const handleCopyCaption = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(
        buildViralShareCaption(characterParams, activeExtras, coverConfig)
      );
      setCaptionCopied(true);
      setTimeout(() => setCaptionCopied(false), 2200);
    } catch {
      setFeedback('Clipboard unavailable — tap Download HD PNG to save your cover.');
    }
  }, [characterParams, activeExtras, coverConfig]);

  const handleCopyChallengeLink = useCallback(async () => {
    const { url } = buildShareableCreationUrl(
      characterParams,
      undefined,
      '/',
      activeExtras
    );
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2200);
      setFeedback(
        'Challenge link copied! Drop it in your group chat (your name stays private on your cover).'
      );
    } catch {
      setFeedback(`Challenge link: ${url}`);
    }
  }, [characterParams, activeExtras]);

  const handleCycleHeadline = () => {
    const curIdx = VIRAL_COVER_HEADLINE_PRESETS.indexOf(coverConfig.coverHeadline);
    const next =
      VIRAL_COVER_HEADLINE_PRESETS[
        (curIdx + 1) % VIRAL_COVER_HEADLINE_PRESETS.length
      ];
    updateCoverConfig((prev) => ({ ...prev, coverHeadline: next }));
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const activeFormatMeta =
    CARD_FORMATS.find((f) => f.id === format) ?? CARD_FORMATS[0];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export and share your personalized PrettyPiggie.com Magazine Cover"
      className="fixed inset-0 z-50 flex items-end justify-center bg-piggie-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[2rem] border border-piggie-200 bg-white text-piggie-950 shadow-2xl sm:max-w-4xl sm:rounded-[2rem]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-piggie-100 bg-gradient-to-r from-piggie-50 via-white to-rosegold-light/40 px-5 py-3.5">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-piggie-950 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-rosegold-champagne">
              <Sparkles className="h-3 w-3" />
              <span>Personalized Magazine Cover • {persona.glamScore}</span>
            </span>
            <h3 className="mt-1 truncate font-serif text-lg font-bold text-piggie-950 sm:text-xl">
              {coverConfig.displayName.trim()
                ? `Starring ${coverConfig.displayName.trim()} — ${persona.title}`
                : `✦ ${persona.title} ✦`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close magazine cover export studio"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-piggie-200 bg-white text-piggie-900 transition hover:bg-piggie-50 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 gap-5 overflow-y-auto p-5 sm:grid-cols-12">
          {/* Left: Live HD 3D-Depth Magazine Cover Preview */}
          <div className="flex flex-col items-center justify-center sm:col-span-6">
            <div className="relative flex min-h-[280px] w-full items-center justify-center overflow-hidden rounded-3xl border border-piggie-200 bg-piggie-50/70 p-2.5 shadow-inner">
              {previewDataUrl ? (
                <img
                  src={previewDataUrl}
                  alt="Live personalized PrettyPiggie.com magazine cover"
                  className={`max-h-[54dvh] w-auto max-w-full rounded-2xl object-contain shadow-lg transition-opacity duration-150 ${
                    isRendering ? 'opacity-85' : 'opacity-100'
                  }`}
                />
              ) : (
                <p className="text-xs font-bold text-piggie-700">
                  Printing your personalized PrettyPiggie.com cover…
                </p>
              )}
              {isRendering && previewDataUrl && (
                <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-piggie-950/85 px-2.5 py-1 text-[10px] font-bold text-rosegold-champagne backdrop-blur-sm">
                  Updating…
                </span>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] font-medium text-piggie-600">
              {activeFormatMeta.hint}
            </p>
          </div>

          {/* Right: Magazine Controls + Viral Share Actions */}
          <div className="flex flex-col justify-between gap-4 sm:col-span-6">
            <div className="space-y-3.5">
              {/* 1. Format Tabs */}
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                  1. Social Poster Size
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {CARD_FORMATS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFormat(f.id)}
                      className={`min-h-[40px] rounded-xl px-2 text-xs font-bold transition ${
                        format === f.id
                          ? 'bg-piggie-950 text-white shadow'
                          : 'border border-piggie-200 bg-white text-piggie-900 hover:bg-piggie-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Magazine Cover Template Picker */}
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                  2. Magazine Cover Style
                </p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {MAGAZINE_COVER_TEMPLATES.map((tpl) => {
                    const active = coverConfig.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          updateCoverConfig((prev) => ({
                            ...prev,
                            templateId: tpl.id,
                          }))
                        }
                        className={`flex min-h-[40px] items-center gap-2 rounded-xl border px-3 text-left text-xs font-bold transition ${
                          active
                            ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                            : 'border-piggie-200 bg-white text-piggie-950 hover:border-piggie-400'
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/60"
                          style={{ backgroundColor: tpl.accentHex }}
                        />
                        <span className="truncate">{tpl.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Personalize Name, Headline, Zodiac, Era & Issue Nº */}
              <div className="space-y-2 rounded-2xl border border-piggie-100 bg-piggie-50/50 p-3">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                  3. Personalize Your Issue (100% On-Device)
                </p>

                <div className="grid grid-cols-3 gap-2">
                  <input
                    id="share-card-display-name"
                    type="text"
                    maxLength={24}
                    value={coverConfig.displayName}
                    onChange={(e) =>
                      updateCoverConfig((prev) => ({
                        ...prev,
                        displayName: e.target.value,
                      }))
                    }
                    placeholder="Name or @handle"
                    aria-label="Your name or social handle on the cover"
                    className="col-span-2 min-h-[42px] rounded-xl border border-piggie-200 bg-white px-3 text-xs font-semibold text-piggie-950 placeholder:text-piggie-500 focus:border-piggie-500 focus:outline-none"
                  />
                  <input
                    id="share-card-issue-number"
                    type="text"
                    inputMode="numeric"
                    maxLength={3}
                    value={coverConfig.issueNumber}
                    onChange={(e) =>
                      updateCoverConfig((prev) => ({
                        ...prev,
                        issueNumber: e.target.value.replace(/\D/g, '').slice(0, 3),
                      }))
                    }
                    placeholder="Nº 001"
                    aria-label="Collector Issue Number"
                    className="min-h-[42px] rounded-xl border border-piggie-200 bg-white px-3 text-center text-xs font-bold text-piggie-950 placeholder:text-piggie-500 focus:border-piggie-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    id="share-card-headline"
                    type="text"
                    maxLength={36}
                    value={coverConfig.coverHeadline}
                    onChange={(e) =>
                      updateCoverConfig((prev) => ({
                        ...prev,
                        coverHeadline: e.target.value,
                      }))
                    }
                    placeholder="Cover quote (e.g. CEO of Soft Life)"
                    aria-label="Custom cover headline quote"
                    className="min-h-[42px] flex-1 rounded-xl border border-piggie-200 bg-white px-3 text-xs font-semibold text-piggie-950 placeholder:text-piggie-500 focus:border-piggie-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCycleHeadline}
                    title="Cycle viral cover quote"
                    aria-label="Cycle viral cover quote"
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-piggie-200 bg-white text-piggie-800 hover:bg-piggie-50 active:scale-95"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Zodiac sign on magazine cover"
                    value={coverConfig.zodiacId}
                    onChange={(e) =>
                      updateCoverConfig((prev) => ({
                        ...prev,
                        zodiacId: e.target.value as MagazineCoverConfig['zodiacId'],
                      }))
                    }
                    className="min-h-[40px] rounded-xl border border-piggie-200 bg-white px-2.5 text-xs font-bold text-piggie-950 focus:border-piggie-500 focus:outline-none"
                  >
                    {PIGGIE_ZODIAC_OPTIONS.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.symbol} {z.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Beauty era on magazine cover"
                    value={coverConfig.beautyEraId}
                    onChange={(e) =>
                      updateCoverConfig((prev) => ({
                        ...prev,
                        beautyEraId: e.target
                          .value as MagazineCoverConfig['beautyEraId'],
                      }))
                    }
                    className="min-h-[40px] rounded-xl border border-piggie-200 bg-white px-2.5 text-xs font-bold text-piggie-950 focus:border-piggie-500 focus:outline-none"
                  >
                    {PIGGIE_BEAUTY_ERA_OPTIONS.map((era) => (
                      <option key={era.id} value={era.id}>
                        {era.label}
                      </option>
                    ))}
                  </select>
                </div>

                {selfiePreviewUrl && (
                  <label className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border border-piggie-200 bg-white px-3 text-xs font-bold text-piggie-900">
                    <input
                      type="checkbox"
                      checked={includeBeforeAfter}
                      onChange={(e) => setIncludeBeforeAfter(e.target.checked)}
                      className="h-4 w-4 rounded border-piggie-300 text-piggie-800"
                    />
                    <span>Pin &ldquo;BEFORE&rdquo; Polaroid inset on cover</span>
                  </label>
                )}
              </div>

              {/* Share Buttons */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={!creation || isRendering}
                  onClick={handleNativeShare}
                  className="btn-luxury-sheen flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-600 to-piggie-500 px-5 text-sm font-extrabold text-white shadow-md transition active:scale-95 disabled:opacity-50"
                >
                  <Share2 className="h-4 w-4" />
                  <span>Share My Magazine Cover</span>
                </button>

                <button
                  type="button"
                  disabled={!creation || isRendering}
                  onClick={() => {
                    if (!creation) return;
                    triggerPngDownload(creation);
                    setHasExportedCover(true);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-piggie-950 px-5 text-xs font-extrabold text-white shadow-sm transition hover:bg-piggie-800 active:scale-95 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  <span>Download HD PNG ({format})</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-piggie-200 bg-white px-3 text-xs font-bold text-piggie-950 transition hover:bg-piggie-50 active:scale-95"
                  >
                    {captionCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-piggie-600" />
                    )}
                    <span>{captionCopied ? 'Copied!' : 'Copy Caption'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyChallengeLink}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-piggie-200 bg-white px-3 text-xs font-bold text-piggie-950 transition hover:bg-piggie-50 active:scale-95"
                  >
                    {linkCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Users className="h-3.5 w-3.5 text-piggie-600" />
                    )}
                    <span>{linkCopied ? 'Copied!' : 'Challenge Link'}</span>
                  </button>
                </div>
              </div>

              {feedback && (
                <p
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-900"
                >
                  {feedback}
                </p>
              )}
            </div>

            {/* Bottom Preorder Conversion Bridge + Post-Share Founders Discount Unlock */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onPreorderMatchedVault();
              }}
              className={`btn-luxury-sheen flex min-h-[54px] w-full items-center justify-between gap-2 rounded-2xl px-4 py-3 text-left shadow-md transition hover:brightness-110 active:scale-[0.98] ${
                hasExportedCover
                  ? 'bg-gradient-to-r from-piggie-500 via-piggie-400 to-rosegold-champagne text-piggie-950 ring-2 ring-piggie-300'
                  : 'bg-gradient-to-r from-piggie-950 via-[#471427] to-piggie-900 text-white'
              }`}
            >
              <div className="min-w-0">
                <span
                  className={`block text-[9.5px] font-extrabold uppercase tracking-[0.14em] ${
                    hasExportedCover
                      ? 'text-piggie-950'
                      : 'text-rosegold-champagne'
                  }`}
                >
                  {hasExportedCover
                    ? `Cover Saved! Code ${matchedDiscountCode} (${matchedDiscountPercent}% Off + Free Ship) Ready`
                    : `Add Your Matched Shades • Code ${matchedDiscountCode} Applied`}
                </span>
                <span className="block truncate text-xs font-extrabold">
                  Add {matchedVaultLabel} to Bag
                </span>
              </div>
              <ArrowRight
                className={`h-4 w-4 shrink-0 ${
                  hasExportedCover
                    ? 'text-piggie-950'
                    : 'text-rosegold-champagne'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
