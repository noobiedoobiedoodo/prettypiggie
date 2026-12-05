'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Copy,
  Download,
  Lock,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wand2,
} from 'lucide-react';
import { PRETTYPIGGIE_PRODUCTS } from '@/data/boutiqueData';
import {
  PreorderBundleTierId,
  VibePresetId,
} from '@/data/preorderBundles';
import {
  ComposedBrandedImage,
  composePrettyPiggieOutput,
  prepareSelfieForUpload,
} from '@/lib/brandedFrameCompositor';
import {
  EXPORT_FORMAT_SPECS,
  MAKEOVER_CAMPAIGN,
  MAKEOVER_PERSONALITIES,
  MASTER_REFERENCE_PUBLIC_PATH,
  MakeoverExportFormat,
  MakeoverPersonalityId,
  getMakeoverPersonality,
} from '@/lib/makeoverStyles';

interface GenerationResult {
  imageSrc: string;
  personalityId: MakeoverPersonalityId;
  isDemo: boolean;
}

interface StudioError {
  message: string;
  code: string;
  retryable: boolean;
}

interface ComposedState extends ComposedBrandedImage {
  key: string;
}

interface ProviderHealthInfo {
  checked: boolean;
  configured: boolean;
  activeProvider: string | null;
}

const PROGRESS_STAGES = [
  'Reading your portrait…',
  'Sculpting your cute pig snout & ears…',
  'Painting your signature makeup look…',
  'Polishing studio lighting & glow…',
  'Almost ready — finishing touches…',
];

const FORMAT_ORDER: MakeoverExportFormat[] = [
  'story-9-16',
  'square-1-1',
  'portrait-4-5',
];

const PERSONALITY_TO_VAULT: Record<
  MakeoverPersonalityId,
  {
    tierId: PreorderBundleTierId;
    presetId: VibePresetId;
    label: string;
    savingsLabel: string;
  }
> = {
  'sweet-piggie': {
    tierId: 'glow-trio',
    presetId: 'soft-rose-glow',
    label: 'The Rose-Gold Glow Trio ($78.03)',
    savingsLabel: 'Save 10% + Free U.S. Shipping',
  },
  'glam-piggie': {
    tierId: 'signature-glam-vault',
    presetId: 'soft-rose-glow',
    label: 'The Signature Full-Glam Vault ($112.37)',
    savingsLabel: 'Save 15% + Free U.S. Shipping',
  },
  'royal-piggie': {
    tierId: 'signature-glam-vault',
    presetId: 'warm-honey-bronze',
    label: 'The Signature Full-Glam Vault ($112.37)',
    savingsLabel: 'Save 15% + Free U.S. Shipping',
  },
  'glitter-piggie': {
    tierId: 'vip-atelier-box',
    presetId: 'editorial-24k-glam',
    label: "The VIP Collector's Atelier Box ($185.60)",
    savingsLabel: 'Save 20% + Free U.S. Shipping',
  },
  'fashion-piggie': {
    tierId: 'vip-atelier-box',
    presetId: 'warm-honey-bronze',
    label: "The VIP Collector's Atelier Box ($185.60)",
    savingsLabel: 'Save 20% + Free U.S. Shipping',
  },
};

function getAnonymousReferralCode(): string {
  if (typeof window === 'undefined') return 'ref_piggie';
  try {
    const key = 'pp_anon_referral_id';
    const existing = window.sessionStorage.getItem(key);
    if (existing && /^ref_[a-z0-9]{6}$/.test(existing)) return existing;
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    let suffix = '';
    for (let i = 0; i < 6; i += 1) suffix += chars[bytes[i] % chars.length];
    const code = `ref_${suffix}`;
    window.sessionStorage.setItem(key, code);
    return code;
  } catch {
    return 'ref_piggie';
  }
}

export interface MakeoverStudioCoreProps {
  variant: 'embedded' | 'standalone';
  initialPersonalityId?: MakeoverPersonalityId | null;
  onMatchPersonalityToVault?: (
    tierId: PreorderBundleTierId,
    presetId: VibePresetId,
    personalityName: string
  ) => void;
  onSwitchToInstantAlgorithm?: () => void;
  onGlamBurst?: (clientX: number, clientY: number, hex?: string) => void;
}

