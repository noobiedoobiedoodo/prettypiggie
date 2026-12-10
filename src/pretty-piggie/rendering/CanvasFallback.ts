import {
  CharacterParameters,
  PIGGIE_EYE_COLORS,
  PIGGIE_HAIR_COLORS,
  PIGGIE_SKIN_TONES,
} from '../character/CharacterParameters';
import { computeProceduralRigMetrics } from '../character/CharacterRig';
import {
  PiggieStyleExtras,
  createDefaultStyleExtras,
} from '../character/StyleExtras';
import { getMakeupPreset } from '../makeup/MakeupPresets';

export type PiggieRenderLayerMode = 'full' | 'backdrop-only' | 'character-only';

export interface PiggieAnimationState {
  timeSec: number;
  /** 0 = eyes fully open, 1 = eyes smoothly closed for natural blink */
  blinkAmount: number;
  /** 0..1 decaying magic glitter flash during selfie transformation reveal */
  revealFlash: number;
}

const STATIC_ANIM_STATE: PiggieAnimationState = {
  timeSec: 0,
  blinkAmount: 0,
  revealFlash: 0,
};

// ============================================================================
// COLOR & GEOMETRY ARTISTRY HELPERS
// ============================================================================

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [220, 180, 185];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(hexA: string, hexB: string, t: number, alpha = 1): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const b = Math.round(b1 + (b2 - b1) * k);
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  rotation = 0
) {
  if (r <= 0.4) return;
  ctx.save();
  ctx.translate(x, y);
  if (rotation) ctx.rotate(rotation);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  rot = 0
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.72);
  ctx.bezierCurveTo(-r * 1.15, r * 0.05, -r * 0.95, -r * 0.88, 0, -r * 0.32);
  ctx.bezierCurveTo(r * 0.95, -r * 0.88, r * 1.15, r * 0.05, 0, r * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDiamondGem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  tintHex = '#FCE8F6'
) {
  ctx.save();
  ctx.translate(cx, cy);
  // Subtle halo
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.1);
  halo.addColorStop(0, 'rgba(255,255,255,0.85)');
  halo.addColorStop(0.5, rgba(tintHex, 0.35));
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Faceted octagonal gem
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.45, tintHex);
  grad.addColorStop(0.85, '#B7D4FF');
  grad.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = Math.max(0.8, r * 0.22);
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Specular center pinpoint
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-r * 0.25, -r * 0.25, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// LAYER 0: 6 ANIMATED LUXURY STUDIO BACKDROPS
// ============================================================================

