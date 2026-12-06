'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  RotateCcw,
  Share2,
  ShoppingBag,
  Sparkles,
  Tag,
  Trophy,
  Wand2,
} from 'lucide-react';
import {
  GAME_DISCOUNT_TIERS,
  getNextGameDiscountTier,
  resolveGlamPlayerRank,
} from '@/lib/game/gameConfig';
import {
  buildFacebookGameShareUrl,
  downloadScoreCardBlob,
  renderGameScoreCardPng,
} from '@/lib/game/gameShareCard';
import { SavedGamePromo } from '@/lib/gamePromoClient';

export interface ClaimedGameReward extends SavedGamePromo {
  authoritativeScore: number;
  itemsCaught: number;
  sparklesBurst: number;
  maxCombo: number;
  reusedExisting?: boolean;
  notice?: string;
}

interface GameResultModalProps {
  score: number;
  itemsCaught: number;
  maxCombo: number;
  personalBest: number;
  isNewPersonalBest?: boolean;
  dailyStreak?: number;
  isClaiming: boolean;
  reward: ClaimedGameReward | null;
  claimError: string | null;
  onPlayAgain: () => void;
  onTrackAction: (action: 'shop' | 'doll' | 'share') => void;
}

export function GameResultModal({
  score,
  itemsCaught,
  maxCombo,
  personalBest,
  isNewPersonalBest = false,
  dailyStreak = 1,
  isClaiming,
  reward,
  claimError,
  onPlayAgain,
  onTrackAction,
}: GameResultModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [isExportingCard, setIsExportingCard] = useState(false);

  const displayScore = reward?.authoritativeScore ?? score;
  const displayCaught = reward?.itemsCaught ?? itemsCaught;
  const displayCombo = reward?.maxCombo ?? maxCombo;
  const nextTier = getNextGameDiscountTier(displayScore);
  const rank = resolveGlamPlayerRank(Math.max(personalBest, displayScore));
  const pointsToNextTier = nextTier
    ? Math.max(0, nextTier.minScore - displayScore)
    : 0;

  const promoQuery = reward
    ? `?promo=${encodeURIComponent(reward.code)}${
        reward.promoToken ? `&pt=${encodeURIComponent(reward.promoToken)}` : ''
      }&utm_source=facebook_game&utm_medium=game_reward`
    : '?utm_source=facebook_game&utm_medium=game_end';

  const shopHref = `/${promoQuery}#bundle-studio`;
  const dollHref = `/${promoQuery}&challenge=glam-piggie#makeover-studio`;

  const handleCopyCode = async () => {
    if (!reward?.code) return;
    try {
      await navigator.clipboard.writeText(reward.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleShareToFacebook = async () => {
    onTrackAction('share');
    const { fbShareUrl, caption } = buildFacebookGameShareUrl(
      displayScore,
      displayCaught
    );

    // Prefer native mobile share sheet with branded 1:1 Score Card PNG when supported
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        setIsExportingCard(true);
        const blob = await renderGameScoreCardPng({
          score: displayScore,
          itemsCaught: displayCaught,
          maxCombo: displayCombo,
          tierLabel: reward?.tierLabel ?? null,
          discountPercent: reward?.discountPercent ?? null,
        });
        setIsExportingCard(false);
        if (blob) {
          const file = new File(
            [blob],
            `pretty-piggies-game-${Math.round(displayScore)}.png`,
            { type: 'image/png' }
          );
          if (
            typeof navigator.canShare === 'function' &&
            navigator.canShare({ files: [file] })
          ) {
            await navigator.share({
              title: 'Pretty Piggies: The Game',
              text: caption,
              files: [file],
            });
            setShareFeedback('Shared your Pretty Piggies score card!');
            return;
          }
        }
      } catch (err) {
        setIsExportingCard(false);
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Fallback: Open Facebook Sharer dialog + copy caption
    window.open(fbShareUrl, '_blank', 'noopener,noreferrer');
    try {
      await navigator.clipboard.writeText(caption);
      setShareFeedback('Opened Facebook Share & copied your challenge caption!');
    } catch {
      setShareFeedback('Opened Facebook Share!');
    }
  };

  const handleDownloadScoreCard = async () => {
    onTrackAction('share');
    setIsExportingCard(true);
    const blob = await renderGameScoreCardPng({
      score: displayScore,
      itemsCaught: displayCaught,
      maxCombo: displayCombo,
      tierLabel: reward?.tierLabel ?? null,
      discountPercent: reward?.discountPercent ?? null,
    });
    setIsExportingCard(false);
    if (blob) {
      downloadScoreCardBlob(blob, displayScore);
      setShareFeedback('Saved 1:1 Facebook Score Card PNG!');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-result-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-piggie-950/65 p-3 backdrop-blur-md sm:p-5"
    >
      <div className="piggie-scrollbar animate-sheet-up relative max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-[2rem] border-2 border-rosegold/80 bg-gradient-to-b from-white via-[#FFF8FA] to-piggie-50 p-5 text-piggie-950 shadow-luxury-glass sm:p-6">
        {/* Top Pretty Piggie Doll Celebration Header */}
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-rosegold bg-piggie-50 shadow-rose-glow sm:h-24 sm:w-24">
              <img
                src="/brand/makeover-studio/master-pretty-piggie-reference.png"
                alt="Pretty Piggie Glam Doll"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-piggie-500 to-piggie-800 text-white shadow">
              <Trophy className="h-4 w-4 text-rosegold-champagne" />
            </span>
          </div>

          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-piggie-100 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-800">
            <Sparkles className="h-3 w-3 text-piggie-600" />
            <span>Pretty Piggies: The Game</span>
          </span>

          <h2
            id="game-result-title"
            className="mt-1.5 font-serif text-2xl font-bold leading-tight text-piggie-950 sm:text-3xl"
          >
            {reward
              ? `Gorgeous! You Won ${reward.discountPercent}% Off!`
              : displayScore >= GAME_DISCOUNT_TIERS[0].minScore
              ? 'Glam Round Complete!'
              : 'So Close, Glam Star!'}
          </h2>

          {/* Score Metrics Strip */}
          <div className="mt-3 grid w-full grid-cols-3 gap-2">
            <div className="rounded-2xl border border-piggie-200/80 bg-white/90 px-2 py-2 shadow-sm">
              <span className="block text-[9.5px] font-bold uppercase tracking-wider text-piggie-600">
                Score
              </span>
              <span className="font-serif text-xl font-bold tabular-nums text-piggie-950">
                {displayScore}
              </span>
            </div>
            <div className="rounded-2xl border border-piggie-200/80 bg-white/90 px-2 py-2 shadow-sm">
              <span className="block text-[9.5px] font-bold uppercase tracking-wider text-piggie-600">
                Bagged
              </span>
              <span className="font-serif text-xl font-bold tabular-nums text-piggie-950">
                {displayCaught}
              </span>
            </div>
            <div className="rounded-2xl border border-piggie-200/80 bg-white/90 px-2 py-2 shadow-sm">
              <span className="block text-[9.5px] font-bold uppercase tracking-wider text-piggie-600">
                Best / Max
              </span>
              <span className="font-serif text-xl font-bold tabular-nums text-piggie-950">
                ×{Math.max(1, displayCombo)}
              </span>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[10.5px] font-bold">
            {isNewPersonalBest && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900 ring-1 ring-amber-300">
                NEW HIGH SCORE!
              </span>
            )}
            <span className="rounded-full bg-piggie-100 px-2.5 py-0.5 text-piggie-900">
              {rank.title}
            </span>
            <span className="rounded-full border border-piggie-200 bg-white px-2.5 py-0.5 tabular-nums text-piggie-700">
              Best: {Math.max(personalBest, displayScore)} • Day {dailyStreak}
            </span>
          </div>
        </div>

        {/* Unique Promo Code Ticket or Verification State */}
        <div className="mt-4">
          {isClaiming ? (
            <div className="rounded-2xl border border-rosegold/70 bg-piggie-50/90 p-4 text-center">
              <p className="text-xs font-extrabold uppercase tracking-wider text-piggie-800">
                Verifying your run &amp; generating your unique promo code...
              </p>
              <div className="mx-auto mt-2.5 h-1.5 w-36 overflow-hidden rounded-full bg-piggie-200">
                <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-piggie-500 to-rosegold-medium" />
              </div>
            </div>
          ) : reward ? (
            <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-rosegold bg-gradient-to-br from-piggie-950 via-[#4A1829] to-piggie-900 p-4 text-white shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-rosegold-champagne">
                  <Tag className="h-3 w-3" />
                  <span>{reward.tierLabel} Reward</span>
                </span>
                <span className="text-[10px] font-bold text-piggie-200">
                  Single-Use • 48h
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2.5">
                <code className="select-all font-mono text-base font-extrabold tracking-wider text-white sm:text-lg">
                  {reward.code}
                </code>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full bg-rosegold-champagne px-3 text-[11px] font-extrabold text-piggie-950 transition hover:brightness-105 active:scale-95"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <p className="mt-2 text-[11px] leading-snug text-piggie-100">
                {reward.notice ||
                  `Auto-applies ${reward.discountPercent}% OFF eligible Pretty Piggie makeup in your bag (your code is saved automatically!).`}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-piggie-200 bg-white p-3.5 text-center shadow-sm">
              <p className="text-xs font-extrabold text-piggie-950">
                {nextTier && pointsToNextTier <= 350
                  ? `SO CLOSE! Only ${pointsToNextTier} pts away from ${nextTier.discountPercent}% OFF real makeup!`
                  : claimError ||
                    `Score ${GAME_DISCOUNT_TIERS[0].minScore}+ points to unlock a unique single-use Pretty Piggie promo code!`}
              </p>
              {nextTier && (
                <div className="mt-2">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-piggie-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-piggie-500 to-amber-400"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((displayScore / nextTier.minScore) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] font-semibold text-piggie-600">
                    Tip: Chain 4 catches in a row for automatic 2× Glam Fever, and tap dark Smudge Bombs to zap them!
                  </p>
                </div>
              )}
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-[10px] font-extrabold">
                {GAME_DISCOUNT_TIERS.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-piggie-100 bg-piggie-50/70 px-1.5 py-1.5 text-piggie-800"
                  >
                    <span className="block text-piggie-600">{t.minScore}+ pts</span>
                    <span>{t.discountPercent}% OFF</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Primary Dual Conversion CTAs: Buy Real Makeup + Do Pretty Piggie Doll */}
        <div className="mt-4 space-y-2.5">
          <a
            href={shopHref}
            onClick={() => onTrackAction('shop')}
            className="btn-luxury-sheen flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-950 via-piggie-800 to-piggie-700 px-5 py-3 text-sm font-extrabold text-white shadow-luxury-glass transition hover:brightness-110 active:scale-[0.98]"
          >
            <ShoppingBag className="h-4 w-4 shrink-0 text-rosegold-champagne" />
            <span>
              {reward
                ? `Shop Real Makeup (${reward.discountPercent}% Off Applied)`
                : 'Shop Real Pretty Piggie Makeup'}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </a>

          <a
            href={dollHref}
            onClick={() => onTrackAction('doll')}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-piggie-300 bg-white px-5 py-2.5 text-sm font-extrabold text-piggie-950 shadow-sm transition hover:border-piggie-500 hover:bg-piggie-50 active:scale-[0.98]"
          >
            <Wand2 className="h-4 w-4 shrink-0 text-piggie-600" />
            <span>Do the Pretty Piggie Doll Makeover (Free)</span>
          </a>
        </div>

        {/* Facebook Viral Challenge & Replay Row */}
        <div className="mt-4 border-t border-piggie-200/80 pt-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isExportingCard}
              onClick={handleShareToFacebook}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#1877F2] px-3 text-xs font-extrabold text-white shadow-sm transition hover:brightness-105 active:scale-95 disabled:opacity-60"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" />
              <span>Share on Facebook</span>
            </button>

            <button
              type="button"
              disabled={isExportingCard}
              onClick={handleDownloadScoreCard}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-piggie-200 bg-white px-3 text-xs font-bold text-piggie-900 shadow-sm transition hover:bg-piggie-50 active:scale-95 disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5 shrink-0 text-piggie-600" />
              <span>Save Score Card</span>
            </button>
          </div>

          {shareFeedback && (
            <p className="mt-2 text-center text-[11px] font-semibold text-emerald-700">
              {shareFeedback}
            </p>
          )}

          <button
            type="button"
            onClick={onPlayAgain}
            className="mt-2.5 flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-full bg-piggie-100/90 px-4 text-xs font-extrabold text-piggie-900 transition hover:bg-piggie-200/80 active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5 text-piggie-700" />
            <span>
              {nextTier && pointsToNextTier > 0
                ? `Play Again — Only ${pointsToNextTier} pts to ${nextTier.discountPercent}% OFF!`
                : 'Play Again & Beat High Score'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
