import {
  GAME_COMBO_WINDOW_MS,
  GAME_DISCOUNT_TIERS,
  GAME_FEVER_COMBO_TRIGGER,
  GAME_FEVER_DURATION_MS,
  GAME_MAX_ITEM_LIFETIME_MS,
  GAME_MAX_WALL_ELAPSED_MS,
  GAME_MIN_CATCH_FLIGHT_MS,
  GAME_MIN_ORB_BURST_MS,
  GAME_MIN_WALL_ELAPSED_MS,
  GAME_ROUND_DURATION_MS,
  GAME_SMUDGE_BOMB_PENALTY,
  GameDiscountTier,
  computeCatchPoints,
  resolveGameDiscountTier,
} from './gameConfig';
import { generateDeterministicRoundSchedule } from './gameSchedule';
import {
  GameplayTelemetryPayload,
  PointerSample,
  RecordedGameplayEvent,
} from './gamePhysics';

export type AntiCheatRejectionCode =
  | 'INVALID_TELEMETRY_SCHEMA'
  | 'SPEEDHACK_WALL_CLOCK_TOO_SHORT'
  | 'SESSION_EXPIRED'
  | 'INVALID_ROUND_DURATION'
  | 'IMPOSSIBLE_FRAME_RATE'
  | 'TOO_MANY_EVENTS'
  | 'INVALID_EVENT_ENTRY'
  | 'DUPLICATE_EVENT_INDEX'
  | 'NON_MONOTONIC_EVENT_TIME'
  | 'FUTURE_EVENT_TIMESTAMP'
  | 'INVALID_ACTION_FOR_ITEM'
  | 'IMPOSSIBLE_EVENT_TIMING'
  | 'IMPOSSIBLE_CATCH_BURST_RATE'
  | 'INSUFFICIENT_HUMAN_INPUT'
  | 'INSUFFICIENT_POINTER_TRAVEL'
  | 'ROBOTIC_INPUT_PATTERN'
  | 'SCORE_BELOW_THRESHOLD';

export interface VerifiedRoundReplay {
  valid: true;
  authoritativeScore: number;
  itemsCaught: number;
  sparklesBurst: number;
  maxCombo: number;
  wallElapsedMs: number;
  tier: GameDiscountTier;
}

export interface RejectedRoundReplay {
  valid: false;
  code: AntiCheatRejectionCode;
  reason: string;
  authoritativeScore?: number;
}

export type RoundReplayVerificationResult =
  | VerifiedRoundReplay
  | RejectedRoundReplay;

const ALLOWED_TELEMETRY_KEYS = new Set([
  'events',
  'pointerSamples',
  'durationMs',
  'frameCount',
  'pointerMoves',
  'tapCount',
  'totalPointerPathNorm',
]);

const ALLOWED_EVENT_KEYS = new Set(['i', 't', 'a']);
const ALLOWED_SAMPLE_KEYS = new Set(['t', 'x', 'y']);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Authoritative server-side gameplay anti-cheat & deterministic replay verifier.
 *
 * Security guarantees:
 * 1. NEVER trusts any client-reported score — recomputes score, combos, and 2x Fever
 *    strictly from the server's deterministic `seed` spawn schedule.
 * 2. Enforces real wall-clock elapsed bounds (`>= 42.5s`, `<= 4m`) against the
 *    HMAC-signed `sessionIssuedAtMs` to neutralize browser clock / rAF speedhacks.
 * 3. Validates physical spawn-to-catch flight windows, item action types, monotonic
 *    ordering, unique spawn indices, and 500ms bag-mouth throughput caps.
 * 4. Requires proportional human pointer/keyboard interaction samples spanning the
 *    round so zero-input headless bots cannot synthesize valid claim logs.
 */