export function MakeoverStudioCore({
  variant,
  initialPersonalityId,
  onMatchPersonalityToVault,
  onSwitchToInstantAlgorithm,
  onGlamBurst,
}: MakeoverStudioCoreProps) {
  const [photo, setPhoto] = useState<{ blob: Blob; previewUrl: string } | null>(
    null
  );
  const [selectedPersonalityId, setSelectedPersonalityId] =
    useState<MakeoverPersonalityId | null>(null);
  const personalityId: MakeoverPersonalityId =
    selectedPersonalityId ?? initialPersonalityId ?? 'glam-piggie';
  const setPersonalityId = useCallback((id: MakeoverPersonalityId) => {
    setSelectedPersonalityId(id);
  }, []);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [featureOptIn, setFeatureOptIn] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressIdx, setProgressIdx] = useState(0);
  const [error, setError] = useState<StudioError | null>(null);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [format, setFormat] = useState<MakeoverExportFormat>('story-9-16');
  const [includeFrame, setIncludeFrame] = useState(true);
  const [includeBeforeAfter, setIncludeBeforeAfter] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [debouncedDisplayName, setDebouncedDisplayName] = useState('');
  const [composed, setComposed] = useState<ComposedState | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [captionCopied, setCaptionCopied] = useState(false);
  const [challengeCopied, setChallengeCopied] = useState(false);
  const [health, setHealth] = useState<ProviderHealthInfo>({
    checked: false,
    configured: false,
    activeProvider: null,
  });

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const generatingRef = useRef(false);

  // Debounce local card display name so PNG redraw stays smooth while typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedDisplayName(displayName.trim().slice(0, 24));
    }, 220);
    return () => clearTimeout(timer);
  }, [displayName]);

  // Query live AI provider health once (server-only status; zero credentials)
  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/makeover/health', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          configured?: boolean;
          activeProvider?: string | null;
        };
        if (active) {
          setHealth({
            checked: true,
            configured: Boolean(data.configured),
            activeProvider: data.activeProvider ?? null,
          });
        }
      } catch {
        if (active) {
          setHealth({ checked: true, configured: false, activeProvider: null });
        }
      }
    };
    void checkHealth();
    return () => {
      active = false;
    };
  }, []);

  const personality = getMakeoverPersonality(personalityId);
  const activeResultPersonality = getMakeoverPersonality(
    result?.personalityId ?? personalityId
  );
  const activeVaultMatch =
    PERSONALITY_TO_VAULT[result?.personalityId ?? personalityId];

  const composeKey = result
    ? `${result.imageSrc.length}:${result.imageSrc.slice(-24)}:${result.personalityId}:${format}:${includeFrame}:${includeBeforeAfter}:${debouncedDisplayName}:${result.isDemo}:${Boolean(photo)}`
    : null;
  const isComposing = Boolean(composeKey) && composed?.key !== composeKey;

  const pairedProducts = useMemo(() => {
    if (!activeResultPersonality) return [];
    return activeResultPersonality.pairedProductHandles
      .map((handle) =>
        PRETTYPIGGIE_PRODUCTS.find((p) => p.handle === handle && p.canPurchase)
      )
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, 3);
  }, [activeResultPersonality]);

  // Re-compose the branded HD social poster whenever result/format/personalization changes
  useEffect(() => {
    if (!result || !composeKey) return;
    const resultPersonality = getMakeoverPersonality(result.personalityId);
    if (!resultPersonality) return;
    let cancelled = false;
    const run = async () => {
      try {
        const out = await composePrettyPiggieOutput({
          imageSrc: result.imageSrc,
          personality: resultPersonality,
          format,
          includeFrame,
          isPreviewDemo: result.isDemo,
          displayName: debouncedDisplayName,
          beforeImageSrc: photo?.previewUrl ?? null,
          includeBeforeAfter: includeBeforeAfter && Boolean(photo) && !result.isDemo,
        });
        if (!cancelled) setComposed({ ...out, key: composeKey });
      } catch {
        if (!cancelled) {
          setError({
            message:
              'We could not render your branded poster. Please tap Try Again.',
            code: 'COMPOSE_FAILED',
            retryable: true,
          });
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [
    result,
    composeKey,
    format,
    includeFrame,
    includeBeforeAfter,
    debouncedDisplayName,
    photo,
  ]);

  useEffect(() => {
    return () => {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    };
  }, []);

  const handleFileSelected = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      setError(null);
      setNotice(null);
      if (file.type && !file.type.startsWith('image/')) {
        setError({
          message: 'Please choose a photo (JPEG, PNG, or WebP).',
          code: 'NOT_AN_IMAGE',
          retryable: false,
        });
        return;
      }
      try {
        const prepared = await prepareSelfieForUpload(file);
        setPhoto(prepared);
        setResult(null);
        setComposed(null);
        setIncludeBeforeAfter(false);
      } catch {
        setError({
          message:
            'We could not read that photo. Please try a standard JPEG, PNG, or WebP image.',
          code: 'PHOTO_DECODE_FAILED',
          retryable: false,
        });
      }
    },
    []
  );

  const resetAll = useCallback(() => {
    setPhoto(null);
    setResult(null);
    setComposed(null);
    setError(null);
    setConsentAccepted(false);
    setAgeConfirmed(false);
    setFeatureOptIn(false);
    setIncludeBeforeAfter(false);
    setDisplayName('');
    setNotice('Your photo and result were deleted from this screen immediately.');
  }, []);

  const handleGenerate = useCallback(async () => {
    if (generatingRef.current) return;
    if (!photo || !consentAccepted || !ageConfirmed) return;

    generatingRef.current = true;
    setIsGenerating(true);
    setError(null);
    setNotice(null);
    setProgressIdx(0);
    progressTimerRef.current = setInterval(() => {
      setProgressIdx((i) => Math.min(PROGRESS_STAGES.length - 1, i + 1));
    }, 5500);

    try {
      const form = new FormData();
      form.append('photo', photo.blob, 'portrait.jpg');
      form.append('personalityId', personalityId);
      form.append('consentAccepted', 'true');
      form.append('ageConfirmed', 'true');
      form.append('featureOptIn', featureOptIn ? 'true' : 'false');

      const res = await fetch('/api/makeover/transform', {
        method: 'POST',
        body: form,
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        code?: string;
        retryable?: boolean;
        imageDataUrl?: string;
        personalityId?: MakeoverPersonalityId;
      } | null;

      if (!res.ok || !data?.imageDataUrl) {
        setError({
          message:
            data?.error ||
            'Something went wrong while creating your Pretty Piggie. Please try again.',
          code: data?.code || 'UNKNOWN',
          retryable: data?.retryable !== false && res.status !== 400,
        });
        return;
      }

      setComposed(null);
      setResult({
        imageSrc: data.imageDataUrl,
        personalityId: data.personalityId ?? personalityId,
        isDemo: false,
      });
      onGlamBurst?.(window.innerWidth / 2, window.innerHeight / 2, '#DF648F');
    } catch {
      setError({
        message:
          'We could not reach the Makeover Studio right now. Check your connection and try again.',
        code: 'NETWORK',
        retryable: true,
      });
    } finally {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
      generatingRef.current = false;
      setIsGenerating(false);
    }
  }, [photo, consentAccepted, ageConfirmed, personalityId, featureOptIn, onGlamBurst]);

  const handleDemoPreview = useCallback(() => {
    setError(null);
    setNotice(null);
    setComposed(null);
    setIncludeBeforeAfter(false);
    setResult({
      imageSrc: MASTER_REFERENCE_PUBLIC_PATH,
      personalityId,
      isDemo: true,
    });
  }, [personalityId]);

  const triggerDownload = useCallback((image: ComposedBrandedImage) => {
    const url = URL.createObjectURL(image.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = image.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, []);

  const buildChallengeUrl = useCallback(() => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://prettypiggie.com';
    const ref = getAnonymousReferralCode();
    const targetPersonality = result?.personalityId ?? personalityId;
    return `${origin}/?challenge=${encodeURIComponent(
      targetPersonality
    )}&ref=${encodeURIComponent(ref)}#makeover-studio`;
  }, [result?.personalityId, personalityId]);

  const copyCaption = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(MAKEOVER_CAMPAIGN.defaultCaption);
      setCaptionCopied(true);
      setTimeout(() => setCaptionCopied(false), 2200);
    } catch {
      setNotice('Copy is not available here. Long-press the caption to copy.');
    }
  }, []);

  const handleShare = useCallback(async () => {
    if (!composed) return;
    const challengeUrl = buildChallengeUrl();
    const file = new File([composed.blob], composed.fileName, {
      type: 'image/png',
    });
    try {
      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          text: `${MAKEOVER_CAMPAIGN.defaultCaption}\n${challengeUrl}`,
          title: MAKEOVER_CAMPAIGN.headline,
        });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
    triggerDownload(composed);
    await copyCaption();
    setNotice(
      'Your HD Pretty Piggie card was downloaded and the caption copied! Post it to TikTok, Instagram, Snapchat, or Facebook and tag #MyPrettyPiggie.'
    );
  }, [composed, buildChallengeUrl, copyCaption, triggerDownload]);

  const handleChallengeFriend = useCallback(async () => {
    const url = buildChallengeUrl();
    const text = `Meet my Pretty Piggie! 💗🐷 What's yours? Make yours at ${url} ${MAKEOVER_CAMPAIGN.hashtag}`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: MAKEOVER_CAMPAIGN.headline,
          text: `Meet my Pretty Piggie! 💗🐷 What's yours? ${MAKEOVER_CAMPAIGN.hashtag}`,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(text);
      setChallengeCopied(true);
      setTimeout(() => setChallengeCopied(false), 2400);
      setNotice('Challenge link copied — send it to a friend to land them on PrettyPiggie.com!');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setNotice(`Copy this link to challenge a friend: ${url}`);
    }
  }, [buildChallengeUrl]);

  const canGenerate =
    Boolean(photo) && consentAccepted && ageConfirmed && !isGenerating;

  const generateLabel =
    result && !result.isDemo && result.personalityId === personalityId
      ? 'Regenerate My Pretty Piggie'
      : `Create My ${personality?.name ?? 'Pretty Piggie'}`;

  const inputIdPrefix = variant === 'embedded' ? 'embedded-mk' : 'standalone-mk';

  const statusPill = health.checked ? (
    health.configured ? (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-emerald-800 ring-1 ring-emerald-200">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        <span>
          AI Studio Live
          {health.activeProvider === 'gemini'
            ? ' • Gemini 3D Engine'
            : health.activeProvider === 'openai'
            ? ' • OpenAI 3D Engine'
            : ''}
        </span>
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-amber-900 ring-1 ring-amber-200">
        <Sparkles className="h-3 w-3 text-amber-700" />
        <span>AI Key Pending • Frame Preview Ready</span>
      </span>
    )
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-piggie-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-piggie-800">
      <Sparkles className="h-3 w-3 text-piggie-600" />
      <span>AI Pixar Character Makeover</span>
    </span>
  );

  // Shared inner studio grid (2-col on desktop/tablet, mobile-first vertical flow)
  const studioBody = (
    <div className="grid grid-cols-1 lg:grid-cols-12">
      {/* Hidden native inputs (works natively on iOS/Android camera picker without WebRTC getUserMedia) */}
      <input
        id={`${inputIdPrefix}-camera`}
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleFileSelected}
        className="sr-only"
        aria-label="Take a selfie"
      />
      <input
        id={`${inputIdPrefix}-upload`}
        ref={uploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        onChange={handleFileSelected}
        className="sr-only"
        aria-label="Upload a photo"
      />

      {/* LEFT COLUMN: Master Pretty Piggie Art Showcase OR Live Generated Result + Branded Poster Preview */}
      <div className="flex flex-col justify-between border-b border-piggie-100 bg-gradient-to-b from-piggie-50/70 via-white to-rosegold-light/25 p-4 sm:p-6 lg:col-span-5 lg:border-b-0 lg:border-r">
        {!result ? (
          <div className="flex h-full flex-col justify-between gap-4">
            {/* Master Character Showcase Card */}
            <div className="overflow-hidden rounded-[1.75rem] border-2 border-white bg-piggie-950 text-white shadow-card-lift ring-1 ring-piggie-200/80">
              <div className="relative aspect-[4/5] w-full overflow-hidden sm:aspect-square">
                <img
                  src={MASTER_REFERENCE_PUBLIC_PATH}
                  alt="Master Pretty Piggie 3D animated luxury beauty character"
                  className="h-full w-full object-cover object-top"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-piggie-950 via-piggie-950/75 to-transparent px-4 pb-3.5 pt-10">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-rosegold-champagne backdrop-blur-md">
                    <Sparkles className="h-3 w-3" />
                    <span>Master Pretty Piggie Style</span>
                  </span>
                  <h3 className="mt-1 font-serif text-lg font-bold leading-tight text-white sm:text-xl">
                    {MAKEOVER_CAMPAIGN.headline}
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-snug text-piggie-100 sm:text-xs">
                    Not a filter or sticker — real AI transforms your selfie into
                    your own recognizable 3D animated Pretty Piggie character.
                  </p>
                </div>
              </div>
            </div>

            {/* Instant Preview Helpers */}
            <div className="rounded-2xl border border-piggie-200/80 bg-white/95 p-3.5 shadow-sm">
              <p className="text-[11px] font-bold text-piggie-950">
                Includes viral shareable formats for every platform:
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {FORMAT_ORDER.map((f) => (
                  <span
                    key={f}
                    className="rounded-full bg-piggie-50 px-2.5 py-1 text-[10px] font-bold text-piggie-800 ring-1 ring-piggie-200/80"
                  >
                    {EXPORT_FORMAT_SPECS[f].shortLabel} ({EXPORT_FORMAT_SPECS[f].ratioLabel})
                  </span>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDemoPreview}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-piggie-300 bg-piggie-50/75 px-3.5 text-xs font-bold text-piggie-950 transition hover:bg-piggie-100 active:scale-95"
                >
                  <Sparkles className="h-3.5 w-3.5 text-piggie-600" />
                  <span>Preview Branded Share Card</span>
                </button>
                {onSwitchToInstantAlgorithm && (
                  <button
                    type="button"
                    onClick={onSwitchToInstantAlgorithm}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-rosegold/70 bg-white px-3.5 text-xs font-bold text-piggie-900 transition hover:bg-rosegold-light/40 active:scale-95"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-piggie-600" />
                    <span>Or Try Instant Free Avatar</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col justify-between gap-3.5" aria-label="Your Pretty Piggie result">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-700">
                  Your Shareable Card · {activeResultPersonality?.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setComposed(null);
                  }}
                  className="text-[11px] font-bold text-piggie-700 underline hover:text-piggie-950"
                >
                  Back to Preview
                </button>
              </div>

              {result.isDemo && (
                <p className="mt-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] leading-snug text-amber-950">
                  <strong>Studio reference preview.</strong> Upload a selfie &amp; tap{' '}
                  <strong>Create</strong> to transform your own face into a Pretty
                  Piggie.
                </p>
              )}

              {/* Before / After Side-by-Side Thumbnails */}
              {photo && !result.isDemo && (
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <figure className="overflow-hidden rounded-2xl border border-piggie-100 bg-white">
                    <img
                      src={photo.previewUrl}
                      alt="Your original selfie"
                      className="aspect-square w-full object-cover"
                    />
                    <figcaption className="px-2 py-1 text-center text-[10px] font-bold text-piggie-700">
                      Original Photo
                    </figcaption>
                  </figure>
                  <figure className="overflow-hidden rounded-2xl border border-piggie-300 bg-white shadow-sm">
                    <img
                      src={result.imageSrc}
                      alt="Your Pretty Piggie character"
                      className="aspect-square w-full object-cover"
                    />
                    <figcaption className="px-2 py-1 text-center text-[10px] font-bold text-piggie-950">
                      Your Pretty Piggie
                    </figcaption>
                  </figure>
                </div>
              )}

              {/* Format Switcher + Frame & Before/After Controls */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {FORMAT_ORDER.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`min-h-[38px] rounded-full px-3 text-[11px] font-bold transition ${
                      format === f
                        ? 'bg-piggie-950 text-white shadow-sm'
                        : 'bg-white text-piggie-800 ring-1 ring-piggie-200 hover:bg-piggie-50'
                    }`}
                  >
                    {EXPORT_FORMAT_SPECS[f].shortLabel}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setIncludeFrame((v) => !v)}
                  aria-pressed={includeFrame}
                  className={`min-h-[38px] rounded-full px-3 text-[11px] font-bold transition ${
                    includeFrame
                      ? 'bg-piggie-100 text-piggie-950 ring-1 ring-piggie-400'
                      : 'bg-white text-piggie-700 ring-1 ring-piggie-200'
                  }`}
                >
                  {includeFrame ? 'Frame: On' : 'Frame: Off'}
                </button>
                {photo && !result.isDemo && (
                  <button
                    type="button"
                    onClick={() => setIncludeBeforeAfter((v) => !v)}
                    aria-pressed={includeBeforeAfter}
                    className={`min-h-[38px] rounded-full px-3 text-[11px] font-bold transition ${
                      includeBeforeAfter
                        ? 'bg-rosegold-light text-piggie-950 ring-1 ring-rosegold'
                        : 'bg-white text-piggie-700 ring-1 ring-piggie-200'
                    }`}
                  >
                    {includeBeforeAfter ? 'Before/After: On' : 'Before/After'}
                  </button>
                )}
              </div>

              {/* Optional Local-Only Name / @Handle on Card */}
              {includeFrame && (
                <div className="mt-2.5">
                  <label
                    htmlFor={`${inputIdPrefix}-display-name`}
                    className="sr-only"
                  >
                    Optional name or handle printed locally on your card
                  </label>
                  <input
                    id={`${inputIdPrefix}-display-name`}
                    type="text"
                    maxLength={24}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Optional: Add your name or @handle on card (stays local)"
                    className="min-h-[42px] w-full rounded-xl border border-piggie-200 bg-white px-3 text-xs font-semibold text-piggie-950 placeholder:text-piggie-500 focus:border-piggie-500 focus:outline-none"
                  />
                </div>
              )}

              {/* Live Composed HD Poster Preview */}
              <div className="mt-3 flex min-h-[240px] items-center justify-center overflow-hidden rounded-3xl border border-piggie-200 bg-white p-2 shadow-card-lift">
                {composed && !isComposing ? (
                  <img
                    src={composed.dataUrl}
                    alt="Branded PrettyPiggie.com shareable social poster preview"
                    className="max-h-[54dvh] w-auto max-w-full rounded-2xl object-contain"
                  />
                ) : (
                  <p className="text-xs font-semibold text-piggie-600">
                    Rendering your HD PrettyPiggie.com poster…
                  </p>
                )}
              </div>
              <p className="mt-1.5 text-center text-[10px] font-medium text-piggie-600">
                {EXPORT_FORMAT_SPECS[format].ratioLabel} ·{' '}
                {EXPORT_FORMAT_SPECS[format].platformHint}
              </p>
            </div>

            {/* Viral Share + Download Actions */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!composed || isComposing}
                  onClick={handleShare}
                  className="btn-luxury-sheen flex min-h-[48px] items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-piggie-600 to-piggie-500 px-3 text-xs font-extrabold text-white shadow-md transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Share2 className="h-4 w-4 shrink-0" />
                  <span>Share Card</span>
                </button>
                <button
                  type="button"
                  disabled={!composed || isComposing}
                  onClick={() => composed && triggerDownload(composed)}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-full bg-piggie-950 px-3 text-xs font-extrabold text-white shadow-md transition hover:bg-piggie-800 active:scale-95 disabled:cursor-not-allowed disabled:bg-neutral-400"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>Download PNG</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={copyCaption}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-piggie-200 bg-white px-3 text-[11px] font-bold text-piggie-950 transition hover:bg-piggie-50 active:scale-95"
                >
                  {captionCopied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-piggie-600" />
                  )}
                  <span>{captionCopied ? 'Caption Copied!' : 'Copy Caption'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleChallengeFriend}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-piggie-200 bg-white px-3 text-[11px] font-bold text-piggie-950 transition hover:bg-piggie-50 active:scale-95"
                >
                  {challengeCopied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Users className="h-3.5 w-3.5 text-piggie-600" />
                  )}
                  <span>
                    {challengeCopied ? 'Link Copied!' : 'Challenge Friend'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Step 1 Photo -> Step 2 5 Personalities -> Step 3 Privacy/Consent -> Generate -> Preorder Bridge */}
      <div className="flex flex-col justify-between gap-5 p-4 sm:p-6 lg:col-span-7">
        <div className="space-y-5">
          {/* Status Pill Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {statusPill}
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-piggie-700">
              <Lock className="h-3 w-3 text-emerald-600" />
              <span>Zero storage • Deleted from RAM immediately</span>
            </span>
          </div>

          {/* Helpful Zero-Cost Redirect Banner When Server AI Key Isn't Configured Yet */}
          {health.checked && !health.configured && onSwitchToInstantAlgorithm && (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-amber-300/90 bg-amber-50/90 p-3.5 text-amber-950 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-extrabold">
                  Want to transform your selfie right now with zero API key?
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-amber-900">
                  AI Pixar mode activates automatically once you add your server
                  AI key in <code className="font-mono font-bold">.env.local</code>.
                  Until then, switch to our zero-cost on-device algorithm!
                </p>
              </div>
              <button
                type="button"
                onClick={onSwitchToInstantAlgorithm}
                className="btn-luxury-sheen flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-piggie-950 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-piggie-800 active:scale-95"
              >
                <Wand2 className="h-3.5 w-3.5 text-rosegold-champagne" />
                <span>Use Instant Free Avatar</span>
              </button>
            </div>
          )}

          {/* STEP 1 — PHOTO */}
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-600">
              Step 1 · Take a Selfie or Upload a Portrait
            </p>
            <div className="mt-2 rounded-2xl border border-piggie-200/80 bg-piggie-50/45 p-3">
              {photo ? (
                <div className="flex items-center gap-3">
                  <img
                    src={photo.previewUrl}
                    alt="Your selected portrait"
                    className="h-20 w-20 shrink-0 rounded-2xl border-2 border-white object-cover shadow-sm ring-1 ring-piggie-200"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-piggie-950 sm:text-sm">
                      Portrait ready for AI transformation
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-piggie-700">
                      Best results: one clear face, bright lighting, facing the
                      camera.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => uploadInputRef.current?.click()}
                        className="min-h-[36px] rounded-full border border-piggie-300 bg-white px-3 text-[11px] font-bold text-piggie-950 transition hover:bg-piggie-50 active:scale-95"
                      >
                        Change Photo
                      </button>
                      <button
                        type="button"
                        onClick={resetAll}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-2.5 text-[11px] font-bold text-piggie-700 underline hover:text-piggie-950"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete now</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="btn-luxury-sheen flex min-h-[82px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-piggie-950 to-piggie-800 px-3 text-white shadow-md transition hover:brightness-110 active:scale-95"
                  >
                    <Camera className="h-5 w-5 text-rosegold-champagne" />
                    <span className="text-xs font-extrabold sm:text-sm">
                      Take a Selfie
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="flex min-h-[82px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-piggie-300 bg-white px-3 text-piggie-950 transition hover:border-piggie-500 hover:bg-piggie-50/70 active:scale-95"
                  >
                    <Upload className="h-5 w-5 text-piggie-600" />
                    <span className="text-xs font-extrabold sm:text-sm">
                      Upload a Photo
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* STEP 2 — 5 MAKEUP PERSONALITIES */}
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-600">
              Step 2 · Pick Your Pretty Piggie Personality
            </p>
            <div
              role="radiogroup"
              aria-label="Pretty Piggie makeup personality"
              className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
            >
              {MAKEOVER_PERSONALITIES.map((p) => {
                const selected = p.id === personalityId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={(e) => {
                      setPersonalityId(p.id);
                      onGlamBurst?.(e.clientX, e.clientY, p.accentHex);
                    }}
                    className={`flex min-h-[84px] flex-col justify-between rounded-2xl border p-2.5 text-left transition active:scale-95 ${
                      selected
                        ? 'border-piggie-950 bg-piggie-950 text-white shadow-md'
                        : 'border-piggie-200 bg-white text-piggie-950 hover:border-piggie-400 hover:bg-piggie-50/50'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      {p.palette.map((hex) => (
                        <span
                          key={hex}
                          className="h-3 w-3 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="mt-1.5">
                      <p className="font-serif text-xs font-bold leading-tight sm:text-[13px]">
                        {p.name}
                      </p>
                      <p
                        className={`mt-0.5 line-clamp-2 text-[10px] leading-tight ${
                          selected ? 'text-rosegold-light' : 'text-piggie-700'
                        }`}
                      >
                        {p.badgeText}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            {personality && (
              <p className="mt-1.5 text-[11px] text-piggie-800">
                <strong className="text-piggie-950">{personality.name}:</strong>{' '}
                {personality.tagline}
              </p>
            )}
          </div>

          {/* STEP 3 — EXPLICIT PRIVACY & CONSENT */}
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-600">
              Step 3 · Privacy &amp; Consent
            </p>
            <div className="mt-2 rounded-2xl border border-piggie-200/80 bg-white p-3.5 shadow-sm">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <p className="text-[11px] leading-relaxed text-piggie-800">
                  <strong className="text-piggie-950">How your photo is used:</strong>{' '}
                  Sent encrypted from our server to our AI image engine solely to
                  create your Pretty Piggie character. Pretty Piggie{' '}
                  <strong>never</strong> stores your photo or result,{' '}
                  <strong>never</strong> auto-posts publicly, and scrubs photo
                  memory immediately after processing.
                </p>
              </div>

              <div className="mt-2.5 space-y-1.5">
                <label className="flex min-h-[42px] cursor-pointer items-start gap-2.5 rounded-xl bg-piggie-50/75 px-3 py-2 text-[11px] leading-snug text-piggie-950">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-piggie-300 text-piggie-800 focus:ring-piggie-600"
                  />
                  <span>
                    <strong>Required:</strong> I consent to Pretty Piggie sending
                    my photo to the AI service solely to generate my character.
                  </span>
                </label>

                <label className="flex min-h-[42px] cursor-pointer items-start gap-2.5 rounded-xl bg-piggie-50/75 px-3 py-2 text-[11px] leading-snug text-piggie-950">
                  <input
                    type="checkbox"
                    checked={ageConfirmed}
                    onChange={(e) => setAgeConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-piggie-300 text-piggie-800 focus:ring-piggie-600"
                  />
                  <span>
                    <strong>Required:</strong> I am 18+ or the parent/legal
                    guardian giving permission for this photo.
                  </span>
                </label>

                <label className="flex min-h-[40px] cursor-pointer items-start gap-2.5 rounded-xl border border-dashed border-piggie-200 px-3 py-2 text-[11px] leading-snug text-piggie-800">
                  <input
                    type="checkbox"
                    checked={featureOptIn}
                    onChange={(e) => setFeatureOptIn(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-piggie-300 text-piggie-800 focus:ring-piggie-600"
                  />
                  <span>
                    <strong>Optional:</strong> Pretty Piggie may ask to feature my
                    character (nothing is stored or published automatically).
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* GENERATE CTA + PROGRESS + ERROR/NOTICE */}
          <div>
            <button
              type="button"
              disabled={!canGenerate}
              onClick={handleGenerate}
              className={`btn-luxury-sheen flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-extrabold text-white shadow-luxury-glass transition active:scale-[0.98] ${
                canGenerate
                  ? 'bg-gradient-to-r from-piggie-950 via-piggie-800 to-piggie-700 hover:brightness-110'
                  : 'cursor-not-allowed bg-neutral-400'
              }`}
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                  <span>Transforming Into Your Pretty Piggie…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-rosegold-champagne" />
                  <span>{generateLabel}</span>
                </>
              )}
            </button>

            {!canGenerate && !isGenerating && (
              <p className="mt-1.5 text-center text-[11px] text-piggie-700">
                {!photo
                  ? 'Upload or snap a selfie in Step 1 to unlock AI transformation.'
                  : 'Check both required privacy & age checkboxes above to continue.'}
              </p>
            )}

            {isGenerating && (
              <div
                role="status"
                aria-live="polite"
                className="mt-3 rounded-2xl border border-piggie-200 bg-piggie-50/70 p-3.5"
              >
                <p className="text-xs font-bold text-piggie-950">
                  {PROGRESS_STAGES[progressIdx]}
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-piggie-600 to-rosegold-medium transition-all duration-[5500ms] ease-linear"
                    style={{
                      width: `${((progressIdx + 1) / PROGRESS_STAGES.length) * 100}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-piggie-700">
                  Sculpting your personalized 3D character (~15–40 seconds).
                </p>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-3 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-950"
              >
                <strong className="block font-bold">
                  {error.code === 'AI_PROVIDER_NOT_CONFIGURED'
                    ? 'Live AI image provider not connected yet'
                    : 'Could not complete your Pretty Piggie transformation'}
                </strong>
                <span className="mt-1 block leading-snug">{error.message}</span>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {error.retryable && photo && canGenerate && (
                    <button
                      type="button"
                      onClick={handleGenerate}
                      className="min-h-[38px] rounded-full bg-rose-700 px-4 text-xs font-bold text-white active:scale-95"
                    >
                      Try Again
                    </button>
                  )}
                  {error.code === 'AI_PROVIDER_NOT_CONFIGURED' && (
                    <>
                      <button
                        type="button"
                        onClick={handleDemoPreview}
                        className="min-h-[38px] rounded-full border border-rose-300 bg-white px-4 text-xs font-bold text-rose-900 active:scale-95"
                      >
                        Preview Branded Frame
                      </button>
                      {onSwitchToInstantAlgorithm && (
                        <button
                          type="button"
                          onClick={onSwitchToInstantAlgorithm}
                          className="min-h-[38px] rounded-full bg-piggie-950 px-4 text-xs font-bold text-white active:scale-95"
                        >
                          Use Instant Free Algorithm
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {notice && (
              <p
                role="status"
                className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold leading-snug text-emerald-900"
              >
                {notice}
              </p>
            )}
          </div>
        </div>

        {/* DIRECT PREORDER VAULT CONVERSION BRIDGE (ZERO 3D STORE LINKS!) */}
        <div className="rounded-2xl border border-piggie-200 bg-gradient-to-r from-piggie-950 via-[#471427] to-piggie-900 p-4 text-white shadow-md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.15em] text-rosegold-champagne">
                <ShoppingBag className="h-3 w-3" />
                <span>
                  Shop Your {activeResultPersonality?.name ?? 'Pretty Piggie'} Look
                </span>
              </span>
              <p className="mt-0.5 truncate font-serif text-base font-bold text-white sm:text-lg">
                {activeVaultMatch.label}
              </p>
              <p className="text-[11px] text-piggie-200">
                {activeVaultMatch.savingsLabel}
                {pairedProducts.length > 0
                  ? ` • Includes ${pairedProducts
                      .slice(0, 2)
                      .map((p) => p.title)
                      .join(' & ')}`
                  : ''}
              </p>
            </div>

            {variant === 'embedded' && onMatchPersonalityToVault ? (
              <button
                type="button"
                onClick={(e) => {
                  onGlamBurst?.(e.clientX, e.clientY, '#E5A999');
                  onMatchPersonalityToVault(
                    activeVaultMatch.tierId,
                    activeVaultMatch.presetId,
                    activeResultPersonality?.name ?? 'Pretty Piggie'
                  );
                }}
                className="btn-luxury-sheen flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-piggie-400 via-piggie-300 to-rosegold-champagne px-5 text-xs font-extrabold text-piggie-950 shadow-rose-glow transition hover:brightness-105 active:scale-95"
              >
                <span>Preorder Matched Vault</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <Link
                href={`/?vault=${encodeURIComponent(
                  activeVaultMatch.tierId
                )}&vibe=${encodeURIComponent(
                  activeVaultMatch.presetId
                )}#bundle-studio`}
                className="btn-luxury-sheen flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-piggie-400 via-piggie-300 to-rosegold-champagne px-5 text-xs font-extrabold text-piggie-950 shadow-rose-glow transition hover:brightness-105 active:scale-95"
              >
                <span>Preorder Matched Vault</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (variant === 'embedded') {
    return studioBody;
  }

  return (
    <div className="atelier-porcelain-bg piggie-scrollbar h-[100dvh] w-full overflow-y-auto overflow-x-hidden text-piggie-950">
      {/* Standalone Header — Routes Directly Back to / Preorder Atelier (Zero /boutique Links!) */}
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
              <span className="hidden sm:inline">Pretty Piggie Makeover Studio</span>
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
          {studioBody}
        </div>
      </main>
    </div>
  );
}
