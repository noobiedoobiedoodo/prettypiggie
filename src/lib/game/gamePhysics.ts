import {
  GAME_COMBO_WINDOW_MS,
  GAME_FEVER_COMBO_TRIGGER,
  GAME_FEVER_DURATION_MS,
  GAME_FINAL_RUSH_START_MS,
  GAME_ROUND_DURATION_MS,
  GAME_SMUDGE_BOMB_PENALTY,
  GameDiscountTierId,
  GameSpawnKind,
  computeCatchPoints,
  resolveGameDiscountTier,
} from './gameConfig';
import {
  ScheduledGameItem,
  generateDeterministicRoundSchedule,
} from './gameSchedule';
import { MakeupBagDrawRect } from '../makeupCanvasSprites';

export interface ActiveGameItem {
  scheduleIndex: number;
  kind: GameSpawnKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  radius: number;
  rotation: number;
  vr: number;
  basePoints: number;
  swayPhase: number;
  spawnedAtMs: number;
  lastPushMs: number;
  wasPushed: boolean;
  passedHoop: boolean;
}

export interface GameParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'star' | 'dot' | 'petal' | 'ring';
  rotation: number;
  vr: number;
}

export interface PointerTrailPoint {
  x: number;
  y: number;
  age: number;
}

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  subText?: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface AmbientPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  kind: 'petal' | 'sparkle';
  opacity: number;
  phase: number;
}

export interface RecordedGameplayEvent {
  i: number; // scheduleIndex
  t: number; // round elapsedMs (integer)
  a: 'catch' | 'burst' | 'zap' | 'bomb';
}

export interface PointerSample {
  t: number; // round elapsedMs (integer)
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
}

export interface GameplayTelemetryPayload {
  events: RecordedGameplayEvent[];
  pointerSamples: PointerSample[];
  durationMs: number;
  frameCount: number;
  pointerMoves: number;
  tapCount: number;
  totalPointerPathNorm: number;
}

export interface ArenaLayout {
  width: number;
  height: number;
  isCompact: boolean;
  playLaneMaxX: number;
  dividerX: number;
  dividerWidth: number;
  dividerTopY: number;
  dividerBottomY: number;
  bag: MakeupBagDrawRect;
  repelRadius: number;
  floorY: number;
  hoopX: number;
  hoopBaseY: number;
  hoopRadius: number;
  bumperX: number;
  bumperY: number;
  bumperRadius: number;
}

export type GameFeedbackEvent =
  | {
      type: 'catch';
      kind: GameSpawnKind;
      points: number;
      combo: number;
      feverActive: boolean;
      swish: boolean;
      score: number;
    }
  | {
      type: 'sparkle_burst';
      points: number;
      score: number;
    }
  | {
      type: 'bomb_zap';
      points: number;
      score: number;
    }
  | {
      type: 'bomb_hit';
      penalty: number;
      score: number;
    }
  | {
      type: 'combo_fever';
      combo: number;
    }
  | {
      type: 'swish_hoop';
    }
  | {
      type: 'bumper_ping';
    }
  | {
      type: 'tier_unlocked';
      tierId: GameDiscountTierId;
      discountPercent: number;
      label: string;
    }
  | { type: 'final_rush' }
  | { type: 'miss'; lostCombo: number }
  | { type: 'round_complete'; summary: GameRoundSummary };

export interface GameRoundSummary {
  score: number;
  itemsCaught: number;
  sparklesBurst: number;
  bombsZapped: number;
  swishes: number;
  maxCombo: number;
  durationMs: number;
  telemetry: GameplayTelemetryPayload;
}

export interface GameEngineState {
  seed: number;
  schedule: ScheduledGameItem[];
  nextSpawnCursor: number;
  layout: ArenaLayout;
  elapsedMs: number;
  finished: boolean;
  score: number;
  itemsCaught: number;
  sparklesBurst: number;
  bombsZapped: number;
  swishes: number;
  comboCount: number;
  maxCombo: number;
  lastCatchAtMs: number;
  feverRemainingMs: number;
  finalRushTriggered: boolean;
  highestUnlockedTierId: GameDiscountTierId | null;
  bagSquish: number;
  smudgeFlash: number;
  screenShake: number;
  hoopY: number;
  hoopGlow: number;
  bumperPulse: number;
  shockwaveRing: {
    x: number;
    y: number;
    radius: number;
    alpha: number;
    color: string;
  } | null;
  items: ActiveGameItem[];
  particles: GameParticle[];
  pointerTrail: PointerTrailPoint[];
  popups: FloatingPopup[];
  ambient: AmbientPetal[];
  pointer: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    active: boolean;
    lastX: number;
    lastY: number;
  };
  recordedEvents: RecordedGameplayEvent[];
  pointerSamples: PointerSample[];
  lastSampleMs: number;
  frameCount: number;
  pointerMoves: number;
  tapCount: number;
  totalPointerPathNorm: number;
  popupCounter: number;
}

