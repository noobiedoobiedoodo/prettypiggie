/**
 * Shared Pretty Piggies: The Game configuration, reward tiers, and scoring rules.
 * Imported by both the browser game engine and the server-side anti-cheat verifier
 * so thresholds, point values, and combo/fever rules stay 100% identical.
 */

export const GAME_ROUND_DURATION_SEC = 45;
export const GAME_ROUND_DURATION_MS = GAME_ROUND_DURATION_SEC * 1000;

/**
 * Hardened wall-clock bounds for a full 45-second round.
 * A legitimate round must take at least 42.5s of real wall-clock time (preventing
 * client timer speedhacks) and cannot be claimed more than 4 minutes after start.
 */
export const GAME_MIN_WALL_ELAPSED_MS = 42_500;
export const GAME_MAX_WALL_ELAPSED_MS = 240_000;

/**
 * Physical flight-time window (milliseconds after deterministic spawn) within which
 * an item can legitimately enter the Pretty Piggie Makeup Bag or be tap-burst.
 */
export const GAME_MIN_CATCH_FLIGHT_MS = 600;
export const GAME_MAX_ITEM_LIFETIME_MS = 12_500;
export const GAME_MIN_ORB_BURST_MS = 220;

/** Combo & 2x Glam Fever timing windows */
export const GAME_COMBO_WINDOW_MS = 3_600;
export const GAME_FEVER_DURATION_MS = 4_500;
export const GAME_FEVER_COMBO_TRIGGER = 4; // Every 4-streak auto-ignites 2x Glam Fever!
export const GAME_MAX_COMBO_BONUS_STEP = 5; // Caps combo bonus multiplier at +100% (2x)
export const GAME_FINAL_RUSH_START_MS = 30_000; // Final 15 seconds
export const GAME_SMUDGE_BOMB_PENALTY = 35;
export const GAME_SMUDGE_ZAP_BONUS = 15;

/** Promo validity & anti-farming caps */
export const GAME_PROMO_TTL_HOURS = 48;
export const GAME_MAX_CLAIMS_PER_24H = 2;

export type CollectibleCosmeticKind =
  | 'blender'
  | 'brush'
  | 'eyeshadow'
  | 'compact'
  | 'dropper'
  | 'lipstick'
  | 'vip-lipstick';

export type GameSpawnKind =
  | CollectibleCosmeticKind
  | 'sparkle-orb'
  | 'smudge-bomb';

export const GAME_ITEM_POINTS: Record<GameSpawnKind, number> = {
  blender: 10,
  brush: 12,
  eyeshadow: 15,
  compact: 18,
  dropper: 20,
  lipstick: 25,
  'vip-lipstick': 45,
  'sparkle-orb': 25,
  'smudge-bomb': GAME_SMUDGE_ZAP_BONUS,
};

export const GAME_ITEM_LABELS: Record<GameSpawnKind, string> = {
  blender: 'Classic Blender',
  brush: 'Cheek Fan Brush',
  eyeshadow: 'Blossom Shadow',
  compact: 'Luminizer Compact',
  dropper: 'Rose Gold Oil',
  lipstick: 'Velvet Lipstick',
  'vip-lipstick': '24K VIP Lipstick',
  'sparkle-orb': '24K Sparkle Orb',
  'smudge-bomb': 'Smudge Bomb',
};

export interface GlamPlayerRank {
  title: string;
  minScore: number;
  badgeHex: string;
}

export const GLAM_PLAYER_RANKS: readonly GlamPlayerRank[] = [
  { title: 'Glam Newbie', minScore: 0, badgeHex: '#EC8EAE' },
  { title: 'Blush Babe', minScore: 400, badgeHex: '#DF648F' },
  { title: 'Rose-Gold Star', minScore: 900, badgeHex: '#C84673' },
  { title: 'Velvet Pro', minScore: 1500, badgeHex: '#A6335A' },
  { title: 'Pretty Piggie Queen', minScore: 2200, badgeHex: '#7C2845' },
  { title: '24K Glam Legend', minScore: 2900, badgeHex: '#B9781A' },
] as const;

export function resolveGlamPlayerRank(score: number): GlamPlayerRank {
  let matched = GLAM_PLAYER_RANKS[0];
  for (const rank of GLAM_PLAYER_RANKS) {
    if (score >= rank.minScore) matched = rank;
  }
  return matched;
}

export type GameDiscountTierId = 'blush-3' | 'rosegold-5' | 'royal-8';

export interface GameDiscountTier {
  id: GameDiscountTierId;
  label: string;
  badge: string;
  minScore: number;
  discountPercent: 3 | 5 | 8;
  codePrefix: 'PPGAME3' | 'PPGAME5' | 'PPGAME8';
  accentHex: string;
}

export const GAME_DISCOUNT_TIERS: readonly GameDiscountTier[] = [
  {
    id: 'blush-3',
    label: 'Blush Glam',
    badge: '3% OFF REAL MAKEUP',
    minScore: 1500,
    discountPercent: 3,
    codePrefix: 'PPGAME3',
    accentHex: '#DF648F',
  },
  {
    id: 'rosegold-5',
    label: 'Rose-Gold Glam',
    badge: '5% OFF REAL MAKEUP',
    minScore: 2200,
    discountPercent: 5,
    codePrefix: 'PPGAME5',
    accentHex: '#C84673',
  },
  {
    id: 'royal-8',
    label: 'Royal Piggie',
    badge: '8% OFF REAL MAKEUP',
    minScore: 2900,
    discountPercent: 8,
    codePrefix: 'PPGAME8',
    accentHex: '#7C2845',
  },
] as const;

export function resolveGameDiscountTier(score: number): GameDiscountTier | null {
  if (!Number.isFinite(score) || score < GAME_DISCOUNT_TIERS[0].minScore) {
    return null;
  }
  let matched: GameDiscountTier | null = null;
  for (const tier of GAME_DISCOUNT_TIERS) {
    if (score >= tier.minScore) {
      matched = tier;
    }
  }
  return matched;
}

export function getNextGameDiscountTier(score: number): GameDiscountTier | null {
  for (const tier of GAME_DISCOUNT_TIERS) {
    if (score < tier.minScore) {
      return tier;
    }
  }
  return null;
}

/**
 * Deterministic scoring formula for a single caught cosmetic given current
 * combo count (1-based) and whether 2x Glam Fever is active.
 */
export function computeCatchPoints(
  basePoints: number,
  comboCount: number,
  feverActive: boolean
): number {
  const effectiveComboSteps = Math.max(
    0,
    Math.min(GAME_MAX_COMBO_BONUS_STEP, comboCount - 1)
  );
  // +20% per consecutive catch up to +100% (2.0x) at 6-streak
  const comboMultiplier = 1 + effectiveComboSteps * 0.2;
  const feverMultiplier = feverActive ? 2 : 1;
  return Math.round(basePoints * comboMultiplier * feverMultiplier);
}