function drawStudioBackdrop(
  ctx: CanvasRenderingContext2D,
  size: number,
  cx: number,
  cy: number,
  r: number,
  backdropId: PiggieStyleExtras['backdropId'],
  topFallback: string,
  bottomFallback: string,
  t: number
) {
  const bg = ctx.createLinearGradient(0, 0, size * 0.35, size);

  if (backdropId === 'diamond-runway') {
    bg.addColorStop(0, '#260A18');
    bg.addColorStop(0.45, '#591635');
    bg.addColorStop(1, '#A6335A');
  } else if (backdropId === 'y2k-heart-halo') {
    bg.addColorStop(0, '#FFE7F4');
    bg.addColorStop(0.45, '#F9C4E4');
    bg.addColorStop(0.8, '#DCC5FF');
    bg.addColorStop(1, '#F5B5D8');
  } else if (backdropId === 'golden-palace') {
    bg.addColorStop(0, '#FFF8EE');
    bg.addColorStop(0.48, '#F8DEC4');
    bg.addColorStop(1, '#DDA28E');
  } else if (backdropId === 'velvet-neon') {
    bg.addColorStop(0, '#1D0928');
    bg.addColorStop(0.5, '#621B63');
    bg.addColorStop(1, '#D13B82');
  } else if (backdropId === 'rose-cloud-dream') {
    bg.addColorStop(0, '#FFF7FA');
    bg.addColorStop(0.55, '#FCDCE8');
    bg.addColorStop(1, '#F3B4CA');
  } else {
    // parisian-spotlight
    bg.addColorStop(0, topFallback || '#FFF3F7');
    bg.addColorStop(0.55, '#F9D3E2');
    bg.addColorStop(1, bottomFallback || '#E79CB8');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const isDarkStage =
    backdropId === 'diamond-runway' || backdropId === 'velvet-neon';

  // Dramatic studio center spotlight behind character
  const spot = ctx.createRadialGradient(cx, cy - r * 0.15, r * 0.2, cx, cy, size * 0.62);
  if (isDarkStage) {
    spot.addColorStop(0, 'rgba(255, 195, 226, 0.52)');
    spot.addColorStop(0.45, 'rgba(223, 100, 143, 0.22)');
    spot.addColorStop(1, 'rgba(38, 10, 24, 0)');
  } else {
    spot.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
    spot.addColorStop(0.55, 'rgba(255, 245, 250, 0.25)');
    spot.addColorStop(1, 'rgba(255, 245, 250, 0)');
  }
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, size, size);

  // Scene-specific luxury architectural / atmospheric motifs
  if (backdropId === 'diamond-runway' || backdropId === 'velvet-neon') {
    // Twin angled studio runway light beams
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * size * 0.42, -size * 0.05);
      ctx.rotate(side * (0.48 + Math.sin(t * 0.7 + side) * 0.03));
      const beam = ctx.createLinearGradient(0, 0, 0, size * 1.1);
      beam.addColorStop(
        0,
        backdropId === 'velvet-neon'
          ? 'rgba(255, 145, 232, 0.26)'
          : 'rgba(255, 230, 208, 0.28)'
      );
      beam.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-size * 0.05, 0);
      ctx.lineTo(size * 0.05, 0);
      ctx.lineTo(size * 0.24, size * 1.05);
      ctx.lineTo(-size * 0.24, size * 1.05);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (backdropId === 'golden-palace') {
    // Rotating soft champagne sunburst rays
    ctx.save();
    ctx.translate(cx, cy - r * 0.15);
    ctx.rotate(t * 0.05);
    for (let i = 0; i < 12; i += 1) {
      ctx.rotate((Math.PI * 2) / 12);
      const ray = ctx.createLinearGradient(0, 0, 0, size * 0.72);
      ray.addColorStop(0, 'rgba(255, 246, 224, 0.34)');
      ray.addColorStop(1, 'rgba(255, 246, 224, 0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-size * 0.055, size * 0.72);
      ctx.lineTo(size * 0.055, size * 0.72);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (backdropId === 'rose-cloud-dream') {
    // Soft painted cotton-candy clouds framing lower corners
    const clouds = [
      [0.14, 0.84, 0.22],
      [0.32, 0.92, 0.19],
      [0.86, 0.82, 0.24],
      [0.68, 0.93, 0.18],
      [0.12, 0.18, 0.14],
      [0.88, 0.16, 0.15],
    ];
    for (const [fx, fy, fr] of clouds) {
      const drift = Math.sin(t * 0.6 + fx * 6) * size * 0.008;
      const cg = ctx.createRadialGradient(
        size * fx + drift,
        size * fy,
        0,
        size * fx + drift,
        size * fy,
        size * fr
      );
      cg.addColorStop(0, 'rgba(255,255,255,0.82)');
      cg.addColorStop(0.6, 'rgba(255,240,247,0.45)');
      cg.addColorStop(1, 'rgba(255,240,247,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(size * fx + drift, size * fy, size * fr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (backdropId === 'y2k-heart-halo') {
    // Luminous holographic ring + floating glass hearts
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = size * 0.009;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.08, r * 1.72, 0, Math.PI * 2);
    ctx.stroke();

    const hearts = [
      [0.15, 0.22, 0.036, -0.25],
      [0.85, 0.24, 0.04, 0.22],
      [0.14, 0.68, 0.03, 0.18],
      [0.86, 0.7, 0.034, -0.2],
    ];
    for (const [fx, fy, fr, rot] of hearts) {
      const bob = Math.sin(t * 1.4 + fx * 10) * size * 0.01;
      drawMiniHeart(
        ctx,
        size * fx,
        size * fy + bob,
        size * fr,
        'rgba(255, 255, 255, 0.62)',
        rot
      );
      drawMiniHeart(
        ctx,
        size * fx,
        size * fy + bob,
        size * fr * 0.72,
        'rgba(236, 118, 165, 0.42)',
        rot
      );
    }
  }

  // Dreamy soft bokeh circles across all backdrops
  const bokehs = [
    [0.14, 0.16, 0.065, 0.28],
    [0.84, 0.14, 0.075, 0.24],
    [0.2, 0.78, 0.055, 0.22],
    [0.83, 0.76, 0.068, 0.26],
    [0.08, 0.46, 0.045, 0.2],
    [0.92, 0.48, 0.052, 0.22],
  ];
  for (let i = 0; i < bokehs.length; i += 1) {
    const [bx, by, br, op] = bokehs[i];
    const dy = Math.sin(t * 0.9 + i * 1.3) * size * 0.008;
    const bGrad = ctx.createRadialGradient(
      size * bx,
      size * by + dy,
      0,
      size * bx,
      size * by + dy,
      size * br
    );
    bGrad.addColorStop(0, `rgba(255,255,255,${op * 1.4})`);
    bGrad.addColorStop(0.65, `rgba(255,228,240,${op * 0.55})`);
    bGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(size * bx, size * by + dy, size * br, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twinkling 4-point diamond stars
  const stars = [
    [0.14, 0.2, 0.026, 0.0],
    [0.86, 0.19, 0.03, 1.4],
    [0.88, 0.62, 0.02, 2.2],
    [0.12, 0.64, 0.022, 3.1],
    [0.24, 0.11, 0.015, 0.8],
    [0.76, 0.12, 0.017, 2.7],
  ];
  for (const [sx, sy, sr, phase] of stars) {
    const pulse = 0.72 + Math.sin(t * 2.6 + phase) * 0.28;
    drawFourPointStar(
      ctx,
      size * sx,
      size * sy,
      size * sr * pulse,
      isDarkStage ? 'rgba(255,244,230,0.92)' : 'rgba(255,255,255,0.92)'
    );
  }
}

// ============================================================================
// LAYER 1: SCULPTED MULTI-STRAND BACK HAIR (10 HAIRSTYLES + 6 OMBRÉ HIGHLIGHTS)
// ============================================================================

function buildHairFillGradient(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  botY: number,
  baseHex: string,
  highlightHex: string,
  highlightMode: PiggieStyleExtras['hairHighlightId']
): CanvasGradient {
  const darkHex = mixHex(baseHex, '#18080F', 0.36);
  const grad = ctx.createLinearGradient(cx, topY, cx, botY);
  grad.addColorStop(0, highlightHex);
  grad.addColorStop(0.28, baseHex);
  grad.addColorStop(0.68, darkHex);

  if (highlightMode === 'rose-tips') {
    grad.addColorStop(0.84, '#E76DA0');
    grad.addColorStop(1, '#F8B2D0');
  } else if (highlightMode === 'caramel-balayage') {
    grad.addColorStop(0.76, '#C88D58');
    grad.addColorStop(1, '#E8BE8E');
  } else if (highlightMode === 'lavender-prism') {
    grad.addColorStop(0.82, '#B58BF4');
    grad.addColorStop(1, '#E4D2FF');
  } else {
    grad.addColorStop(1, mixHex(baseHex, '#240B16', 0.48));
  }
  return grad;
}

function drawBackHair(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  headScaleX: number,
  hairstyleId: CharacterParameters['hairstyleId'],
  extendedStyle: PiggieStyleExtras['extendedHairstyleId'],
  baseHex: string,
  highlightHex: string,
  highlightMode: PiggieStyleExtras['hairHighlightId']
) {
  const effectiveStyle = extendedStyle !== 'none' ? extendedStyle : hairstyleId;
  const hairGrad = buildHairFillGradient(
    ctx,
    cx,
    cy - r * 1.45,
    cy + r * 1.8,
    baseHex,
    highlightHex,
    highlightMode
  );
  const deepShadow = mixHex(baseHex, '#14060C', 0.48);

  ctx.save();
  ctx.fillStyle = hairGrad;

  if (effectiveStyle === 'curtain-blowout' || effectiveStyle === 'soft-waves') {
    const extraVol = effectiveStyle === 'curtain-blowout' ? 1.12 : 1.0;
    // Lush layered S-wave mass framing shoulders
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.24);
    ctx.bezierCurveTo(
      cx + r * 1.38 * headScaleX * extraVol,
      cy - r * 1.2,
      cx + r * 1.52 * headScaleX * extraVol,
      cy + r * 0.22,
      cx + r * 1.28 * headScaleX * extraVol,
      cy + r * 1.42
    );
    ctx.quadraticCurveTo(
      cx + r * 0.72 * headScaleX,
      cy + r * 1.78,
      cx,
      cy + r * 1.56
    );
    ctx.quadraticCurveTo(
      cx - r * 0.72 * headScaleX,
      cy + r * 1.78,
      cx - r * 1.28 * headScaleX * extraVol,
      cy + r * 1.42
    );
    ctx.bezierCurveTo(
      cx - r * 1.52 * headScaleX * extraVol,
      cy + r * 0.22,
      cx - r * 1.38 * headScaleX * extraVol,
      cy - r * 1.2,
      cx,
      cy - r * 1.24
    );
    ctx.closePath();
    ctx.fill();

    // Sculpted S-wave ribbon highlights down left & right locks
    for (const side of [-1, 1]) {
      ctx.strokeStyle =
        highlightMode === 'caramel-balayage'
          ? 'rgba(232, 190, 142, 0.58)'
          : highlightMode === 'rose-tips'
          ? 'rgba(248, 178, 208, 0.52)'
          : rgba(highlightHex, 0.42);
      ctx.lineWidth = r * 0.13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + side * r * 0.92 * headScaleX, cy - r * 0.35);
      ctx.bezierCurveTo(
        cx + side * r * 1.26 * headScaleX * extraVol,
        cy + r * 0.18,
        cx + side * r * 0.88 * headScaleX,
        cy + r * 0.72,
        cx + side * r * 1.12 * headScaleX * extraVol,
        cy + r * 1.32
      );
      ctx.stroke();

      // Inner shadow groove for depth
      ctx.strokeStyle = rgba(deepShadow, 0.55);
      ctx.lineWidth = r * 0.06;
      ctx.beginPath();
      ctx.moveTo(cx + side * r * 0.76 * headScaleX, cy + r * 0.15);
      ctx.quadraticCurveTo(
        cx + side * r * 0.96 * headScaleX,
        cy + r * 0.75,
        cx + side * r * 0.82 * headScaleX,
        cy + r * 1.45
      );
      ctx.stroke();
    }
  } else if (effectiveStyle === 'bubble-braids') {
    // Sleek crown + twin Y2K glossy bubble-braid tails with rose-gold elastic cuffs!
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.16, r * 1.12 * headScaleX, r * 1.02, 0, 0, Math.PI * 2);
    ctx.fill();

    const puffs = [
      { dy: 0.38, rx: 0.29, ry: 0.26 },
      { dy: 0.82, rx: 0.26, ry: 0.24 },
      { dy: 1.22, rx: 0.22, ry: 0.21 },
      { dy: 1.56, rx: 0.16, ry: 0.18 },
    ];
    for (const side of [-1, 1]) {
      for (let i = 0; i < puffs.length; i += 1) {
        const p = puffs[i];
        const px = cx + side * (r * 0.98 * headScaleX + i * r * 0.05);
        const py = cy + r * p.dy;
        ctx.fillStyle = hairGrad;
        ctx.beginPath();
        ctx.ellipse(px, py, r * p.rx, r * p.ry, side * -0.1, 0, Math.PI * 2);
        ctx.fill();

        // Specular puff highlight
        ctx.fillStyle = rgba(highlightHex, 0.4);
        ctx.beginPath();
        ctx.ellipse(
          px - side * r * 0.05,
          py - r * 0.06,
          r * p.rx * 0.45,
          r * p.ry * 0.32,
          -0.25,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // Rose-gold ribbon tie between bubbles
        if (i < puffs.length - 1) {
          ctx.fillStyle = '#E5A999';
          ctx.beginPath();
          ctx.roundRect(
            px - r * 0.14,
            py + r * p.ry * 0.78,
            r * 0.28,
            r * 0.085,
            r * 0.04
          );
          ctx.fill();
        }
      }
    }
  } else if (effectiveStyle === 'half-up-bow') {
    // Flowing silky lower waves + cute lifted crown volume
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.34, r * 1.32 * headScaleX, r * 1.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.94, r * 0.62, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Sculpted silk hair bow right at the half-up crown!
    const bowGrad = ctx.createLinearGradient(cx - r * 0.5, cy - r * 1.15, cx + r * 0.5, cy - r * 0.85);
    bowGrad.addColorStop(0, '#FFD4E5');
    bowGrad.addColorStop(0.5, '#EC76A5');
    bowGrad.addColorStop(1, '#B33B66');
    ctx.fillStyle = bowGrad;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.32, cy - r * 1.05, r * 0.32, r * 0.18, -0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.32, cy - r * 1.05, r * 0.32, r * 0.18, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF0F5';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 1.05, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (effectiveStyle === 'goddess-braids') {
    // Sleek sculpted crown + cascading luxury micro-braids with 24K gold hair cuffs!
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.15, r * 1.16 * headScaleX, r * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();
    const offsets = [-1.14, -0.94, -0.74, 0.74, 0.94, 1.14];
    for (let idx = 0; idx < offsets.length; idx += 1) {
      const ox = offsets[idx];
      const bx = cx + ox * r * headScaleX;
      ctx.fillStyle = hairGrad;
      for (let seg = 0; seg < 9; seg += 1) {
        const sy = cy - r * 0.15 + seg * r * 0.21;
        const sway = Math.sin(seg * 0.5 + idx) * r * 0.04;
        ctx.beginPath();
        ctx.ellipse(bx + sway, sy, r * 0.11, r * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rgba(deepShadow, 0.5);
        ctx.lineWidth = Math.max(1.2, r * 0.015);
        ctx.stroke();

        // Decorative 24K gold braid cuffs
        if ((seg === 3 && idx % 2 === 0) || (seg === 6 && idx % 2 === 1)) {
          ctx.fillStyle = '#F3C784';
          ctx.beginPath();
          ctx.roundRect(bx + sway - r * 0.11, sy - r * 0.045, r * 0.22, r * 0.09, r * 0.03);
          ctx.fill();
          ctx.fillStyle = hairGrad;
        }
      }
    }
  } else if (effectiveStyle === 'slick-clean-bun') {
    // Sleek snatched Clean-Girl sculpted top bun + rose-gold pearl wrap cuff
    const bunY = cy - r * 1.12;
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.ellipse(cx, bunY, r * 0.48, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    // Swirled silk bun sheen
    ctx.strokeStyle = rgba(highlightHex, 0.56);
    ctx.lineWidth = r * 0.07;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, bunY, r * 0.26, -Math.PI * 0.85, -Math.PI * 0.12);
    ctx.stroke();
    // Pearl & rose-gold bun base cuff
    ctx.fillStyle = '#E5A999';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.36, bunY + r * 0.18, r * 0.72, r * 0.11, r * 0.055);
    ctx.fill();
    for (let p = -2; p <= 2; p += 1) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx + p * r * 0.12, bunY + r * 0.235, r * 0.036, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tight snatched scalp silhouette
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.18, r * 1.08 * headScaleX, r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (effectiveStyle === 'butterfly-layers') {
    // Multi-tiered feathered couture butterfly wings cascading to shoulders
    const tiers = [
      { topY: -1.16, flareX: 1.38, botY: 0.42, inX: 1.05 },
      { topY: -0.25, flareX: 1.54, botY: 0.96, inX: 1.12 },
      { topY: 0.35, flareX: 1.44, botY: 1.56, inX: 0.82 },
    ];
    for (let tIdx = tiers.length - 1; tIdx >= 0; tIdx -= 1) {
      const tr = tiers[tIdx];
      ctx.fillStyle = hairGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * tr.topY);
      ctx.bezierCurveTo(
        cx + r * tr.flareX * headScaleX,
        cy + r * (tr.topY + 0.18),
        cx + r * (tr.flareX + 0.08) * headScaleX,
        cy + r * (tr.botY - 0.12),
        cx + r * tr.inX * headScaleX,
        cy + r * tr.botY
      );
      ctx.quadraticCurveTo(cx, cy + r * (tr.botY + 0.24), cx - r * tr.inX * headScaleX, cy + r * tr.botY);
      ctx.bezierCurveTo(
        cx - r * (tr.flareX + 0.08) * headScaleX,
        cy + r * (tr.botY - 0.12),
        cx - r * tr.flareX * headScaleX,
        cy + r * (tr.topY + 0.18),
        cx,
        cy + r * tr.topY
      );
      ctx.closePath();
      ctx.fill();

      // Feathered wing sheen along each flipped tier
      for (const side of [-1, 1]) {
        ctx.strokeStyle = rgba(highlightHex, 0.42);
        ctx.lineWidth = r * 0.085;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + side * r * (tr.flareX * 0.72) * headScaleX, cy + r * (tr.topY + 0.36));
        ctx.quadraticCurveTo(
          cx + side * r * (tr.flareX * 0.94) * headScaleX,
          cy + r * (tr.botY - 0.16),
          cx + side * r * (tr.inX * 1.06) * headScaleX,
          cy + r * (tr.botY - 0.04)
        );
        ctx.stroke();
      }
    }
  } else if (effectiveStyle === 'half-up-pony') {
    // Flowing silky waves below + lifted fountain crown ponytail above
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.36, r * 1.34 * headScaleX, r * 1.44, 0, 0, Math.PI * 2);
    ctx.fill();
    // High fountain crown ponytail flaring gracefully outward
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.54);
    ctx.bezierCurveTo(cx + r * 0.94, cy - r * 1.48, cx + r * 1.24, cy - r * 0.65, cx + r * 1.18, cy + r * 0.22);
    ctx.quadraticCurveTo(cx + r * 0.6, cy + r * 0.12, cx + r * 0.36, cy - r * 0.62);
    ctx.lineTo(cx - r * 0.36, cy - r * 0.62);
    ctx.quadraticCurveTo(cx - r * 0.6, cy + r * 0.12, cx - r * 1.18, cy + r * 0.22);
    ctx.bezierCurveTo(cx - r * 1.24, cy - r * 0.65, cx - r * 0.94, cy - r * 1.48, cx, cy - r * 1.54);
    ctx.closePath();
    ctx.fill();
    // Satin blush scrunchie at pony base
    ctx.fillStyle = '#F7B4CD';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.34, cy - r * 1.08, r * 0.68, r * 0.15, r * 0.075);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = r * 0.025;
    ctx.stroke();
  } else if (effectiveStyle === 'silky-straight') {
    // Razor-sleek glass-hair straight curtain with editorial light bands
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.22);
    ctx.bezierCurveTo(
      cx + r * 1.26 * headScaleX,
      cy - r * 1.18,
      cx + r * 1.34 * headScaleX,
      cy - r * 0.1,
      cx + r * 1.28 * headScaleX,
      cy + r * 1.66
    );
    ctx.lineTo(cx - r * 1.28 * headScaleX, cy + r * 1.66);
    ctx.bezierCurveTo(
      cx - r * 1.34 * headScaleX,
      cy - r * 0.1,
      cx - r * 1.26 * headScaleX,
      cy - r * 1.18,
      cx,
      cy - r * 1.22
    );
    ctx.closePath();
    ctx.fill();

    // Glass-hair horizontal specular light ribbons
    for (const side of [-1, 1]) {
      ctx.strokeStyle = rgba(highlightHex, 0.52);
      ctx.lineWidth = r * 0.08;
      ctx.lineCap = 'round';
      for (const bandY of [0.18, 0.88]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * r * 0.82 * headScaleX, cy + r * bandY);
        ctx.lineTo(cx + side * r * 1.22 * headScaleX, cy + r * (bandY + 0.05));
        ctx.stroke();
      }
      ctx.strokeStyle = rgba(deepShadow, 0.4);
      ctx.lineWidth = r * 0.032;
      ctx.beginPath();
      ctx.moveTo(cx + side * r * 1.02 * headScaleX, cy - r * 0.3);
      ctx.lineTo(cx + side * r * 1.06 * headScaleX, cy + r * 1.62);
      ctx.stroke();
    }
  } else if (effectiveStyle === 'sleek-bob') {
    // Sharp glassy Parisian chin-grazing bob curving gracefully inward
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.2);
    ctx.bezierCurveTo(
      cx + r * 1.32 * headScaleX,
      cy - r * 1.12,
      cx + r * 1.4 * headScaleX,
      cy + r * 0.55,
      cx + r * 0.88 * headScaleX,
      cy + r * 1.08
    );
    ctx.quadraticCurveTo(cx, cy + r * 1.22, cx - r * 0.88 * headScaleX, cy + r * 1.08);
    ctx.bezierCurveTo(
      cx - r * 1.4 * headScaleX,
      cy + r * 0.55,
      cx - r * 1.32 * headScaleX,
      cy - r * 1.12,
      cx,
      cy - r * 1.2
    );
    ctx.closePath();
    ctx.fill();
  } else if (effectiveStyle === 'space-buns') {
    // High voluminous twin buns with swirled gloss shine + sleek base
    for (const side of [-1, 1]) {
      const bx = cx + side * r * 0.66;
      const by = cy - r * 1.06;
      ctx.fillStyle = hairGrad;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.37, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(highlightHex, 0.55);
      ctx.lineWidth = r * 0.065;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.24, -1.3, 0.65);
      ctx.stroke();
      // Rose-gold cuff at bun base
      ctx.strokeStyle = '#E5A999';
      ctx.lineWidth = r * 0.055;
      ctx.beginPath();
      ctx.arc(bx, by + r * 0.14, r * 0.22, 0.3, Math.PI - 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.16, r * 1.12 * headScaleX, r * 0.98, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (effectiveStyle === 'high-pony') {
    // Snatched Ariana-style glossy high ponytail cascading behind shoulders
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.48);
    ctx.bezierCurveTo(
      cx + r * 0.88,
      cy - r * 1.44,
      cx + r * 1.18,
      cy - r * 0.4,
      cx + r * 1.32,
      cy + r * 1.18
    );
    ctx.quadraticCurveTo(cx + r * 0.65, cy + r * 1.42, cx + r * 0.42, cy + r * 0.62);
    ctx.lineTo(cx - r * 0.42, cy + r * 0.62);
    ctx.quadraticCurveTo(cx - r * 0.65, cy + r * 1.42, cx - r * 1.32, cy + r * 1.18);
    ctx.bezierCurveTo(
      cx - r * 1.18,
      cy - r * 0.4,
      cx - r * 0.88,
      cy - r * 1.44,
      cx,
      cy - r * 1.48
    );
    ctx.closePath();
    ctx.fill();
    // Sleek crown base + champagne pearl scrunchie
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.16, r * 1.1 * headScaleX, r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F5C4D4';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.3, cy - r * 1.06, r * 0.6, r * 0.14, r * 0.07);
    ctx.fill();
  } else if (effectiveStyle === 'curly-halo') {
    // Lush dimensional cloud of glossy ringlets framing the face
    for (let ring = 0; ring < 2; ring += 1) {
      const dist = ring === 0 ? 1.24 : 1.06;
      const puffR = ring === 0 ? 0.36 : 0.32;
      const count = 14;
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2 + ring * 0.22;
        const px = cx + Math.cos(a) * r * dist * headScaleX;
        const py = cy - r * 0.04 + Math.sin(a) * r * (dist * 0.96);
        ctx.fillStyle = ring === 0 ? deepShadow : hairGrad;
        ctx.beginPath();
        ctx.arc(px, py, r * puffR, 0, Math.PI * 2);
        ctx.fill();
        if (ring === 1 && i % 2 === 0) {
          ctx.strokeStyle = rgba(highlightHex, 0.38);
          ctx.lineWidth = r * 0.045;
          ctx.beginPath();
          ctx.arc(px, py, r * puffR * 0.62, -1.6, -0.2);
          ctx.stroke();
        }
      }
    }
  } else {
    // editorial-pixie
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.22, r * 1.1 * headScaleX, r * 0.98, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optional 24K shimmering hair tinsel threads
  if (highlightMode === 'gold-tinsel') {
    ctx.strokeStyle = 'rgba(255, 224, 140, 0.85)';
    ctx.lineWidth = Math.max(1.5, r * 0.015);
    for (const side of [-1, 1]) {
      for (const offset of [0.82, 1.04]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * r * offset * headScaleX, cy - r * 0.52);
        ctx.quadraticCurveTo(
          cx + side * r * (offset + 0.16) * headScaleX,
          cy + r * 0.32,
          cx + side * r * (offset - 0.04) * headScaleX,
          cy + r * 1.25
        );
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// ============================================================================
// LAYER 2: SCULPTED NECK, CLAVICLE GLOW & 6 COUTURE OUTFITS
// ============================================================================

function drawNeckAndOutfit(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  skinHex: string,
  outfitId: PiggieStyleExtras['outfitId']
) {
  const neckShadow = mixHex(skinHex, '#5E2438', 0.32);
  const skinLight = mixHex(skinHex, '#FFFFFF', 0.24);

  // Sculpted neck + upper décolletage
  const neckGrad = ctx.createLinearGradient(cx, cy + r * 0.78, cx, cy + r * 1.65);
  neckGrad.addColorStop(0, neckShadow);
  neckGrad.addColorStop(0.32, skinHex);
  neckGrad.addColorStop(1, skinLight);
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.28, cy + r * 0.78);
  ctx.quadraticCurveTo(cx - r * 0.3, cy + r * 1.2, cx - r * 0.98, cy + r * 1.46);
  ctx.lineTo(cx - r * 1.08, cy + r * 1.95);
  ctx.lineTo(cx + r * 1.08, cy + r * 1.95);
  ctx.lineTo(cx + r * 0.98, cy + r * 1.46);
  ctx.quadraticCurveTo(cx + r * 0.3, cy + r * 1.2, cx + r * 0.28, cy + r * 0.78);
  ctx.closePath();
  ctx.fill();

  // Soft collarbone specular glow
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = r * 0.045;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * r * 0.16, cy + r * 1.36);
    ctx.quadraticCurveTo(
      cx + side * r * 0.42,
      cy + r * 1.32,
      cx + side * r * 0.68,
      cy + r * 1.42
    );
    ctx.stroke();
  }

  // Couture Outfit Renderers
  if (outfitId === 'pink-fur-boa') {
    // Satin rose-crimson evening slip dress
    const slipGrad = ctx.createLinearGradient(cx, cy + r * 1.4, cx, cy + r * 2.0);
    slipGrad.addColorStop(0, '#D94B80');
    slipGrad.addColorStop(0.6, '#A32455');
    slipGrad.addColorStop(1, '#681434');
    ctx.fillStyle = slipGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 1.92, r * 1.12, r * 0.58, 0, Math.PI, 0);
    ctx.fill();

    // Lush, feathery, cloud-soft Marabou Pink Faux-Fur Diva Boa draped off-shoulder!
    const clouds: Array<[number, number, number, string]> = [
      [-1.08, 1.56, 0.34, '#E870A2'],
      [-0.86, 1.44, 0.36, '#F492BC'],
      [-0.58, 1.48, 0.33, '#FAB3D1'],
      [-0.3, 1.54, 0.3, '#F69CC3'],
      [0.0, 1.56, 0.32, '#FCC2DA'],
      [0.3, 1.54, 0.3, '#F69CC3'],
      [0.58, 1.48, 0.33, '#FAB3D1'],
      [0.86, 1.44, 0.36, '#F492BC'],
      [1.08, 1.56, 0.34, '#E870A2'],
      // Upper feathery highlight puffs
      [-0.95, 1.36, 0.25, '#FFD9E9'],
      [-0.68, 1.38, 0.24, '#FFE5F0'],
      [-0.38, 1.44, 0.22, '#FFD5E7'],
      [0.0, 1.47, 0.24, '#FFE8F2'],
      [0.38, 1.44, 0.22, '#FFD5E7'],
      [0.68, 1.38, 0.24, '#FFE5F0'],
      [0.95, 1.36, 0.25, '#FFD9E9'],
    ];
    for (const [ox, oy, orad, tint] of clouds) {
      const px = cx + ox * r;
      const py = cy + oy * r;
      const pr = orad * r;
      const fg = ctx.createRadialGradient(px - pr * 0.15, py - pr * 0.2, pr * 0.08, px, py, pr);
      fg.addColorStop(0, '#FFF6FA');
      fg.addColorStop(0.45, tint);
      fg.addColorStop(1, rgba(tint, 0));
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Delicate wispy marabou feather strokes along top & outer edge
    ctx.strokeStyle = 'rgba(255, 245, 250, 0.68)';
    ctx.lineWidth = Math.max(1.5, r * 0.016);
    ctx.lineCap = 'round';
    for (let f = -10; f <= 10; f += 1) {
      const fx = cx + f * r * 0.11;
      const fy = cy + r * (1.34 + Math.cos(f * 0.28) * 0.11);
      const ang = -Math.PI * 0.5 + f * 0.09;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(
        fx + Math.cos(ang) * r * 0.09,
        fy + Math.sin(ang) * r * 0.09,
        fx + Math.cos(ang + 0.25) * r * 0.15,
        fy + Math.sin(ang + 0.25) * r * 0.15
      );
      ctx.stroke();
    }
  } else if (outfitId === 'diamond-choker') {
    // Off-shoulder glossy berry-rose satin slip dress
    const dressGrad = ctx.createLinearGradient(cx - r, cy + r * 1.45, cx + r, cy + r * 2.0);
    dressGrad.addColorStop(0, '#6E183A');
    dressGrad.addColorStop(0.45, '#C84673');
    dressGrad.addColorStop(0.75, '#F29BB9');
    dressGrad.addColorStop(1, '#58122E');
    ctx.fillStyle = dressGrad;
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.18, cy + r * 1.98);
    ctx.quadraticCurveTo(cx - r * 1.05, cy + r * 1.44, cx - r * 0.42, cy + r * 1.48);
    ctx.quadraticCurveTo(cx, cy + r * 1.62, cx + r * 0.42, cy + r * 1.48);
    ctx.quadraticCurveTo(cx + r * 1.05, cy + r * 1.44, cx + r * 1.18, cy + r * 1.98);
    ctx.closePath();
    ctx.fill();

    // 3-Row Sparkling Diamond Tennis Choker!
    const chokerY = cy + r * 1.18;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.33, chokerY - r * 0.06, r * 0.66, r * 0.14, r * 0.06);
    ctx.fill();
    for (let i = -4; i <= 4; i += 1) {
      const gx = cx + i * r * 0.072;
      const gy = chokerY + Math.abs(i) * r * 0.004;
      drawDiamondGem(ctx, gx, gy, r * 0.036, '#FFFFFF');
    }
    // Center teardrop diamond pendant
    drawDiamondGem(ctx, cx, chokerY + r * 0.11, r * 0.056, '#FFE6F2');
  } else if (outfitId === 'pearl-blazer') {
    // Parisian couture ivory-blush tweed blazer + satin camisole + pearl lapels + brooch
    const camisoleGrad = ctx.createLinearGradient(cx, cy + r * 1.45, cx, cy + r * 2.0);
    camisoleGrad.addColorStop(0, '#F5C4D4');
    camisoleGrad.addColorStop(1, '#D16C90');
    ctx.fillStyle = camisoleGrad;
    ctx.fillRect(cx - r * 0.45, cy + r * 1.46, r * 0.9, r * 0.6);

    const blazerGrad = ctx.createLinearGradient(cx - r, cy + r * 1.35, cx + r, cy + r * 2.0);
    blazerGrad.addColorStop(0, '#FFF8F5');
    blazerGrad.addColorStop(0.55, '#F6E1D9');
    blazerGrad.addColorStop(1, '#E3C3B8');
    ctx.fillStyle = blazerGrad;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * r * 0.34, cy + r * 1.3);
      ctx.quadraticCurveTo(cx + side * r * 1.12, cy + r * 1.38, cx + side * r * 1.24, cy + r * 1.98);
      ctx.lineTo(cx + side * r * 0.1, cy + r * 1.98);
      ctx.lineTo(cx + side * r * 0.24, cy + r * 1.42);
      ctx.closePath();
      ctx.fill();

      // Pearl bead lapel trim
      for (let k = 0; k < 6; k += 1) {
        const px = cx + side * (r * 0.26 - k * r * 0.025);
        const py = cy + r * (1.38 + k * 0.095);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#D9B2A8';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.032, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    // Rose-gold pearl brooch
    drawDiamondGem(ctx, cx + r * 0.56, cy + r * 1.62, r * 0.065, '#F9D6CA');
  } else if (outfitId === 'rose-corset') {
    // Velvet rose-crimson sweetheart bustier + gold chain
    const corsetGrad = ctx.createLinearGradient(cx - r * 0.8, cy + r * 1.4, cx + r * 0.8, cy + r * 2.0);
    corsetGrad.addColorStop(0, '#4E0E26');
    corsetGrad.addColorStop(0.5, '#9B244E');
    corsetGrad.addColorStop(1, '#4E0E26');
    ctx.fillStyle = corsetGrad;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.92, cy + r * 1.98);
    ctx.quadraticCurveTo(cx - r * 0.84, cy + r * 1.42, cx - r * 0.34, cy + r * 1.48);
    ctx.quadraticCurveTo(cx, cy + r * 1.65, cx + r * 0.34, cy + r * 1.48);
    ctx.quadraticCurveTo(cx + r * 0.84, cy + r * 1.42, cx + r * 0.92, cy + r * 1.98);
    ctx.closePath();
    ctx.fill();
    // Rose-gold sweetheart piping
    ctx.strokeStyle = '#F5CEBE';
    ctx.lineWidth = r * 0.03;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.72, cy + r * 1.56);
    ctx.quadraticCurveTo(cx - r * 0.35, cy + r * 1.44, cx, cy + r * 1.6);
    ctx.quadraticCurveTo(cx + r * 0.35, cy + r * 1.44, cx + r * 0.72, cy + r * 1.56);
    ctx.stroke();
    // Delicate gold necklace
    ctx.strokeStyle = '#F3C784';
    ctx.lineWidth = r * 0.02;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 1.05, r * 0.34, 0.4, Math.PI - 0.4);
    ctx.stroke();
    drawMiniHeart(ctx, cx, cy + r * 1.4, r * 0.06, '#F7D294');
  } else if (outfitId === 'plush-hoodie') {
    // Cozy blush-pink velour It-Girl hoodie with satin ties
    const hoodieGrad = ctx.createLinearGradient(cx - r, cy + r * 1.25, cx + r, cy + r * 2.0);
    hoodieGrad.addColorStop(0, '#FAD2E2');
    hoodieGrad.addColorStop(0.55, '#EC9ABB');
    hoodieGrad.addColorStop(1, '#CC6C94');
    ctx.fillStyle = hoodieGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 1.84, r * 1.22, r * 0.62, 0, Math.PI, 0);
    ctx.fill();
    // Plush hood collar
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 1.36, r * 0.56, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    // Satin white drawstrings + rose-gold tips
    ctx.strokeStyle = '#FFF8FA';
    ctx.lineWidth = r * 0.04;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * r * 0.16, cy + r * 1.42);
      ctx.quadraticCurveTo(cx + side * r * 0.2, cy + r * 1.68, cx + side * r * 0.14, cy + r * 1.86);
      ctx.stroke();
    }
  } else {
    // champagne-silk (upgraded liquid satin collar + gold brooch)
    const collarGrad = ctx.createLinearGradient(cx - r, cy + r * 1.25, cx + r, cy + r * 1.95);
    collarGrad.addColorStop(0, '#FFF2E8');
    collarGrad.addColorStop(0.45, '#F2D0BD');
    collarGrad.addColorStop(0.8, '#DFAC95');
    collarGrad.addColorStop(1, '#F8DFCE');
    ctx.fillStyle = collarGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 1.8, r * 1.2, r * 0.64, 0, Math.PI, 0);
    ctx.fill();

    // Sculpted satin shirt collar flaps
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#FCEAE0';
      ctx.strokeStyle = '#CFA08B';
      ctx.lineWidth = Math.max(1.5, r * 0.014);
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 1.36);
      ctx.lineTo(cx + side * r * 0.44, cy + r * 1.22);
      ctx.lineTo(cx + side * r * 0.52, cy + r * 1.54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Pearl collar pin
    drawDiamondGem(ctx, cx, cy + r * 1.39, r * 0.072, '#FFF2EA');
  }
}