export function computeArenaLayout(width: number, height: number): ArenaLayout {
  const safeW = Math.max(320, width);
  const safeH = Math.max(460, height);
  const isCompact = safeW < 640;

  const dividerX = Math.round(safeW * (isCompact ? 0.62 : 0.67));
  const dividerWidth = isCompact ? 12 : 16;
  const floorY = safeH - (isCompact ? 18 : 24);
  const dividerTopY = Math.round(safeH * (isCompact ? 0.48 : 0.47));
  const dividerBottomY = floorY + 6;

  const rightBayLeft = dividerX + dividerWidth / 2 + (isCompact ? 8 : 16);
  const rightBayRight = safeW - (isCompact ? 8 : 22);
  const rightBayWidth = Math.max(96, rightBayRight - rightBayLeft);

  const bagWidth = Math.min(rightBayWidth, isCompact ? 140 : 210);
  const bagHeight = Math.round(Math.min(safeH * 0.29, isCompact ? 132 : 176));
  const bagX = Math.round(rightBayLeft + (rightBayWidth - bagWidth) / 2);
  const bagY = Math.round(floorY - bagHeight);
  const rimY = bagY + Math.round(bagHeight * 0.16);

  const playLaneMaxX = dividerX - dividerWidth / 2 - 8;
  const hoopX = dividerX;
  const hoopBaseY = Math.max(92, dividerTopY - (isCompact ? 76 : 92));
  const hoopRadius = isCompact ? 34 : 44;

  const bumperX = Math.round(playLaneMaxX * 0.56);
  const bumperY = Math.round(dividerTopY + (isCompact ? 34 : 42));
  const bumperRadius = isCompact ? 19 : 24;

  return {
    width: safeW,
    height: safeH,
    isCompact,
    playLaneMaxX,
    dividerX,
    dividerWidth,
    dividerTopY,
    dividerBottomY,
    bag: {
      x: bagX,
      y: bagY,
      width: bagWidth,
      height: bagHeight,
      rimY,
    },
    repelRadius: isCompact ? 112 : 142,
    floorY,
    hoopX,
    hoopBaseY,
    hoopRadius,
    bumperX,
    bumperY,
    bumperRadius,
  };
}

function buildAmbientPetals(width: number, height: number): AmbientPetal[] {
  const count = width < 640 ? 12 : 20;
  return Array.from({ length: count }, (_, i) => ({
    x: ((i * 79) % 100) * 0.01 * width,
    y: ((i * 43) % 100) * 0.01 * height,
    vx: ((i % 3) - 1) * 10,
    vy: 18 + (i % 5) * 7,
    size: i % 3 === 0 ? 18 : 24,
    rotation: i * 0.7,
    vr: (i % 2 === 0 ? 1 : -1) * 0.4,
    kind: i % 3 === 0 ? 'sparkle' : 'petal',
    opacity: 0.28 + (i % 4) * 0.08,
    phase: i * 1.1,
  }));
}

export function createGameEngineState(
  seed: number,
  width: number,
  height: number
): GameEngineState {
  const layout = computeArenaLayout(width, height);
  const schedule = generateDeterministicRoundSchedule(seed);

  return {
    seed,
    schedule,
    nextSpawnCursor: 0,
    layout,
    elapsedMs: 0,
    finished: false,
    score: 0,
    itemsCaught: 0,
    sparklesBurst: 0,
    bombsZapped: 0,
    swishes: 0,
    comboCount: 0,
    maxCombo: 0,
    lastCatchAtMs: -99_999,
    feverRemainingMs: 0,
    finalRushTriggered: false,
    highestUnlockedTierId: null,
    bagSquish: 0,
    smudgeFlash: 0,
    screenShake: 0,
    hoopY: layout.hoopBaseY,
    hoopGlow: 0,
    bumperPulse: 0,
    shockwaveRing: null,
    items: [],
    particles: [],
    pointerTrail: [],
    popups: [],
    ambient: buildAmbientPetals(layout.width, layout.height),
    pointer: {
      x: layout.playLaneMaxX * 0.5,
      y: layout.height * 0.65,
      vx: 0,
      vy: 0,
      active: false,
      lastX: layout.playLaneMaxX * 0.5,
      lastY: layout.height * 0.65,
    },
    recordedEvents: [],
    pointerSamples: [],
    lastSampleMs: -1_000,
    frameCount: 0,
    pointerMoves: 0,
    tapCount: 0,
    totalPointerPathNorm: 0,
    popupCounter: 0,
  };
}

export function resizeGameEngine(
  state: GameEngineState,
  width: number,
  height: number
): void {
  const prevW = state.layout.width || 1;
  const prevH = state.layout.height || 1;
  const nextLayout = computeArenaLayout(width, height);
  const sx = nextLayout.width / prevW;
  const sy = nextLayout.height / prevH;

  state.layout = nextLayout;
  state.hoopY = nextLayout.hoopBaseY;
  for (const item of state.items) {
    item.x *= sx;
    item.y *= sy;
  }
  state.pointer.x *= sx;
  state.pointer.y *= sy;
  state.pointer.lastX *= sx;
  state.pointer.lastY *= sy;
}

