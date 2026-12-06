'use client';

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { PerformanceTier } from '@/types/boutique';
import {
  SpriteKind,
  drawSpriteToOffscreen,
} from '@/lib/makeupCanvasSprites';

export interface FallingMakeupCanvasHandle {
  triggerGlamBurst: (clientX: number, clientY: number, accentHex?: string) => void;
  pushScrollImpulse: (deltaY: number) => void;
}

interface FallingMakeupArtCanvasProps {
  isPaused: boolean;
  prefersReducedMotion: boolean;
  performanceTier: PerformanceTier;
}

interface FallingPiece {
  kind: SpriteKind;
  layer: 0 | 1 | 2; // 0 = far soft bokeh, 1 = midground, 2 = crisp edge foreground
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  flipPhase: number;
  flipSpeed: number;
  opacity: number;
}

interface ShimmerMote {
  x: number;
  y: number;
  vy: number;
  vx: number;
  radius: number;
  phase: number;
  twinkleSpeed: number;
  color: string;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'star' | 'dot' | 'petal';
  rotation: number;
  vr: number;
}

function pickWeightedX(width: number, layer: 0 | 1 | 2): number {
  // On wider screens, bias crisp foreground pieces toward the outer editorial margins
  // so hero typography and bundle cards remain razor-legible while framed by falling art.
  if (width >= 900 && layer === 2) {
    const side = Math.random() < 0.5 ? 0 : 1;
    const edgeSpan = width * 0.24;
    return side === 0
      ? Math.random() * edgeSpan
      : width - Math.random() * edgeSpan;
  }
  if (width < 640 && layer === 2) {
    const side = Math.random() < 0.5 ? 0 : 1;
    const edgeSpan = width * 0.28;
    return side === 0
      ? Math.random() * edgeSpan
      : width - Math.random() * edgeSpan;
  }
  return Math.random() * width;
}

export const FallingMakeupArtCanvas = forwardRef<
  FallingMakeupCanvasHandle,
  FallingMakeupArtCanvasProps
