'use client';

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { PerformanceTier } from '@/types/boutique';

export interface FallingMakeupCanvasHandle {
  triggerGlamBurst: (clientX: number, clientY: number, accentHex?: string) => void;
  pushScrollImpulse: (deltaY: number) => void;
}

interface FallingMakeupArtCanvasProps {
  isPaused: boolean;
  prefersReducedMotion: boolean;
  performanceTier: PerformanceTier;
}

type SpriteKind =
  | 'lipstick'
  | 'compact'
  | 'eyeshadow'
  | 'brush'
  | 'dropper'
  | 'blender'
  | 'petal'
  | 'sparkle';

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

const SPRITE_BASE_PX = 108;

function drawSpriteToOffscreen(
  kind: SpriteKind,
  dpr: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const px = Math.round(SPRITE_BASE_PX * dpr);
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(dpr, dpr);
  ctx.translate(SPRITE_BASE_PX / 2, SPRITE_BASE_PX / 2);

  switch (kind) {
    case 'lipstick': {
      // Soft ambient glow
      ctx.shadowColor = 'rgba(200, 70, 115, 0.22)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;

      // Champagne rose-gold lower case
      const baseGrad = ctx.createLinearGradient(-13, 8, 13, 38);
      baseGrad.addColorStop(0, '#F8E3D8');
      baseGrad.addColorStop(0.35, '#E5A999');
      baseGrad.addColorStop(0.7, '#C47D6B');
      baseGrad.addColorStop(1, '#F5DDC4');
      ctx.fillStyle = baseGrad;
      ctx.beginPath();
      ctx.roundRect(-12, 6, 24, 34, 4);
      ctx.fill();

      // Metallic collar ring
      ctx.shadowBlur = 0;
      const ringGrad = ctx.createLinearGradient(-10, -4, 10, 6);
      ringGrad.addColorStop(0, '#FFF5EE');
      ringGrad.addColorStop(0.5, '#D38B78');
      ringGrad.addColorStop(1, '#F8E3D8');
      ctx.fillStyle = ringGrad;
      ctx.beginPath();
      ctx.roundRect(-9.5, -5, 19, 13, 2.5);
      ctx.fill();

      // Velvet berry-rose slanted bullet
      const bulletGrad = ctx.createLinearGradient(-8, -36, 9, -4);
      bulletGrad.addColorStop(0, '#F0759F');
      bulletGrad.addColorStop(0.42, '#C84673');
      bulletGrad.addColorStop(1, '#6E1838');
      ctx.fillStyle = bulletGrad;
      ctx.beginPath();
      ctx.moveTo(-7.8, -4);
      ctx.lineTo(-7.8, -24);
      ctx.quadraticCurveTo(-7.5, -35, 3.5, -37);
      ctx.quadraticCurveTo(8.2, -37.5, 7.8, -28);
      ctx.lineTo(7.8, -4);
      ctx.closePath();
      ctx.fill();

      // Glossy slanted cut face + specular highlight
      ctx.fillStyle = 'rgba(255, 224, 236, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0.6, -29.5, 6.2, 3.2, -0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4.2, -21);
      ctx.lineTo(-4.2, -9);
      ctx.stroke();
      break;
    }

    case 'compact': {
      ctx.shadowColor = 'rgba(169, 102, 84, 0.22)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;

      // Tilted mirror lid (top ellipse)
      const lidRim = ctx.createLinearGradient(-22, -38, 22, -8);
      lidRim.addColorStop(0, '#F8E3D8');
      lidRim.addColorStop(0.5, '#D38B78');
      lidRim.addColorStop(1, '#8C4C3D');
      ctx.fillStyle = lidRim;
      ctx.beginPath();
      ctx.ellipse(0, -19, 23, 15, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Mirror inner glass
      ctx.shadowBlur = 0;
      const mirrorGrad = ctx.createLinearGradient(-16, -28, 16, -8);
      mirrorGrad.addColorStop(0, '#FFF9FB');
      mirrorGrad.addColorStop(0.5, '#FCE4EC');
      mirrorGrad.addColorStop(1, '#E9B9C8');
      ctx.fillStyle = mirrorGrad;
      ctx.beginPath();
      ctx.ellipse(0, -19, 18.5, 11.5, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Diagonal mirror gleam
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-10, -24);
      ctx.lineTo(3, -13);
      ctx.stroke();

      // Lower compact bezel
      const baseRim = ctx.createLinearGradient(-25, -2, 25, 34);
      baseRim.addColorStop(0, '#4A1829');
      baseRim.addColorStop(0.5, '#E5A999');
      baseRim.addColorStop(1, '#F8E3D8');
      ctx.fillStyle = baseRim;
      ctx.beginPath();
      ctx.ellipse(0, 14, 25, 19, 0.04, 0, Math.PI * 2);
      ctx.fill();

      // Shimmering champagne highlighter powder pan
      const panGrad = ctx.createRadialGradient(-4, 11, 2, 0, 14, 20);
      panGrad.addColorStop(0, '#FFF7EF');
      panGrad.addColorStop(0.55, '#F5D5C6');
      panGrad.addColorStop(1, '#D39784');
      ctx.fillStyle = panGrad;
      ctx.beginPath();
      ctx.ellipse(0, 14, 19.5, 14.5, 0.04, 0, Math.PI * 2);
      ctx.fill();

      // Specular shimmer motes inside pan
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const [sx, sy, sr] of [
        [-6, 10, 1.4],
        [5, 14, 1.1],
        [-2, 18, 0.9],
        [9, 11, 1.2],
      ]) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'eyeshadow': {
      ctx.shadowColor = 'rgba(200, 70, 115, 0.24)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;

      // Outer rose-gold metallic bezel
      const bezel = ctx.createLinearGradient(-24, -24, 24, 24);
      bezel.addColorStop(0, '#FFF0E6');
      bezel.addColorStop(0.45, '#E5A999');
      bezel.addColorStop(1, '#9E5B4B');
      ctx.fillStyle = bezel;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fill();

      // Inner blossom-rose shimmer pigment
      ctx.shadowBlur = 0;
      const pigment = ctx.createRadialGradient(-5, -5, 2, 0, 0, 19);
      pigment.addColorStop(0, '#FFE3ED');
      pigment.addColorStop(0.45, '#EC8EAE');
      pigment.addColorStop(0.82, '#C84673');
      pigment.addColorStop(1, '#8E284D');
      ctx.fillStyle = pigment;
      ctx.beginPath();
      ctx.arc(0, 0, 18.2, 0, Math.PI * 2);
      ctx.fill();

      // Embossed swirl texture arc
      ctx.strokeStyle = 'rgba(255, 242, 246, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 12, -0.9, 1.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 7, 1.8, 4.4);
      ctx.stroke();
      break;
    }

    case 'brush': {
      ctx.rotate(-0.55);
      ctx.shadowColor = 'rgba(74, 24, 41, 0.18)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;

      // Lacquered deep plum handle
      const handleGrad = ctx.createLinearGradient(-4, 6, 4, 40);
      handleGrad.addColorStop(0, '#5B2034');
      handleGrad.addColorStop(0.5, '#260B15');
      handleGrad.addColorStop(1, '#4A1829');
      ctx.fillStyle = handleGrad;
      ctx.beginPath();
      ctx.moveTo(-4, 6);
      ctx.lineTo(4, 6);
      ctx.lineTo(2.4, 40);
      ctx.quadraticCurveTo(0, 43, -2.4, 40);
      ctx.closePath();
      ctx.fill();

      // Brushed rose-gold ferrule
      ctx.shadowBlur = 0;
      const ferruleGrad = ctx.createLinearGradient(-5.5, -10, 5.5, 6);
      ferruleGrad.addColorStop(0, '#FFF3EA');
      ferruleGrad.addColorStop(0.45, '#E5A999');
      ferruleGrad.addColorStop(1, '#A96654');
      ctx.fillStyle = ferruleGrad;
      ctx.beginPath();
      ctx.roundRect(-5.2, -10, 10.4, 17, 2);
      ctx.fill();

      // Soft fanned blush-tipped artistry bristles
      const bristleGrad = ctx.createLinearGradient(0, -10, 0, -38);
      bristleGrad.addColorStop(0, '#4A1829');
      bristleGrad.addColorStop(0.45, '#C86D89');
      bristleGrad.addColorStop(0.82, '#F7C6D4');
      bristleGrad.addColorStop(1, '#FFF6F9');
      ctx.fillStyle = bristleGrad;
      ctx.beginPath();
      ctx.moveTo(-5, -10);
      ctx.quadraticCurveTo(-18, -24, -14, -34);
      ctx.quadraticCurveTo(0, -42, 14, -34);
      ctx.quadraticCurveTo(18, -24, 5, -10);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'dropper': {
      ctx.shadowColor = 'rgba(211, 139, 120, 0.24)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;

      // Frosted blush glass bottle body
      const glassGrad = ctx.createLinearGradient(-15, -4, 15, 34);
      glassGrad.addColorStop(0, '#FFF5F8');
      glassGrad.addColorStop(0.45, '#F9D5E1');
      glassGrad.addColorStop(0.85, '#E5A999');
      glassGrad.addColorStop(1, '#FCEBF0');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.roundRect(-14, -2, 28, 35, 8);
      ctx.fill();

      // Golden elixir glow inside bottle
      ctx.shadowBlur = 0;
      const oilGrad = ctx.createLinearGradient(-10, 6, 10, 30);
      oilGrad.addColorStop(0, 'rgba(245, 221, 196, 0.78)');
      oilGrad.addColorStop(1, 'rgba(211, 139, 120, 0.85)');
      ctx.fillStyle = oilGrad;
      ctx.beginPath();
      ctx.roundRect(-10.5, 6, 21, 23, 5);
      ctx.fill();

      // Metallic rose-gold collar
      ctx.fillStyle = '#D38B78';
      ctx.beginPath();
      ctx.roundRect(-8, -11, 16, 10, 2.5);
      ctx.fill();

      // Champagne pipette bulb
      const bulbGrad = ctx.createRadialGradient(-2, -23, 1, 0, -21, 9);
      bulbGrad.addColorStop(0, '#FFF8F0');
      bulbGrad.addColorStop(0.6, '#E5A999');
      bulbGrad.addColorStop(1, '#A96654');
      ctx.fillStyle = bulbGrad;
      ctx.beginPath();
      ctx.roundRect(-5.5, -28, 11, 18, 5.5);
      ctx.fill();

      // Bottle gloss streak
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9.5, 4);
      ctx.lineTo(-9.5, 26);
      ctx.stroke();
      break;
    }

    case 'blender': {
      ctx.shadowColor = 'rgba(223, 100, 143, 0.25)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;

      const spongeGrad = ctx.createRadialGradient(-6, -8, 3, 2, 4, 28);
      spongeGrad.addColorStop(0, '#FFF2F6');
      spongeGrad.addColorStop(0.45, '#F4B6CB');
      spongeGrad.addColorStop(0.85, '#DF648F');
      spongeGrad.addColorStop(1, '#B33B66');
      ctx.fillStyle = spongeGrad;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.bezierCurveTo(14, -12, 22, 4, 18, 18);
      ctx.bezierCurveTo(14, 28, -14, 28, -18, 18);
      ctx.bezierCurveTo(-22, 4, -14, -12, 0, -28);
      ctx.closePath();
      ctx.fill();

      // Soft velvet sheen crescent
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-6, -4, 4.5, 9.5, 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'petal': {
      const petalGrad = ctx.createRadialGradient(-4, -6, 2, 0, 2, 22);
      petalGrad.addColorStop(0, 'rgba(255, 245, 249, 0.96)');
      petalGrad.addColorStop(0.55, 'rgba(249, 198, 216, 0.9)');
      petalGrad.addColorStop(1, 'rgba(223, 100, 143, 0.72)');
      ctx.fillStyle = petalGrad;
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.bezierCurveTo(16, -15, 21, 5, 6, 17);
      ctx.quadraticCurveTo(0, 21, -4, 16);
      ctx.bezierCurveTo(-19, 6, -14, -15, 0, -19);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.quadraticCurveTo(2, 0, 0, 13);
      ctx.stroke();
      break;
    }

    case 'sparkle': {
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 20);
      glow.addColorStop(0, 'rgba(255, 252, 245, 0.98)');
      glow.addColorStop(0.35, 'rgba(245, 221, 196, 0.65)');
      glow.addColorStop(1, 'rgba(229, 169, 153, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFF9F2';
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.quadraticCurveTo(2, -2, 16, 0);
      ctx.quadraticCurveTo(2, 2, 0, 16);
      ctx.quadraticCurveTo(-2, 2, -16, 0);
      ctx.quadraticCurveTo(-2, -2, 0, -16);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  return canvas;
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