export function updateGamePointer(
  state: GameEngineState,
  x: number,
  y: number,
  active: boolean
): void {
  const clampedX = Math.max(0, Math.min(state.layout.width, x));
  const clampedY = Math.max(0, Math.min(state.layout.height, y));

  if (active && state.pointer.active) {
    const dx = clampedX - state.pointer.x;
    const dy = clampedY - state.pointer.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.5) {
      const diag = Math.hypot(state.layout.width, state.layout.height) || 1;
      state.totalPointerPathNorm += Math.min(0.45, dist / diag);
      state.pointerMoves += 1;

      // Append glowing Fruit-Ninja-style ribbon trail point on crisp sweeps
      if (dist > 4) {
        state.pointerTrail.push({ x: clampedX, y: clampedY, age: 0 });
        if (state.pointerTrail.length > 16) {
          state.pointerTrail.shift();
        }
      }
    }
    state.pointer.vx = dx * 28;
    state.pointer.vy = dy * 28;
  } else {
    state.pointer.vx = 0;
    state.pointer.vy = 0;
    if (active) {
      state.pointerTrail.push({ x: clampedX, y: clampedY, age: 0 });
    }
  }

  state.pointer.lastX = state.pointer.x;
  state.pointer.lastY = state.pointer.y;
  state.pointer.x = clampedX;
  state.pointer.y = clampedY;
  state.pointer.active = active;

  if (
    active &&
    !state.finished &&
    state.elapsedMs - state.lastSampleMs >= 1_200 &&
    state.pointerSamples.length < 44
  ) {
    state.lastSampleMs = state.elapsedMs;
    state.pointerSamples.push({
      t: Math.round(state.elapsedMs),
      x: Number((clampedX / state.layout.width).toFixed(3)),
      y: Number((clampedY / state.layout.height).toFixed(3)),
    });
  }
}

function spawnParticleBurst(
  state: GameEngineState,
  x: number,
  y: number,
  count: number,
  palette: string[],
  speedScale = 1
): void {
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const speed = (75 + Math.random() * 220) * speedScale;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 65,
      size: 3.5 + Math.random() * 6,
      life: 0,
      maxLife: 0.48 + Math.random() * 0.36,
      color: palette[i % palette.length],
      shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'petal' : 'dot',
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 7,
    });
  }
  if (state.particles.length > 260) {
    state.particles.splice(0, state.particles.length - 260);
  }
}

function pushPopup(
  state: GameEngineState,
  x: number,
  y: number,
  text: string,
  color: string,
  subText?: string
): void {
  state.popupCounter += 1;
  state.popups.push({
    id: state.popupCounter,
    x,
    y,
    text,
    subText,
    color,
    life: 0,
    maxLife: 1.0,
  });
  if (state.popups.length > 16) {
    state.popups.shift();
  }
}

function checkTierUnlock(
  state: GameEngineState,
  emitted: GameFeedbackEvent[]
): void {
  const tier = resolveGameDiscountTier(state.score);
  if (!tier) return;
  if (state.highestUnlockedTierId !== tier.id) {
    const prevRank =
      state.highestUnlockedTierId === 'royal-8'
        ? 3
        : state.highestUnlockedTierId === 'rosegold-5'
        ? 2
        : state.highestUnlockedTierId === 'blush-3'
        ? 1
        : 0;
    const nextRank =
      tier.id === 'royal-8' ? 3 : tier.id === 'rosegold-5' ? 2 : 1;
    if (nextRank > prevRank) {
      state.highestUnlockedTierId = tier.id;
      state.screenShake = Math.max(state.screenShake, 0.7);
      emitted.push({
        type: 'tier_unlocked',
        tierId: tier.id,
        discountPercent: tier.discountPercent,
        label: tier.label,
      });
    }
  }
}

/**
 * Handles tapping/clicking (or pressing Space) on the arena:
 * 1. Tapping a 24K Sparkle Orb blows it up (+25 pts, 4.5s 2x Glam Fever, massive upward shockwave!)
 * 2. Tapping a Smudge Bomb ZAPS it mid-air (+15 pts, clears danger, launches nearby makeup over the rim!)
 * 3. Tapping near any falling cosmetic creates a blush sparkle pop + upward-right lift impulse
 */
