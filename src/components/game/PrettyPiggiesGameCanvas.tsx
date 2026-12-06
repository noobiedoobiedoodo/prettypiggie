'use client';

import React, { useEffect, useRef } from 'react';
import {
  AnyMakeupSpriteKind,
  drawPrettyPiggieMakeupBag,
  drawSpriteToOffscreen,
} from '@/lib/makeupCanvasSprites';
import {
  GAME_COMBO_WINDOW_MS,
  GAME_FEVER_DURATION_MS,
  GAME_ROUND_DURATION_MS,
  GameDiscountTierId,
} from '@/lib/game/gameConfig';
import {
  GameEngineState,
  GameFeedbackEvent,
  GameRoundSummary,
  applyTapShockwave,
  createGameEngineState,
  resizeGameEngine,
  stepGamePhysics,
  updateGamePointer,
} from '@/lib/game/gamePhysics';
import { gameSound } from '@/lib/game/gameAudio';

export interface HudSnapshot {
  score: number;
  itemsCaught: number;
  comboCount: number;
  comboTimeRatio: number; // 0..1 shrinking combo window meter
  timeRemainingSec: number;
  feverActive: boolean;
  feverRatio: number;
  finalRush: boolean;
  highestTierId: GameDiscountTierId | null;
}

interface PrettyPiggiesGameCanvasProps {
  mode: 'intro' | 'playing' | 'paused';
  roundSeed: number;
  roundKey: number;
  prefersReducedMotion: boolean;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFeedbackEvent: (event: GameFeedbackEvent) => void;
  onRoundComplete: (summary: GameRoundSummary) => void;
}

const ALL_SPRITE_KINDS: AnyMakeupSpriteKind[] = [
  'lipstick',
  'vip-lipstick',
  'compact',
  'eyeshadow',
  'brush',
  'dropper',
  'blender',
  'petal',
  'sparkle',
  'sparkle-orb',
  'smudge-bomb',
];