>(function FallingMakeupArtCanvas(
  { isPaused, prefersReducedMotion, performanceTier },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const burstsRef = useRef<BurstParticle[]>([]);
  const scrollWindRef = useRef<number>(0);
  const pointerRef = useRef<{ x: number; y: number; active: boolean; lastTrailMs: number }>({
    x: -999,
    y: -999,
    active: false,
    lastTrailMs: 0,
  });

  const spawnBurst = (clientX: number, clientY: number, accentHex?: string) => {
    const palette = [
      accentHex || '#DF648F',
      '#F4B6CB',
      '#E5A999',
      '#F5DDC4',
      '#C84673',
      '#FFF8FA',
    ];
    const count = performanceTier === 'low' ? 12 : 22;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 1.6 + Math.random() * 4.4;
      burstsRef.current.push({
        x: clientX,
        y: clientY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        size: 3 + Math.random() * 5.5,
        life: 0,
        maxLife: 34 + Math.random() * 26,
        color: palette[i % palette.length],
        shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'petal' : 'dot',
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.16,
      });
    }
    if (burstsRef.current.length > 160) {
      burstsRef.current.splice(0, burstsRef.current.length - 160);
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      triggerGlamBurst(clientX: number, clientY: number, accentHex?: string) {
        if (prefersReducedMotion) return;
        spawnBurst(clientX, clientY, accentHex);
      },
      pushScrollImpulse(deltaY: number) {
        if (prefersReducedMotion || isPaused) return;
        const clamped = Math.max(-18, Math.min(18, deltaY * 0.08));
        scrollWindRef.current = Math.max(
          -12,
          Math.min(12, scrollWindRef.current + clamped)
        );
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prefersReducedMotion, isPaused, performanceTier]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const spriteKinds: SpriteKind[] = [
      'lipstick',
      'compact',
      'eyeshadow',
      'brush',
      'dropper',
      'blender',
      'petal',
      'sparkle',
    ];
    const sprites = new Map<SpriteKind, HTMLCanvasElement>();
    for (const k of spriteKinds) {
      sprites.set(k, drawSpriteToOffscreen(k, dpr));
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let pieces: FallingPiece[] = [];
    let motes: ShimmerMote[] = [];

    const buildScene = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const isSmallMobile = width < 640;
      const isTablet = width >= 640 && width < 1024;
      const isUltrawide = width >= 1440;

      const basePieceCount = isSmallMobile
        ? 16
        : isTablet
        ? 24
        : isUltrawide
        ? 42
        : 34;
      const baseMoteCount = isSmallMobile
        ? 22
        : isTablet
        ? 34
        : isUltrawide
        ? 60
        : 48;

      const tierScale =
        performanceTier === 'low' ? 0.55 : performanceTier === 'medium' ? 0.8 : 1;
      const pieceCount = Math.max(10, Math.round(basePieceCount * tierScale));
      const moteCount = Math.max(14, Math.round(baseMoteCount * tierScale));

      const cosmeticDeck: SpriteKind[] = [
        'petal',
        'petal',
        'petal',
        'sparkle',
        'sparkle',
        'lipstick',
        'compact',
        'eyeshadow',
        'brush',
        'dropper',
        'blender',
      ];

      const sizeScale = isSmallMobile ? 0.76 : isTablet ? 0.92 : 1.12;

      pieces = Array.from({ length: pieceCount }, (_, idx) => {
        const layer: 0 | 1 | 2 =
          idx % 4 === 0 ? 2 : idx % 2 === 0 ? 1 : 0;
        const kind =
          layer === 0
            ? idx % 3 === 0
              ? 'sparkle'
              : 'petal'
            : cosmeticDeck[idx % cosmeticDeck.length];

        const baseSize =
          kind === 'petal'
            ? 26 + Math.random() * 18
            : kind === 'sparkle'
            ? 20 + Math.random() * 14
            : 40 + Math.random() * 24;

        const layerSizeMult = layer === 0 ? 0.74 : layer === 1 ? 0.98 : 1.22;
        const layerSpeed = layer === 0 ? 0.34 : layer === 1 ? 0.62 : 0.92;
        const layerAlpha =
          layer === 0
            ? isSmallMobile
              ? 0.42
              : 0.5
            : layer === 1
            ? isSmallMobile
              ? 0.62
              : 0.74
            : isSmallMobile
            ? 0.8
            : 0.92;

        return {
          kind,
          layer,
          x: pickWeightedX(width, layer),
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (0.48 + Math.random() * 0.55) * layerSpeed,
          size: baseSize * layerSizeMult * sizeScale,
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.012,
          swayAmp: 0.25 + Math.random() * 0.55,
          swayFreq: 0.008 + Math.random() * 0.012,
          phase: Math.random() * Math.PI * 2,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 0.008 + Math.random() * 0.016,
          opacity: layerAlpha,
        };
      });

      const motePalette = ['#E5A999', '#F4B6CB', '#F5DDC4', '#DF648F', '#FFFFFF'];
      motes = Array.from({ length: moteCount }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vy: 0.16 + Math.random() * 0.35,
        vx: (Math.random() - 0.5) * 0.14,
        radius: 1.2 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.025 + Math.random() * 0.04,
        color: motePalette[idx % motePalette.length],
      }));
    };

    buildScene();

    const drawFrame = (tick: number, animate: boolean) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Decay scroll wind gently
      const wind = scrollWindRef.current;
      scrollWindRef.current *= 0.91;

      // 1. Twinkling 24K champagne shimmer dust motes
      for (const m of motes) {
        if (animate) {
          m.y += m.vy + wind * 0.14;
          m.x += m.vx + Math.sin(tick * 0.01 + m.phase) * 0.15;
          if (m.y > height + 10) {
            m.y = -10;
            m.x = Math.random() * width;
          } else if (m.y < -16) {
            m.y = height + 8;
          }
          if (m.x < -10) m.x = width + 10;
          if (m.x > width + 10) m.x = -10;
        }
        const twinkle =
          0.25 + 0.65 * Math.abs(Math.sin(tick * m.twinkleSpeed + m.phase));
        ctx.globalAlpha = twinkle * 0.72;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Multi-plane tumbling illustrated cosmetics & blush petals
      const ptr = pointerRef.current;
      for (const p of pieces) {
        if (animate) {
          const sway = Math.sin(tick * p.swayFreq + p.phase) * p.swayAmp;
          p.y += p.vy + wind * (p.layer === 0 ? 0.12 : p.layer === 1 ? 0.24 : 0.36);
          p.x += p.vx + sway;
          p.rotation += p.vr;
          p.flipPhase += p.flipSpeed;

          // Gentle aerodynamic parting around active pointer/touch
          if (ptr.active) {
            const dx = p.x - ptr.x;
            const dy = p.y - ptr.y;
            const distSq = dx * dx + dy * dy;
            const influenceRadius = 115;
            if (distSq > 4 && distSq < influenceRadius * influenceRadius) {
              const dist = Math.sqrt(distSq);
              const force = ((influenceRadius - dist) / influenceRadius) * 0.48;
              p.vx += (dx / dist) * force;
              p.vy += (dy / dist) * force * 0.25;
            }
          }

          // Smooth velocity damping back toward baseline drift
          p.vx *= 0.96;
          const baseVy = p.layer === 0 ? 0.28 : p.layer === 1 ? 0.52 : 0.78;
          p.vy += (baseVy - p.vy) * 0.03;

          if (p.y > height + p.size) {
            p.y = -p.size;
            p.x = pickWeightedX(width, p.layer);
            p.vx = (Math.random() - 0.5) * 0.25;
          } else if (p.y < -p.size * 1.6) {
            p.y = height + p.size * 0.5;
          }
          if (p.x < -p.size) p.x = width + p.size;
          if (p.x > width + p.size) p.x = -p.size;
        }

        const sprite = sprites.get(p.kind);
        if (!sprite) continue;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        // Subtle 2.5D flutter squash on petals and compacts
        const tiltScaleX =
          p.kind === 'petal'
            ? 0.65 + 0.35 * Math.cos(p.flipPhase)
            : 0.86 + 0.14 * Math.cos(p.flipPhase * 0.7);
        ctx.scale(tiltScaleX, 1);
        ctx.globalAlpha = p.opacity;
        ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }

      // 3. Interactive Glam Pigment Bursts & Pointer Stardust Trail
      const bursts = burstsRef.current;
      for (let i = bursts.length - 1; i >= 0; i -= 1) {
        const b = bursts[i];
        if (animate) {
          b.life += 1;
          b.x += b.vx;
          b.y += b.vy;
          b.vy += 0.085; // graceful gravity arc
          b.vx *= 0.975;
          b.rotation += b.vr;
        }
        if (b.life >= b.maxLife) {
          bursts.splice(i, 1);
          continue;
        }
        const progress = b.life / b.maxLife;
        const alpha = (1 - progress) * 0.92;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rotation);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = b.color;
        if (b.shape === 'star') {
          const r = b.size;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
          ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
          ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
          ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
          ctx.closePath();
          ctx.fill();
        } else if (b.shape === 'petal') {
          ctx.beginPath();
          ctx.ellipse(0, 0, b.size * 0.95, b.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, b.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
    };

    // Static editorial frame if user prefers reduced motion or manually paused
    if (prefersReducedMotion || isPaused) {
      drawFrame(0, false);
      const onResizeStatic = () => {
        buildScene();
        drawFrame(0, false);
      };
      window.addEventListener('resize', onResizeStatic);
      return () => {
        window.removeEventListener('resize', onResizeStatic);
      };
    }

    let rafId = 0;
    let tick = 0;
    let isTabHidden = document.hidden;

    const loop = () => {
      if (!isTabHidden) {
        tick += 1;
        drawFrame(tick, true);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    const handleResize = () => {
      buildScene();
    };
    const handleVisibility = () => {
      isTabHidden = document.hidden;
    };
    const handlePointerMove = (e: PointerEvent) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;

      // Subtle champagne sparkle trail on desktop hover (throttled for 60fps hygiene)
      if (e.pointerType === 'mouse') {
        const now = performance.now();
        if (now - pointerRef.current.lastTrailMs > 65) {
          pointerRef.current.lastTrailMs = now;
          burstsRef.current.push({
            x: e.clientX + (Math.random() - 0.5) * 8,
            y: e.clientY + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 0.5,
            vy: 0.35 + Math.random() * 0.45,
            size: 2.8 + Math.random() * 2.5,
            life: 0,
            maxLife: 24,
            color: Math.random() < 0.5 ? '#E5A999' : '#F4B6CB',
            shape: 'star',
            rotation: Math.random() * Math.PI,
            vr: 0.05,
          });
        }
      }
    };
    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };
    const handlePointerDown = (e: PointerEvent) => {
      // Check if user tapped near a falling cosmetic piece for interactive sparkle delight
      const x = e.clientX;
      const y = e.clientY;
      for (const p of pieces) {
        const dx = p.x - x;
        const dy = p.y - y;
        if (dx * dx + dy * dy <= (p.size * 0.65) ** 2) {
          p.vy = -2.4;
          p.vx += (Math.random() - 0.5) * 3.2;
          spawnBurst(p.x, p.y);
          break;
        }
      }
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPaused, prefersReducedMotion, performanceTier]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
    />
  );
});