export function applyTapShockwave(
  state: GameEngineState,
  tapX: number,
  tapY: number
): GameFeedbackEvent[] {
  if (state.finished) return [];
  const emitted: GameFeedbackEvent[] = [];

  state.tapCount += 1;
  updateGamePointer(state, tapX, tapY, true);

  // 1. Priority Check: Tap a 24K Sparkle Orb
  for (let i = state.items.length - 1; i >= 0; i -= 1) {
    const item = state.items[i];
    if (item.kind !== 'sparkle-orb') continue;
    const dist = Math.hypot(item.x - tapX, item.y - tapY);
    if (dist <= item.radius + 44) {
      state.items.splice(i, 1);
      state.sparklesBurst += 1;
      state.score += item.basePoints;
      state.feverRemainingMs = GAME_FEVER_DURATION_MS;
      state.screenShake = 0.95;
      state.recordedEvents.push({
        i: item.scheduleIndex,
        t: Math.round(state.elapsedMs),
        a: 'burst',
      });
      state.shockwaveRing = {
        x: item.x,
        y: item.y,
        radius: 16,
        alpha: 1,
        color: '#F2C97D',
      };

      spawnParticleBurst(
        state,
        item.x,
        item.y,
        34,
        ['#FFF5D6', '#F2C97D', '#DF648F', '#F4B6CB', '#FFFFFF'],
        1.45
      );
      pushPopup(
        state,
        item.x,
        item.y - 12,
        `+${item.basePoints} BOOM!`,
        '#B9781A',
        '2× GLAM FEVER!'
      );

      // Massive radial upward shockwave launches nearby good cosmetics toward the bag!
      const shockRadius = 265;
      for (const other of state.items) {
        if (other.kind === 'sparkle-orb' || other.kind === 'smudge-bomb') continue;
        const dx = other.x - item.x;
        const dy = other.y - item.y;
        const d = Math.hypot(dx, dy);
        if (d < shockRadius) {
          const factor = 1 - d / shockRadius;
          other.vy = Math.min(other.vy, -390 - factor * 250);
          other.vx +=
            (other.x < state.layout.dividerX ? 210 : 50) * (0.45 + factor);
          other.vr += (Math.random() - 0.5) * 7;
          other.wasPushed = true;
          other.lastPushMs = state.elapsedMs;
        }
      }

      emitted.push({
        type: 'sparkle_burst',
        points: item.basePoints,
        score: state.score,
      });
      checkTierUnlock(state, emitted);
      return emitted;
    }
  }

  // 2. Priority Check: Tap a Smudge Bomb to ZAP it mid-air (+15 pts + shockwave!)
  for (let i = state.items.length - 1; i >= 0; i -= 1) {
    const item = state.items[i];
    if (item.kind !== 'smudge-bomb') continue;
    const dist = Math.hypot(item.x - tapX, item.y - tapY);
    if (dist <= item.radius + 44) {
      state.items.splice(i, 1);
      state.bombsZapped += 1;
      state.score += item.basePoints;
      state.screenShake = 0.78;
      state.recordedEvents.push({
        i: item.scheduleIndex,
        t: Math.round(state.elapsedMs),
        a: 'zap',
      });
      state.shockwaveRing = {
        x: item.x,
        y: item.y,
        radius: 14,
        alpha: 0.95,
        color: '#FB7185',
      };

      spawnParticleBurst(
        state,
        item.x,
        item.y,
        26,
        ['#FB7185', '#FDA4AF', '#FFF8FA', '#4A1829', '#F4B6CB'],
        1.25
      );
      pushPopup(
        state,
        item.x,
        item.y - 12,
        `+${item.basePoints} ZAP!`,
        '#BE123C',
        'SMUDGE CLEARED!'
      );

      // Blast nearby good cosmetics up & over!
      const blastRadius = 210;
      for (const other of state.items) {
        if (other.kind === 'sparkle-orb' || other.kind === 'smudge-bomb') continue;
        const d = Math.hypot(other.x - item.x, other.y - item.y);
        if (d < blastRadius) {
          const factor = 1 - d / blastRadius;
          other.vy = Math.min(other.vy, -320 - factor * 200);
          other.vx +=
            (other.x < state.layout.dividerX ? 165 : 40) * (0.4 + factor);
          other.wasPushed = true;
          other.lastPushMs = state.elapsedMs;
        }
      }

      emitted.push({
        type: 'bomb_zap',
        points: item.basePoints,
        score: state.score,
      });
      checkTierUnlock(state, emitted);
      return emitted;
    }
  }

  // 3. Otherwise trigger a tactile Glam Pop Burst lifting nearby falling cosmetics
  const popRadius = state.layout.repelRadius * 1.18;
  let affectedAny = false;
  for (const item of state.items) {
    if (item.kind === 'sparkle-orb') continue;
    const dx = item.x - tapX;
    const dy = item.y - tapY;
    const dist = Math.hypot(dx, dy);
    if (dist <= popRadius) {
      affectedAny = true;
      const ratio = 1 - dist / popRadius;
      const nx = dist > 4 ? dx / dist : 0.45;
      const ny = dist > 4 ? dy / dist : -1;
      if (item.kind === 'smudge-bomb') {
        // Repel bombs safely away from the bag on indirect tap shockwave
        item.vx += nx * 240 * (0.5 + ratio);
        item.vy += ny * 220 * (0.5 + ratio);
      } else {
        item.vx +=
          (nx * 225 + (item.x < state.layout.dividerX ? 120 : 0)) *
          (0.45 + ratio * 0.75);
        item.vy =
          Math.min(item.vy, 90) + (ny * 265 - 255) * (0.5 + ratio * 0.65);
      }
      item.vr += (nx >= 0 ? 1 : -1) * (3 + ratio * 4);
      item.wasPushed = true;
      item.lastPushMs = state.elapsedMs;
    }
  }

  state.shockwaveRing = {
    x: tapX,
    y: tapY,
    radius: 12,
    alpha: affectedAny ? 0.85 : 0.55,
    color: '#DF648F',
  };
  spawnParticleBurst(
    state,
    tapX,
    tapY,
    affectedAny ? 16 : 9,
    ['#DF648F', '#F4B6CB', '#E5A999', '#F5DDC4', '#FFF8FA'],
    affectedAny ? 0.95 : 0.65
  );

  return emitted;
}

