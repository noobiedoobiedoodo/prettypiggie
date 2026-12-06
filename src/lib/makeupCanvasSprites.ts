/**
 * Shared Pretty Piggie luxury 2D canvas cosmetics & brand artwork renderer.
 * Used identically by the Preorder Landing Page background (`FallingMakeupArtCanvas`)
 * and Pretty Piggies: The Game (`PrettyPiggiesGameCanvas`) so branding, colors,
 * and illustrated cosmetics remain 100% unified.
 */

export type SpriteKind =
  | 'lipstick'
  | 'compact'
  | 'eyeshadow'
  | 'brush'
  | 'dropper'
  | 'blender'
  | 'petal'
  | 'sparkle';

export type GameExtraSpriteKind =
  | 'vip-lipstick'
  | 'sparkle-orb'
  | 'smudge-bomb';

export type AnyMakeupSpriteKind = SpriteKind | GameExtraSpriteKind;

export const SPRITE_BASE_PX = 108;

export function drawSpriteToOffscreen(
  kind: AnyMakeupSpriteKind,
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

    case 'vip-lipstick': {
      // Gilded 24K VIP Collector Edition Lipstick with golden aura
      const aura = ctx.createRadialGradient(0, -4, 6, 0, -4, 46);
      aura.addColorStop(0, 'rgba(255, 236, 179, 0.65)');
      aura.addColorStop(0.55, 'rgba(229, 169, 153, 0.25)');
      aura.addColorStop(1, 'rgba(229, 169, 153, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -4, 46, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = 'rgba(217, 155, 56, 0.42)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;

      // 24K brushed gold lower case
      const baseGrad = ctx.createLinearGradient(-13, 8, 13, 38);
      baseGrad.addColorStop(0, '#FFF5D6');
      baseGrad.addColorStop(0.32, '#F2C97D');
      baseGrad.addColorStop(0.68, '#C98F3A');
      baseGrad.addColorStop(1, '#FCE7B2');
      ctx.fillStyle = baseGrad;
      ctx.beginPath();
      ctx.roundRect(-12.5, 6, 25, 34, 4.5);
      ctx.fill();

      // Deep plum jewel band
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#4A1829';
      ctx.beginPath();
      ctx.roundRect(-12.5, 16, 25, 6, 1.5);
      ctx.fill();

      // Shimmering champagne collar
      const ringGrad = ctx.createLinearGradient(-10, -4, 10, 6);
      ringGrad.addColorStop(0, '#FFFDF5');
      ringGrad.addColorStop(0.5, '#E5B968');
      ringGrad.addColorStop(1, '#FFF2CC');
      ctx.fillStyle = ringGrad;
      ctx.beginPath();
      ctx.roundRect(-9.5, -5, 19, 13, 2.5);
      ctx.fill();

      // Crimson-ruby diamond bullet
      const bulletGrad = ctx.createLinearGradient(-8, -36, 9, -4);
      bulletGrad.addColorStop(0, '#FF8FB8');
      bulletGrad.addColorStop(0.4, '#DF2E6E');
      bulletGrad.addColorStop(1, '#630E2F');
      ctx.fillStyle = bulletGrad;
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8, -24);
      ctx.quadraticCurveTo(-7.5, -35.5, 3.8, -37.5);
      ctx.quadraticCurveTo(8.4, -38, 8, -28);
      ctx.lineTo(8, -4);
      ctx.closePath();
      ctx.fill();

      // Specular diamond glint on tip
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.moveTo(4, -36);
      ctx.quadraticCurveTo(5, -31, 10, -30);
      ctx.quadraticCurveTo(5, -29, 4, -24);
      ctx.quadraticCurveTo(3, -29, -2, -30);
      ctx.quadraticCurveTo(3, -31, 4, -36);
      ctx.closePath();
      ctx.fill();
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

    case 'sparkle-orb': {
      // Tap-to-burst 24K Glam Sparkle Orb (triggers 2x Glam Fever + upward shockwave)
      const outerHalo = ctx.createRadialGradient(0, 0, 8, 0, 0, 44);
      outerHalo.addColorStop(0, 'rgba(255, 249, 224, 0.95)');
      outerHalo.addColorStop(0.45, 'rgba(245, 206, 138, 0.62)');
      outerHalo.addColorStop(0.75, 'rgba(223, 100, 143, 0.3)');
      outerHalo.addColorStop(1, 'rgba(223, 100, 143, 0)');
      ctx.fillStyle = outerHalo;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();

      // Crystal rose-gold sphere
      const orbGrad = ctx.createRadialGradient(-8, -8, 3, 0, 0, 26);
      orbGrad.addColorStop(0, '#FFFFFF');
      orbGrad.addColorStop(0.35, '#FFE9B8');
      orbGrad.addColorStop(0.72, '#E5A999');
      orbGrad.addColorStop(1, '#C84673');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.fill();

      // Metallic rim ring
      ctx.strokeStyle = 'rgba(255, 248, 225, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Crisp 4-point 24K star emblem inside
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.quadraticCurveTo(3.2, -3.2, 16, 0);
      ctx.quadraticCurveTo(3.2, 3.2, 0, 16);
      ctx.quadraticCurveTo(-3.2, 3.2, -16, 0);
      ctx.quadraticCurveTo(-3.2, -3.2, 0, -16);
      ctx.closePath();
      ctx.fill();

      // Tiny accent diamond dots
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (const [dx, dy, dr] of [
        [-11, -11, 2.2],
        [12, -9, 1.7],
        [10, 11, 2],
        [-10, 12, 1.5],
      ]) {
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'smudge-bomb': {
      // Risk/reward Cracked Smudge Compact: dodge from bag OR tap to ZAP (+15 + shockwave!)
      const dangerHalo = ctx.createRadialGradient(0, 0, 12, 0, 0, 44);
      dangerHalo.addColorStop(0, 'rgba(225, 29, 72, 0.42)');
      dangerHalo.addColorStop(0.65, 'rgba(74, 24, 41, 0.22)');
      dangerHalo.addColorStop(1, 'rgba(38, 11, 21, 0)');
      ctx.fillStyle = dangerHalo;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();

      // Cracked dark smoky compact shell
      ctx.shadowColor = 'rgba(190, 18, 60, 0.45)';
      ctx.shadowBlur = 12;
      const bodyGrad = ctx.createRadialGradient(-7, -7, 3, 0, 0, 26);
      bodyGrad.addColorStop(0, '#5B2138');
      bodyGrad.addColorStop(0.55, '#2A0B17');
      bodyGrad.addColorStop(1, '#12040A');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.fill();

      // Warning crimson-rose cracked bezel
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Shattered powder zig-zag cracks
      ctx.strokeStyle = 'rgba(255, 228, 230, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-16, -8);
      ctx.lineTo(-4, -2);
      ctx.lineTo(3, -14);
      ctx.moveTo(-4, -2);
      ctx.lineTo(14, 7);
      ctx.moveTo(-2, 4);
      ctx.lineTo(-10, 16);
      ctx.stroke();

      // Crisp X danger mark in center
      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(8, 8);
      ctx.moveTo(8, -8);
      ctx.lineTo(-8, 8);
      ctx.stroke();
      break;
    }
  }

  return canvas;
}

export interface MakeupBagDrawRect {
  x: number;
  y: number;
  width: number;
  height: number;
  rimY: number;
}

/**
 * Draws the open Pretty Piggie Luxury Makeup Bag on the playfield canvas.
 * Styled in deep obsidian plum, metallic rose-gold zipper clasp, quilted diamond seams,
 * and centered Pretty Piggie brand medallion.
 */
export function drawPrettyPiggieMakeupBag(
  ctx: CanvasRenderingContext2D,
  bag: MakeupBagDrawRect,
  options: {
    squish: number; // 0..1 elastic bounce after a catch
    feverActive: boolean;
    fillRatio: number; // 0..1 visual shimmer fullness
    caughtCount?: number;
    smudgeFlash?: number; // 0..1 red/smoke shake flash if bomb hits bag
    logoImage: HTMLImageElement | null;
    tick: number;
  }
): void {
  const {
    squish,
    feverActive,
    fillRatio,
    caughtCount = 0,
    smudgeFlash = 0,
    logoImage,
    tick,
  } = options;
  const cx = bag.x + bag.width / 2;
  const bottomY = bag.y + bag.height;

  const scaleX = 1 + squish * 0.085;
  const scaleY = 1 - squish * 0.07;

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-cx, -bottomY);

  // 1. Soft rose-gold floor shadow beneath bag
  const shadowGrad = ctx.createRadialGradient(
    cx,
    bottomY + 4,
    bag.width * 0.12,
    cx,
    bottomY + 4,
    bag.width * 0.62
  );
  shadowGrad.addColorStop(0, 'rgba(38, 11, 21, 0.34)');
  shadowGrad.addColorStop(1, 'rgba(38, 11, 21, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(cx, bottomY + 4, bag.width * 0.56, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Glowing target halo rising from the open mouth of the bag
  const mouthPulse = 0.55 + 0.35 * Math.sin(tick * 0.09);
  const mouthHalo = ctx.createRadialGradient(
    cx,
    bag.rimY,
    6,
    cx,
    bag.rimY - 10,
    bag.width * 0.65
  );
  mouthHalo.addColorStop(
    0,
    feverActive
      ? `rgba(255, 224, 140, ${0.42 * mouthPulse})`
      : `rgba(244, 182, 203, ${0.44 * mouthPulse})`
  );
  mouthHalo.addColorStop(1, 'rgba(244, 182, 203, 0)');
  ctx.fillStyle = mouthHalo;
  ctx.beginPath();
  ctx.ellipse(cx, bag.rimY - 4, bag.width * 0.62, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Back inner velvet lining of the open bag mouth
  const mouthHalfW = bag.width * 0.45;
  const mouthRx = mouthHalfW;
  const mouthRy = Math.max(10, bag.height * 0.11);

  const innerGrad = ctx.createLinearGradient(
    cx,
    bag.rimY - mouthRy,
    cx,
    bag.rimY + mouthRy * 1.4
  );
  innerGrad.addColorStop(0, '#1B0710');
  innerGrad.addColorStop(0.65, '#4A1829');
  innerGrad.addColorStop(1, '#7C2845');
  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.ellipse(cx, bag.rimY, mouthRx, mouthRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Visual haul: tiny luxury cosmetics peeking up out of the open bag as your count grows!
  const visibleHaul = Math.min(5, Math.floor(caughtCount / 3));
  if (visibleHaul > 0) {
    const offsets = [-0.52, 0.48, -0.18, 0.2, 0];
    for (let h = 0; h < visibleHaul; h += 1) {
      const px = cx + offsets[h] * mouthHalfW;
      const py = bag.rimY - 3 - (h % 2) * 3;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(offsets[h] * 0.45);
      if (h % 2 === 0) {
        // Mini lipstick tip peeking out
        ctx.fillStyle = '#E5A999';
        ctx.fillRect(-4, -2, 8, 10);
        ctx.fillStyle = '#DF4B82';
        ctx.beginPath();
        ctx.roundRect(-3.2, -12, 6.4, 11, [3, 3, 0, 0]);
        ctx.fill();
      } else {
        // Mini rose-gold brush/compact peeking out
        ctx.fillStyle = '#F4B6CB';
        ctx.beginPath();
        ctx.ellipse(0, -8, 6, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E5A999';
        ctx.fillRect(-2.5, -2, 5, 10);
      }
      ctx.restore();
    }
  }

  // Smudge flash overlay if a smudge bomb accidentally landed in the bag
  if (smudgeFlash > 0.02) {
    ctx.save();
    ctx.globalAlpha = smudgeFlash * 0.65;
    ctx.fillStyle = '#BE123C';
    ctx.beginPath();
    ctx.ellipse(cx, bag.rimY, mouthRx * 1.15, mouthRy * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle internal shimmer glow that intensifies as you fill the bag
  if (fillRatio > 0.05) {
    const fillGlow = ctx.createRadialGradient(
      cx,
      bag.rimY + 2,
      2,
      cx,
      bag.rimY,
      mouthRx * 0.85
    );
    fillGlow.addColorStop(
      0,
      `rgba(245, 221, 196, ${Math.min(0.65, 0.2 + fillRatio * 0.45)})`
    );
    fillGlow.addColorStop(1, 'rgba(223, 100, 143, 0)');
    ctx.fillStyle = fillGlow;
    ctx.beginPath();
    ctx.ellipse(cx, bag.rimY + 1, mouthRx * 0.88, mouthRy * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Sculpted luxury plush makeup pouch body (trapezoid with rounded cushion corners)
  const topLeftX = cx - mouthHalfW;
  const topRightX = cx + mouthHalfW;
  const bodyTopY = bag.rimY + 1;
  const bodyBottomY = bottomY - 2;
  const bodyRadius = Math.min(24, bag.width * 0.16);

  const bodyGrad = ctx.createLinearGradient(bag.x, bodyTopY, bag.x + bag.width, bodyBottomY);
  bodyGrad.addColorStop(0, '#5E1E36');
  bodyGrad.addColorStop(0.32, '#3B1121');
  bodyGrad.addColorStop(0.7, '#260B15');
  bodyGrad.addColorStop(1, '#4A1829');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topLeftX, bodyTopY);
  ctx.quadraticCurveTo(cx, bodyTopY + mouthRy * 1.1, topRightX, bodyTopY);
  ctx.lineTo(bag.x + bag.width, bodyBottomY - bodyRadius);
  ctx.quadraticCurveTo(
    bag.x + bag.width,
    bodyBottomY,
    bag.x + bag.width - bodyRadius,
    bodyBottomY
  );
  ctx.lineTo(bag.x + bodyRadius, bodyBottomY);
  ctx.quadraticCurveTo(bag.x, bodyBottomY, bag.x, bodyBottomY - bodyRadius);
  ctx.closePath();
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clip quilted rose-gold diamond stitching inside the pouch body
  ctx.clip();
  ctx.strokeStyle = 'rgba(245, 221, 196, 0.13)';
  ctx.lineWidth = 1;
  const step = Math.max(16, Math.round(bag.width / 6));
  for (let offset = -bag.height; offset < bag.width + bag.height; offset += step) {
    ctx.beginPath();
    ctx.moveTo(bag.x + offset, bodyTopY - 4);
    ctx.lineTo(bag.x + offset + bag.height, bodyBottomY + 4);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bag.x + offset, bodyBottomY + 4);
    ctx.lineTo(bag.x + offset + bag.height, bodyTopY - 4);
    ctx.stroke();
  }

  // Soft blush satin highlight across front left curve
  const sheenGrad = ctx.createLinearGradient(bag.x, bodyTopY, bag.x + bag.width * 0.55, bodyBottomY);
  sheenGrad.addColorStop(0, 'rgba(249, 213, 225, 0.22)');
  sheenGrad.addColorStop(0.5, 'rgba(249, 213, 225, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(bag.x, bodyTopY, bag.width, bag.height);
  ctx.restore();

  // 5. Outer rose-gold piped trim & front metallic rim lip
  const rimGrad = ctx.createLinearGradient(topLeftX, bag.rimY, topRightX, bag.rimY);
  rimGrad.addColorStop(0, '#C47D6B');
  rimGrad.addColorStop(0.28, '#FFF0E6');
  rimGrad.addColorStop(0.55, feverActive ? '#FFE08A' : '#E5A999');
  rimGrad.addColorStop(0.82, '#FFF5EE');
  rimGrad.addColorStop(1, '#A96654');

  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(cx, bag.rimY, mouthRx, mouthRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Little rose-gold zipper pull tab dangling off the right lip
  ctx.fillStyle = '#F5DDC4';
  ctx.strokeStyle = '#A96654';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(topRightX - 3, bag.rimY + 2, 8, 16, 4);
  ctx.fill();
  ctx.stroke();

  // 6. Centered Pretty Piggie Crest Medallion on front of bag
  const badgeRadius = Math.min(bag.width * 0.21, bag.height * 0.27, 26);
  const badgeY = bodyTopY + (bodyBottomY - bodyTopY) * 0.52;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#FFF8FA';
  ctx.beginPath();
  ctx.arc(cx, badgeY, badgeRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    ctx.beginPath();
    ctx.arc(cx, badgeY, badgeRadius - 2, 0, Math.PI * 2);
    ctx.clip();
    const imgSize = (badgeRadius - 2) * 1.92;
    ctx.drawImage(logoImage, cx - imgSize / 2, badgeY - imgSize / 2, imgSize, imgSize);
  } else {
    ctx.fillStyle = '#C84673';
    ctx.font = `700 ${Math.round(badgeRadius * 0.72)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PP', cx, badgeY + 1);
  }
  ctx.restore();

  // Crisp micro-label under medallion when bag is tall enough
  if (bag.height >= 92) {
    ctx.fillStyle = '#F8E3D8';
    ctx.font = `800 ${Math.max(8, Math.min(10, Math.round(bag.width * 0.085)))}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PRETTY PIGGIE', cx, bodyBottomY - 12);
  }

  ctx.restore();
}
