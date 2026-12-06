'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Flame,
  Play,
  ShoppingBag,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  GAME_DISCOUNT_TIERS,
  GAME_FEVER_COMBO_TRIGGER,
  GAME_ITEM_LABELS,
  GAME_ROUND_DURATION_SEC,
  getNextGameDiscountTier,
  resolveGlamPlayerRank,
} from '@/lib/game/gameConfig';
import { GameFeedbackEvent, GameRoundSummary } from '@/lib/game/gamePhysics';
import { gameSound } from '@/lib/game/gameAudio';
import {
  captureFacebookAttributionFromUrl,
  loadActiveGamePromo,
  saveGamePromoLocally,
} from '@/lib/gamePromoClient';
import {
  DEFAULT_MOBILE_CAPABILITY,
  detectDeviceCapability,
} from '@/lib/deviceCapability';
import { trackPiggieEvent } from '@/pretty-piggie/analytics/PiggieEvents';
import {
  HudSnapshot,
  PrettyPiggiesGameCanvas,
} from './PrettyPiggiesGameCanvas';
import { MascotMood, PiggieDollMascot } from './PiggieDollMascot';
import { ClaimedGameReward, GameResultModal } from './GameResultModal';

const HIGH_SCORE_STORAGE_KEY = 'prettypiggie_game_best_score_v1';
const DAILY_STREAK_STORAGE_KEY = 'prettypiggie_game_daily_streak_v1';

const CATCH_QUIPS = [
  'Ooh, right in the bag!',
  'Flawless luxury catch!',
  'So glam! Keep pushing!',
  'That glow belongs in my bag!',
];

function getLocalDateStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function recordDailyPlayStreak(): number {
  if (typeof window === 'undefined') return 1;
  try {
    const today = getLocalDateStamp();
    const raw = window.localStorage.getItem(DAILY_STREAK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { date?: string; count?: number };
      if (parsed.date === today && typeof parsed.count === 'number') {
        return Math.max(1, parsed.count);
      }
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yStamp = `${yesterday.getFullYear()}-${String(
        yesterday.getMonth() + 1
      ).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
      const nextCount =
        parsed.date === yStamp && typeof parsed.count === 'number'
          ? parsed.count + 1
          : 1;
      window.localStorage.setItem(
        DAILY_STREAK_STORAGE_KEY,
        JSON.stringify({ date: today, count: nextCount })
      );
      return nextCount;
    }
    window.localStorage.setItem(
      DAILY_STREAK_STORAGE_KEY,
      JSON.stringify({ date: today, count: 1 })
    );
    return 1;
  } catch {
    return 1;
  }
}

export function PrettyPiggiesGameApp() {
  const [phase, setPhase] = useState<'intro' | 'playing' | 'results'>('intro');
  const [roundSeed, setRoundSeed] = useState<number>(20261205);
  const [roundKey, setRoundKey] = useState<number>(0);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [isStartingSession, setIsStartingSession] = useState<boolean>(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] =
    useState<boolean>(false);
  const [personalBest, setPersonalBest] = useState<number>(0);
  const [previousBestBeforeRound, setPreviousBestBeforeRound] =
    useState<number>(0);
  const [dailyStreak, setDailyStreak] = useState<number>(1);
  const [challengeScore, setChallengeScore] = useState<number | null>(null);
  const [existingSavedCode, setExistingSavedCode] = useState<string | null>(
    null
  );

  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    itemsCaught: 0,
    comboCount: 0,
    comboTimeRatio: 0,
    timeRemainingSec: GAME_ROUND_DURATION_SEC,
    feverActive: false,
    feverRatio: 0,
    finalRush: false,
    highestTierId: null,
  });

  const [mascot, setMascot] = useState<{
    mood: MascotMood;
    message: string;
    pulseKey: number;
  }>({
    mood: 'idle',
    message: 'Push the falling makeup up & over into my bag!',
    pulseKey: 0,
  });

  const [lastSummary, setLastSummary] = useState<GameRoundSummary | null>(null);
  const [isClaiming, setIsClaiming] = useState<boolean>(false);
  const [claimedReward, setClaimedReward] = useState<ClaimedGameReward | null>(
    null
  );
  const [claimError, setClaimError] = useState<string | null>(null);

  const sessionTokenRef = useRef<string | null>(null);
  const deviceRef = useRef(DEFAULT_MOBILE_CAPABILITY);

  useEffect(() => {
    sessionTokenRef.current = sessionToken;
  }, [sessionToken]);

  useEffect(() => {
    let cancelled = false;
    const profile = detectDeviceCapability();
    deviceRef.current = profile;

    captureFacebookAttributionFromUrl(window.location.search);

    queueMicrotask(() => {
      if (cancelled) return;
      setPrefersReducedMotion(profile.prefersReducedMotion);
      try {
        const sp = new URLSearchParams(window.location.search);
        const rawChallenge = Number(sp.get('challenge_score'));
        if (
          Number.isFinite(rawChallenge) &&
          rawChallenge >= 50 &&
          rawChallenge <= 5000
        ) {
          setChallengeScore(Math.round(rawChallenge));
        }
        const savedBest = Number(
          window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY) || 0
        );
        if (Number.isFinite(savedBest) && savedBest > 0) {
          setPersonalBest(Math.round(savedBest));
        }
        setDailyStreak(recordDailyPlayStreak());
        const savedPromo = loadActiveGamePromo();
        if (savedPromo) {
          setExistingSavedCode(savedPromo.code);
        }
      } catch {
        // Ignore storage errors
      }
    });

    trackPiggieEvent('game_opened', {
      deviceTier: profile.tier,
      isMobile: profile.isMobile,
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const bumpMascot = useCallback((mood: MascotMood, message: string) => {
    setMascot((prev) => ({
      mood,
      message,
      pulseKey: prev.pulseKey + 1,
    }));
  }, []);

  const startNewRound = useCallback(async () => {
    gameSound.unlock();
    setStartError(null);
    setIsStartingSession(true);
    setPreviousBestBeforeRound(personalBest);
    setClaimedReward(null);
    setClaimError(null);
    setLastSummary(null);

    try {
      const res = await fetch('/api/game/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = (await res.json()) as {
        sessionToken?: string;
        seed?: number;
        error?: string;
      };
      if (!res.ok || !data.sessionToken || typeof data.seed !== 'number') {
        setStartError(
          data.error || 'Could not start verified game round. Please try again.'
        );
        setIsStartingSession(false);
        return;
      }

      setSessionToken(data.sessionToken);
      sessionTokenRef.current = data.sessionToken;
      setRoundSeed(data.seed);
      setRoundKey((k) => k + 1);
      setPhase('playing');
      setIsStartingSession(false);
      bumpMascot('idle', 'Scoop underneath & launch glam up and over!');

      trackPiggieEvent('game_round_started', {
        deviceTier: deviceRef.current.tier,
        isMobile: deviceRef.current.isMobile,
      });
    } catch {
      setStartError('Network error starting round. Please try again.');
      setIsStartingSession(false);
    }
  }, [bumpMascot, personalBest]);

  const handleFeedbackEvent = useCallback(
    (event: GameFeedbackEvent) => {
      switch (event.type) {
        case 'tier_unlocked':
          bumpMascot(
            'tier',
            `YAS! You unlocked ${event.discountPercent}% OFF real makeup!`
          );
          break;
        case 'sparkle_burst':
          bumpMascot('fever', 'BOOM! 2× Glam Fever active!');
          break;
        case 'combo_fever':
          bumpMascot(
            'fever',
            `×${event.combo} STREAK! 2× Glam Fever ignited!`
          );
          break;
        case 'bomb_zap':
          bumpMascot('combo', 'NICE ZAP! +15 Smudge Bomb cleared!');
          break;
        case 'bomb_hit':
          bumpMascot(
            'danger',
            'Eek! Smudged my bag (−35)! TAP bombs to zap!'
          );
          break;
        case 'swish_hoop':
          bumpMascot('combo', 'PURE SWISH through the glam ring!');
          break;
        case 'final_rush':
          bumpMascot('rush', 'FINAL GLAM RUSH! Bounce bumper + 24K Lipsticks!');
          break;
        case 'catch':
          if (event.kind === 'vip-lipstick') {
            bumpMascot('fever', '24K VIP LIPSTICK BAGGED! Iconic!');
          } else if (event.swish) {
            bumpMascot('combo', 'SWISH CATCH! Straight into the bag!');
          } else if (event.combo >= 3) {
            bumpMascot(
              'combo',
              `GLAM STREAK ×${event.combo}! Keep it raining!`
            );
          } else {
            const label = GAME_ITEM_LABELS[event.kind];
            const quip =
              event.score % 2 === 0
                ? `${label} bagged!`
                : CATCH_QUIPS[event.score % CATCH_QUIPS.length];
            bumpMascot('catch', quip);
          }
          break;
        case 'miss':
          if (event.lostCombo >= 3) {
            bumpMascot('miss', 'Ooh almost! Scoop under it to lift higher!');
          }
          break;
        default:
          break;
      }
    },
    [bumpMascot]
  );

  const handleRoundComplete = useCallback(async (summary: GameRoundSummary) => {
    setLastSummary(summary);
    setPhase('results');

    setPersonalBest((prev) => {
      const nextBest = Math.max(prev, summary.score);
      try {
        window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(nextBest));
      } catch {
        // Ignore
      }
      return nextBest;
    });

    trackPiggieEvent(
      'game_round_completed',
      {
        deviceTier: deviceRef.current.tier,
        isMobile: deviceRef.current.isMobile,
      },
      { durationMs: summary.durationMs }
    );

    if (summary.score < GAME_DISCOUNT_TIERS[0].minScore) {
      setClaimError(
        `You scored ${summary.score} pts — reach ${GAME_DISCOUNT_TIERS[0].minScore} pts to unlock a unique single-use discount code!`
      );
      return;
    }

    const activeToken = sessionTokenRef.current;
    if (!activeToken) {
      setClaimError(
        'Session token missing. Play a fresh round to unlock a verified promo code.'
      );
      return;
    }

    setIsClaiming(true);
    try {
      const res = await fetch('/api/game/claim-promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken: activeToken,
          telemetry: summary.telemetry,
        }),
      });
      const data = (await res.json()) as {
        claimed?: boolean;
        reusedExisting?: boolean;
        authoritativeScore?: number;
        itemsCaught?: number;
        sparklesBurst?: number;
        maxCombo?: number;
        code?: string;
        promoToken?: string;
        tierId?: ClaimedGameReward['tierId'];
        tierLabel?: string;
        discountPercent?: 3 | 5 | 8;
        expiresAtUtc?: string;
        fulfillmentMode?: 'shopify-admin-live' | 'site-verified-preview';
        notice?: string;
        error?: string;
      };

      setIsClaiming(false);

      if (
        res.ok &&
        data.claimed &&
        data.code &&
        data.tierId &&
        data.tierLabel &&
        data.discountPercent &&
        data.expiresAtUtc
      ) {
        const rewardObj: ClaimedGameReward = {
          code: data.code,
          promoToken: data.promoToken,
          tierId: data.tierId,
          tierLabel: data.tierLabel,
          discountPercent: data.discountPercent,
          expiresAtUtc: data.expiresAtUtc,
          fulfillmentMode: data.fulfillmentMode ?? 'site-verified-preview',
          authoritativeScore: data.authoritativeScore ?? summary.score,
          itemsCaught: data.itemsCaught ?? summary.itemsCaught,
          sparklesBurst: data.sparklesBurst ?? summary.sparklesBurst,
          maxCombo: data.maxCombo ?? summary.maxCombo,
          reusedExisting: Boolean(data.reusedExisting),
          notice: data.notice,
          score: data.authoritativeScore ?? summary.score,
        };
        saveGamePromoLocally(rewardObj);
        setExistingSavedCode(rewardObj.code);
        setClaimedReward(rewardObj);

        trackPiggieEvent(
          'game_promo_claimed',
          {
            deviceTier: deviceRef.current.tier,
            isMobile: deviceRef.current.isMobile,
          },
          { gameTierId: rewardObj.tierId }
        );
      } else {
        setClaimError(
          data.error ||
            'Could not verify this round for a promo code. Try another full round!'
        );
      }
    } catch {
      setIsClaiming(false);
      setClaimError(
        'Network error while verifying your promo reward. Please try another round.'
      );
    }
  }, []);

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    gameSound.setMuted(next);
  };

  const handleTrackResultAction = useCallback(
    (action: 'shop' | 'doll' | 'share') => {
      const eventName =
        action === 'shop'
          ? 'game_shop_clicked'
          : action === 'doll'
          ? 'game_doll_clicked'
          : 'game_score_shared';
      trackPiggieEvent(
        eventName,
        {
          deviceTier: deviceRef.current.tier,
          isMobile: deviceRef.current.isMobile,
        },
        claimedReward ? { gameTierId: claimedReward.tierId } : undefined
      );
    },
    [claimedReward]
  );

  const nextTier = getNextGameDiscountTier(hud.score);
  const progressPercent = Math.min(
    100,
    (hud.score / GAME_DISCOUNT_TIERS[GAME_DISCOUNT_TIERS.length - 1].minScore) *
      100
  );

  return (
    <div className="atelier-porcelain-bg relative flex h-[100dvh] w-full flex-col overflow-hidden text-piggie-950 select-none">
      {/* Compact Top Luxury Game HUD */}
      <header className="relative z-30 border-b border-piggie-200/80 bg-white/90 px-3 pt-[max(0.45rem,env(safe-area-inset-top))] pb-2 backdrop-blur-xl sm:px-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          {/* Brand Crest */}
          <Link
            href="/"
            className="flex min-h-[40px] min-w-0 items-center gap-2 rounded-full pr-1 transition active:scale-95"
          >
            <img
              src="/brand/prettypiggie-logo.png"
              alt="Pretty Piggie Makeup"
              className="h-8 w-8 shrink-0 rounded-full border border-piggie-200 bg-white object-contain p-0.5 shadow-sm sm:h-9 sm:w-9"
            />
            <div className="min-w-0">
              <span className="block truncate font-serif text-sm font-bold leading-tight text-piggie-950 sm:text-base">
                Pretty Piggies
              </span>
              <span className="block truncate text-[8.5px] font-extrabold uppercase tracking-[0.14em] text-piggie-600">
                The Game
              </span>
            </div>
          </Link>

          {/* Center Live Score / Combo Decay / 4-Streak Fever Dots / Timer Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-3">
            <div className="relative flex flex-col items-center rounded-2xl border border-piggie-200 bg-piggie-50/90 px-3 py-1 shadow-sm">
              <div className="flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 text-piggie-600" />
                <span className="font-serif text-base font-bold leading-none tabular-nums text-piggie-950 sm:text-lg">
                  {hud.score}
                </span>
                {hud.comboCount >= 2 && (
                  <span className="rounded-full bg-piggie-600 px-1.5 py-0.5 text-[9.5px] font-extrabold leading-none text-white">
                    ×{hud.comboCount}
                  </span>
                )}
              </div>
              {/* Live Combo Decay Bar + 4-Streak Fever Charge Dots */}
              {phase === 'playing' && (
                <div className="mt-1 flex w-full items-center gap-1">
                  <div className="flex items-center gap-0.5" title="4-streak ignites 2× Fever">
                    {Array.from({ length: GAME_FEVER_COMBO_TRIGGER }).map((_, idx) => {
                      const filled =
                        hud.feverActive ||
                        idx < hud.comboCount % GAME_FEVER_COMBO_TRIGGER;
                      return (
                        <span
                          key={idx}
                          className={`h-1.5 w-1.5 rounded-full transition-colors ${
                            hud.feverActive
                              ? 'bg-amber-400'
                              : filled
                              ? 'bg-piggie-600'
                              : 'bg-piggie-200'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-piggie-200/80">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-piggie-500 to-amber-400 transition-all duration-75"
                      style={{
                        width: `${Math.round(hud.comboTimeRatio * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div
              className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-extrabold tabular-nums shadow-sm sm:text-sm ${
                hud.timeRemainingSec <= 10 && phase === 'playing'
                  ? 'border-rose-400 bg-rose-600 text-white animate-pulse'
                  : hud.finalRush && phase === 'playing'
                  ? 'border-amber-300 bg-piggie-900 text-amber-200'
                  : 'border-piggie-200 bg-piggie-950 text-rosegold-champagne'
              }`}
            >
              <span>{hud.timeRemainingSec}s</span>
            </div>
          </div>

          {/* Right Controls: Sound Toggle + Shop Link */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute game sounds' : 'Mute game sounds'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-piggie-200 bg-white text-piggie-800 shadow-sm transition hover:bg-piggie-50 active:scale-95"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <Link
              href={
                existingSavedCode
                  ? `/?promo=${encodeURIComponent(existingSavedCode)}#bundle-studio`
                  : '/#bundle-studio'
              }
              className="hidden min-h-[36px] items-center gap-1.5 rounded-full bg-piggie-950 px-3.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-piggie-800 sm:inline-flex"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-rosegold-champagne" />
              <span>Shop</span>
            </Link>
          </div>
        </div>

        {/* Live Discount Tier Milestone Progress Bar (3% -> 5% -> 8% OFF) */}
        <div className="mx-auto mt-1.5 max-w-6xl">
          <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold">
            <div className="flex items-center gap-1.5 text-piggie-800">
              {hud.feverActive ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-900 ring-1 ring-amber-300">
                  <Flame className="h-3 w-3 text-amber-600" />
                  <span>2× GLAM FEVER ACTIVE!</span>
                </span>
              ) : nextTier ? (
                <span>
                  <strong className="tabular-nums text-piggie-600">
                    {Math.max(0, nextTier.minScore - hud.score)} pts
                  </strong>{' '}
                  to unlock{' '}
                  <strong className="text-piggie-950">
                    {nextTier.discountPercent}% OFF
                  </strong>
                </span>
              ) : (
                <span className="text-emerald-700">
                  MAX 8% OFF Royal Piggie Tier Unlocked!
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[9.5px] sm:gap-3">
              {GAME_DISCOUNT_TIERS.map((tier) => {
                const unlocked = hud.score >= tier.minScore;
                return (
                  <span
                    key={tier.id}
                    className={`rounded-full px-1.5 py-0.5 tabular-nums transition ${
                      unlocked
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-piggie-100 text-piggie-700'
                    }`}
                  >
                    {tier.discountPercent}%
                  </span>
                );
              })}
            </div>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-piggie-200/80">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                hud.feverActive
                  ? 'bg-gradient-to-r from-amber-400 via-piggie-500 to-rosegold-medium'
                  : 'bg-gradient-to-r from-piggie-500 via-piggie-600 to-rosegold-medium'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </header>

      {/* Main Full-Bleed Playfield Canvas + Live Reacting Pretty Piggie Doll Mascot */}
      <main className="relative flex-1 overflow-hidden">
        <PrettyPiggiesGameCanvas
          mode={phase === 'playing' ? 'playing' : 'intro'}
          roundSeed={roundSeed}
          roundKey={roundKey}
          prefersReducedMotion={prefersReducedMotion}
          onHudUpdate={setHud}
          onFeedbackEvent={handleFeedbackEvent}
          onRoundComplete={handleRoundComplete}
        />

        {/* Live Reacting Pretty Piggie Doll Mascot perched cleanly above the right makeup bag */}
        {phase === 'playing' && (
          <div className="pointer-events-none absolute right-2.5 top-2.5 z-20 sm:right-5 sm:top-4">
            <PiggieDollMascot
              mood={mascot.mood}
              message={mascot.message}
              pulseKey={mascot.pulseKey}
              feverActive={hud.feverActive}
            />
          </div>
        )}

        {/* Intro Welcome Overlay Card */}
        {phase === 'intro' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-piggie-950/20 p-3 backdrop-blur-[2px] sm:p-5">
            <div className="animate-sheet-up w-full max-w-md rounded-[2rem] border-2 border-white bg-white/95 p-5 text-center shadow-luxury-glass backdrop-blur-xl sm:p-6">
              {challengeScore && (
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-piggie-950 px-3.5 py-1 text-[11px] font-extrabold text-rosegold-champagne shadow">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>
                    Friend Challenge: Can you beat {challengeScore} pts?
                  </span>
                </div>
              )}

              {/* Rank & Daily Streak Pills */}
              {(personalBest > 0 || dailyStreak >= 1) && (
                <div className="mb-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-extrabold">
                  <span className="inline-flex items-center gap-1 rounded-full border border-piggie-200 bg-piggie-50 px-2.5 py-0.5 text-piggie-800">
                    <Sparkles className="h-3 w-3 text-piggie-600" />
                    <span>Rank: {resolveGlamPlayerRank(personalBest).title}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-amber-900">
                    <Flame className="h-3 w-3 text-amber-600" />
                    <span>Day {dailyStreak} Streak</span>
                  </span>
                  {personalBest > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-piggie-200 bg-white px-2.5 py-0.5 tabular-nums text-piggie-900">
                      <Trophy className="h-3 w-3 text-piggie-600" />
                      <span>Best: {personalBest}</span>
                    </span>
                  )}
                </div>
              )}

              <div className="mx-auto flex items-center justify-center gap-3">
                <div className="h-16 w-16 overflow-hidden rounded-full border-2 border-rosegold bg-piggie-50 shadow-rose-glow sm:h-20 sm:w-20">
                  <img
                    src="/brand/makeover-studio/master-pretty-piggie-reference.png"
                    alt="Pretty Piggie Glam Doll"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="text-left">
                  <span className="inline-flex items-center gap-1 rounded-full bg-piggie-100 px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.15em] text-piggie-800">
                    <Sparkles className="h-3 w-3 text-piggie-600" />
                    <span>Pretty Piggie Makeup</span>
                  </span>
                  <h1 className="mt-1 font-serif text-2xl font-bold leading-tight text-piggie-950 sm:text-3xl">
                    Pretty Piggies:{' '}
                    <span className="text-rosegold-foil">The Game</span>
                  </h1>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-piggie-800 sm:text-sm">
                Scoop under falling luxury cosmetics to{' '}
                <strong className="text-piggie-950">
                  repel them up &amp; over
                </strong>{' '}
                into the Pretty Piggie bag. Unlock a{' '}
                <strong className="text-piggie-950">
                  unique promo code (3%–8% OFF)
                </strong>{' '}
                for real makeup!
              </p>

              {/* 3-Step Visual How-To Strip */}
              <div className="mt-3.5 grid grid-cols-3 gap-2 text-left text-[10.5px]">
                <div className="rounded-2xl border border-piggie-100 bg-piggie-50/75 p-2.5">
                  <span className="block font-extrabold text-piggie-600">
                    1. REPEL
                  </span>
                  <span className="mt-0.5 block font-semibold leading-tight text-piggie-900">
                    Sweep under makeup &amp; chain 4× for 2× Fever
                  </span>
                </div>
                <div className="rounded-2xl border border-piggie-100 bg-piggie-50/75 p-2.5">
                  <span className="block font-extrabold text-piggie-600">
                    2. POP &amp; ZAP
                  </span>
                  <span className="mt-0.5 block font-semibold leading-tight text-piggie-900">
                    Tap 24K Orbs &amp; zap dark Smudge Bombs
                  </span>
                </div>
                <div className="rounded-2xl border border-piggie-100 bg-piggie-50/75 p-2.5">
                  <span className="block font-extrabold text-piggie-600">
                    3. WIN % OFF
                  </span>
                  <span className="mt-0.5 block font-semibold leading-tight text-piggie-900">
                    Hit {GAME_DISCOUNT_TIERS[0].minScore}+ pts for unique codes
                  </span>
                </div>
              </div>

              {startError && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
                >
                  {startError}
                </p>
              )}

              <button
                type="button"
                disabled={isStartingSession}
                onClick={startNewRound}
                className="btn-luxury-sheen mt-4 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-950 via-piggie-800 to-piggie-700 px-6 py-3.5 text-base font-extrabold text-white shadow-luxury-glass transition hover:brightness-110 active:scale-[0.98] disabled:opacity-65"
              >
                <Play className="h-4 w-4 fill-current text-rosegold-champagne" />
                <span>
                  {isStartingSession
                    ? 'Preparing Makeup Rain...'
                    : 'Play 45s Glam Round'}
                </span>
              </button>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold text-piggie-700">
                <Link
                  href="/#bundle-studio"
                  className="inline-flex items-center gap-1 hover:text-piggie-950 hover:underline"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-piggie-500" />
                  <span>Shop Real Makeup</span>
                </Link>
                <span className="text-piggie-300">•</span>
                <Link
                  href="/#makeover-studio"
                  className="inline-flex items-center gap-1 hover:text-piggie-950 hover:underline"
                >
                  <Wand2 className="h-3.5 w-3.5 text-piggie-500" />
                  <span>Make My Pretty Piggie Doll</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* End-of-Round Reward, Unique Promo Ticket & Facebook Share Modal */}
        {phase === 'results' && lastSummary && (
          <GameResultModal
            score={lastSummary.score}
            itemsCaught={lastSummary.itemsCaught}
            maxCombo={lastSummary.maxCombo}
            personalBest={personalBest}
            isNewPersonalBest={
              lastSummary.score > 0 && lastSummary.score > previousBestBeforeRound
            }
            dailyStreak={dailyStreak}
            isClaiming={isClaiming}
            reward={claimedReward}
            claimError={claimError}
            onPlayAgain={startNewRound}
            onTrackAction={handleTrackResultAction}
          />
        )}
      </main>
    </div>
  );
}