export function verifyDeterministicRoundReplay(input: {
  seed: number;
  sessionIssuedAtMs: number;
  nowMs: number;
  telemetry: unknown;
}): RoundReplayVerificationResult {
  const { seed, sessionIssuedAtMs, nowMs, telemetry } = input;

  // 1. Real wall-clock drift guard (defeats client speedhacks & stale session hoarding)
  const wallElapsedMs = nowMs - sessionIssuedAtMs;
  if (!Number.isFinite(wallElapsedMs) || wallElapsedMs < GAME_MIN_WALL_ELAPSED_MS) {
    return {
      valid: false,
      code: 'SPEEDHACK_WALL_CLOCK_TOO_SHORT',
      reason:
        'Round completed faster than physically possible. Play a full 45-second round to unlock a promo code.',
    };
  }
  if (wallElapsedMs > GAME_MAX_WALL_ELAPSED_MS) {
    return {
      valid: false,
      code: 'SESSION_EXPIRED',
      reason: 'Game session expired. Start a fresh round to claim a promo code.',
    };
  }

  // 2. Closed-world telemetry schema guard (zero unknown keys or prototype pollution)
  if (!isPlainObject(telemetry)) {
    return {
      valid: false,
      code: 'INVALID_TELEMETRY_SCHEMA',
      reason: 'Missing gameplay verification telemetry.',
    };
  }
  for (const key of Object.keys(telemetry)) {
    if (!ALLOWED_TELEMETRY_KEYS.has(key)) {
      return {
        valid: false,
        code: 'INVALID_TELEMETRY_SCHEMA',
        reason: `Unexpected telemetry field '${key}'.`,
      };
    }
  }

  const parsed = telemetry as Partial<GameplayTelemetryPayload>;
  const {
    events,
    pointerSamples,
    durationMs,
    frameCount,
    pointerMoves,
    tapCount,
    totalPointerPathNorm,
  } = parsed;

  if (!Array.isArray(events) || !Array.isArray(pointerSamples)) {
    return {
      valid: false,
      code: 'INVALID_TELEMETRY_SCHEMA',
      reason: 'Telemetry event and pointer arrays are required.',
    };
  }

  // 3. Round duration & rendered frame-rate sanity bounds
  if (
    typeof durationMs !== 'number' ||
    !Number.isInteger(durationMs) ||
    durationMs < GAME_ROUND_DURATION_MS - 1_500 ||
    durationMs > GAME_ROUND_DURATION_MS + 3_500
  ) {
    return {
      valid: false,
      code: 'INVALID_ROUND_DURATION',
      reason: 'Reported round duration is outside valid 45-second bounds.',
    };
  }

  if (
    typeof frameCount !== 'number' ||
    !Number.isInteger(frameCount) ||
    frameCount < 180 ||
    frameCount > 15_000
  ) {
    return {
      valid: false,
      code: 'IMPOSSIBLE_FRAME_RATE',
      reason: 'Rendered frame count is outside legitimate browser limits.',
    };
  }

  if (
    typeof pointerMoves !== 'number' ||
    !Number.isInteger(pointerMoves) ||
    pointerMoves < 0 ||
    pointerMoves > 120_000 ||
    typeof tapCount !== 'number' ||
    !Number.isInteger(tapCount) ||
    tapCount < 0 ||
    tapCount > 600 ||
    typeof totalPointerPathNorm !== 'number' ||
    !Number.isFinite(totalPointerPathNorm) ||
    totalPointerPathNorm < 0 ||
    totalPointerPathNorm > 450
  ) {
    return {
      valid: false,
      code: 'INVALID_TELEMETRY_SCHEMA',
      reason: 'Input counters are outside valid numeric ranges.',
    };
  }

  // 4. Reconstruct the exact server-authoritative spawn schedule from `seed`
  const schedule = generateDeterministicRoundSchedule(seed);
  if (events.length > schedule.length) {
    return {
      valid: false,
      code: 'TOO_MANY_EVENTS',
      reason: 'Submitted more gameplay events than spawned in this round.',
    };
  }

  // 5. Replay every event strictly against deterministic schedule & physics windows
  const seenIndices = new Set<number>();
  const catchTimestamps: number[] = [];
  let prevEventTime = -1;
  let authoritativeScore = 0;
  let itemsCaught = 0;
  let sparklesBurst = 0;
  let comboCount = 0;
  let maxCombo = 0;
  let lastCatchAtMs = -99_999;
  let feverUntilMs = -1;

  for (const rawEv of events) {
    if (!isPlainObject(rawEv)) {
      return {
        valid: false,
        code: 'INVALID_EVENT_ENTRY',
        reason: 'Malformed gameplay event entry.',
      };
    }
    for (const k of Object.keys(rawEv)) {
      if (!ALLOWED_EVENT_KEYS.has(k)) {
        return {
          valid: false,
          code: 'INVALID_EVENT_ENTRY',
          reason: `Unexpected event key '${k}'.`,
        };
      }
    }

    const ev = rawEv as unknown as RecordedGameplayEvent;
    if (
      typeof ev.i !== 'number' ||
      !Number.isInteger(ev.i) ||
      ev.i < 0 ||
      ev.i >= schedule.length ||
      typeof ev.t !== 'number' ||
      !Number.isInteger(ev.t) ||
      ev.t < 0 ||
      ev.t > GAME_ROUND_DURATION_MS + 1_200 ||
      (ev.a !== 'catch' &&
        ev.a !== 'burst' &&
        ev.a !== 'zap' &&
        ev.a !== 'bomb')
    ) {
      return {
        valid: false,
        code: 'INVALID_EVENT_ENTRY',
        reason: 'Event index, timestamp, or action is out of bounds.',
      };
    }

    if (seenIndices.has(ev.i)) {
      return {
        valid: false,
        code: 'DUPLICATE_EVENT_INDEX',
        reason: `Item #${ev.i} was claimed more than once.`,
      };
    }
    seenIndices.add(ev.i);

    if (ev.t < prevEventTime) {
      return {
        valid: false,
        code: 'NON_MONOTONIC_EVENT_TIME',
        reason: 'Event timestamps must be strictly non-decreasing.',
      };
    }
    prevEventTime = ev.t;

    if (ev.t > wallElapsedMs + 1_500) {
      return {
        valid: false,
        code: 'FUTURE_EVENT_TIMESTAMP',
        reason: 'Event timestamp exceeds actual server wall-clock elapsed time.',
      };
    }

    const spec = schedule[ev.i];
    const flightMs = ev.t - spec.spawnAtMs;

    if (ev.a === 'burst') {
      if (spec.kind !== 'sparkle-orb') {
        return {
          valid: false,
          code: 'INVALID_ACTION_FOR_ITEM',
          reason: 'Burst action is only valid for scheduled 24K Sparkle Orbs.',
        };
      }
      if (
        flightMs < GAME_MIN_ORB_BURST_MS ||
        flightMs > GAME_MAX_ITEM_LIFETIME_MS
      ) {
        return {
          valid: false,
          code: 'IMPOSSIBLE_EVENT_TIMING',
          reason: 'Sparkle orb burst timestamp falls outside physical flight window.',
        };
      }
      sparklesBurst += 1;
      authoritativeScore += spec.basePoints;
      feverUntilMs = Math.max(feverUntilMs, ev.t + GAME_FEVER_DURATION_MS);
    } else if (ev.a === 'zap') {
      if (spec.kind !== 'smudge-bomb') {
        return {
          valid: false,
          code: 'INVALID_ACTION_FOR_ITEM',
          reason: 'Zap action is only valid for scheduled Smudge Bombs.',
        };
      }
      if (
        flightMs < GAME_MIN_ORB_BURST_MS ||
        flightMs > GAME_MAX_ITEM_LIFETIME_MS
      ) {
        return {
          valid: false,
          code: 'IMPOSSIBLE_EVENT_TIMING',
          reason: 'Smudge bomb zap timestamp falls outside physical flight window.',
        };
      }
      authoritativeScore += spec.basePoints;
    } else if (ev.a === 'bomb') {
      if (spec.kind !== 'smudge-bomb') {
        return {
          valid: false,
          code: 'INVALID_ACTION_FOR_ITEM',
          reason: 'Bomb splat action is only valid for scheduled Smudge Bombs.',
        };
      }
      if (
        flightMs < GAME_MIN_CATCH_FLIGHT_MS ||
        flightMs > GAME_MAX_ITEM_LIFETIME_MS
      ) {
        return {
          valid: false,
          code: 'IMPOSSIBLE_EVENT_TIMING',
          reason: 'Smudge bomb impact falls outside physical flight window.',
        };
      }
      authoritativeScore = Math.max(
        0,
        authoritativeScore - GAME_SMUDGE_BOMB_PENALTY
      );
      comboCount = 0;
    } else {
      if (spec.kind === 'sparkle-orb' || spec.kind === 'smudge-bomb') {
        return {
          valid: false,
          code: 'INVALID_ACTION_FOR_ITEM',
          reason: 'Special orbs and smudge bombs cannot be bagged as cosmetics.',
        };
      }
      if (
        flightMs < GAME_MIN_CATCH_FLIGHT_MS ||
        flightMs > GAME_MAX_ITEM_LIFETIME_MS
      ) {
        return {
          valid: false,
          code: 'IMPOSSIBLE_EVENT_TIMING',
          reason: 'Catch timestamp falls outside physical up-and-over flight window.',
        };
      }

      // Enforce bag mouth physical throughput cap: max 5 catches inside any 500ms window
      catchTimestamps.push(ev.t);
      let windowCount = 0;
      for (let k = catchTimestamps.length - 1; k >= 0; k -= 1) {
        if (ev.t - catchTimestamps[k] <= 500) {
          windowCount += 1;
        } else {
          break;
        }
      }
      if (windowCount > 5) {
        return {
          valid: false,
          code: 'IMPOSSIBLE_CATCH_BURST_RATE',
          reason: 'Catch burst rate exceeds physical bag opening capacity.',
        };
      }

      const withinCombo = ev.t - lastCatchAtMs <= GAME_COMBO_WINDOW_MS;
      comboCount = withinCombo ? comboCount + 1 : 1;
      maxCombo = Math.max(maxCombo, comboCount);
      lastCatchAtMs = ev.t;

      const feverActive = ev.t <= feverUntilMs;
      authoritativeScore += computeCatchPoints(
        spec.basePoints,
        comboCount,
        feverActive
      );
      if (comboCount > 0 && comboCount % GAME_FEVER_COMBO_TRIGGER === 0) {
        feverUntilMs = Math.max(feverUntilMs, ev.t + GAME_FEVER_DURATION_MS);
      }
      itemsCaught += 1;
    }
  }

  // 6. Verify discount tier threshold against server-computed score
  const tier = resolveGameDiscountTier(authoritativeScore);
  if (!tier) {
    return {
      valid: false,
      code: 'SCORE_BELOW_THRESHOLD',
      reason: `Score ${authoritativeScore} is below the ${GAME_DISCOUNT_TIERS[0].minScore}-point threshold required to unlock a discount code.`,
      authoritativeScore,
    };
  }

  // 7. Human interaction proof (pointer/touch/keyboard path & downsampled checkpoints)
  if (pointerSamples.length > 60) {
    return {
      valid: false,
      code: 'INVALID_TELEMETRY_SCHEMA',
      reason: 'Pointer sample buffer exceeded maximum allowed count.',
    };
  }

  const totalActions = pointerMoves + tapCount;
  if (totalActions < Math.max(8, itemsCaught * 2)) {
    return {
      valid: false,
      code: 'INSUFFICIENT_HUMAN_INPUT',
      reason: 'Recorded player input does not match the number of caught items.',
    };
  }

  const minPathRequired = Math.max(0.4, itemsCaught * 0.14);
  if (totalPointerPathNorm < minPathRequired) {
    return {
      valid: false,
      code: 'INSUFFICIENT_POINTER_TRAVEL',
      reason: 'Pointer/touch travel distance is too low for the claimed catches.',
    };
  }

  const minSamplesRequired = Math.min(6, Math.max(3, Math.floor(itemsCaught / 2)));
  if (pointerSamples.length < minSamplesRequired) {
    return {
      valid: false,
      code: 'ROBOTIC_INPUT_PATTERN',
      reason: 'Insufficient human pointer checkpoints recorded during gameplay.',
    };
  }

  let prevSampleT = -1;
  let firstSampleT = Infinity;
  let lastSampleT = -1;
  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;

  for (const rawSample of pointerSamples) {
    if (!isPlainObject(rawSample)) {
      return {
        valid: false,
        code: 'INVALID_TELEMETRY_SCHEMA',
        reason: 'Malformed pointer checkpoint entry.',
      };
    }
    for (const k of Object.keys(rawSample)) {
      if (!ALLOWED_SAMPLE_KEYS.has(k)) {
        return {
          valid: false,
          code: 'INVALID_TELEMETRY_SCHEMA',
          reason: `Unexpected pointer sample key '${k}'.`,
        };
      }
    }

    const s = rawSample as unknown as PointerSample;
    if (
      typeof s.t !== 'number' ||
      !Number.isInteger(s.t) ||
      s.t < 0 ||
      s.t > GAME_ROUND_DURATION_MS + 1_500 ||
      s.t < prevSampleT ||
      typeof s.x !== 'number' ||
      !Number.isFinite(s.x) ||
      s.x < 0 ||
      s.x > 1 ||
      typeof s.y !== 'number' ||
      !Number.isFinite(s.y) ||
      s.y < 0 ||
      s.y > 1
    ) {
      return {
        valid: false,
        code: 'INVALID_TELEMETRY_SCHEMA',
        reason: 'Pointer checkpoint contains invalid coordinates or timestamps.',
      };
    }

    prevSampleT = s.t;
    firstSampleT = Math.min(firstSampleT, s.t);
    lastSampleT = Math.max(lastSampleT, s.t);
    minX = Math.min(minX, s.x);
    maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y);
    maxY = Math.max(maxY, s.y);
  }

  // Must actively play across at least 10s of the round and vary position across space
  const spatialSpread = Math.hypot(maxX - minX, maxY - minY);
  if (lastSampleT - firstSampleT < 10_000 || spatialSpread < 0.08) {
    return {
      valid: false,
      code: 'ROBOTIC_INPUT_PATTERN',
      reason: 'Recorded interaction pattern appears static or synthetic.',
    };
  }

  return {
    valid: true,
    authoritativeScore,
    itemsCaught,
    sparklesBurst,
    maxCombo,
    wallElapsedMs,
    tier,
  };
}
