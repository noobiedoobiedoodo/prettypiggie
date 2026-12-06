import {
  CollectibleCosmeticKind,
  GAME_FINAL_RUSH_START_MS,
  GAME_ITEM_POINTS,
  GAME_ROUND_DURATION_MS,
  GameSpawnKind,
} from './gameConfig';

export interface ScheduledGameItem {
  index: number;
  spawnAtMs: number;
  kind: GameSpawnKind;
  laneNormX: number; // 0.12..0.54 normalized X inside the left drop zone
  basePoints: number;
  baseSizePx: number;
  fallSpeedScale: number;
  swayPhase: number;
}

/**
 * Pure deterministic Mulberry32 PRNG (identical output in Node.js and all browsers).
 * Used so the server and browser derive the exact same item spawn timeline from
 * the server-issued round `seed`, making forged item types or phantom catches impossible.
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STANDARD_COSMETIC_POOL: readonly CollectibleCosmeticKind[] = [
  'blender',
  'brush',
  'eyeshadow',
  'compact',
  'dropper',
  'lipstick',
  'eyeshadow',
  'compact',
  'lipstick',
];

const SPARKLE_ORB_SPAWN_TIMES_MS = [8_500, 19_500, 30_500, 38_500] as const;
const SMUDGE_BOMB_SPAWN_TIMES_MS = [11_800, 22_400, 32_800, 39_600] as const;

/**
 * Generates the complete, deterministic spawn schedule for a 45-second round
 * given a server-issued 32-bit unsigned seed.
 */
export function generateDeterministicRoundSchedule(
  seed: number
): ScheduledGameItem[] {
  const rng = createSeededRng(seed);
  const rawItems: Array<Omit<ScheduledGameItem, 'index'>> = [];

  // 1. Schedule falling luxury cosmetics across 3 escalating tempo phases
  let cursorMs = 350;
  let cosmeticCounter = 0;

  while (cursorMs <= GAME_ROUND_DURATION_MS - 1_200) {
    const isFinalRush = cursorMs >= GAME_FINAL_RUSH_START_MS;
    cosmeticCounter += 1;

    let kind: CollectibleCosmeticKind;
    if (isFinalRush && cosmeticCounter % 4 === 0) {
      kind = 'vip-lipstick';
    } else {
      const poolIdx = Math.floor(rng() * STANDARD_COSMETIC_POOL.length);
      kind = STANDARD_COSMETIC_POOL[poolIdx];
    }

    const baseSizePx =
      kind === 'vip-lipstick'
        ? 64
        : kind === 'lipstick' || kind === 'dropper'
        ? 58
        : kind === 'compact' || kind === 'brush'
        ? 56
        : 52;

    rawItems.push({
      spawnAtMs: Math.round(cursorMs),
      kind,
      laneNormX: Number((0.12 + rng() * 0.42).toFixed(4)),
      basePoints: GAME_ITEM_POINTS[kind],
      baseSizePx,
      fallSpeedScale: Number((0.92 + rng() * 0.24).toFixed(3)),
      swayPhase: Number((rng() * Math.PI * 2).toFixed(3)),
    });

    const baseGapMs =
      cursorMs < 15_000 ? 1_060 : cursorMs < GAME_FINAL_RUSH_START_MS ? 900 : 750;
    const jitterMs = Math.round((rng() - 0.5) * 140);
    cursorMs += Math.max(580, baseGapMs + jitterMs);
  }

  // 2. Schedule 4 special 24K Glam Sparkle Orbs (tap-to-burst bonus + 2x Fever)
  for (const baseOrbTime of SPARKLE_ORB_SPAWN_TIMES_MS) {
    const offset = Math.round((rng() - 0.5) * 900);
    rawItems.push({
      spawnAtMs: Math.max(4_000, baseOrbTime + offset),
      kind: 'sparkle-orb',
      laneNormX: Number((0.18 + rng() * 0.34).toFixed(4)),
      basePoints: GAME_ITEM_POINTS['sparkle-orb'],
      baseSizePx: 58,
      fallSpeedScale: 0.78,
      swayPhase: Number((rng() * Math.PI * 2).toFixed(3)),
    });
  }

  // 3. Schedule 4 Risk/Reward Smudge Bombs (repel away from bag OR tap to ZAP for +15 & shockwave!)
  for (const baseBombTime of SMUDGE_BOMB_SPAWN_TIMES_MS) {
    const offset = Math.round((rng() - 0.5) * 1_100);
    rawItems.push({
      spawnAtMs: Math.max(6_500, baseBombTime + offset),
      kind: 'smudge-bomb',
      laneNormX: Number((0.20 + rng() * 0.34).toFixed(4)),
      basePoints: GAME_ITEM_POINTS['smudge-bomb'],
      baseSizePx: 54,
      fallSpeedScale: 0.88,
      swayPhase: Number((rng() * Math.PI * 2).toFixed(3)),
    });
  }

  // 4. Deterministic canonical sort by spawnAtMs (tie-break by laneNormX)
  rawItems.sort((a, b) =>
    a.spawnAtMs !== b.spawnAtMs
      ? a.spawnAtMs - b.spawnAtMs
      : a.laneNormX - b.laneNormX
  );

  return rawItems.map((item, idx) => ({
    ...item,
    index: idx,
  }));
}