// ============================================================================
// LAYER 2B: NECK BLING (LAYERED 24K CHAINS / PEARL STRAND)
// ============================================================================

function drawNeckBling(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  extraBlingId: PiggieStyleExtras['extraBlingId']
) {
  if (extraBlingId === 'layered-chains') {
    ctx.save();
    const tiers = [
      { yOff: 1.0, rad: 0.36, lw: 0.018 },
      { yOff: 1.07, rad: 0.44, lw: 0.022 },
      { yOff: 1.15, rad: 0.53, lw: 0.016 },
    ];
    for (let i = 0; i < tiers.length; i += 1) {
      const tr = tiers[i];
      const chainGrad = ctx.createLinearGradient(cx - r * 0.5, cy + r * 1.1, cx + r * 0.5, cy + r * 1.6);
      chainGrad.addColorStop(0, '#FFF1D2');
      chainGrad.addColorStop(0.5, '#F2BE79');
      chainGrad.addColorStop(1, '#C9834E');
      ctx.strokeStyle = chainGrad;
      ctx.lineWidth = Math.max(1.8, r * tr.lw);
      ctx.beginPath();
      ctx.arc(cx, cy + r * tr.yOff, r * tr.rad, 0.36, Math.PI - 0.36);
      ctx.stroke();
    }
    // Starburst diamond charm on tier 2 & mini heart medallion on tier 3
    drawFourPointStar(ctx, cx, cy + r * 1.51, r * 0.078, '#FFF5DC');
    drawDiamondGem(ctx, cx, cy + r * 1.51, r * 0.036, '#FFE8F4');
    drawMiniHeart(ctx, cx, cy + r * 1.69, r * 0.072, '#F4C47C');
    drawMiniHeart(ctx, cx - r * 0.014, cy + r * 1.68, r * 0.032, '#FFF7E4');
    ctx.restore();
  } else if (extraBlingId === 'pearl-strand') {
    ctx.save();
    const count = 11;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const ang = 0.35 + t * (Math.PI - 0.7);
      const px = cx + Math.cos(ang) * r * 0.38;
      const py = cy + r * 1.04 + Math.sin(ang) * r * 0.32;
      const pr = r * (0.046 + Math.sin(t * Math.PI) * 0.014);
      const pg = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, 1, px, py, pr);
      pg.addColorStop(0, '#FFFFFF');
      pg.addColorStop(0.65, '#FDF1F5');
      pg.addColorStop(1, '#D5B0BF');
      ctx.fillStyle = pg;
      ctx.strokeStyle = 'rgba(186, 134, 152, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawFourPointStar(ctx, cx, cy + r * 1.38, r * 0.06, '#FFFFFF');
    ctx.restore();
  }
}

// ============================================================================
// LAYER 11B: EXTRA HEAD BLING (HEADPHONES / ANGEL HALO / BUTTERFLIES / HEADSCARF)
// ============================================================================