/**
 * Advances the deterministic physics simulation by `rawDtSeconds`.
 * Returns any discrete gameplay feedback events emitted during this frame.
 */
export function stepGamePhysics(
  state: GameEngineState,
  rawDtSeconds: number
): GameFeedbackEvent[] {
  if (state.finished) return [];
  const emitted: GameFeedbackEvent[] = [];

  const dt = Math.max(0.004, Math.min(0.05, rawDtSeconds));
  const dtMs = dt * 1000;
  state.elapsedMs += dtMs;
  state.frameCount += 1;

  if (state.feverRemainingMs > 0) {
    state.feverRemainingMs = Math.max(0, state.feverRemainingMs - dtMs);
  }
  if (state.bagSquish > 0) {
    state.bagSquish = Math.max(0, state.bagSquish - dt * 4.2);
  }
  if (state.smudgeFlash > 0) {
    state.smudgeFlash = Math.max(0, state.smudgeFlash - dt * 2.6);
  }
  if (state.screenShake > 0) {
    state.screenShake = Math.max(0, state.screenShake - dt * 3.8);
  }
  if (state.hoopGlow > 0) {
    state.hoopGlow = Math.max(0, state.hoopGlow - dt * 2.4);
  }
  if (state.bumperPulse > 0) {
    state.bumperPulse = Math.max(0, state.bumperPulse - dt * 3.8);
  }

  // Decay pointer ribbon trail
  for (let i = state.pointerTrail.length - 1; i >= 0; i -= 1) {
    state.pointerTrail[i].age += dt;
    if (state.pointerTrail[i].age > 0.22) {
      state.pointerTrail.splice(i, 1);
    }
  }

  if (state.shockwaveRing) {
    state.shockwaveRing.radius += dt * 450;
    state.shockwaveRing.alpha -= dt * 2.5;
    if (state.shockwaveRing.alpha <= 0) {
      state.shockwaveRing = null;
    }
  }

  // Expire combo streak automatically if player went > GAME_COMBO_WINDOW_MS without catching
  if (
    state.comboCount > 0 &&
    state.elapsedMs - state.lastCatchAtMs > GAME_COMBO_WINDOW_MS
  ) {
    const lost = state.comboCount;
    state.comboCount = 0;
    if (lost >= 3) {
      emitted.push({ type: 'miss', lostCombo: lost });
    }
  }

  // Trigger Final Glam Rush at 30s
  if (!state.finalRushTriggered && state.elapsedMs >= GAME_FINAL_RUSH_START_MS) {
    state.finalRushTriggered = true;
    state.screenShake = Math.max(state.screenShake, 0.5);
    emitted.push({ type: 'final_rush' });
  }

  const { layout } = state;

  // Gently bob the Golden Glam Swish Hoop above the divider rim
  state.hoopY =
    layout.hoopBaseY + Math.sin(state.elapsedMs * 0.0022) * (layout.isCompact ? 18 : 26);

  // 1. Spawn scheduled deterministic items whose spawnAtMs has arrived
  while (
    state.nextSpawnCursor < state.schedule.length &&
    state.schedule[state.nextSpawnCursor].spawnAtMs <= state.elapsedMs
  ) {
    const spec = state.schedule[state.nextSpawnCursor];
    state.nextSpawnCursor += 1;

    const sizeScale = layout.isCompact ? 0.86 : 1.06;
    const size = Math.round(spec.baseSizePx * sizeScale);
    const spawnX = Math.max(
      size * 0.55,
      Math.min(layout.playLaneMaxX - size * 0.55, spec.laneNormX * layout.width)
    );

    state.items.push({
      scheduleIndex: spec.index,
      kind: spec.kind,
      x: spawnX,
      y: -size * 0.55,
      vx: Math.sin(spec.swayPhase) * 22,
      vy:
        (92 +
          (spec.kind === 'sparkle-orb'
            ? -15
            : spec.kind === 'smudge-bomb'
            ? 8
            : 22)) *
        spec.fallSpeedScale,
      size,
      radius: size * 0.37,
      rotation: spec.swayPhase * 0.4,
      vr: (spec.index % 2 === 0 ? 1 : -1) * 0.75,
      basePoints: spec.basePoints,
      swayPhase: spec.swayPhase,
      spawnedAtMs: state.elapsedMs,
      lastPushMs: -99_999,
      wasPushed: false,
      passedHoop: false,
    });
  }

  // 2. Ambient petals & shimmer motes drift
  for (const a of state.ambient) {
    a.y += a.vy * dt;
    a.x += (a.vx + Math.sin(state.elapsedMs * 0.0014 + a.phase) * 14) * dt;
    a.rotation += a.vr * dt;
    if (a.y > layout.height + 28) {
      a.y = -24;
      a.x = Math.random() * layout.width;
    }
    if (a.x < -28) a.x = layout.width + 24;
    if (a.x > layout.width + 28) a.x = -24;
  }

  // 3. Step falling cosmetics + repel force + bumper + hoop + divider & bag collisions
  const gravity = 315;
  const dividerHalfW = layout.dividerWidth / 2;
  const { bag } = layout;
  const bumperActive = state.finalRushTriggered;

  for (let i = state.items.length - 1; i >= 0; i -= 1) {
    const item = state.items[i];
    const isOrb = item.kind === 'sparkle-orb';
    const isBomb = item.kind === 'smudge-bomb';

    // Gentle sway + gravity
    if (isOrb) {
      item.vy = Math.min(115, item.vy + 65 * dt);
      item.vx += Math.sin(state.elapsedMs * 0.0035 + item.swayPhase) * 45 * dt;
      item.vx *= Math.pow(0.95, dt * 60);
    } else {
      item.vy = Math.min(395, item.vy + gravity * dt);
      item.vx *= Math.pow(0.992, dt * 60);
    }

    // Active pointer/finger Repel Field!
    if (state.pointer.active && !isOrb) {
      const dx = item.x - state.pointer.x;
      const dy = item.y - state.pointer.y;
      const dist = Math.hypot(dx, dy);
      const reach = layout.repelRadius + item.radius * 0.4;

      if (dist > 2 && dist < reach) {
        const proximity = (reach - dist) / reach;
        const nx = dx / dist;
        const ny = dy / dist;

        const repelAccel = (1220 + proximity * 1540) * proximity;
        item.vx += nx * repelAccel * dt;
        item.vy += ny * repelAccel * dt;

        // Scoop assist ONLY for good cosmetics (never accidentally assist bombs into the bag!)
        if (!isBomb) {
          if (dy < 18 && item.x < layout.dividerX + 20) {
            item.vy -= (295 + proximity * 435) * dt;
          }
          if (dx > -10 && item.x < layout.dividerX) {
            item.vx += (120 + proximity * 215) * dt;
          }
        }

        item.vx +=
          Math.max(-240, Math.min(280, state.pointer.vx * 0.15)) *
          proximity *
          dt *
          8;
        item.vy +=
          Math.max(-300, Math.min(190, state.pointer.vy * 0.15)) *
          proximity *
          dt *
          8;

        item.vr += (nx >= 0 ? 1 : -1) * proximity * 7 * dt;
        item.wasPushed = true;
        item.lastPushMs = state.elapsedMs;
      }
    }

    // Subtle bag mouth funnel assist for fast good cosmetics already clearing the divider!
    if (
      !isOrb &&
      !isBomb &&
      item.x > layout.dividerX + 10 &&
      item.y > layout.dividerTopY - 40 &&
      item.y < bag.rimY &&
      item.vy > 0
    ) {
      const bagCenterX = bag.x + bag.width / 2;
      item.vx += (bagCenterX - item.x) * 1.45 * dt;
    }

    // Clamp max velocities
    item.vx = Math.max(-540, Math.min(560, item.vx));
    item.vy = Math.max(-640, Math.min(440, item.vy));

    const prevX = item.x;
    item.x += item.vx * dt;
    item.y += item.vy * dt;
    item.rotation += item.vr * dt;
    item.vr *= Math.pow(0.985, dt * 60);

    // Emit dazzling sparkle wake behind high-velocity flying cosmetics!
    if (
      !isOrb &&
      !isBomb &&
      state.frameCount % 3 === 0 &&
      Math.hypot(item.vx, item.vy) > 270
    ) {
      state.particles.push({
        x: item.x,
        y: item.y,
        vx: -item.vx * 0.08 + (Math.random() - 0.5) * 20,
        vy: -item.vy * 0.08 + (Math.random() - 0.5) * 20,
        size: item.passedHoop || item.kind === 'vip-lipstick' ? 5 : 3.2,
        life: 0,
        maxLife: 0.34,
        color:
          item.passedHoop || item.kind === 'vip-lipstick'
            ? '#F2C97D'
            : '#F4B6CB',
        shape: 'star',
        rotation: Math.random() * Math.PI,
        vr: 3,
      });
    }

    // Check Golden Glam Swish Hoop pass above the divider!
    if (
      !isOrb &&
      !isBomb &&
      !item.passedHoop &&
      prevX < layout.hoopX &&
      item.x >= layout.hoopX &&
      Math.abs(item.y - state.hoopY) <= layout.hoopRadius + 10
    ) {
      item.passedHoop = true;
      state.hoopGlow = 1;
      state.swishes += 1;
      // Clean swish gently steers into bag mouth
      const bagCenterX = bag.x + bag.width / 2;
      item.vx = Math.min(item.vx, (bagCenterX - item.x) * 1.6);
      spawnParticleBurst(
        state,
        layout.hoopX,
        state.hoopY,
        12,
        ['#FFF5D6', '#F2C97D', '#DF648F', '#FFFFFF'],
        0.75
      );
      pushPopup(state, layout.hoopX, state.hoopY - 26, 'SWISH!', '#B9781A');
      emitted.push({ type: 'swish_hoop' });
    }

    // Final Glam Rush Pinball Bumper collision (mid-left launcher!)
    if (bumperActive && !isOrb) {
      const bdx = item.x - layout.bumperX;
      const bdy = item.y - layout.bumperY;
      const bdist = Math.hypot(bdx, bdy);
      const minB = item.radius + layout.bumperRadius;
      if (bdist < minB && bdist > 0.001) {
        const nx = bdx / bdist;
        const ny = bdy / bdist;
        item.x = layout.bumperX + nx * minB;
        item.y = layout.bumperY + ny * minB;
        if (isBomb) {
          item.vx = -220;
          item.vy = -180;
        } else {
          // Pinball-launch good cosmetics up & over toward the bag!
          item.vx = Math.max(210, Math.abs(item.vx) + 165);
          item.vy = Math.min(-380, -Math.abs(item.vy) - 180);
        }
        state.bumperPulse = 1;
        spawnParticleBurst(
          state,
          layout.bumperX + nx * layout.bumperRadius,
          layout.bumperY + ny * layout.bumperRadius,
          10,
          ['#FFF5D6', '#E5A999', '#DF648F'],
          0.8
        );
        emitted.push({ type: 'bumper_ping' });
      }
    }

    // Arena left wall bounce
    if (item.x - item.radius < 4) {
      item.x = 4 + item.radius;
      item.vx = Math.abs(item.vx) * 0.65 + 25;
    }

    // Arena right backboard bounce (banks overshot cosmetics down toward the bag!)
    if (item.x + item.radius > layout.width - 4) {
      item.x = layout.width - 4 - item.radius;
      item.vx = -Math.abs(item.vx) * 0.52 - 18;
    }

    // Soft top ceiling cushion
    if (item.y < -item.size * 0.8 && item.vy < 0) {
      item.y = -item.size * 0.8;
      item.vy = Math.abs(item.vy) * 0.35;
    }

    // Collision with Rose-Gold Vanity Divider Wall
    if (!isOrb) {
      const clampedSegY = Math.max(
        layout.dividerTopY,
        Math.min(layout.dividerBottomY, item.y)
      );
      const cdx = item.x - layout.dividerX;
      const cdy = item.y - clampedSegY;
      const cdist = Math.hypot(cdx, cdy);
      const minSep = item.radius + dividerHalfW;

      if (cdist < minSep && cdist > 0.001) {
        const nx = cdx / cdist;
        const ny = cdy / cdist;
        const overlap = minSep - cdist;
        item.x += nx * overlap;
        item.y += ny * overlap;

        const vn = item.vx * nx + item.vy * ny;
        if (vn < 0) {
          const restitution = 0.66;
          item.vx -= (1 + restitution) * vn * nx;
          item.vy -= (1 + restitution) * vn * ny;

          if (!isBomb && item.y <= layout.dividerTopY + 12 && item.vx > -30) {
            item.vx += 60;
            item.vy = Math.min(item.vy, -145);
          }

          spawnParticleBurst(
            state,
            layout.dividerX + nx * dividerHalfW,
            clampedSegY + ny * dividerHalfW,
            4,
            ['#FFF5EE', '#E5A999', '#F4B6CB'],
            0.45
          );
        }
      }

      // Check Entry Into the Open Pretty Piggie Makeup Bag!
      const bagMouthLeft = bag.x + 2;
      const bagMouthRight = bag.x + bag.width - 2;
      const bagCatchTop = bag.rimY - 12;
      const bagCatchBottom = bag.y + bag.height * 0.78;

      if (
        item.x >= bagMouthLeft &&
        item.x <= bagMouthRight &&
        item.y >= bagCatchTop &&
        item.y <= bagCatchBottom &&
        item.vy > -60
      ) {
        state.items.splice(i, 1);

        if (isBomb) {
          // OUCH! Smudge bomb hit the bag!
          state.score = Math.max(0, state.score - GAME_SMUDGE_BOMB_PENALTY);
          state.comboCount = 0;
          state.smudgeFlash = 1;
          state.bagSquish = 1;
          state.screenShake = 1.0;

          state.recordedEvents.push({
            i: item.scheduleIndex,
            t: Math.round(state.elapsedMs),
            a: 'bomb',
          });

          spawnParticleBurst(
            state,
            bag.x + bag.width / 2,
            bag.rimY,
            24,
            ['#260B15', '#4A1829', '#BE123C', '#FB7185'],
            1.1
          );
          pushPopup(
            state,
            bag.x + bag.width / 2,
            bag.rimY - 16,
            `-${GAME_SMUDGE_BOMB_PENALTY}`,
            '#BE123C',
            'BAG SMUDGED!'
          );
          emitted.push({
            type: 'bomb_hit',
            penalty: GAME_SMUDGE_BOMB_PENALTY,
            score: state.score,
          });
          continue;
        }

        // Good Cosmetic Caught!
        const withinCombo =
          state.elapsedMs - state.lastCatchAtMs <= GAME_COMBO_WINDOW_MS;
        state.comboCount = withinCombo ? state.comboCount + 1 : 1;
        state.maxCombo = Math.max(state.maxCombo, state.comboCount);
        state.lastCatchAtMs = state.elapsedMs;

        const feverActive = state.feverRemainingMs > 0;
        const earnedPoints = computeCatchPoints(
          item.basePoints,
          state.comboCount,
          feverActive
        );
        state.score += earnedPoints;
        state.itemsCaught += 1;
        state.bagSquish = 1;

        if (item.kind === 'vip-lipstick' || item.passedHoop) {
          state.screenShake = Math.max(state.screenShake, 0.55);
        }

        // Deterministic 4-Streak Auto-Fever Ignition (100% synced with server anti-cheat!)
        let triggeredComboFever = false;
        if (
          state.comboCount > 0 &&
          state.comboCount % GAME_FEVER_COMBO_TRIGGER === 0
        ) {
          state.feverRemainingMs = Math.max(
            state.feverRemainingMs,
            GAME_FEVER_DURATION_MS
          );
          state.screenShake = Math.max(state.screenShake, 0.85);
          triggeredComboFever = true;
        }

        state.recordedEvents.push({
          i: item.scheduleIndex,
          t: Math.round(state.elapsedMs),
          a: 'catch',
        });

        spawnParticleBurst(
          state,
          Math.max(bag.x + 14, Math.min(bag.x + bag.width - 14, item.x)),
          bag.rimY,
          item.kind === 'vip-lipstick' || triggeredComboFever ? 26 : 15,
          item.kind === 'vip-lipstick' || triggeredComboFever
            ? ['#FFF5D6', '#F2C97D', '#DF2E6E', '#FFFFFF']
            : ['#DF648F', '#F4B6CB', '#E5A999', '#F5DDC4', '#FFF8FA'],
          item.kind === 'vip-lipstick' || triggeredComboFever ? 1.2 : 0.9
        );

        const sub = triggeredComboFever
          ? `×${state.comboCount} STREAK • 2× FEVER!`
          : item.passedHoop
          ? `SWISH! • ×${state.comboCount}`
          : feverActive && state.comboCount >= 2
          ? `2× FEVER • ×${state.comboCount}`
          : feverActive
          ? '2× FEVER!'
          : state.comboCount >= 2
          ? `COMBO ×${state.comboCount}`
          : undefined;
        pushPopup(
          state,
          bag.x + bag.width / 2,
          bag.rimY - 16,
          `+${earnedPoints}`,
          item.kind === 'vip-lipstick' || triggeredComboFever
            ? '#B9781A'
            : '#C84673',
          sub
        );

        emitted.push({
          type: 'catch',
          kind: item.kind,
          points: earnedPoints,
          combo: state.comboCount,
          feverActive,
          swish: item.passedHoop,
          score: state.score,
        });
        if (triggeredComboFever) {
          emitted.push({ type: 'combo_fever', combo: state.comboCount });
        }
        checkTierUnlock(state, emitted);
        continue;
      }
    }

    // Dropped off bottom floor
    if (item.y - item.radius > layout.height + 18) {
      state.items.splice(i, 1);
      if (!isOrb && !isBomb) {
        const lostCombo = state.comboCount;
        if (lostCombo >= 2) {
          state.comboCount = 0;
          emitted.push({ type: 'miss', lostCombo });
        }
        spawnParticleBurst(
          state,
          item.x,
          layout.floorY,
          5,
          ['#F9D5E1', '#F4B6CB'],
          0.4
        );
      }
    }
  }

  // 4. Update particles
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.vx *= Math.pow(0.97, dt * 60);
    p.rotation += p.vr * dt;
  }

  // 5. Update floating popups
  for (let i = state.popups.length - 1; i >= 0; i -= 1) {
    const pop = state.popups[i];
    pop.life += dt;
    pop.y -= 50 * dt;
    if (pop.life >= pop.maxLife) {
      state.popups.splice(i, 1);
    }
  }

  // 6. Complete round at 45 seconds
  if (state.elapsedMs >= GAME_ROUND_DURATION_MS) {
    state.finished = true;
    const summary: GameRoundSummary = {
      score: state.score,
      itemsCaught: state.itemsCaught,
      sparklesBurst: state.sparklesBurst,
      bombsZapped: state.bombsZapped,
      swishes: state.swishes,
      maxCombo: state.maxCombo,
      durationMs: Math.round(state.elapsedMs),
      telemetry: {
        events: state.recordedEvents,
        pointerSamples: state.pointerSamples,
        durationMs: Math.round(state.elapsedMs),
        frameCount: state.frameCount,
        pointerMoves: state.pointerMoves,
        tapCount: state.tapCount,
        totalPointerPathNorm: Number(state.totalPointerPathNorm.toFixed(3)),
      },
    };
    emitted.push({ type: 'round_complete', summary });
  }

  return emitted;
}