export function PrettyPiggiesGameCanvas({
  mode,
  roundSeed,
  roundKey,
  prefersReducedMotion,
  onHudUpdate,
  onFeedbackEvent,
  onRoundComplete,
}: PrettyPiggiesGameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameEngineState | null>(null);
  const modeRef = useRef(mode);
  const keysHeldRef = useRef<Set<string>>(new Set());

  const callbacksRef = useRef({
    onHudUpdate,
    onFeedbackEvent,
    onRoundComplete,
  });

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    callbacksRef.current = {
      onHudUpdate,
      onFeedbackEvent,
      onRoundComplete,
    };
  }, [onHudUpdate, onFeedbackEvent, onRoundComplete]);

  // Reset engine whenever a fresh round starts
  useEffect(() => {
    const host = containerRef.current;
    const width = host?.clientWidth || window.innerWidth;
    const height = host?.clientHeight || window.innerHeight;
    stateRef.current = createGameEngineState(roundSeed, width, height);
    callbacksRef.current.onHudUpdate({
      score: 0,
      itemsCaught: 0,
      comboCount: 0,
      comboTimeRatio: 0,
      timeRemainingSec: Math.ceil(GAME_ROUND_DURATION_MS / 1000),
      feverActive: false,
      feverRatio: 0,
      finalRush: false,
      highestTierId: null,
    });
  }, [roundSeed, roundKey]);

  // Main 60fps canvas loop + unified pointer & keyboard controls
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = containerRef.current;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sprites = new Map<AnyMakeupSpriteKind, HTMLCanvasElement>();
    for (const kind of ALL_SPRITE_KINDS) {
      sprites.set(kind, drawSpriteToOffscreen(kind, dpr));
    }

    const logoImg = new Image();
    logoImg.src = '/brand/prettypiggie-logo.png';

    const syncCanvasSize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(440, Math.round(rect.height));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      if (!stateRef.current) {
        stateRef.current = createGameEngineState(roundSeed, w, h);
      } else {
        resizeGameEngine(stateRef.current, w, h);
      }
    };
    syncCanvasSize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => syncCanvasSize())
        : null;
    resizeObserver?.observe(host);
    window.addEventListener('resize', syncCanvasSize);

    const handleEvents = (events: GameFeedbackEvent[]) => {
      for (const ev of events) {
        if (ev.type === 'catch') {
          gameSound.playCatch(ev.combo, ev.kind === 'vip-lipstick' || ev.swish);
        } else if (ev.type === 'sparkle_burst') {
          gameSound.playSparkleBurst();
        } else if (ev.type === 'bomb_zap') {
          gameSound.playBombZap();
        } else if (ev.type === 'bomb_hit') {
          gameSound.playBombSplat();
        } else if (ev.type === 'swish_hoop') {
          gameSound.playSwishHoop();
        } else if (ev.type === 'bumper_ping') {
          gameSound.playBumperPing();
        } else if (ev.type === 'combo_fever') {
          gameSound.playComboFever();
        } else if (ev.type === 'tier_unlocked') {
          gameSound.playTierUnlock();
        } else if (ev.type === 'round_complete') {
          gameSound.playRoundEnd();
          callbacksRef.current.onRoundComplete(ev.summary);
        }
        callbacksRef.current.onFeedbackEvent(ev);
      }
    };

    const toLocalCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (modeRef.current !== 'playing' || !stateRef.current) return;
      e.preventDefault();
      gameSound.unlock();
      if (canvas.setPointerCapture) {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer captures
        }
      }
      const { x, y } = toLocalCoords(e.clientX, e.clientY);
      const emitted = applyTapShockwave(stateRef.current, x, y);
      if (emitted.length === 0) {
        gameSound.playTapPop();
      } else {
        handleEvents(emitted);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (modeRef.current !== 'playing' || !stateRef.current) return;
      if (e.pointerType === 'touch') {
        e.preventDefault();
      }
      const { x, y } = toLocalCoords(e.clientX, e.clientY);
      updateGamePointer(stateRef.current, x, y, true);
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      if (!stateRef.current) return;
      if (e.pointerType === 'touch') {
        stateRef.current.pointer.active = false;
      }
    };

    const onPointerLeave = () => {
      if (!stateRef.current) return;
      stateRef.current.pointer.active = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (modeRef.current !== 'playing' || !stateRef.current) return;
      const key = e.key.toLowerCase();
      if (
        ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(
          key
        )
      ) {
        e.preventDefault();
        keysHeldRef.current.add(key);
        gameSound.unlock();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        gameSound.unlock();
        const st = stateRef.current;
        const emitted = applyTapShockwave(st, st.pointer.x, st.pointer.y);
        if (emitted.length === 0) {
          gameSound.playTapPop();
        } else {
          handleEvents(emitted);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.key.toLowerCase());
    };

    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', onPointerUpOrCancel);
    canvas.addEventListener('pointercancel', onPointerUpOrCancel);
    canvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastTimeMs = performance.now();
    let lastHudPushMs = 0;
    let lastCountdownSec = 6;
    let tick = 0;

    const renderScene = (st: GameEngineState, frameTick: number) => {
      const { layout } = st;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, layout.width, layout.height);

      // Micro screen-shake on explosive pops, combo fever, and smudge hits
      if (st.screenShake > 0.02 && !prefersReducedMotion) {
        const mag = st.screenShake * 6.5;
        ctx.translate(
          (Math.random() - 0.5) * mag * 2,
          (Math.random() - 0.5) * mag * 2
        );
      }

      // 1. Subtle 2x Glam Fever warm golden shimmer & Final Rush pulsing edge vignette
      if (st.feverRemainingMs > 0) {
        const feverAlpha = Math.min(
          0.26,
          (st.feverRemainingMs / GAME_FEVER_DURATION_MS) * 0.28
        );
        const feverGrad = ctx.createRadialGradient(
          layout.width * 0.5,
          layout.height * 0.35,
          20,
          layout.width * 0.5,
          layout.height * 0.5,
          layout.width * 0.85
        );
        feverGrad.addColorStop(0, `rgba(255, 224, 140, ${feverAlpha})`);
        feverGrad.addColorStop(1, 'rgba(223, 100, 143, 0)');
        ctx.fillStyle = feverGrad;
        ctx.fillRect(0, 0, layout.width, layout.height);
      } else if (st.finalRushTriggered && modeRef.current === 'playing') {
        const rushPulse = 0.06 + 0.05 * Math.sin(frameTick * 0.14);
        ctx.strokeStyle = `rgba(200, 70, 115, ${rushPulse * 4.5})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(0, 0, layout.width, layout.height);
      }

      // 2. Soft ambient petals & sparkles (matches homepage background!)
      for (const a of st.ambient) {
        const sprite = sprites.get(a.kind);
        if (!sprite) continue;
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.rotation);
        ctx.globalAlpha = a.opacity;
        ctx.drawImage(sprite, -a.size / 2, -a.size / 2, a.size, a.size);
        ctx.restore();
      }

      // 3. Soft Atelier Floor Trim Line
      const floorGrad = ctx.createLinearGradient(0, layout.floorY, layout.width, layout.floorY);
      floorGrad.addColorStop(0, 'rgba(229, 169, 153, 0.08)');
      floorGrad.addColorStop(0.5, 'rgba(200, 70, 115, 0.28)');
      floorGrad.addColorStop(1, 'rgba(229, 169, 153, 0.16)');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, layout.floorY, layout.width, 3);

      // 4. Onboarding Curved "Push Up & Over →" Guide Arc (intro + first 5s of round)
      if (modeRef.current === 'intro' || st.elapsedMs < 5_200) {
        const guideAlpha =
          modeRef.current === 'intro'
            ? 0.65
            : Math.max(0, 1 - Math.max(0, st.elapsedMs - 3_200) / 2_000) * 0.72;
        const startX = layout.playLaneMaxX * 0.52;
        const startY = layout.dividerTopY + 58;
        const ctrlX = layout.dividerX;
        const ctrlY = layout.dividerTopY - 118;
        const endX = layout.bag.x + layout.bag.width * 0.48;
        const endY = layout.bag.rimY - 26;

        ctx.save();
        ctx.globalAlpha = guideAlpha;
        ctx.strokeStyle = '#C84673';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -(frameTick * 0.75);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        // Arrowhead pointing down into the Pretty Piggie Bag
        ctx.setLineDash([]);
        ctx.fillStyle = '#C84673';
        ctx.beginPath();
        ctx.moveTo(endX, endY + 8);
        ctx.lineTo(endX - 9, endY - 7);
        ctx.lineTo(endX + 7, endY - 9);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#7C2845';
        ctx.font = `800 ${layout.isCompact ? 11 : 13}px "Avenir Next", "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('PUSH UP & OVER!', ctrlX - 18, ctrlY + 26);
        ctx.restore();
      }

      // 5. Rose-Gold Vanity Divider Wall (the hurdle players launch makeup over!)
      const divLeft = layout.dividerX - layout.dividerWidth / 2;
      const divH = layout.dividerBottomY - layout.dividerTopY;
      ctx.save();
      ctx.shadowColor = 'rgba(74, 24, 41, 0.22)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = 3;
      const wallGrad = ctx.createLinearGradient(
        divLeft,
        layout.dividerTopY,
        divLeft + layout.dividerWidth,
        layout.dividerBottomY
      );
      wallGrad.addColorStop(0, '#FFF2E8');
      wallGrad.addColorStop(0.28, '#E5A999');
      wallGrad.addColorStop(0.65, '#C84673');
      wallGrad.addColorStop(1, '#4A1829');
      ctx.fillStyle = wallGrad;
      ctx.beginPath();
      ctx.roundRect(
        divLeft,
        layout.dividerTopY,
        layout.dividerWidth,
        divH,
        [layout.dividerWidth / 2, layout.dividerWidth / 2, 2, 2]
      );
      ctx.fill();

      // Luminous top gem cap on the divider rim
      ctx.shadowBlur = 0;
      const capGrad = ctx.createRadialGradient(
        layout.dividerX - 2,
        layout.dividerTopY + 3,
        1,
        layout.dividerX,
        layout.dividerTopY + 4,
        layout.dividerWidth * 0.9
      );
      capGrad.addColorStop(0, '#FFFFFF');
      capGrad.addColorStop(0.5, '#F8E3D8');
      capGrad.addColorStop(1, '#D38B78');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.arc(
        layout.dividerX,
        layout.dividerTopY + layout.dividerWidth / 2,
        layout.dividerWidth * 0.56,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      // 5b. Shimmering Golden Glam Swish Hoop floating above the divider!
      if (modeRef.current === 'playing') {
        const hoopPulse = 1 + st.hoopGlow * 0.22;
        ctx.save();
        ctx.translate(layout.hoopX, st.hoopY);
        ctx.scale(hoopPulse, hoopPulse);

        const hoopAura = ctx.createRadialGradient(
          0,
          0,
          layout.hoopRadius * 0.4,
          0,
          0,
          layout.hoopRadius * 1.35
        );
        hoopAura.addColorStop(
          0,
          `rgba(255, 232, 163, ${0.14 + st.hoopGlow * 0.45})`
        );
        hoopAura.addColorStop(1, 'rgba(242, 201, 125, 0)');
        ctx.fillStyle = hoopAura;
        ctx.beginPath();
        ctx.arc(0, 0, layout.hoopRadius * 1.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = st.hoopGlow > 0.1 ? '#FFF5D6' : '#E5A999';
        ctx.lineWidth = st.hoopGlow > 0.1 ? 4.2 : 2.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, layout.hoopRadius, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#B9781A';
        ctx.font = '800 9px "Avenir Next", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SWISH', 0, -layout.hoopRadius - 7);
        ctx.restore();
      }

      // 5c. Final Glam Rush Rose-Gold Pinball Bumper (launches makeup over the divider!)
      if (st.finalRushTriggered && modeRef.current === 'playing') {
        const bp = 1 + st.bumperPulse * 0.28 + 0.04 * Math.sin(frameTick * 0.16);
        ctx.save();
        ctx.translate(layout.bumperX, layout.bumperY);
        ctx.scale(bp, bp);

        const bGlow = ctx.createRadialGradient(
          0,
          0,
          4,
          0,
          0,
          layout.bumperRadius * 1.7
        );
        bGlow.addColorStop(0, 'rgba(245, 206, 138, 0.55)');
        bGlow.addColorStop(1, 'rgba(223, 100, 143, 0)');
        ctx.fillStyle = bGlow;
        ctx.beginPath();
        ctx.arc(0, 0, layout.bumperRadius * 1.7, 0, Math.PI * 2);
        ctx.fill();

        const bGrad = ctx.createRadialGradient(
          -5,
          -5,
          2,
          0,
          0,
          layout.bumperRadius
        );
        bGrad.addColorStop(0, '#FFF9F2');
        bGrad.addColorStop(0.5, '#F2C97D');
        bGrad.addColorStop(1, '#C84673');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(0, 0, layout.bumperRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFDF5';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#4A1829';
        ctx.font = '800 8.5px "Avenir Next", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BOUNCE', 0, 0.5);
        ctx.restore();
      }

      // 6a. Glowing Fruit-Ninja-Style Rose-Gold Sweep Ribbon Trail
      if (st.pointerTrail.length >= 2 && modeRef.current === 'playing') {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let tIdx = 1; tIdx < st.pointerTrail.length; tIdx += 1) {
          const prevPt = st.pointerTrail[tIdx - 1];
          const currPt = st.pointerTrail[tIdx];
          const lifeFrac = Math.max(0, 1 - currPt.age / 0.22);
          ctx.strokeStyle =
            st.feverRemainingMs > 0
              ? `rgba(242, 201, 125, ${lifeFrac * 0.72})`
              : `rgba(223, 100, 143, ${lifeFrac * 0.52})`;
          ctx.lineWidth = Math.max(2, lifeFrac * 14);
          ctx.beginPath();
          ctx.moveTo(prevPt.x, prevPt.y);
          ctx.lineTo(currPt.x, currPt.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6b. Active Repel Aura Field around pointer / finger
      if (st.pointer.active && modeRef.current === 'playing') {
        const px = st.pointer.x;
        const py = st.pointer.y;
        const r = layout.repelRadius;
        const pulse = 0.92 + 0.08 * Math.sin(frameTick * 0.16);

        ctx.save();
        const aura = ctx.createRadialGradient(px, py, 6, px, py, r * pulse);
        aura.addColorStop(0, 'rgba(255, 248, 250, 0.55)');
        aura.addColorStop(0.32, 'rgba(244, 182, 203, 0.34)');
        aura.addColorStop(0.75, 'rgba(229, 169, 153, 0.16)');
        aura.addColorStop(1, 'rgba(229, 169, 153, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(px, py, r * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Outer dashed rose-gold field boundary
        ctx.strokeStyle = 'rgba(200, 70, 115, 0.42)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -(frameTick * 0.6);
        ctx.beginPath();
        ctx.arc(px, py, r * 0.72 * pulse, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp center rose-gold wand core
        ctx.setLineDash([]);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#C84673';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 7. Tap Shockwave Ring
      if (st.shockwaveRing) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, st.shockwaveRing.alpha);
        ctx.strokeStyle = st.shockwaveRing.color;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(
          st.shockwaveRing.x,
          st.shockwaveRing.y,
          st.shockwaveRing.radius,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }

      // 8. Falling Cosmetics, 24K Tap-to-Burst Sparkle Orbs & Risk/Reward Smudge Bombs
      for (const item of st.items) {
        const sprite = sprites.get(item.kind);
        if (!sprite) continue;

        ctx.save();
        ctx.translate(item.x, item.y);

        if (item.kind === 'sparkle-orb') {
          const orbPulse = 1 + 0.1 * Math.sin(frameTick * 0.16 + item.swayPhase);
          ctx.scale(orbPulse, orbPulse);
          ctx.drawImage(
            sprite,
            -item.size / 2,
            -item.size / 2,
            item.size,
            item.size
          );
          ctx.fillStyle = '#4A1829';
          ctx.beginPath();
          ctx.roundRect(-22, item.size * 0.32, 44, 16, 8);
          ctx.fill();
          ctx.fillStyle = '#FFF5D6';
          ctx.font = '800 9.5px "Avenir Next", "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('TAP!', 0, item.size * 0.32 + 8.5);
        } else if (item.kind === 'smudge-bomb') {
          const wobble = Math.sin(frameTick * 0.25 + item.swayPhase) * 0.12;
          const warnPulse = 1 + 0.08 * Math.sin(frameTick * 0.22);
          ctx.rotate(wobble);
          ctx.scale(warnPulse, warnPulse);
          ctx.drawImage(
            sprite,
            -item.size / 2,
            -item.size / 2,
            item.size,
            item.size
          );
          ctx.fillStyle = '#BE123C';
          ctx.beginPath();
          ctx.roundRect(-25, item.size * 0.32, 50, 16, 8);
          ctx.fill();
          ctx.fillStyle = '#FFF1F2';
          ctx.font = '800 9px "Avenir Next", "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('ZAP!', 0, item.size * 0.32 + 8.5);
        } else {
          ctx.rotate(item.rotation);
          ctx.drawImage(
            sprite,
            -item.size / 2,
            -item.size / 2,
            item.size,
            item.size
          );
        }
        ctx.restore();
      }

      // 9. Pretty Piggie Luxury Makeup Bag (with visual overflowing cosmetics & smudge shake!)
      drawPrettyPiggieMakeupBag(ctx, layout.bag, {
        squish: st.bagSquish,
        feverActive: st.feverRemainingMs > 0,
        fillRatio: Math.min(1, st.itemsCaught / 24),
        caughtCount: st.itemsCaught,
        smudgeFlash: st.smudgeFlash,
        logoImage: logoImg,
        tick: frameTick,
      });

      // 10. Glam Confetti & Sparkle Burst Particles
      for (const p of st.particles) {
        const progress = p.life / p.maxLife;
        const alpha = Math.max(0, (1 - progress) * 0.95);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.shape === 'star') {
          const r = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
          ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
          ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
          ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.95, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 11. Floating Score & Combo Popups
      for (const pop of st.popups) {
        const progress = pop.life / pop.maxLife;
        const alpha = Math.max(0, 1 - Math.pow(progress, 1.8));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '800 22px "Bodoni MT", Didot, Georgia, serif';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 4;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);

        if (pop.subText) {
          ctx.font = '800 11px "Avenir Next", "Segoe UI", sans-serif';
          ctx.lineWidth = 3;
          ctx.strokeText(pop.subText, pop.x, pop.y + 18);
          ctx.fillStyle = '#4A1829';
          ctx.fillText(pop.subText, pop.x, pop.y + 18);
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const loop = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.004, (now - lastTimeMs) / 1000));
      lastTimeMs = now;
      tick += 1;

      const st = stateRef.current;
      if (st) {
        if (modeRef.current === 'playing' && !st.finished) {
          // Accessible keyboard wand steering (Arrow keys / WASD)
          const held = keysHeldRef.current;
          if (held.size > 0) {
            const speed = 520 * dtSec;
            let nx = st.pointer.x;
            let ny = st.pointer.y;
            if (held.has('arrowleft') || held.has('a')) nx -= speed;
            if (held.has('arrowright') || held.has('d')) nx += speed;
            if (held.has('arrowup') || held.has('w')) ny -= speed;
            if (held.has('arrowdown') || held.has('s')) ny += speed;
            updateGamePointer(st, nx, ny, true);
          }

          const emitted = stepGamePhysics(st, dtSec);
          if (emitted.length > 0) {
            handleEvents(emitted);
          }

          if (now - lastHudPushMs >= 75 || emitted.length > 0) {
            lastHudPushMs = now;
            const remainingSec = Math.max(
              0,
              Math.ceil((GAME_ROUND_DURATION_MS - st.elapsedMs) / 1000)
            );
            if (remainingSec <= 5 && remainingSec >= 1 && remainingSec < lastCountdownSec) {
              lastCountdownSec = remainingSec;
              gameSound.playCountdownTick(remainingSec === 1);
            }
            const comboTimeRatio =
              st.comboCount > 0
                ? Math.max(
                    0,
                    1 - (st.elapsedMs - st.lastCatchAtMs) / GAME_COMBO_WINDOW_MS
                  )
                : 0;
            callbacksRef.current.onHudUpdate({
              score: st.score,
              itemsCaught: st.itemsCaught,
              comboCount: st.comboCount,
              comboTimeRatio,
              timeRemainingSec: remainingSec,
              feverActive: st.feverRemainingMs > 0,
              feverRatio: Math.min(1, st.feverRemainingMs / GAME_FEVER_DURATION_MS),
              finalRush: st.finalRushTriggered,
              highestTierId: st.highestUnlockedTierId,
            });
          }
        } else if (modeRef.current === 'intro' && !prefersReducedMotion) {
          // Gentle ambient drift during intro overlay
          for (const a of st.ambient) {
            a.y += a.vy * dtSec;
            a.x += (a.vx + Math.sin(tick * 0.02 + a.phase) * 10) * dtSec;
            a.rotation += a.vr * dtSec;
            if (a.y > st.layout.height + 24) {
              a.y = -20;
              a.x = Math.random() * st.layout.width;
            }
          }
        }

        renderScene(st, tick);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUpOrCancel);
      canvas.removeEventListener('pointercancel', onPointerUpOrCancel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [roundSeed, prefersReducedMotion]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        aria-label="Pretty Piggies: The Game interactive falling makeup playfield"
        className="block h-full w-full touch-none select-none cursor-crosshair"
      />
    </div>
  );
}