function drawMiniButterfly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  wingA: string,
  wingB: string,
  rot: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (const side of [-1, 1]) {
    const wg = ctx.createRadialGradient(side * s * 0.4, -s * 0.2, 1, side * s * 0.4, 0, s);
    wg.addColorStop(0, '#FFFFFF');
    wg.addColorStop(0.45, wingA);
    wg.addColorStop(1, wingB);
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(side * s * 0.48, -s * 0.24, s * 0.56, s * 0.38, side * -0.45, 0, Math.PI * 2);
    ctx.ellipse(side * s * 0.38, s * 0.28, s * 0.4, s * 0.3, side * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#FFE4A8';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.11, s * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawExtraHeadBling(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fw: number,
  fh: number,
  extraBlingId: PiggieStyleExtras['extraBlingId'],
  t: number
) {
  if (extraBlingId === 'silk-headscarf') {
    ctx.save();
    const bandY = cy - fh * 0.88;
    const scarfGrad = ctx.createLinearGradient(cx - fw, bandY, cx + fw, bandY + r * 0.32);
    scarfGrad.addColorStop(0, '#D45786');
    scarfGrad.addColorStop(0.32, '#FAD1E3');
    scarfGrad.addColorStop(0.52, '#FFFFFF');
    scarfGrad.addColorStop(0.74, '#F4A2C2');
    scarfGrad.addColorStop(1, '#BA406F');
    ctx.strokeStyle = scarfGrad;
    ctx.lineWidth = r * 0.24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy - fh * 0.12, fw * 0.94, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();

    // Satin knot twist at upper crown
    ctx.fillStyle = '#F7B7D1';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.1, cy - fh * 1.05, r * 0.16, r * 0.11, -0.35, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.1, cy - fh * 1.05, r * 0.16, r * 0.11, 0.35, 0, Math.PI * 2);
    ctx.fill();
    drawDiamondGem(ctx, cx, cy - fh * 1.05, r * 0.048, '#FFF0F6');
    ctx.restore();
  } else if (extraBlingId === 'butterfly-clips') {
    const flutter = Math.sin(t * 3.2) * 0.06;
    drawMiniButterfly(ctx, cx - fw * 0.78, cy - fh * 0.66, r * 0.19, '#FF9AD0', '#C94E92', -0.42 + flutter);
    drawMiniButterfly(ctx, cx - fw * 0.56, cy - fh * 0.86, r * 0.145, '#D7B9FF', '#9267E0', -0.2 - flutter);
    drawMiniButterfly(ctx, cx + fw * 0.78, cy - fh * 0.62, r * 0.175, '#FFE0A3', '#E39763', 0.38 - flutter);
  } else if (extraBlingId === 'rosegold-headphones') {
    ctx.save();
    // Sleek rose-gold headband arc curving cleanly above crown
    const bandGrad = ctx.createLinearGradient(cx - fw * 1.15, cy - fh * 1.2, cx + fw * 1.15, cy - fh * 0.2);
    bandGrad.addColorStop(0, '#D48C78');
    bandGrad.addColorStop(0.35, '#FFE5D8');
    bandGrad.addColorStop(0.65, '#F0B69F');
    bandGrad.addColorStop(1, '#BA725E');
    ctx.strokeStyle = bandGrad;
    ctx.lineWidth = r * 0.13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy - fh * 0.05, fw * 1.12, Math.PI * 1.06, Math.PI * 1.94);
    ctx.stroke();

    // Specular highlight along metallic arc
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = r * 0.032;
    ctx.beginPath();
    ctx.arc(cx, cy - fh * 0.05, fw * 1.14, Math.PI * 1.24, Math.PI * 1.64);
    ctx.stroke();

    // Plush blush-pink over-ear cups flanking temples
    for (const side of [-1, 1]) {
      const ex = cx + side * fw * 1.09;
      const ey = cy + fh * 0.04;
      // Soft leather cushion
      ctx.fillStyle = '#FCD9E6';
      ctx.beginPath();
      ctx.ellipse(ex - side * r * 0.06, ey, r * 0.14, r * 0.32, side * 0.08, 0, Math.PI * 2);
      ctx.fill();
      // Metallic rose-gold outer shell
      const cupGrad = ctx.createLinearGradient(ex - r * 0.15, ey - r * 0.3, ex + r * 0.15, ey + r * 0.3);
      cupGrad.addColorStop(0, '#FFF1E8');
      cupGrad.addColorStop(0.45, '#F2B1A0');
      cupGrad.addColorStop(1, '#B36857');
      ctx.fillStyle = cupGrad;
      ctx.strokeStyle = '#8F4E42';
      ctx.lineWidth = Math.max(1.4, r * 0.012);
      ctx.beginPath();
      ctx.ellipse(ex + side * r * 0.04, ey, r * 0.14, r * 0.28, side * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tiny cute heart badge on headphone shell
      drawMiniHeart(ctx, ex + side * r * 0.05, ey, r * 0.055, '#FFF5F8', side * 0.08);
    }
    ctx.restore();
  } else if (extraBlingId === 'angel-halo') {
    ctx.save();
    const bob = Math.sin(t * 2.4) * r * 0.035;
    const hy = cy - fh * 1.32 + bob;
    // Soft luminous golden radiance
    const glow = ctx.createRadialGradient(cx, hy, r * 0.05, cx, hy, r * 0.72);
    glow.addColorStop(0, 'rgba(255, 244, 198, 0.75)');
    glow.addColorStop(0.5, 'rgba(255, 214, 128, 0.28)');
    glow.addColorStop(1, 'rgba(255, 214, 128, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(cx, hy, r * 0.78, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    const haloGrad = ctx.createLinearGradient(cx - r * 0.56, hy, cx + r * 0.56, hy);
    haloGrad.addColorStop(0, '#E3A456');
    haloGrad.addColorStop(0.35, '#FFF5D0');
    haloGrad.addColorStop(0.65, '#F7CE76');
    haloGrad.addColorStop(1, '#D8934A');
    ctx.strokeStyle = haloGrad;
    ctx.lineWidth = r * 0.075;
    ctx.beginPath();
    ctx.ellipse(cx, hy, r * 0.52, r * 0.125, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = r * 0.022;
    ctx.beginPath();
    ctx.ellipse(cx, hy - r * 0.01, r * 0.5, r * 0.11, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    drawFourPointStar(ctx, cx + r * 0.48, hy - r * 0.08, r * 0.12, '#FFFFFF');
    ctx.restore();
  }
}

// ============================================================================
// LAYER 11C: 7 ICONIC HAND PROPS PEEKING INTO LOWER-RIGHT FOREGROUND
// ============================================================================

function drawHandProp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  skinHex: string,
  lipHex: string,
  handPropId: PiggieStyleExtras['handPropId'],
  t: number
) {
  if (handPropId === 'none') return;
  const bob = Math.sin(t * 2.1 + 0.5) * r * 0.03;
  const px = cx + r * 1.02;
  const py = cy + r * 1.18 + bob;

  ctx.save();
  ctx.translate(px, py);

  if (handPropId === 'piggie-compact') {
    ctx.rotate(-0.18);
    // Open rose-gold heart compact mirror!
    // Lower lid (rose-gold base)
    const rg = ctx.createLinearGradient(-r * 0.42, -r * 0.3, r * 0.42, r * 0.42);
    rg.addColorStop(0, '#FFF1E8');
    rg.addColorStop(0.5, '#EDAC9C');
    rg.addColorStop(1, '#BA6E5C');
    drawMiniHeart(ctx, 0, r * 0.12, r * 0.42, '#C87867', 0);
    ctx.fillStyle = rg;
    drawMiniHeart(ctx, 0, r * 0.08, r * 0.4, '#F2B5A5', 0);
    // Glossy inner mirror glass
    drawMiniHeart(ctx, 0, r * 0.07, r * 0.31, '#FDE8F2', 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = r * 0.04;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.14, -r * 0.05);
    ctx.lineTo(r * 0.06, r * 0.18);
    ctx.stroke();
    // Upper hinged lid peeking above
    ctx.save();
    ctx.translate(0, -r * 0.34);
    ctx.scale(1, 0.62);
    drawMiniHeart(ctx, 0, 0, r * 0.38, '#E76F9E', 0);
    drawDiamondGem(ctx, 0, -r * 0.04, r * 0.085, '#FFF5F8');
    ctx.restore();
    drawFourPointStar(ctx, r * 0.32, -r * 0.28, r * 0.12, '#FFFFFF');
  } else if (handPropId === 'lipstick-wand') {
    ctx.rotate(-0.28);
    // Luxury faceted rose-gold tube
    const tubeGrad = ctx.createLinearGradient(-r * 0.16, 0, r * 0.16, 0);
    tubeGrad.addColorStop(0, '#BA6F5E');
    tubeGrad.addColorStop(0.35, '#FFF0E6');
    tubeGrad.addColorStop(0.7, '#E9A795');
    tubeGrad.addColorStop(1, '#9E584A');
    ctx.fillStyle = tubeGrad;
    ctx.beginPath();
    ctx.roundRect(-r * 0.14, r * 0.06, r * 0.28, r * 0.56, r * 0.04);
    ctx.fill();
    // Gold collar band
    ctx.fillStyle = '#F9D69B';
    ctx.beginPath();
    ctx.roundRect(-r * 0.115, -r * 0.16, r * 0.23, r * 0.24, r * 0.03);
    ctx.fill();
    // Glossy lipstick bullet tinted to user's lipShade!
    const bulletGrad = ctx.createLinearGradient(-r * 0.1, -r * 0.45, r * 0.1, -r * 0.14);
    bulletGrad.addColorStop(0, mixHex(lipHex, '#FFFFFF', 0.28));
    bulletGrad.addColorStop(0.55, lipHex);
    bulletGrad.addColorStop(1, mixHex(lipHex, '#38091A', 0.35));
    ctx.fillStyle = bulletGrad;
    ctx.beginPath();
    ctx.moveTo(-r * 0.095, -r * 0.15);
    ctx.lineTo(-r * 0.095, -r * 0.36);
    ctx.quadraticCurveTo(-r * 0.02, -r * 0.52, r * 0.095, -r * 0.38);
    ctx.lineTo(r * 0.095, -r * 0.15);
    ctx.closePath();
    ctx.fill();
    // Wet highlight along bullet bevel
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.02, -r * 0.36, r * 0.042, r * 0.085, 0.35, 0, Math.PI * 2);
    ctx.fill();
    drawFourPointStar(ctx, r * 0.14, -r * 0.46, r * 0.11, '#FFFFFF');
  } else if (handPropId === 'pink-boba') {
    ctx.rotate(-0.12);
    // Striped boba straw
    ctx.strokeStyle = '#EC6E9F';
    ctx.lineWidth = r * 0.075;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.02, -r * 0.28);
    ctx.lineTo(r * 0.1, -r * 0.68);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = r * 0.025;
    ctx.beginPath();
    ctx.moveTo(r * 0.0, -r * 0.3);
    ctx.lineTo(r * 0.08, -r * 0.66);
    ctx.stroke();

    // Clear domed lid
    ctx.fillStyle = 'rgba(255, 248, 252, 0.78)';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = r * 0.02;
    ctx.beginPath();
    ctx.arc(0, -r * 0.18, r * 0.25, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Strawberry milk cup body
    const milkGrad = ctx.createLinearGradient(-r * 0.26, -r * 0.18, r * 0.26, r * 0.56);
    milkGrad.addColorStop(0, '#FFEBF3');
    milkGrad.addColorStop(0.45, '#F9B4CF');
    milkGrad.addColorStop(1, '#E67BA7');
    ctx.fillStyle = milkGrad;
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, -r * 0.18);
    ctx.lineTo(r * 0.26, -r * 0.18);
    ctx.lineTo(r * 0.2, r * 0.52);
    ctx.quadraticCurveTo(0, r * 0.59, -r * 0.2, r * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = r * 0.02;
    ctx.stroke();

    // Tapioca boba pearls!
    const pearls = [
      [-0.12, 0.44], [-0.03, 0.48], [0.07, 0.45], [0.14, 0.42],
      [-0.08, 0.36], [0.03, 0.38], [0.11, 0.34],
    ];
    for (const [bx, by] of pearls) {
      ctx.fillStyle = '#3B1B24';
      ctx.beginPath();
      ctx.arc(bx * r, by * r, r * 0.048, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc((bx - 0.015) * r, (by - 0.015) * r, r * 0.015, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cute heart emblem on cup
    drawMiniHeart(ctx, 0, r * 0.12, r * 0.1, '#FFFFFF', 0);
  } else if (handPropId === 'peace-nails') {
    ctx.rotate(-0.14);
    const handShade = mixHex(skinHex, '#6B243C', 0.22);
    // Stylish manicured peace-sign fingers!
    const fingers = [
      { x: -0.14, y: -0.22, ang: -0.24, len: 0.44 },
      { x: 0.1, y: -0.24, ang: 0.18, len: 0.46 },
    ];
    for (const fg of fingers) {
      ctx.save();
      ctx.translate(fg.x * r, fg.y * r);
      ctx.rotate(fg.ang);
      ctx.fillStyle = skinHex;
      ctx.strokeStyle = handShade;
      ctx.lineWidth = Math.max(1.5, r * 0.014);
      ctx.beginPath();
      ctx.roundRect(-r * 0.085, -r * fg.len, r * 0.17, r * (fg.len + 0.16), r * 0.085);
      ctx.fill();
      ctx.stroke();
      // Long glossy pink almond nail!
      const nailGrad = ctx.createLinearGradient(0, -r * (fg.len + 0.1), 0, -r * (fg.len - 0.06));
      nailGrad.addColorStop(0, '#FFC6DE');
      nailGrad.addColorStop(0.5, '#F05B94');
      nailGrad.addColorStop(1, '#BD3066');
      ctx.fillStyle = nailGrad;
      ctx.beginPath();
      ctx.ellipse(0, -r * (fg.len + 0.02), r * 0.062, r * 0.115, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.015, -r * (fg.len + 0.04), r * 0.018, r * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Soft palm + curled thumb & lower fingers
    ctx.fillStyle = skinHex;
    ctx.strokeStyle = handShade;
    ctx.lineWidth = Math.max(1.5, r * 0.014);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.14, r * 0.28, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Sparkle gold ring on index finger
    ctx.strokeStyle = '#F7CA7A';
    ctx.lineWidth = r * 0.032;
    ctx.beginPath();
    ctx.moveTo(-r * 0.24, -r * 0.16);
    ctx.lineTo(-r * 0.08, -r * 0.22);
    ctx.stroke();
    drawDiamondGem(ctx, -r * 0.16, -r * 0.2, r * 0.048, '#FFFFFF');
  } else if (handPropId === 'rose-bouquet') {
    ctx.rotate(-0.2);
    // Emerald satin leaves + stem
    ctx.strokeStyle = '#3B8A61';
    ctx.lineWidth = r * 0.065;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, r * 0.02);
    ctx.lineTo(0, r * 0.62);
    ctx.stroke();
    ctx.fillStyle = '#4CA676';
    ctx.beginPath();
    ctx.ellipse(-r * 0.22, r * 0.16, r * 0.18, r * 0.09, -0.55, 0, Math.PI * 2);
    ctx.ellipse(r * 0.22, r * 0.18, r * 0.18, r * 0.09, 0.55, 0, Math.PI * 2);
    ctx.fill();
    // Layered blush-pink couture rose petals
    const petals = [
      { ox: 0, oy: -0.14, rx: 0.3, ry: 0.24, col: '#D6457C' },
      { ox: -0.16, oy: -0.1, rx: 0.22, ry: 0.2, col: '#EC6D9E' },
      { ox: 0.16, oy: -0.1, rx: 0.22, ry: 0.2, col: '#EC6D9E' },
      { ox: 0, oy: -0.2, rx: 0.22, ry: 0.18, col: '#F89BC0' },
      { ox: 0, oy: -0.16, rx: 0.14, ry: 0.12, col: '#FFD0E3' },
    ];
    for (const pt of petals) {
      ctx.fillStyle = pt.col;
      ctx.beginPath();
      ctx.ellipse(pt.ox * r, pt.oy * r, pt.rx * r, pt.ry * r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Satin ivory bow around stem
    ctx.fillStyle = '#FFF4F7';
    ctx.beginPath();
    ctx.ellipse(-r * 0.12, r * 0.34, r * 0.13, r * 0.065, -0.3, 0, Math.PI * 2);
    ctx.ellipse(r * 0.12, r * 0.34, r * 0.13, r * 0.065, 0.3, 0, Math.PI * 2);
    ctx.fill();
    drawFourPointStar(ctx, r * 0.24, -r * 0.36, r * 0.1, '#FFFFFF');
  } else if (handPropId === 'sparkle-wand') {
    ctx.rotate(-0.26);
    // Rose-gold scepter shaft
    const shaftGrad = ctx.createLinearGradient(-r * 0.04, 0, r * 0.04, 0);
    shaftGrad.addColorStop(0, '#C97E6B');
    shaftGrad.addColorStop(0.5, '#FFF2E8');
    shaftGrad.addColorStop(1, '#B36654');
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.roundRect(-r * 0.042, -r * 0.12, r * 0.084, r * 0.78, r * 0.04);
    ctx.fill();
    // Glowing starlight aura behind crystal star
    const aura = ctx.createRadialGradient(0, -r * 0.3, r * 0.04, 0, -r * 0.3, r * 0.42);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    aura.addColorStop(0.5, 'rgba(255, 196, 228, 0.45)');
    aura.addColorStop(1, 'rgba(255, 196, 228, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -r * 0.3, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    drawFourPointStar(ctx, 0, -r * 0.3, r * 0.34, '#FFE6F2', Math.sin(t * 2) * 0.08);
    drawFourPointStar(ctx, 0, -r * 0.3, r * 0.22, '#FFFFFF', Math.sin(t * 2) * 0.08);
    drawDiamondGem(ctx, 0, -r * 0.3, r * 0.095, '#FF9AC6');
    drawFourPointStar(ctx, -r * 0.28, -r * 0.52, r * 0.09, '#FFFFFF');
    drawFourPointStar(ctx, r * 0.3, -r * 0.46, r * 0.075, '#FFF2C8');
  }

  ctx.restore();
}

// ============================================================================
// LAYER 3: VELVETY SCULPTED PIXAR PIG EARS + GOLD HOOPS
// ============================================================================

function drawSculptedPigEars(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  headScaleX: number,
  earOuterHex: string,
  earInnerHex: string,
  wiggleRad: number,
  hasPearlStuds: boolean,
  hasGoldHoops: boolean
) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + side * r * 0.78 * headScaleX, cy - r * 0.66);
    ctx.rotate(side * (0.42 + wiggleRad));

    // Organic sculpted Pixar pig ear (teardrop curve with subtle cute tip flop)
    const outerGrad = ctx.createLinearGradient(0, -r * 0.48, 0, r * 0.44);
    outerGrad.addColorStop(0, mixHex(earOuterHex, '#FFFFFF', 0.25));
    outerGrad.addColorStop(0.55, earOuterHex);
    outerGrad.addColorStop(1, mixHex(earOuterHex, '#6B243D', 0.22));
    ctx.fillStyle = outerGrad;

    ctx.beginPath();
    ctx.moveTo(0, r * 0.34);
    ctx.bezierCurveTo(
      side * r * 0.42,
      r * 0.24,
      side * r * 0.46,
      -r * 0.28,
      side * r * 0.14,
      -r * 0.52
    );
    ctx.bezierCurveTo(
      -side * r * 0.18,
      -r * 0.48,
      -side * r * 0.38,
      -r * 0.06,
      0,
      r * 0.34
    );
    ctx.closePath();
    ctx.fill();

    // Velvety recessed inner ear cavity
    const innerGrad = ctx.createRadialGradient(
      side * r * 0.04,
      -r * 0.02,
      r * 0.04,
      0,
      0,
      r * 0.36
    );
    innerGrad.addColorStop(0, mixHex(earInnerHex, '#8F294E', 0.26));
    innerGrad.addColorStop(0.65, earInnerHex);
    innerGrad.addColorStop(1, rgba(earOuterHex, 0));
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.22);
    ctx.bezierCurveTo(
      side * r * 0.25,
      r * 0.14,
      side * r * 0.28,
      -r * 0.18,
      side * r * 0.08,
      -r * 0.34
    );
    ctx.bezierCurveTo(
      -side * r * 0.1,
      -r * 0.3,
      -side * r * 0.22,
      -r * 0.02,
      0,
      r * 0.22
    );
    ctx.closePath();
    ctx.fill();

    // Soft Pixar velvet rim highlight along top ear crest
    ctx.strokeStyle = 'rgba(255, 245, 248, 0.72)';
    ctx.lineWidth = Math.max(2, r * 0.022);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-side * r * 0.14, -r * 0.32);
    ctx.quadraticCurveTo(side * r * 0.04, -r * 0.52, side * r * 0.26, -r * 0.34);
    ctx.stroke();
    ctx.restore();

    // Optional Couture Gold Hoop Earrings peeking under temples
    if (hasGoldHoops) {
      const hx = cx + side * r * 0.99 * headScaleX;
      const hy = cy + r * 0.28;
      ctx.save();
      const hoopGrad = ctx.createLinearGradient(hx - r * 0.12, hy - r * 0.14, hx + r * 0.12, hy + r * 0.14);
      hoopGrad.addColorStop(0, '#FFF3D8');
      hoopGrad.addColorStop(0.5, '#E9AF7E');
      hoopGrad.addColorStop(1, '#B36F48');
      ctx.strokeStyle = hoopGrad;
      ctx.lineWidth = r * 0.045;
      ctx.beginPath();
      ctx.ellipse(hx, hy, r * 0.11, r * 0.17, side * 0.15, 0, Math.PI * 2);
      ctx.stroke();
      drawFourPointStar(ctx, hx + side * r * 0.06, hy + r * 0.12, r * 0.055, '#FFFFFF');
      ctx.restore();
    }

    // Optional Couture Pearl Drop Studs
    if (hasPearlStuds) {
      const px = cx + side * r * 0.96 * headScaleX;
      const py = cy + r * 0.12;
      ctx.fillStyle = '#E5A999';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.088, 0, Math.PI * 2);
      ctx.fill();
      const pearlGrad = ctx.createRadialGradient(
        px - r * 0.028,
        py - r * 0.028,
        1,
        px,
        py,
        r * 0.076
      );
      pearlGrad.addColorStop(0, '#FFFFFF');
      pearlGrad.addColorStop(0.65, '#FDF2F6');
      pearlGrad.addColorStop(1, '#DFBCC8');
      ctx.fillStyle = pearlGrad;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.072, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ============================================================================
// MAIN HIGH-CRAFT GLOSSY BRATZ-MEETS-PIXAR 2D RENDERER
// ============================================================================

export function renderPrettyPiggie2DFallback(
  canvas: HTMLCanvasElement,
  params: CharacterParameters,
  size = 768,
  extras?: PiggieStyleExtras,
  animState: PiggieAnimationState = STATIC_ANIM_STATE,
  layerMode: PiggieRenderLayerMode = 'full'
): void {
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);

  const skin =
    PIGGIE_SKIN_TONES.find((s) => s.id === params.skinToneId) ??
    PIGGIE_SKIN_TONES[1];
  const hair =
    PIGGIE_HAIR_COLORS.find((c) => c.id === params.hairColorId) ??
    PIGGIE_HAIR_COLORS[0];
  const eye =
    PIGGIE_EYE_COLORS.find((e) => e.id === params.eyeColorId) ??
    PIGGIE_EYE_COLORS[0];
  const makeup = getMakeupPreset(params.collectionId);
  const lipShade =
    makeup.lipShades[Math.max(0, Math.min(3, params.lipShadeIndex || 0))] ??
    makeup.lipShades[0];
  const rig = computeProceduralRigMetrics(params);
  const style = extras ?? createDefaultStyleExtras(params.collectionId);
  const effectiveHairstyle =
    style.extendedHairstyleId !== 'none'
      ? style.extendedHairstyleId
      : params.hairstyleId;

  const t = animState.timeSec || 0;
  const breatheY = Math.sin(t * 2.1) * size * 0.0045;
  const earWiggle = Math.sin(t * 2.6) * 0.045;
  const blink = Math.max(0, Math.min(1, animState.blinkAmount || 0));

  const cx = size * 0.5;
  const cy = size * 0.51 + breatheY;
  const r = size * 0.228;
  const jawNarrow = 0.82 + params.proportions.jawWidth * 0.08;
  const cheekBoost = 1.0 + params.proportions.cheekFullness * 0.06;

  // 0. Animated Luxury Studio Backdrop
  if (layerMode !== 'character-only') {
    drawStudioBackdrop(
      ctx,
      size,
      cx,
      cy,
      r,
      style.backdropId,
      makeup.backdropTopHex,
      makeup.backdropBottomHex,
      t
    );
  }
  if (layerMode === 'backdrop-only') {
    return;
  }

  // 1. Multi-Strand Back Hair (14 Hairstyles + 6 Ombré Highlights)
  drawBackHair(
    ctx,
    cx,
    cy,
    r,
    rig.headScaleX,
    params.hairstyleId,
    style.extendedHairstyleId,
    hair.hex,
    hair.highlightHex,
    style.hairHighlightId
  );

  // 2. Sculpted Neck, Clavicle Sheen & 6 Couture Outfits + Neck Bling
  drawNeckAndOutfit(ctx, cx, cy, r, skin.skinHex, style.outfitId);
  drawNeckBling(ctx, cx, cy, r, style.extraBlingId);

  // 3. Velvety Sculpted Pixar Pig Ears + Hoops / Pearl Studs
  drawSculptedPigEars(
    ctx,
    cx,
    cy,
    r,
    rig.headScaleX,
    skin.earOuterHex,
    skin.earInnerHex,
    earWiggle,
    params.accessoryId === 'pearl-studs',
    style.faceFlair.includes('gold-hoops')
  );

  // 4. Sculpted Heart-Oval Doll Head + 3D Subsurface Shading + Pixar Rim Light
  const fw = r * rig.headScaleX * cheekBoost;
  const fh = r * 1.04 * rig.headScaleY;
  const drawFacePath = () => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - fh);
    ctx.bezierCurveTo(
      cx + fw * 0.92,
      cy - fh * 0.96,
      cx + fw * 1.04,
      cy - fh * 0.14,
      cx + fw * 0.96,
      cy + fh * 0.26
    );
    ctx.bezierCurveTo(
      cx + fw * 0.86 * jawNarrow,
      cy + fh * 0.78,
      cx + fw * 0.34,
      cy + fh * 1.03,
      cx,
      cy + fh * 1.03
    );
    ctx.bezierCurveTo(
      cx - fw * 0.34,
      cy + fh * 1.03,
      cx - fw * 0.86 * jawNarrow,
      cy + fh * 0.78,
      cx - fw * 0.96,
      cy + fh * 0.26
    );
    ctx.bezierCurveTo(
      cx - fw * 1.04,
      cy - fh * 0.14,
      cx - fw * 0.92,
      cy - fh * 0.96,
      cx,
      cy - fh
    );
    ctx.closePath();
  };

  // Soft cast shadow onto neck/hair
  ctx.save();
  ctx.shadowColor = 'rgba(54, 15, 31, 0.22)';
  ctx.shadowBlur = size * 0.032;
  ctx.shadowOffsetY = size * 0.015;
  ctx.fillStyle = skin.skinHex;
  drawFacePath();
  ctx.fill();
  ctx.restore();

  // Clip interior face passes for painterly 3D shading
  ctx.save();
  drawFacePath();
  ctx.clip();

  // Warm radial overhead key-light + subsurface cheek bounce
  const skinKey = ctx.createRadialGradient(
    cx - fw * 0.12,
    cy - fh * 0.25,
    fw * 0.08,
    cx,
    cy + fh * 0.06,
    fh * 1.18
  );
  skinKey.addColorStop(0, mixHex(skin.skinHex, '#FFFFFF', 0.26));
  skinKey.addColorStop(0.58, skin.skinHex);
  skinKey.addColorStop(0.88, mixHex(skin.skinHex, '#B85470', 0.2));
  skinKey.addColorStop(1, mixHex(skin.skinHex, '#63233A', 0.34));
  ctx.fillStyle = skinKey;
  ctx.fillRect(cx - fw * 1.2, cy - fh * 1.2, fw * 2.4, fh * 2.4);

  // Soft sculpted cheekbone contour
  for (const side of [-1, 1]) {
    const cg = ctx.createRadialGradient(
      cx + side * fw * 0.86,
      cy + fh * 0.42,
      2,
      cx + side * fw * 0.86,
      cy + fh * 0.42,
      fw * 0.48
    );
    cg.addColorStop(0, mixHex(skin.skinHex, '#5E1E35', 0.24, 0.36));
    cg.addColorStop(1, 'rgba(94, 30, 53, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx + side * fw * 0.86, cy + fh * 0.42, fw * 0.48, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lush Cheek Blush (6 Personalizable Blush Styles!) + Glass-Skin Highlighter
  const isSunburntBridge = style.blushStyleId === 'sunburnt-bridge';
  const isDrapedRunway = style.blushStyleId === 'draped-runway';
  const isGlassGlazed = style.blushStyleId === 'glass-glazed';
  const isBronzedSculpt = style.blushStyleId === 'bronzed-sculpt';
  const isKawaiiApple = style.blushStyleId === 'kawaii-apple';
  const effectiveBlushHex = isBronzedSculpt
    ? '#C97B55'
    : isKawaiiApple
    ? '#FF6F9E'
    : makeup.blushHex;

  if (isSunburntBridge) {
    // Viral sunkissed W-blush sweeping across nose bridge & cheeks!
    const bridgeBlush = ctx.createRadialGradient(
      cx,
      cy + fh * 0.14,
      4,
      cx,
      cy + fh * 0.14,
      fw * 0.72
    );
    bridgeBlush.addColorStop(0, rgba(effectiveBlushHex, Math.min(0.68, makeup.blushOpacity + 0.14)));
    bridgeBlush.addColorStop(0.58, rgba(effectiveBlushHex, makeup.blushOpacity * 0.45));
    bridgeBlush.addColorStop(1, rgba(effectiveBlushHex, 0));
    ctx.fillStyle = bridgeBlush;
    ctx.beginPath();
    ctx.ellipse(cx, cy + fh * 0.14, fw * 0.72, fh * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const side of [-1, 1]) {
    const bx =
      cx +
      side *
        fw *
        (isKawaiiApple
          ? 0.44
          : isDrapedRunway
          ? 0.64
          : makeup.blushHighDrape
          ? 0.56
          : 0.54);
    const by =
      cy +
      fh *
        (isDrapedRunway
          ? 0.04
          : isKawaiiApple
          ? 0.18
          : isBronzedSculpt
          ? 0.24
          : makeup.blushHighDrape
          ? 0.1
          : 0.18);
    const blushRad = fw * (isKawaiiApple ? 0.3 : isDrapedRunway ? 0.46 : 0.42);
    const bGrad = ctx.createRadialGradient(bx, by, 4, bx, by, blushRad);
    bGrad.addColorStop(
      0,
      rgba(
        effectiveBlushHex,
        Math.min(0.82, makeup.blushOpacity + (isKawaiiApple ? 0.24 : 0.12))
      )
    );
    bGrad.addColorStop(0.55, rgba(effectiveBlushHex, makeup.blushOpacity * 0.48));
    bGrad.addColorStop(1, rgba(effectiveBlushHex, 0));
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    if (isDrapedRunway) {
      ctx.ellipse(bx, by, blushRad * 0.92, blushRad * 0.58, side * -0.52, 0, Math.PI * 2);
    } else {
      ctx.arc(bx, by, blushRad, 0, Math.PI * 2);
    }
    ctx.fill();

    // Glass-skin cheekbone specular glow (amplified on glass-glazed & bronzed-sculpt!)
    const hx = bx + side * fw * 0.08;
    const hy = by - fh * 0.12;
    const hlTint = isBronzedSculpt ? '#FFE6B0' : makeup.highlighterHex;
    const hGrad = ctx.createRadialGradient(
      hx,
      hy,
      2,
      hx,
      hy,
      fw * (isGlassGlazed ? 0.3 : 0.22)
    );
    hGrad.addColorStop(0, rgba(hlTint, isGlassGlazed ? 0.96 : 0.82));
    hGrad.addColorStop(0.5, rgba(hlTint, isGlassGlazed ? 0.48 : 0.3));
    hGrad.addColorStop(1, rgba(hlTint, 0));
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.arc(hx, hy, fw * (isGlassGlazed ? 0.3 : 0.22), 0, Math.PI * 2);
    ctx.fill();

    if (isGlassGlazed) {
      // Wet balm dewy specular droplets along upper cheekbone
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.beginPath();
      ctx.ellipse(hx + side * fw * 0.04, hy - fh * 0.02, fw * 0.08, fh * 0.024, side * -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hx - side * fw * 0.05, hy + fh * 0.04, fw * 0.025, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cute Heart Blush Stamps flair
    if (style.faceFlair.includes('heart-blush')) {
      drawMiniHeart(
        ctx,
        bx,
        by + fh * 0.02,
        fw * 0.072,
        rgba('#FF4E8C', 0.72),
        side * 0.22
      );
      drawMiniHeart(
        ctx,
        bx - side * fw * 0.02,
        by + fh * 0.005,
        fw * 0.03,
        'rgba(255,255,255,0.68)',
        side * 0.22
      );
    }

    // Cheek micro-glitter dust
    if (makeup.glitterIntensity > 0.3) {
      const tw = 0.75 + Math.sin(t * 3.2 + side) * 0.25;
      drawFourPointStar(ctx, hx, hy - fh * 0.02, fw * 0.055 * tw, '#FFFFFF');
      drawFourPointStar(
        ctx,
        hx - side * fw * 0.09,
        hy + fh * 0.06,
        fw * 0.038 * tw,
        makeup.eyeshadowShimmerHex
      );
    }
  }

  // Sun-Kissed Freckles flair
  if (style.faceFlair.includes('sun-freckles')) {
    const freckleHex = mixHex(skin.skinHex, '#5E2B1C', 0.46, 0.58);
    ctx.fillStyle = freckleHex;
    const pts = [
      [-0.44, 0.14, 0.015], [-0.36, 0.19, 0.012], [-0.52, 0.21, 0.014],
      [-0.4, 0.24, 0.011], [-0.26, 0.12, 0.011], [-0.14, 0.08, 0.01],
      [0.44, 0.14, 0.015], [0.36, 0.19, 0.012], [0.52, 0.21, 0.014],
      [0.4, 0.24, 0.011], [0.26, 0.12, 0.011], [0.14, 0.08, 0.01],
    ];
    for (const [fx, fy, fr] of pts) {
      ctx.beginPath();
      ctx.arc(cx + fx * fw, cy + fy * fh, fr * fw, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Iconic Beauty Mark flair
  if (style.faceFlair.includes('beauty-mark')) {
    ctx.fillStyle = '#3B1922';
    ctx.beginPath();
    ctx.arc(cx + fw * 0.38, cy + fh * 0.34, fw * 0.024, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pixar-style luminous champagne/rose studio rim light along lower jaw edges
  ctx.strokeStyle =
    style.backdropId === 'velvet-neon'
      ? 'rgba(255, 165, 240, 0.65)'
      : 'rgba(255, 244, 232, 0.72)';
  ctx.lineWidth = r * 0.05;
  drawFacePath();
  ctx.stroke();

  // Soft cast shadow from forehead hair bangs
  const bangShadow = ctx.createLinearGradient(cx, cy - fh, cx, cy - fh * 0.38);
  bangShadow.addColorStop(0, 'rgba(48, 15, 28, 0.3)');
  bangShadow.addColorStop(1, 'rgba(48, 15, 28, 0)');
  ctx.fillStyle = bangShadow;
  ctx.fillRect(cx - fw, cy - fh, fw * 2, fh * 0.62);
  ctx.restore();

  // 5. GLASSY BRATZ-MEETS-PIXAR DOLL EYES (60fps Blink + Selfie Eye Shape/Tilt + 6 Expressions!)
  const eyeSpanX = fw * (0.415 + params.proportions.eyeSpacing * 0.08);
  const eyeY = cy - fh * 0.11;
  const eyeR =
    r *
    0.224 *
    (1 + params.proportions.eyeScale * 0.21) *
    (style.expressionId === 'starry-gasp' ? 1.07 : 1.0);

  for (const side of [-1, 1]) {
    const ex = cx + side * eyeSpanX;
    const isWinkingEye = style.expressionId === 'flirty-wink' && side === 1;
    const isSmirk = style.expressionId === 'boss-smirk';
    const isClosed = isWinkingEye || blink > 0.72;

    // Apply genuine selfie-matched canthal tilt around each eye center
    // (+eyeTilt lifts outer corner like cat/almond eyes; -eyeTilt gives soft dreamy downward eyes)
    const eyeTiltAngle = -side * params.proportions.eyeTilt * 0.24;
    ctx.save();
    ctx.translate(ex, eyeY);
    ctx.rotate(eyeTiltAngle);
    ctx.translate(-ex, -eyeY);

    // Multi-layered Smoky / Graphic Cut-Crease Eyeshadow (6 Eye Glam Styles!)
    const eyeGlam = style.eyeGlamId;
    const shadowPrimary =
      eyeGlam === 'smoky-halo'
        ? '#4E1C36'
        : eyeGlam === 'pastel-cloud'
        ? '#C79BFF'
        : makeup.eyeshadowPrimaryHex;
    const shadowShimmer =
      eyeGlam === 'pastel-cloud'
        ? '#FFC9E6'
        : eyeGlam === 'smoky-halo'
        ? '#FFF1D4'
        : makeup.eyeshadowShimmerHex;

    const creaseGrad = ctx.createRadialGradient(
      ex + side * eyeR * (eyeGlam === 'fox-siren' ? 0.34 : 0.14),
      eyeY - eyeR * 0.32,
      eyeR * 0.16,
      ex,
      eyeY - eyeR * 0.18,
      eyeR * (eyeGlam === 'pastel-cloud' ? 1.82 : 1.62)
    );
    creaseGrad.addColorStop(0, rgba(shadowShimmer, 0.94));
    creaseGrad.addColorStop(0.45, rgba(shadowPrimary, eyeGlam === 'smoky-halo' ? 0.86 : 0.76));
    creaseGrad.addColorStop(0.82, rgba(shadowPrimary, 0.28));
    creaseGrad.addColorStop(1, rgba(shadowPrimary, 0));
    ctx.fillStyle = creaseGrad;
    ctx.beginPath();
    ctx.ellipse(
      ex + side * eyeR * (eyeGlam === 'fox-siren' ? 0.24 : 0.08),
      eyeY - eyeR * 0.22,
      eyeR * (eyeGlam === 'fox-siren' ? 1.72 : 1.52),
      eyeR * (eyeGlam === 'pastel-cloud' ? 1.28 : 1.15),
      side * (eyeGlam === 'fox-siren' ? -0.22 : -0.1),
      Math.PI * 0.92,
      Math.PI * 2.08
    );
    ctx.fill();

    if (eyeGlam === 'smoky-halo') {
      // Luminous champagne-gold center lid spotlight
      const haloSpot = ctx.createRadialGradient(
        ex,
        eyeY - eyeR * 0.42,
        1,
        ex,
        eyeY - eyeR * 0.42,
        eyeR * 0.65
      );
      haloSpot.addColorStop(0, 'rgba(255, 248, 224, 0.95)');
      haloSpot.addColorStop(0.6, 'rgba(247, 206, 152, 0.45)');
      haloSpot.addColorStop(1, 'rgba(247, 206, 152, 0)');
      ctx.fillStyle = haloSpot;
      ctx.beginPath();
      ctx.arc(ex, eyeY - eyeR * 0.42, eyeR * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner-corner diamond pearl highlight
    const tearGrad = ctx.createRadialGradient(
      ex - side * eyeR * 1.04,
      eyeY + eyeR * 0.08,
      1,
      ex - side * eyeR * 1.04,
      eyeY + eyeR * 0.08,
      eyeR * 0.36
    );
    tearGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    tearGrad.addColorStop(0.5, rgba(makeup.highlighterHex, 0.45));
    tearGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = tearGrad;
    ctx.beginPath();
    ctx.arc(ex - side * eyeR * 1.04, eyeY + eyeR * 0.08, eyeR * 0.36, 0, Math.PI * 2);
    ctx.fill();

    if (isClosed) {
      // Adorable upturned curved wink / blink lid with flared dramatic doll lashes!
      ctx.strokeStyle = makeup.linerHex;
      ctx.lineWidth = Math.max(4, size * 0.011 * makeup.lashThickness);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * eyeR * 0.95, eyeY + eyeR * 0.14);
      ctx.quadraticCurveTo(ex, eyeY - eyeR * 0.34, ex + side * eyeR * 1.05, eyeY + eyeR * 0.04);
      ctx.stroke();

      // Wing flick
      ctx.beginPath();
      ctx.moveTo(ex + side * eyeR * 0.98, eyeY + eyeR * 0.02);
      ctx.lineTo(ex + side * eyeR * 1.38 * makeup.linerWingScale, eyeY - eyeR * 0.24 * makeup.linerWingScale);
      ctx.stroke();

      // Curled outer lashes on wink
      ctx.lineWidth = Math.max(2, size * 0.0048 * makeup.lashThickness);
      for (let l = 0; l < 4; l += 1) {
        const lx = ex + side * eyeR * (0.38 + l * 0.22);
        const ly = eyeY - eyeR * 0.08 + l * eyeR * 0.03;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(
          lx + side * eyeR * 0.16,
          ly - eyeR * 0.18,
          lx + side * eyeR * 0.34,
          ly - eyeR * 0.28
        );
        ctx.stroke();
      }
      if (isWinkingEye) {
        drawFourPointStar(ctx, ex + side * eyeR * 1.25, eyeY - eyeR * 0.38, eyeR * 0.28, '#FFFFFF');
      }
    } else {
      // Almond / Doe Bratz-meets-Pixar Open Doll Eye reflecting real selfie shape!
      const openScale = Math.max(0.18, (1 - blink * 0.9) * (isSmirk ? 0.84 : 1.0));
      const glamHeightFactor =
        eyeGlam === 'fox-siren'
          ? 0.86
          : eyeGlam === 'dolly-doe'
          ? 1.08
          : 1.0;
      const proportionOpenness =
        0.89 + ((params.proportions.eyeScale + 1) * 0.5) * 0.22;
      const eyeH = eyeR * 0.95 * openScale * glamHeightFactor * proportionOpenness;
      const eyeW =
        eyeR *
        (1.14 +
          (eyeGlam === 'fox-siren' ? 0.1 : 0) -
          params.proportions.eyeScale * 0.04);

      const drawEyeAperture = () => {
        ctx.beginPath();
        ctx.moveTo(ex - side * eyeW, eyeY + eyeH * 0.08);
        ctx.bezierCurveTo(
          ex - side * eyeW * 0.52,
          eyeY - eyeH * 1.12,
          ex + side * eyeW * 0.62,
          eyeY - eyeH * 1.16,
          ex + side * eyeW * 1.04,
          eyeY - eyeH * 0.14
        );
        ctx.bezierCurveTo(
          ex + side * eyeW * 0.56,
          eyeY + eyeH * 0.98,
          ex - side * eyeW * 0.48,
          eyeY + eyeH * 0.96,
          ex - side * eyeW,
          eyeY + eyeH * 0.08
        );
        ctx.closePath();
      };

      // Sclera with soft pink-white ambient tone
      ctx.save();
      drawEyeAperture();
      ctx.clip();

      const scleraGrad = ctx.createLinearGradient(ex, eyeY - eyeH, ex, eyeY + eyeH);
      scleraGrad.addColorStop(0, '#E9DCE4');
      scleraGrad.addColorStop(0.28, '#FFFFFF');
      scleraGrad.addColorStop(1, '#FFF5F9');
      ctx.fillStyle = scleraGrad;
      ctx.fillRect(ex - eyeW * 1.2, eyeY - eyeH * 1.2, eyeW * 2.4, eyeH * 2.4);

      // Detailed Starburst Glassy Iris (vivid true-to-selfie iris color!)
      const irisR = eyeR * 0.78;
      const irisY = eyeY + eyeR * 0.03;
      const irisGrad = ctx.createRadialGradient(
        ex,
        irisY + irisR * 0.2,
        irisR * 0.14,
        ex,
        irisY,
        irisR
      );
      irisGrad.addColorStop(0, mixHex(eye.irisHex, '#FFFFFF', 0.44));
      irisGrad.addColorStop(0.58, eye.irisHex);
      irisGrad.addColorStop(0.86, mixHex(eye.irisHex, eye.rimHex, 0.68));
      irisGrad.addColorStop(1, eye.rimHex);
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(ex, irisY, irisR, 0, Math.PI * 2);
      ctx.fill();

      // 18 Delicate Radial Iris Starburst Fibers
      ctx.strokeStyle = mixHex(eye.irisHex, '#FFFFFF', 0.52, 0.38);
      ctx.lineWidth = Math.max(1, size * 0.002);
      for (let f = 0; f < 18; f += 1) {
        const ang = (f / 18) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(ang) * irisR * 0.36, irisY + Math.sin(ang) * irisR * 0.36);
        ctx.lineTo(ex + Math.cos(ang) * irisR * 0.86, irisY + Math.sin(ang) * irisR * 0.86);
        ctx.stroke();
      }

      // Luminous lower crescent bounce-light inside iris (signature Pixar eye sparkle!)
      const bounceGrad = ctx.createRadialGradient(
        ex,
        irisY + irisR * 0.55,
        1,
        ex,
        irisY + irisR * 0.48,
        irisR * 0.64
      );
      bounceGrad.addColorStop(0, mixHex(eye.irisHex, '#FFF7FC', 0.78, 0.88));
      bounceGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bounceGrad;
      ctx.beginPath();
      ctx.arc(ex, irisY + irisR * 0.36, irisR * 0.64, 0, Math.PI);
      ctx.fill();

      // Velvety Deep Pupil (proportioned so blue/green/hazel/amber iris rings shine clearly)
      ctx.fillStyle = '#14060C';
      ctx.beginPath();
      ctx.arc(ex, irisY, irisR * 0.39, 0, Math.PI * 2);
      ctx.fill();

      // Soft Upper-Lid Cast Shadow across top of sclera & iris (adds 3D depth without muting iris color)
      const lidShadow = ctx.createLinearGradient(ex, eyeY - eyeH, ex, eyeY + eyeH * 0.04);
      lidShadow.addColorStop(0, 'rgba(38, 10, 24, 0.38)');
      lidShadow.addColorStop(0.55, 'rgba(38, 10, 24, 0.1)');
      lidShadow.addColorStop(1, 'rgba(38, 10, 24, 0)');
      ctx.fillStyle = lidShadow;
      ctx.fillRect(ex - eyeW * 1.2, eyeY - eyeH * 1.2, eyeW * 2.4, eyeH * 1.24);

      // Triple Pixar Studio Catchlights!
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(
        ex + eyeR * 0.28,
        eyeY - eyeR * 0.25,
        eyeR * 0.24,
        eyeR * 0.19,
        -0.35,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(ex - eyeR * 0.24, eyeY + eyeR * 0.24, eyeR * 0.095, 0, Math.PI * 2);
      ctx.fill();
      if (style.expressionId === 'starry-gasp') {
        drawFourPointStar(ctx, ex - eyeR * 0.22, eyeY - eyeR * 0.16, eyeR * 0.22, '#FFF9E8');
      }
      ctx.restore();

      // Soft Lower Waterline & Subtle Lower Lash Shadow
      ctx.strokeStyle = rgba(makeup.eyeshadowPrimaryHex, 0.42);
      ctx.lineWidth = Math.max(1.5, size * 0.003);
      ctx.beginPath();
      ctx.moveTo(ex - side * eyeW * 0.72, eyeY + eyeH * 0.68);
      ctx.quadraticCurveTo(ex, eyeY + eyeH * 1.06, ex + side * eyeW * 0.84, eyeY + eyeH * 0.44);
      ctx.stroke();

      // Razor-Sharp Winged Cat-Eye Eyeliner
      ctx.strokeStyle = makeup.linerHex;
      ctx.lineWidth = Math.max(4, size * 0.0115 * makeup.lashThickness);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * eyeW * 0.96, eyeY + eyeH * 0.06);
      ctx.bezierCurveTo(
        ex - side * eyeW * 0.5,
        eyeY - eyeH * 1.12,
        ex + side * eyeW * 0.62,
        eyeY - eyeH * 1.14,
        ex + side * eyeW * 1.04,
        eyeY - eyeH * 0.14
      );
      ctx.stroke();

      // Sculpted Winged Flick Triangle + Graphic Eye Glam Details!
      const wingMult =
        eyeGlam === 'fox-siren'
          ? 1.38
          : eyeGlam === 'dolly-doe'
          ? 0.72
          : 1.0;
      ctx.fillStyle = makeup.linerHex;
      const wx = ex + side * eyeW * 0.96;
      const wy = eyeY - eyeH * 0.14;
      ctx.beginPath();
      ctx.moveTo(wx, wy + eyeR * 0.09);
      ctx.lineTo(
        wx + side * eyeR * 0.54 * makeup.linerWingScale * wingMult,
        wy - eyeR * 0.36 * makeup.linerWingScale * wingMult
      );
      ctx.lineTo(wx - side * eyeR * 0.14, wy - eyeR * 0.2);
      ctx.closePath();
      ctx.fill();

      // Fox-Eye Siren razor-sharp inner tear-duct beak!
      if (eyeGlam === 'fox-siren') {
        const ix = ex - side * eyeW * 0.94;
        const iy = eyeY + eyeH * 0.08;
        ctx.fillStyle = makeup.linerHex;
        ctx.beginPath();
        ctx.moveTo(ix, iy - eyeR * 0.07);
        ctx.lineTo(ix - side * eyeR * 0.34, iy + eyeR * 0.14);
        ctx.lineTo(ix + side * eyeR * 0.1, iy + eyeR * 0.1);
        ctx.closePath();
        ctx.fill();
      }

      // Double Graphic Floating Rose-Pink / Pearl Crease Wing!
      if (eyeGlam === 'double-wing') {
        ctx.strokeStyle = '#FF5C9D';
        ctx.lineWidth = Math.max(2.6, size * 0.0056);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - side * eyeW * 0.35, eyeY - eyeH * 1.18);
        ctx.quadraticCurveTo(
          ex + side * eyeW * 0.45,
          eyeY - eyeH * 1.36,
          wx + side * eyeR * 0.48 * makeup.linerWingScale,
          wy - eyeR * 0.62 * makeup.linerWingScale
        );
        ctx.stroke();
        drawFourPointStar(
          ctx,
          wx + side * eyeR * 0.54,
          wy - eyeR * 0.68,
          eyeR * 0.18,
          '#FFFFFF'
        );
      }

      // Dolly Doe-Eye luminous pearl lower waterline + dainty doll lower lashes!
      if (eyeGlam === 'dolly-doe') {
        ctx.strokeStyle = 'rgba(255, 250, 254, 0.88)';
        ctx.lineWidth = Math.max(2.4, size * 0.005);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - side * eyeW * 0.55, eyeY + eyeH * 0.78);
        ctx.quadraticCurveTo(ex, eyeY + eyeH * 1.02, ex + side * eyeW * 0.58, eyeY + eyeH * 0.62);
        ctx.stroke();

        ctx.strokeStyle = rgba(makeup.linerHex, 0.72);
        ctx.lineWidth = Math.max(1.4, size * 0.0026);
        for (let dl = -1; dl <= 2; dl += 1) {
          const dlx = ex + side * eyeW * (dl * 0.24);
          const dly = eyeY + eyeH * (0.94 - Math.abs(dl) * 0.08);
          ctx.beginPath();
          ctx.moveTo(dlx, dly);
          ctx.lineTo(dlx + side * eyeR * 0.06, dly + eyeR * 0.2);
          ctx.stroke();
        }
      }

      // Sweeping Silky Outer-Winged Bratz/Pixar Doll Lashes (graceful outward flare, never spiky!)
      ctx.strokeStyle = makeup.linerHex;
      const lashTotal = Math.min(7, Math.max(5, Math.round(makeup.lashCount * 0.72)));
      for (let l = 0; l < lashTotal; l += 1) {
        const frac = l / Math.max(1, lashTotal - 1); // 0 = mid-lid, 1 = outer corner wing
        const baseT = 0.28 + frac * 0.7;
        const sx = ex + side * eyeW * (-0.35 + baseT * 1.36);
        const sy = eyeY - eyeH * (0.86 - Math.pow(baseT - 0.38, 2) * 1.38);
        const sweepX = side * eyeR * (0.12 + frac * 0.44) * makeup.lashLength;
        const sweepY = -eyeR * (0.14 + frac * 0.28) * makeup.lashLength;
        ctx.lineWidth = Math.max(1.6, size * (0.0028 + frac * 0.0024) * makeup.lashThickness);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(
          sx + sweepX * 0.55,
          sy + sweepY * 0.32,
          sx + sweepX,
          sy + sweepY
        );
        ctx.stroke();
      }
    }

    // End per-eye canthal tilt transform before sculpting independent eyebrows
    ctx.restore();

    // 6 Personalizable Sculpted Eyebrow Shapes!
    const browShape = style.browShapeId;
    const browY =
      eyeY -
      eyeR * (1.16 + params.proportions.browHeight * 0.12) -
      (isSmirk && side === 1 ? eyeR * 0.16 : 0) -
      (style.expressionId === 'starry-gasp' ? eyeR * 0.14 : 0) -
      (browShape === 'snatched-high' ? eyeR * 0.08 : 0);
    const browGrad = ctx.createLinearGradient(
      ex - side * eyeR,
      browY,
      ex + side * eyeR,
      browY
    );
    browGrad.addColorStop(0, mixHex(hair.hex, '#2A1219', 0.2, 0.74));
    browGrad.addColorStop(0.5, mixHex(hair.hex, '#2A1219', 0.38, 0.96));
    browGrad.addColorStop(1, mixHex(hair.hex, '#2A1219', 0.28, 0.82));
    ctx.strokeStyle = browGrad;
    ctx.lineCap = 'round';

    const browArchLift =
      browShape === 'snatched-high'
        ? 0.54
        : browShape === 'straight-editorial'
        ? 0.08
        : browShape === 'thin-90s'
        ? 0.38
        : 0.3 + params.proportions.browArch * 0.14;
    const browTailY =
      browShape === 'snatched-high'
        ? browY - eyeR * 0.12
        : browShape === 'straight-editorial'
        ? browY + eyeR * 0.02
        : browY + eyeR * 0.08;
    const browWidth =
      browShape === 'thin-90s'
        ? Math.max(2.6, size * 0.0072)
        : browShape === 'feathered-fluffy'
        ? Math.max(5.5, size * 0.0155)
        : browShape === 'slit-baddie'
        ? Math.max(5.2, size * 0.015)
        : Math.max(4.5, size * 0.0135);

    ctx.lineWidth = browWidth;
    ctx.beginPath();
    ctx.moveTo(ex - side * eyeR * 0.98, browY + eyeR * 0.12);
    ctx.quadraticCurveTo(
      ex + side * eyeR * (browShape === 'snatched-high' ? 0.42 : 0.26),
      browY - eyeR * browArchLift,
      ex + side * eyeR * 1.12,
      browTailY
    );
    ctx.stroke();

    if (browShape === 'feathered-fluffy') {
      // Laminated fluffy soap-brow individual hair strokes
      ctx.strokeStyle = mixHex(hair.hex, '#2A1219', 0.32, 0.65);
      ctx.lineWidth = Math.max(1.5, size * 0.003);
      for (let fhIdx = 0; fhIdx < 9; fhIdx += 1) {
        const u = fhIdx / 8;
        const fx = ex + side * eyeR * (-0.86 + u * 1.72);
        const fy = browY + eyeR * (0.08 - Math.sin(u * Math.PI) * 0.18);
        ctx.beginPath();
        ctx.moveTo(fx, fy + eyeR * 0.1);
        ctx.lineTo(fx + side * eyeR * (0.04 + u * 0.12), fy - eyeR * 0.18);
        ctx.stroke();
      }
    } else if (browShape === 'slit-baddie' && side === 1) {
      // Iconic clean diagonal baddie brow slit notch on right brow!
      ctx.strokeStyle = skin.skinHex;
      ctx.lineWidth = Math.max(4.2, size * 0.011);
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(ex + eyeR * 0.42, browY - eyeR * 0.36);
      ctx.lineTo(ex + eyeR * 0.6, browY + eyeR * 0.18);
      ctx.stroke();
      ctx.lineCap = 'round';
    }
  }

  // 6. SIGNATURE 3D GLOSSY BUTTON PIG SNOUT
  const snoutY = cy + fh * 0.18;
  const snoutW = r * 0.265 * rig.snoutScale;
  const snoutH = r * 0.195 * rig.snoutScale;

  // Soft cast shadow under snout
  ctx.fillStyle = mixHex(skin.skinHex, '#5E1A32', 0.42, 0.32);
  ctx.beginPath();
  ctx.ellipse(cx, snoutY + snoutH * 0.34, snoutW * 0.96, snoutH * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft illuminated nose bridge leading into snout
  const bridgeGrad = ctx.createLinearGradient(cx, eyeY, cx, snoutY);
  bridgeGrad.addColorStop(0, 'rgba(255,255,255,0)');
  bridgeGrad.addColorStop(0.7, 'rgba(255,255,255,0.42)');
  bridgeGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bridgeGrad;
  ctx.beginPath();
  ctx.ellipse(cx, (eyeY + snoutY) * 0.5, snoutW * 0.32, snoutH * 1.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted 3D Button Snout (soft bean-heart curve)
  const snoutGrad = ctx.createRadialGradient(
    cx - snoutW * 0.2,
    snoutY - snoutH * 0.36,
    2,
    cx,
    snoutY + snoutH * 0.08,
    snoutW * 1.28
  );
  snoutGrad.addColorStop(0, '#FFF1F6');
  snoutGrad.addColorStop(0.28, mixHex(skin.snoutHex, '#FFFFFF', 0.24));
  snoutGrad.addColorStop(0.72, skin.snoutHex);
  snoutGrad.addColorStop(1, mixHex(skin.snoutHex, '#7A2343', 0.35));
  ctx.fillStyle = snoutGrad;
  ctx.beginPath();
  ctx.moveTo(cx, snoutY - snoutH);
  ctx.bezierCurveTo(
    cx + snoutW * 1.14,
    snoutY - snoutH * 0.95,
    cx + snoutW * 1.18,
    snoutY + snoutH * 0.92,
    cx,
    snoutY + snoutH * 0.96
  );
  ctx.bezierCurveTo(
    cx - snoutW * 1.18,
    snoutY + snoutH * 0.92,
    cx - snoutW * 1.14,
    snoutY - snoutH * 0.95,
    cx,
    snoutY - snoutH
  );
  ctx.closePath();
  ctx.fill();

  // Glossy specular pearl arc on snout tip
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.ellipse(cx - snoutW * 0.08, snoutY - snoutH * 0.42, snoutW * 0.42, snoutH * 0.2, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Softly shaded angled nostrils
  for (const side of [-1, 1]) {
    const nx = cx + side * snoutW * 0.36;
    const ny = snoutY + snoutH * 0.08;
    const nGrad = ctx.createRadialGradient(nx, ny - snoutH * 0.08, 1, nx, ny, snoutH * 0.36);
    nGrad.addColorStop(0, mixHex(skin.nostrilHex, '#210711', 0.35));
    nGrad.addColorStop(1, skin.nostrilHex);
    ctx.fillStyle = nGrad;
    ctx.beginPath();
    ctx.ellipse(nx, ny, snoutW * 0.145, snoutH * 0.28, side * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optional Snout Sparkle Flair
  if (style.faceFlair.includes('nose-sparkle')) {
    const sp = 0.8 + Math.sin(t * 3.8) * 0.2;
    drawFourPointStar(ctx, cx - snoutW * 0.14, snoutY - snoutH * 0.48, snoutW * 0.32 * sp, '#FFFFFF');
  }

  // 6B. 6 PERSONALIZABLE NOSE PIERCINGS & SNOUT DETAILS!
  if (style.nosePiercingId === 'gold-hoop') {
    ctx.save();
    const hoopGrad = ctx.createLinearGradient(
      cx - snoutW * 1.18,
      snoutY - snoutH * 0.1,
      cx - snoutW * 0.72,
      snoutY + snoutH * 0.55
    );
    hoopGrad.addColorStop(0, '#FFF5DA');
    hoopGrad.addColorStop(0.5, '#F3C07A');
    hoopGrad.addColorStop(1, '#B87246');
    ctx.strokeStyle = hoopGrad;
    ctx.lineWidth = Math.max(3, r * 0.028);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx - snoutW * 0.94, snoutY + snoutH * 0.22, snoutW * 0.28, -0.85, Math.PI * 1.05);
    ctx.stroke();
    drawFourPointStar(ctx, cx - snoutW * 1.18, snoutY + snoutH * 0.16, snoutW * 0.18, '#FFFFFF');
    ctx.restore();
  } else if (style.nosePiercingId === 'diamond-stud') {
    drawDiamondGem(ctx, cx - snoutW * 0.82, snoutY + snoutH * 0.02, snoutW * 0.17, '#FFFFFF');
  } else if (style.nosePiercingId === 'double-stud') {
    drawDiamondGem(ctx, cx - snoutW * 0.82, snoutY + snoutH * 0.02, snoutW * 0.16, '#FFFFFF');
    drawDiamondGem(ctx, cx + snoutW * 0.82, snoutY + snoutH * 0.02, snoutW * 0.16, '#FFE6F4');
  } else if (style.nosePiercingId === 'rose-septum') {
    ctx.save();
    const sepGrad = ctx.createLinearGradient(cx - snoutW * 0.32, snoutY + snoutH * 0.75, cx + snoutW * 0.32, snoutY + snoutH * 1.15);
    sepGrad.addColorStop(0, '#D48A76');
    sepGrad.addColorStop(0.5, '#FFF0E4');
    sepGrad.addColorStop(1, '#C57966');
    ctx.strokeStyle = sepGrad;
    ctx.lineWidth = Math.max(2.6, r * 0.024);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, snoutY + snoutH * 0.82, snoutW * 0.28, 0.22, Math.PI - 0.22);
    ctx.stroke();
    drawDiamondGem(ctx, cx, snoutY + snoutH * 1.1, snoutW * 0.13, '#FFE8F4');
    ctx.restore();
  } else if (style.nosePiercingId === 'heart-tip') {
    drawMiniHeart(ctx, cx, snoutY - snoutH * 0.36, snoutW * 0.28, 'rgba(255, 114, 166, 0.78)', 0);
    drawMiniHeart(ctx, cx - snoutW * 0.06, snoutY - snoutH * 0.42, snoutW * 0.12, 'rgba(255, 255, 255, 0.86)', 0);
  }

  // 7. PLUSH BRATZ-STYLE LIPS (6 EXPRESSIONS × 6 LIP FINISHES!)
  const mouthY = cy + fh * 0.52;
  const mouthW = r * 0.325 * rig.mouthWidthScale;
  const lipFinish = style.lipFinishId;
  const lipDark = mixHex(lipShade.hex, '#320616', lipFinish === 'ombre-liner' ? 0.62 : 0.42);
  const lipBright = mixHex(
    lipShade.hex,
    lipFinish === 'shimmer-24k' ? '#FFEAC2' : '#FFE3EE',
    lipFinish === 'ombre-liner' ? 0.52 : lipFinish === 'juicy-tint' ? 0.38 : 0.28
  );

  const applyLipFinishOverlay = (centerX: number, centerY: number, halfW: number) => {
    if (lipFinish === 'ombre-liner') {
      // Crisp 90s espresso-cocoa contoured outer lip liner!
      ctx.strokeStyle = mixHex(lipShade.hex, '#2A0810', 0.68, 0.92);
      ctx.lineWidth = Math.max(2.4, r * 0.022);
      ctx.stroke();
    }
    if (lipFinish === 'velvet-matte') {
      // Soft velvety satin sheen instead of wet gloss blobs
      ctx.fillStyle = rgba(lipBright, 0.34);
      ctx.beginPath();
      ctx.ellipse(centerX, centerY + r * 0.095, halfW * 0.44, r * 0.042, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Wet mirror-gloss / juicy / glitter / 24k specular shine blobs
    const glossAlpha = lipFinish === 'juicy-tint' ? 0.92 : 0.76;
    const glossTint = lipFinish === 'shimmer-24k' ? `rgba(255, 240, 198, ${glossAlpha})` : `rgba(255, 255, 255, ${glossAlpha})`;
    ctx.fillStyle = glossTint;
    ctx.beginPath();
    ctx.ellipse(centerX - halfW * 0.16, centerY + r * 0.095, halfW * 0.28, r * 0.03, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(centerX + halfW * 0.24, centerY + r * 0.088, halfW * 0.13, r * 0.022, 0.08, 0, Math.PI * 2);
    ctx.fill();

    if (lipFinish === 'glitter-glaze' || lipFinish === 'shimmer-24k') {
      const spTint = lipFinish === 'shimmer-24k' ? '#FFEAB0' : '#FFFFFF';
      drawFourPointStar(ctx, centerX - halfW * 0.22, centerY + r * 0.09, r * 0.055, spTint);
      drawFourPointStar(ctx, centerX + halfW * 0.28, centerY + r * 0.075, r * 0.042, '#FFE0F2');
      drawFourPointStar(ctx, centerX + halfW * 0.04, centerY - r * 0.065, r * 0.036, spTint);
    }
  };

  if (style.expressionId === 'kissy-pout') {
    const pw = mouthW * 0.72;
    const lipGrad = ctx.createLinearGradient(cx, mouthY - r * 0.16, cx, mouthY + r * 0.24);
    lipGrad.addColorStop(0, lipDark);
    lipGrad.addColorStop(0.4, lipShade.hex);
    lipGrad.addColorStop(0.75, lipBright);
    lipGrad.addColorStop(1, lipDark);
    ctx.fillStyle = lipGrad;
    ctx.beginPath();
    ctx.moveTo(cx - pw, mouthY);
    ctx.bezierCurveTo(cx - pw * 0.68, mouthY - r * 0.21, cx - pw * 0.16, mouthY - r * 0.17, cx, mouthY - r * 0.08);
    ctx.bezierCurveTo(cx + pw * 0.16, mouthY - r * 0.17, cx + pw * 0.68, mouthY - r * 0.21, cx + pw, mouthY);
    ctx.bezierCurveTo(cx + pw * 0.76, mouthY + r * 0.26, cx - pw * 0.76, mouthY + r * 0.26, cx - pw, mouthY);
    ctx.closePath();
    ctx.fill();
    applyLipFinishOverlay(cx, mouthY + r * 0.015, pw);

    // Soft sculpted center lip parting groove (reads as plush lips, never a hollow ring!)
    ctx.strokeStyle = rgba(lipDark, 0.82);
    ctx.lineWidth = Math.max(1.8, r * 0.018);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - pw * 0.78, mouthY + r * 0.005);
    ctx.quadraticCurveTo(cx, mouthY + r * 0.055, cx + pw * 0.78, mouthY + r * 0.005);
    ctx.stroke();

    // Adorable floating glossy pink kiss heart!
    const heartBob = Math.sin(t * 2.8) * r * 0.04;
    drawMiniHeart(ctx, cx + pw * 1.48, mouthY - r * 0.08 + heartBob, r * 0.11, '#FF4E8C', 0.22);
    drawMiniHeart(ctx, cx + pw * 1.44, mouthY - r * 0.11 + heartBob, r * 0.04, 'rgba(255,255,255,0.72)', 0.22);
  } else if (style.expressionId === 'starry-gasp') {
    const ow = mouthW * 0.48;
    const oh = r * 0.17;
    ctx.fillStyle = lipShade.hex;
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + r * 0.03, ow * 1.35, oh * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    if (lipFinish === 'ombre-liner') {
      ctx.strokeStyle = mixHex(lipShade.hex, '#2A0810', 0.68, 0.92);
      ctx.lineWidth = Math.max(2.2, r * 0.02);
      ctx.stroke();
    }
    ctx.fillStyle = '#521129';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + r * 0.04, ow * 0.76, oh * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    if (lipFinish !== 'velvet-matte') {
      ctx.fillStyle = lipFinish === 'shimmer-24k' ? 'rgba(255,240,198,0.82)' : 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.ellipse(cx, mouthY + oh * 0.92, ow * 0.55, r * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const smileLift =
      style.expressionId === 'boss-smirk'
        ? r * 0.02
        : (params.proportions.smileCurve - 0.45) * r * 0.12 + r * 0.05;
    const rightLift =
      style.expressionId === 'boss-smirk' ? r * 0.11 : smileLift;

    const lipGrad = ctx.createLinearGradient(cx, mouthY - r * 0.15, cx, mouthY + r * 0.24);
    lipGrad.addColorStop(0, lipDark);
    lipGrad.addColorStop(0.42, lipShade.hex);
    lipGrad.addColorStop(0.76, lipBright);
    lipGrad.addColorStop(1, lipDark);
    ctx.fillStyle = lipGrad;

    ctx.beginPath();
    ctx.moveTo(cx - mouthW, mouthY - smileLift);
    ctx.bezierCurveTo(
      cx - mouthW * 0.52,
      mouthY - r * 0.17,
      cx - mouthW * 0.16,
      mouthY - r * 0.14,
      cx,
      mouthY - r * 0.06
    );
    ctx.bezierCurveTo(
      cx + mouthW * 0.16,
      mouthY - r * 0.14,
      cx + mouthW * 0.52,
      mouthY - r * 0.17,
      cx + mouthW,
      mouthY - rightLift
    );
    ctx.bezierCurveTo(
      cx + mouthW * 0.62,
      mouthY + r * 0.26,
      cx - mouthW * 0.62,
      mouthY + r * 0.26,
      cx - mouthW,
      mouthY - smileLift
    );
    ctx.closePath();
    ctx.fill();

    // Subtle pearly smile gleam on sweet-smile
    if (style.expressionId === 'sweet-smile') {
      ctx.fillStyle = '#FFF9FB';
      ctx.beginPath();
      ctx.ellipse(cx, mouthY + r * 0.005, mouthW * 0.56, r * 0.036, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center lip depth line
    ctx.strokeStyle = rgba(lipDark, 0.72);
    ctx.lineWidth = Math.max(1.5, r * 0.015);
    ctx.beginPath();
    ctx.moveTo(cx - mouthW * 0.88, mouthY - smileLift * 0.75);
    ctx.quadraticCurveTo(cx, mouthY + r * 0.04, cx + mouthW * 0.88, mouthY - rightLift * 0.75);
    ctx.stroke();

    // Cheeky Glam playful blush tongue peek!
    if (style.expressionId === 'cheeky-glam') {
      const tGrad = ctx.createRadialGradient(
        cx + mouthW * 0.18,
        mouthY + r * 0.08,
        1,
        cx + mouthW * 0.2,
        mouthY + r * 0.14,
        r * 0.14
      );
      tGrad.addColorStop(0, '#FFA3C0');
      tGrad.addColorStop(1, '#E05784');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.ellipse(cx + mouthW * 0.2, mouthY + r * 0.12, r * 0.11, r * 0.12, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    applyLipFinishOverlay(cx, mouthY, mouthW);
  }

  // 8. EUPHORIA CRYSTAL FACE GEMS FLAIR
  if (style.faceFlair.includes('euphoria-gems')) {
    for (const side of [-1, 1]) {
      drawDiamondGem(ctx, cx + side * (eyeSpanX + eyeR * 1.15), eyeY - eyeR * 0.48, r * 0.044, '#FFE2F4');
      drawDiamondGem(ctx, cx + side * (eyeSpanX + eyeR * 1.38), eyeY - eyeR * 0.12, r * 0.032, '#E4D8FF');
      drawDiamondGem(ctx, cx + side * (eyeSpanX + eyeR * 0.95), eyeY + eyeR * 0.62, r * 0.028, '#FFF4E0');
    }
  }

  // 9. FRONT SILK HAIR BANGS, FACE-FRAMING MONEY-PIECE TENDRILS & GLOSS HALO
  const frontGrad = ctx.createLinearGradient(cx, cy - fh * 1.15, cx, cy + fh * 0.2);
  frontGrad.addColorStop(0, hair.highlightHex);
  frontGrad.addColorStop(0.52, hair.hex);
  frontGrad.addColorStop(1, mixHex(hair.hex, '#1A0710', 0.35));

  const moneyPieceHex =
    style.hairHighlightId === 'platinum-money-piece'
      ? '#F9F0E2'
      : style.hairHighlightId === 'rose-tips'
      ? '#F493BC'
      : style.hairHighlightId === 'lavender-prism'
      ? '#CFAFFF'
      : style.hairHighlightId === 'caramel-balayage'
      ? '#DDA36C'
      : null;

  // Lush Voluminous Pixar/Barbie Side-Swept Crown & Curtain Bangs (smooth rounded hairline!)
  const partX = cx - fw * 0.18;
  // Soft full crown dome
  ctx.fillStyle = frontGrad;
  ctx.beginPath();
  ctx.moveTo(cx - fw * 1.06, cy - fh * 0.22);
  ctx.bezierCurveTo(
    cx - fw * 1.12,
    cy - fh * 1.24,
    cx + fw * 1.12,
    cy - fh * 1.24,
    cx + fw * 1.06,
    cy - fh * 0.22
  );
  ctx.bezierCurveTo(
    cx + fw * 0.82,
    cy - fh * 0.68,
    partX + fw * 0.34,
    cy - fh * 0.88,
    partX,
    cy - fh * 0.78
  );
  ctx.bezierCurveTo(
    partX - fw * 0.32,
    cy - fh * 0.84,
    cx - fw * 0.84,
    cy - fh * 0.64,
    cx - fw * 1.06,
    cy - fh * 0.22
  );
  ctx.closePath();
  ctx.fill();

  // Softly blended sweeping face-framing silk tendrils (or sleek laid baby-hairs on Clean Girl Bun!)
  if (effectiveHairstyle === 'slick-clean-bun') {
    // Chic sculpted Clean-Girl laid temple baby-hair swirls!
    ctx.strokeStyle = mixHex(hair.hex, '#1A0710', 0.25, 0.85);
    ctx.lineWidth = Math.max(2.6, r * 0.024);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * fw * 0.76, cy - fh * 0.62);
      ctx.bezierCurveTo(
        cx + side * fw * 0.88,
        cy - fh * 0.44,
        cx + side * fw * 0.74,
        cy - fh * 0.34,
        cx + side * fw * 0.64,
        cy - fh * 0.44
      );
      ctx.stroke();
    }
  } else {
    const isButterfly = effectiveHairstyle === 'butterfly-layers';
    for (const side of [-1, 1]) {
      const strandGrad = ctx.createLinearGradient(
        cx + side * fw * 0.9,
        cy - fh * 0.68,
        cx + side * fw * 0.9,
        cy + fh * 0.96
      );
      if (moneyPieceHex) {
        strandGrad.addColorStop(0, hair.hex);
        strandGrad.addColorStop(0.24, moneyPieceHex);
        strandGrad.addColorStop(0.76, mixHex(moneyPieceHex, '#FFFFFF', 0.2));
        strandGrad.addColorStop(1, mixHex(moneyPieceHex, hair.hex, 0.25));
      } else {
        strandGrad.addColorStop(0, hair.highlightHex);
        strandGrad.addColorStop(0.45, hair.hex);
        strandGrad.addColorStop(1, mixHex(hair.hex, '#1A0710', 0.3));
      }

      ctx.fillStyle = strandGrad;
      ctx.beginPath();
      ctx.moveTo(cx + side * fw * 0.82, cy - fh * 0.64);
      ctx.bezierCurveTo(
        cx + side * fw * (isButterfly ? 1.2 : 1.12),
        cy - fh * 0.16,
        cx + side * fw * (isButterfly ? 1.26 : 1.12),
        cy + fh * (isButterfly ? 0.28 : 0.44),
        cx + side * fw * (isButterfly ? 0.96 : 0.82),
        cy + fh * (isButterfly ? 0.84 : 1.06)
      );
      ctx.bezierCurveTo(
        cx + side * fw * 0.96,
        cy + fh * (isButterfly ? 0.36 : 0.46),
        cx + side * fw * 0.95,
        cy - fh * 0.04,
        cx + side * fw * 0.76,
        cy - fh * 0.54
      );
      ctx.closePath();
      ctx.fill();

      // Glossy silk strand highlight ribbon along each tendril
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = Math.max(2, r * 0.022);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + side * fw * 0.9, cy - fh * 0.42);
      ctx.quadraticCurveTo(
        cx + side * fw * (isButterfly ? 1.12 : 1.04),
        cy + fh * 0.08,
        cx + side * fw * (isButterfly ? 0.98 : 0.88),
        cy + fh * 0.58
      );
      ctx.stroke();
    }
  }

  // Signature Pixar/Bratz Glossy Silk Hair Halo Arc across crown
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
  ctx.lineWidth = r * 0.075;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy - fh * 0.46, fw * 0.76, Math.PI * 1.2, Math.PI * 1.56);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = r * 0.04;
  ctx.beginPath();
  ctx.arc(cx, cy - fh * 0.46, fw * 0.76, Math.PI * 1.64, Math.PI * 1.82);
  ctx.stroke();

  // 10. 6 DESIGNER EYEWEAR OVERLAYS (or Classic Runway Shades Accessory)
  const effectiveEyewear =
    style.eyewearId !== 'none'
      ? style.eyewearId
      : params.accessoryId === 'couture-shades'
      ? 'cat-eye-rose'
      : 'none';

  if (effectiveEyewear !== 'none') {
    ctx.save();
    for (const side of [-1, 1]) {
      const gx = cx + side * eyeSpanX;
      if (effectiveEyewear === 'heart-tint') {
        drawMiniHeart(ctx, gx, eyeY + eyeR * 0.08, eyeR * 1.38, 'rgba(244, 78, 140, 0.36)', side * -0.06);
        ctx.strokeStyle = '#F7C6D9';
        ctx.lineWidth = Math.max(3, r * 0.025);
        ctx.save();
        ctx.translate(gx, eyeY + eyeR * 0.08);
        ctx.rotate(side * -0.06);
        const hr = eyeR * 1.38;
        ctx.beginPath();
        ctx.moveTo(0, hr * 0.72);
        ctx.bezierCurveTo(-hr * 1.15, hr * 0.05, -hr * 0.95, -hr * 0.88, 0, -hr * 0.32);
        ctx.bezierCurveTo(hr * 0.95, -hr * 0.88, hr * 1.15, hr * 0.05, 0, hr * 0.72);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      } else {
        const lensFill =
          effectiveEyewear === 'clear-chic' || effectiveEyewear === 'pearl-chain'
            ? 'rgba(255, 252, 255, 0.18)'
            : effectiveEyewear === 'diamond-rimless'
            ? 'rgba(182, 130, 240, 0.36)'
            : 'rgba(216, 78, 132, 0.38)';
        const frameStroke =
          effectiveEyewear === 'clear-chic'
            ? 'rgba(255, 255, 255, 0.88)'
            : effectiveEyewear === 'diamond-rimless'
            ? 'rgba(255, 255, 255, 0.55)'
            : '#E9B199';

        ctx.fillStyle = lensFill;
        ctx.strokeStyle = frameStroke;
        ctx.lineWidth =
          effectiveEyewear === 'diamond-rimless'
            ? Math.max(1.5, r * 0.012)
            : Math.max(3.5, r * 0.028);

        ctx.beginPath();
        ctx.moveTo(gx - side * eyeR * 1.22, eyeY - eyeR * 0.36);
        ctx.quadraticCurveTo(
          gx + side * eyeR * 0.25,
          eyeY - eyeR * (effectiveEyewear === 'cat-eye-rose' ? 0.98 : 0.84),
          gx + side * eyeR * (effectiveEyewear === 'cat-eye-rose' ? 1.56 : 1.38),
          eyeY - eyeR * (effectiveEyewear === 'cat-eye-rose' ? 0.62 : 0.34)
        );
        ctx.quadraticCurveTo(
          gx + side * eyeR * 1.24,
          eyeY + eyeR * 0.96,
          gx,
          eyeY + eyeR * 0.88
        );
        ctx.quadraticCurveTo(
          gx - side * eyeR * 1.16,
          eyeY + eyeR * 0.84,
          gx - side * eyeR * 1.22,
          eyeY - eyeR * 0.36
        );
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Diagonal glossy glass glare slash
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = r * 0.032;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx - eyeR * 0.55, eyeY - eyeR * 0.45);
        ctx.lineTo(gx - eyeR * 0.05, eyeY + eyeR * 0.42);
        ctx.stroke();

        if (effectiveEyewear === 'diamond-rimless') {
          drawDiamondGem(ctx, gx + side * eyeR * 1.28, eyeY - eyeR * 0.28, r * 0.042, '#FFFFFF');
        }
        if (effectiveEyewear === 'pearl-chain') {
          for (let p = 0; p < 5; p += 1) {
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = '#D9B2A8';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(
              gx + side * eyeR * (1.28 + p * 0.02),
              eyeY + eyeR * (0.1 + p * 0.32),
              r * 0.03,
              0,
              Math.PI * 2
            );
            ctx.fill();
            ctx.stroke();
          }
        }
      }
    }
    // Delicate rose-gold nose bridge bar
    ctx.strokeStyle = '#E9B199';
    ctx.lineWidth = Math.max(2.5, r * 0.022);
    ctx.beginPath();
    ctx.moveTo(cx - eyeSpanX + eyeR * 1.15, eyeY - eyeR * 0.14);
    ctx.quadraticCurveTo(cx, eyeY - eyeR * 0.32, cx + eyeSpanX - eyeR * 1.15, eyeY - eyeR * 0.14);
    ctx.stroke();
    ctx.restore();
  }

  // 11. UPGRADED 3D COUTURE HEADPIECES (ROYAL CROWN / SILK BOW / STARLIGHT CLIPS)
  if (params.accessoryId === 'royal-crown') {
    const cyCrown = cy - fh * 0.96;
    const crownGrad = ctx.createLinearGradient(cx - r * 0.48, cyCrown - r * 0.42, cx + r * 0.48, cyCrown + r * 0.06);
    crownGrad.addColorStop(0, '#FFF5E8');
    crownGrad.addColorStop(0.45, '#F0B69F');
    crownGrad.addColorStop(0.8, '#C97B63');
    crownGrad.addColorStop(1, '#FCE1D0');
    ctx.fillStyle = crownGrad;
    ctx.strokeStyle = '#8F4C3C';
    ctx.lineWidth = Math.max(2, r * 0.015);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.46, cyCrown + r * 0.04);
    ctx.lineTo(cx - r * 0.34, cyCrown - r * 0.32);
    ctx.lineTo(cx - r * 0.16, cyCrown - r * 0.12);
    ctx.lineTo(cx, cyCrown - r * 0.46);
    ctx.lineTo(cx + r * 0.16, cyCrown - r * 0.12);
    ctx.lineTo(cx + r * 0.34, cyCrown - r * 0.32);
    ctx.lineTo(cx + r * 0.46, cyCrown + r * 0.04);
    ctx.quadraticCurveTo(cx, cyCrown + r * 0.12, cx - r * 0.46, cyCrown + r * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown ruby centerpiece + pearl spire tips + sparkle!
    drawDiamondGem(ctx, cx, cyCrown - r * 0.12, r * 0.068, '#FF5C94');
    for (const [px, py] of [
      [cx - r * 0.34, cyCrown - r * 0.34],
      [cx, cyCrown - r * 0.48],
      [cx + r * 0.34, cyCrown - r * 0.34],
    ]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
    drawFourPointStar(ctx, cx, cyCrown - r * 0.52, r * 0.12, '#FFF9ED');
  } else if (params.accessoryId === 'velvet-bow') {
    const by = cy - fh * 0.98;
    const bowGrad = ctx.createLinearGradient(cx - r * 0.55, by - r * 0.25, cx + r * 0.55, by + r * 0.2);
    bowGrad.addColorStop(0, '#FFD0E3');
    bowGrad.addColorStop(0.5, '#E45C90');
    bowGrad.addColorStop(1, '#A62D5A');
    ctx.fillStyle = bowGrad;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.3, by, r * 0.32, r * 0.18, -0.22, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.3, by, r * 0.32, r * 0.18, 0.22, 0, Math.PI * 2);
    ctx.fill();
    drawDiamondGem(ctx, cx, by, r * 0.088, '#FFF0F5');
  } else if (params.accessoryId === 'starlight-clips') {
    for (const [ox, oy, sr] of [
      [-0.68, -0.76, 0.12],
      [-0.5, -0.88, 0.095],
      [0.66, -0.76, 0.12],
    ]) {
      drawFourPointStar(ctx, cx + ox * fw, cy + oy * fh, sr * r, '#FBE2D0');
      drawFourPointStar(ctx, cx + ox * fw, cy + oy * fh, sr * r * 0.62, '#FFFFFF');
    }
  }

  // 11B. EXTRA HEAD BLING (HEADPHONES / ANGEL HALO / BUTTERFLIES / SILK HEADSCARF)
  drawExtraHeadBling(ctx, cx, cy, r, fw, fh, style.extraBlingId, t);

  // 11C. ICONIC HAND PROPS PEEKING INTO LOWER-RIGHT FOREGROUND
  drawHandProp(ctx, cx, cy, r, skin.skinHex, lipShade.hex, style.handPropId, t);

  // 12. MAGIC ROSE-GOLD GLITTER REVEAL FLASH OVERLAY (during selfie transform!)
  if (layerMode === 'full' && animState.revealFlash > 0.01) {
    const f = Math.min(1, animState.revealFlash);
    const ringR = size * (0.2 + (1 - f) * 0.52);
    ctx.save();
    ctx.fillStyle = `rgba(255, 240, 248, ${f * 0.62})`;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = `rgba(245, 180, 155, ${f * 0.85})`;
    ctx.lineWidth = size * 0.014 * f;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 10; i += 1) {
      const ang = (i / 10) * Math.PI * 2 + (1 - f) * 1.4;
      const sx = cx + Math.cos(ang) * ringR;
      const sy = cy + Math.sin(ang) * ringR;
      drawFourPointStar(ctx, sx, sy, size * 0.036 * f, '#FFFFFF');
    }
    ctx.restore();
  }
}

