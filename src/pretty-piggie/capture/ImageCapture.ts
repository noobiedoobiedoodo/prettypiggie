import { CharacterParameters } from '../character/CharacterParameters';
import {
  MagazineCoverConfig,
  createDefaultMagazineCoverConfig,
  resolveMagazineCoverCopy,
  sanitizeIssueNumber,
} from '../character/MagazineCoverConfig';
import {
  PiggieStyleExtras,
  computePiggiePersona,
  createDefaultStyleExtras,
} from '../character/StyleExtras';
import { getMakeupPreset } from '../makeup/MakeupPresets';
import { renderPrettyPiggie2DFallback } from '../rendering/CanvasFallback';

export type PiggieSocialFormat = '9:16' | '1:1' | '4:5';

export interface ExportedPiggieCreation {
  blob: Blob;
  dataUrl: string;
  fileName: string;
  width: number;
  height: number;
  format: PiggieSocialFormat;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image for export'));
    img.src = src;
  });
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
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

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  verticalBias = 0.42
) {
  const srcRatio = srcW / Math.max(1, srcH);
  const dstRatio = dw / Math.max(1, dh);
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcRatio > dstRatio) {
    sw = srcH * dstRatio;
    sx = (srcW - sw) * 0.5;
  } else {
    sh = srcW / dstRatio;
    sy = (srcH - sh) * verticalBias;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontBuilder: (px: number) => string,
  baseSizePx: number,
  minSizePx = 14
) {
  let size = baseSizePx;
  ctx.font = fontBuilder(size);
  while (size > minSizePx && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = fontBuilder(size);
  }
  ctx.fillText(text, x, y, maxWidth);
  return size;
}

function drawMagazineBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  issueLabel: string,
  tintBg = 'rgba(255, 255, 255, 0.94)'
) {
  ctx.save();
  ctx.fillStyle = tintBg;
  roundedRect(ctx, x, y, w, h, Math.round(h * 0.12));
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 11, 21, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top edition strip text
  ctx.fillStyle = '#260B15';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `800 ${Math.max(9, Math.round(h * 0.145))}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.fillText(issueLabel, x + w * 0.5, y + h * 0.08, w * 0.92);

  // Authentic deterministic UPC bar pattern
  const pattern = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 1, 2, 2, 1, 3, 1, 2];
  const barAreaX = x + w * 0.09;
  const barAreaW = w * 0.82;
  const barTop = y + h * 0.3;
  const barH = h * 0.48;
  const totalUnits = pattern.reduce((acc, v) => acc + v + 1, 0);
  const unitW = barAreaW / totalUnits;
  let curX = barAreaX;

  ctx.fillStyle = '#1E0810';
  for (let i = 0; i < pattern.length; i += 1) {
    const bw = pattern[i] * unitW;
    ctx.fillRect(curX, barTop, Math.max(1.2, bw), barH);
    curX += bw + unitW * (i % 3 === 0 ? 1.15 : 0.9);
  }

  ctx.fillStyle = '#5D2338';
  ctx.textBaseline = 'bottom';
  ctx.font = `700 ${Math.max(8, Math.round(h * 0.125))}px "Courier New", monospace`;
  ctx.fillText('0 77724 88801 9', x + w * 0.5, y + h * 0.94, w * 0.88);
  ctx.restore();
}

function drawSwatchRow(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  swatches: Array<{ name: string; hex: string }>,
  dotR: number,
  darkBg = false
) {
  const dotGap = dotR * 2.9;
  const startX = centerX - ((swatches.length - 1) * dotGap) / 2;
  for (let i = 0; i < swatches.length; i += 1) {
    const dx = startX + i * dotGap;
    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.92)' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(dx, centerY, dotR + 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = swatches[i].hex;
    ctx.beginPath();
    ctx.arc(dx, centerY, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.58)';
    ctx.beginPath();
    ctx.arc(dx - dotR * 0.26, centerY - dotR * 0.26, dotR * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBeforePolaroidInset(
  ctx: CanvasRenderingContext2D,
  beforeImg: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(-0.07);
  ctx.shadowColor = 'rgba(38, 11, 21, 0.34)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#FFFFFF';
  roundedRect(ctx, -w / 2, -h / 2, w, h, Math.round(w * 0.08));
  ctx.fill();
  ctx.shadowColor = 'transparent';

  const pad = Math.round(w * 0.065);
  const photoH = Math.round(h * 0.76);
  ctx.save();
  roundedRect(ctx, -w / 2 + pad, -h / 2 + pad, w - pad * 2, photoH, Math.round(w * 0.045));
  ctx.clip();
  drawCover(
    ctx,
    beforeImg,
    beforeImg.naturalWidth,
    beforeImg.naturalHeight,
    -w / 2 + pad,
    -h / 2 + pad,
    w - pad * 2,
    photoH,
    0.28
  );
  ctx.restore();

  ctx.fillStyle = '#7C2344';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.max(12, Math.round(w * 0.085))}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.fillText('BEFORE', 0, h / 2 - (h - photoH - pad) * 0.52);
  ctx.restore();
}

function drawStarburstSticker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  topText: string,
  botText: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.16);
  ctx.shadowColor = 'rgba(92, 16, 52, 0.32)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;

  const spikes = 16;
  const innerR = outerR * 0.78;
  const grad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
  grad.addColorStop(0, '#FF4D94');
  grad.addColorStop(0.55, '#FF8AC0');
  grad.addColorStop(1, '#FFD480');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(3, outerR * 0.055);
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i += 1) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / spikes;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(outerR * 0.25)}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.fillText(topText, 0, -outerR * 0.14, outerR * 1.35);
  ctx.font = `800 ${Math.round(outerR * 0.19)}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.fillText(botText, 0, outerR * 0.17, outerR * 1.3);
  ctx.restore();
}

function drawCtaPill(
  ctx: CanvasRenderingContext2D,
  width: number,
  centerY: number,
  sideMargin: number,
  isStory: boolean,
  variant: 'obsidian-gold' | 'y2k-chrome' | 'minimal-rose'
) {
  const ctaText = 'MAKE YOURS FREE  →  PRETTYPIGGIE.COM';
  const fontSize = Math.round(width * (isStory ? 0.022 : 0.019));
  ctx.font = `800 ${fontSize}px "Avenir Next", "Segoe UI", sans-serif`;
  const ctaW = Math.min(
    width - sideMargin * 1.35,
    Math.round(ctx.measureText(ctaText).width + width * 0.086)
  );
  const ctaH = Math.round(width * (isStory ? 0.058 : 0.049));
  const ctaX = Math.round((width - ctaW) / 2);
  const ctaY = Math.round(centerY - ctaH / 2);

  ctx.save();
  if (variant === 'y2k-chrome') {
    const g = ctx.createLinearGradient(ctaX, ctaY, ctaX + ctaW, ctaY + ctaH);
    g.addColorStop(0, '#D92E7B');
    g.addColorStop(0.5, '#FF6CB0');
    g.addColorStop(1, '#B31F65');
    ctx.fillStyle = g;
    roundedRect(ctx, ctaX, ctaY, ctaW, ctaH, ctaH / 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (variant === 'minimal-rose') {
    ctx.fillStyle = '#260B15';
    roundedRect(ctx, ctaX, ctaY, ctaW, ctaH, ctaH / 2);
    ctx.fill();
  } else {
    const g = ctx.createLinearGradient(ctaX, ctaY, ctaX + ctaW, ctaY);
    g.addColorStop(0, '#260B15');
    g.addColorStop(0.5, '#6C1E3A');
    g.addColorStop(1, '#260B15');
    ctx.fillStyle = g;
    roundedRect(ctx, ctaX, ctaY, ctaW, ctaH, ctaH / 2);
    ctx.fill();
    const borderG = ctx.createLinearGradient(ctaX, ctaY, ctaX + ctaW, ctaY);
    borderG.addColorStop(0, '#F5CEBE');
    borderG.addColorStop(0.5, '#FFF0E6');
    borderG.addColorStop(1, '#E5A999');
    ctx.strokeStyle = borderG;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.fillStyle = '#FFF8FA';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ctaText, width / 2, ctaY + ctaH / 2 + 1);
  ctx.restore();
}

/**
 * Generates authentic, viral, 3D-depth Personalized Magazine Covers & Collector Cards
 * across 4 switchable templates (`vogue-atelier`, `y2k-pop-icon`, `holo-collector`,
 * `minimal-editorial`) in 9:16 (1080×1920), 1:1 (1080×1080), and 4:5 (1200×1500).
 *
 * 100% browser-local & zero-cost: personal name, headline, zodiac, and issue number
 * are rendered directly onto the user's PNG and are NEVER sent to any server.
 */
export async function exportBrandedPiggiePng(params: {
  characterSnapshotDataUrl: string;
  characterParams: CharacterParameters;
  format: PiggieSocialFormat;
  extras?: PiggieStyleExtras;
  coverConfig?: MagazineCoverConfig;
  backdropSnapshotDataUrl?: string | null;
  characterTransparentDataUrl?: string | null;
  displayName?: string;
  originalSelfieDataUrl?: string | null;
  includeBeforeAfter?: boolean;
  matchedSwatches?: Array<{ name: string; hex: string }>;
}): Promise<ExportedPiggieCreation> {
  const isStory = params.format === '9:16';
  const isFourFive = params.format === '4:5';
  const width = isFourFive ? 1200 : 1080;
  const height = isStory ? 1920 : isFourFive ? 1500 : 1080;

  const preset = getMakeupPreset(params.characterParams.collectionId);
  const style =
    params.extras ??
    createDefaultStyleExtras(params.characterParams.collectionId);
  const persona = computePiggiePersona(params.characterParams, style);

  const baseConfig = params.coverConfig ?? createDefaultMagazineCoverConfig();
  const effectiveConfig: MagazineCoverConfig = {
    ...baseConfig,
    displayName: baseConfig.displayName || params.displayName || '',
  };
  const copy = resolveMagazineCoverCopy(effectiveConfig, persona, preset.name);
  const issueNum = sanitizeIssueNumber(effectiveConfig.issueNumber);

  const swatches =
    params.matchedSwatches && params.matchedSwatches.length > 0
      ? params.matchedSwatches.slice(0, 4)
      : [
          { name: 'Lid', hex: preset.eyeshadowPrimaryHex },
          { name: 'Blush', hex: preset.blushHex },
          {
            name: 'Lip',
            hex:
              preset.lipShades[params.characterParams.lipShadeIndex || 0]
                ?.hex || '#C84673',
          },
          { name: 'Glow', hex: preset.highlighterHex },
        ];

  const isDarkBackdrop =
    style.backdropId === 'diamond-runway' || style.backdropId === 'velvet-neon';

  // Resolve full portrait + separate backdrop & transparent doll canvases for true 3D-depth covers!
  let backdropSource: CanvasImageSource | null = null;
  let backdropW = 1024;
  let backdropH = 1024;
  let transparentDollSource: CanvasImageSource | null = null;
  let transparentDollW = 1024;
  let transparentDollH = 1024;

  if (params.backdropSnapshotDataUrl && params.characterTransparentDataUrl) {
    try {
      const [bgImg, fgImg] = await Promise.all([
        loadImg(params.backdropSnapshotDataUrl),
        loadImg(params.characterTransparentDataUrl),
      ]);
      backdropSource = bgImg;
      backdropW = bgImg.naturalWidth;
      backdropH = bgImg.naturalHeight;
      transparentDollSource = fgImg;
      transparentDollW = fgImg.naturalWidth;
      transparentDollH = fgImg.naturalHeight;
    } catch {
      backdropSource = null;
      transparentDollSource = null;
    }
  }

  if (!backdropSource || !transparentDollSource) {
    // Instantly synthesize pixel-perfect layered backdrop + transparent character offscreen (0 cost!)
    const staticAnim = { timeSec: 0.5, blinkAmount: 0, revealFlash: 0 };
    const bgCanvas = document.createElement('canvas');
    renderPrettyPiggie2DFallback(
      bgCanvas,
      params.characterParams,
      1024,
      style,
      staticAnim,
      'backdrop-only'
    );
    const fgCanvas = document.createElement('canvas');
    renderPrettyPiggie2DFallback(
      fgCanvas,
      params.characterParams,
      1024,
      style,
      staticAnim,
      'character-only'
    );
    backdropSource = bgCanvas;
    backdropW = 1024;
    backdropH = 1024;
    transparentDollSource = fgCanvas;
    transparentDollW = 1024;
    transparentDollH = 1024;
  }

  let beforeImg: HTMLImageElement | null = null;
  if (params.includeBeforeAfter && params.originalSelfieDataUrl) {
    try {
      beforeImg = await loadImg(params.originalSelfieDataUrl);
    } catch {
      beforeImg = null;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const template = effectiveConfig.templateId;
  const sideMargin = Math.round(width * 0.056);

  // ==========================================================================
  // TEMPLATE 1 & 2: AUTHENTIC 3D-DEPTH FULL-BLEED MAGAZINE COVERS
  // (`vogue-atelier` & `y2k-pop-icon`) — MASTHEAD LAYERED BEHIND DOLL'S CROWN!
  // ==========================================================================
  if (template === 'vogue-atelier' || template === 'y2k-pop-icon') {
    const isY2K = template === 'y2k-pop-icon';

    // 1. Full-bleed Luxury Studio Backdrop
    drawCover(ctx, backdropSource, backdropW, backdropH, 0, 0, width, height, 0.45);

    // Subtle top editorial light veil so giant masthead reads razor-sharp
    const topVeil = ctx.createLinearGradient(0, 0, 0, height * 0.34);
    if (isDarkBackdrop) {
      topVeil.addColorStop(0, 'rgba(20, 4, 14, 0.54)');
      topVeil.addColorStop(1, 'rgba(20, 4, 14, 0)');
    } else {
      topVeil.addColorStop(0, 'rgba(255, 248, 251, 0.56)');
      topVeil.addColorStop(1, 'rgba(255, 248, 251, 0)');
    }
    ctx.fillStyle = topVeil;
    ctx.fillRect(0, 0, width, height * 0.34);

    // Top Editorial Ticker Line ("♏ SCORPIO EDITION • PRETTYPIGGIE.COM • 99.6% ICONIC")
    const tickerY = Math.round(height * (isStory ? 0.042 : 0.044));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isDarkBackdrop ? '#FCE7D6' : '#52152E';
    ctx.font = `800 ${Math.round(width * 0.0175)}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText(
      `${copy.editionBadge}   •   ${persona.glamScore.toUpperCase()}   •   PRETTYPIGGIE.COM`,
      width * 0.5,
      tickerY,
      width - sideMargin * 2
    );

    // Delicate editorial hairline under ticker
    ctx.strokeStyle = isDarkBackdrop
      ? 'rgba(245, 206, 190, 0.48)'
      : 'rgba(130, 38, 72, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sideMargin, tickerY + Math.round(height * 0.018));
    ctx.lineTo(width - sideMargin, tickerY + Math.round(height * 0.018));
    ctx.stroke();

    // 2. GIANT EDITORIAL MASTHEAD ("PRETTY PIGGIE") LAYERED BEHIND THE DOLL!
    const mastheadY = Math.round(
      height * (isStory ? 0.148 : isFourFive ? 0.15 : 0.148)
    );
    const mastheadMaxW = width - sideMargin * 1.4;
    const mastheadBasePx = Math.round(
      width * (isY2K ? 0.148 : isStory ? 0.138 : 0.134)
    );

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (isY2K) {
      // Y2K Glossy Bubblegum Chrome-Outlined Pop Masthead
      ctx.font = `900 italic ${mastheadBasePx}px "Trebuchet MS", "Arial Black", Impact, sans-serif`;
      const measured = ctx.measureText('PRETTY PIGGIE').width;
      const sx = Math.min(1, mastheadMaxW / Math.max(1, measured));
      ctx.translate(width * 0.5, mastheadY);
      ctx.scale(sx, isStory ? 1.24 : 1.08);

      // Hot-pink 3D offset drop shadow
      ctx.fillStyle = 'rgba(182, 22, 92, 0.55)';
      ctx.fillText('PRETTY PIGGIE', 7, 10);

      // Crisp white sticker outline
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(10, Math.round(width * 0.015));
      ctx.lineJoin = 'round';
      ctx.strokeText('PRETTY PIGGIE', 0, 0);

      // Chrome-pink pop gradient fill
      const y2kGrad = ctx.createLinearGradient(0, -mastheadBasePx * 0.5, 0, mastheadBasePx * 0.5);
      y2kGrad.addColorStop(0, '#FFF5FA');
      y2kGrad.addColorStop(0.32, '#FF7EC0');
      y2kGrad.addColorStop(0.65, '#E0297F');
      y2kGrad.addColorStop(1, '#FFABD6');
      ctx.fillStyle = y2kGrad;
      ctx.fillText('PRETTY PIGGIE', 0, 0);
    } else {
      // High-Fashion Vogue Atelier Bodoni/Didot Masthead
      ctx.font = `700 ${mastheadBasePx}px Georgia, "Bodoni MT", "Times New Roman", serif`;
      const measured = ctx.measureText('PRETTY PIGGIE').width;
      const sx = Math.min(1, mastheadMaxW / Math.max(1, measured));
      ctx.translate(width * 0.5, mastheadY);
      ctx.scale(sx, isStory ? 1.32 : 1.14);

      if (isDarkBackdrop) {
        const goldMast = ctx.createLinearGradient(0, -mastheadBasePx * 0.5, 0, mastheadBasePx * 0.5);
        goldMast.addColorStop(0, '#FFF9F4');
        goldMast.addColorStop(0.5, '#F5CEBE');
        goldMast.addColorStop(1, '#E69F8E');
        ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = goldMast;
      } else {
        ctx.shadowColor = 'rgba(255, 255, 255, 0.72)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#260B15';
      }
      ctx.fillText('PRETTY PIGGIE', 0, 0);
    }
    ctx.restore();

    // 3. FOREGROUND TRANSPARENT DOLL — CROWN & EARS NATURALLY OVERLAP THE MASTHEAD!
    const dollSize = Math.round(
      width * (isStory ? 1.24 : isFourFive ? 1.08 : 0.95)
    );
    const dollX = Math.round((width - dollSize) / 2);
    const dollY = Math.round(
      height * (isStory ? 0.068 : isFourFive ? 0.048 : 0.036)
    );
    ctx.drawImage(
      transparentDollSource,
      0,
      0,
      transparentDollW,
      transparentDollH,
      dollX,
      dollY,
      dollSize,
      dollSize
    );

    // 4. Optional "BEFORE" Polaroid Cameo (when Before/After toggle enabled)
    if (beforeImg) {
      const polW = Math.round(width * (isStory ? 0.24 : 0.21));
      const polH = Math.round(polW * 1.24);
      drawBeforePolaroidInset(
        ctx,
        beforeImg,
        sideMargin * 0.85,
        Math.round(height * (isStory ? 0.225 : 0.21)),
        polW,
        polH
      );
    }

    // 5. Left & Right Personalized Editorial Coverlines (Zodiac + Beauty Era)
    // Positioned cleanly higher on outer flanks (never colliding with lower-right hand props!)
    const drawSideCoverline = (
      align: 'left' | 'right',
      eyebrow: string,
      body: string,
      topY: number
    ) => {
      const boxW = Math.round(width * (isStory ? 0.28 : 0.255));
      const boxX = align === 'left' ? sideMargin : width - sideMargin - boxW;
      const boxPadX = Math.round(width * 0.015);
      const boxPadY = Math.round(height * 0.008);

      ctx.save();
      if (isY2K) {
        ctx.fillStyle = 'rgba(38, 11, 21, 0.78)';
        const boxH = Math.round(height * (isStory ? 0.058 : 0.072));
        roundedRect(ctx, boxX, topY, boxW, boxH, Math.round(boxH * 0.2));
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 168, 216, 0.88)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        // Authentic borderless Vogue editorial coverline with crisp shadow legibility
        ctx.shadowColor = isDarkBackdrop
          ? 'rgba(12, 2, 8, 0.85)'
          : 'rgba(255, 250, 252, 0.92)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 2;
      }

      const textX = align === 'left' ? boxX + boxPadX : boxX + boxW - boxPadX;
      ctx.textAlign = align;
      ctx.textBaseline = 'top';
      ctx.fillStyle =
        isY2K || isDarkBackdrop ? '#F7C9B8' : '#8F234B';
      ctx.font = `900 ${Math.round(width * 0.0165)}px "Avenir Next", "Segoe UI", sans-serif`;
      ctx.fillText(eyebrow, textX, topY + boxPadY, boxW - boxPadX * 2);

      ctx.fillStyle = isY2K || isDarkBackdrop ? '#FFFFFF' : '#260B15';
      ctx.font = isY2K
        ? `800 italic ${Math.round(width * 0.0195)}px "Trebuchet MS", sans-serif`
        : `700 ${Math.round(width * 0.0205)}px Georgia, serif`;
      ctx.fillText(
        body,
        textX,
        topY + boxPadY + Math.round(width * 0.024),
        boxW - boxPadX * 2
      );
      ctx.restore();
    };

    const hasHandProp = style.handPropId !== 'none';
    const leftLineY = Math.round(
      height * (isStory ? 0.49 : isFourFive ? 0.48 : 0.46)
    );
    const rightLineY = Math.round(
      height *
        (hasHandProp
          ? isStory
            ? 0.415
            : isFourFive
            ? 0.41
            : 0.39
          : isStory
          ? 0.49
          : isFourFive
          ? 0.48
          : 0.46)
    );
    drawSideCoverline('left', copy.leftFeatureLabel, copy.leftFeatureText, leftLineY);

    if (isY2K) {
      // Iconic Tilted Starburst Sticker top-right flanking crown!
      drawStarburstSticker(
        ctx,
        width - sideMargin - Math.round(width * 0.088),
        Math.round(height * (isStory ? 0.255 : 0.265)),
        Math.round(width * (isStory ? 0.095 : 0.084)),
        '100%',
        'ICONIC!'
      );
      drawSideCoverline('right', copy.rightFeatureLabel, copy.rightFeatureText, rightLineY);
    } else {
      drawSideCoverline('right', copy.rightFeatureLabel, copy.rightFeatureText, rightLineY);
    }

    // 6. Silky Bottom Editorial Scrim so Starring Name, Headline, Barcode & CTA pop!
    const scrimTop = Math.round(height * (isStory ? 0.64 : isFourFive ? 0.63 : 0.61));
    const botScrim = ctx.createLinearGradient(0, scrimTop, 0, height);
    botScrim.addColorStop(0, 'rgba(32, 8, 19, 0)');
    botScrim.addColorStop(0.32, 'rgba(32, 8, 19, 0.72)');
    botScrim.addColorStop(0.7, 'rgba(28, 7, 17, 0.9)');
    botScrim.addColorStop(1, 'rgba(22, 5, 13, 0.96)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, scrimTop, width, height - scrimTop);

    // 7. STARRING {USER NAME / ARCHETYPE} + CUSTOM COVER HEADLINE
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const starringEyebrowY = Math.round(height * (isStory ? 0.715 : isFourFive ? 0.708 : 0.695));
    ctx.fillStyle = isY2K ? '#FFA4D2' : '#F5CEBE';
    ctx.font = `800 ${Math.round(width * 0.019)}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText(
      `✦  STARRING  ·  ${preset.name.toUpperCase()}  ✦`,
      width * 0.5,
      starringEyebrowY
    );

    const nameY = Math.round(height * (isStory ? 0.758 : isFourFive ? 0.754 : 0.748));
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#FFFFFF';
    drawFittedText(
      ctx,
      copy.starringName,
      width * 0.5,
      nameY,
      width - sideMargin * 2,
      (px) =>
        isY2K
          ? `900 italic ${px}px "Trebuchet MS", "Arial Black", sans-serif`
          : `700 ${px}px Georgia, "Bodoni MT", serif`,
      Math.round(width * (isStory ? 0.072 : isFourFive ? 0.064 : 0.058)),
      26
    );
    ctx.restore();

    // Custom Cover Headline Quote
    const headlineY = Math.round(height * (isStory ? 0.802 : isFourFive ? 0.802 : 0.804));
    ctx.fillStyle = isY2K ? '#FFE3F2' : '#FCE5EC';
    drawFittedText(
      ctx,
      `“${copy.headline}”`,
      width * 0.5,
      headlineY,
      width - sideMargin * 2.2,
      (px) => `italic 600 ${px}px Georgia, serif`,
      Math.round(width * (isStory ? 0.032 : 0.028)),
      16
    );

    // 8. Authentic Newsstand Barcode (Left) + Matched Vault Swatches (Right)
    const metaRowY = Math.round(height * (isStory ? 0.862 : isFourFive ? 0.862 : 0.868));
    const barcodeW = Math.round(width * (isStory ? 0.24 : 0.22));
    const barcodeH = Math.round(height * (isStory ? 0.056 : isFourFive ? 0.068 : 0.078));
    drawMagazineBarcode(
      ctx,
      sideMargin,
      Math.round(metaRowY - barcodeH / 2),
      barcodeW,
      barcodeH,
      copy.issueLabel,
      isY2K ? 'rgba(255, 240, 248, 0.95)' : 'rgba(255, 255, 255, 0.94)'
    );

    // Matched Vault Swatch Cluster (Right side)
    const swatchCenterX = width - sideMargin - Math.round(width * 0.145);
    ctx.fillStyle = '#F5CEBE';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(width * 0.0145)}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText('MATCHED SHADES', swatchCenterX, metaRowY - Math.round(width * 0.025));
    drawSwatchRow(
      ctx,
      swatchCenterX,
      metaRowY + Math.round(width * 0.012),
      swatches,
      Math.round(width * (isStory ? 0.0155 : 0.0135)),
      true
    );

    // 9. Unmistakable Viral Discovery CTA Pill + Hashtag
    drawCtaPill(
      ctx,
      width,
      Math.round(height * (isStory ? 0.928 : isFourFive ? 0.932 : 0.94)),
      sideMargin,
      isStory,
      isY2K ? 'y2k-chrome' : 'obsidian-gold'
    );

    ctx.fillStyle = 'rgba(255, 224, 236, 0.88)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(width * (isStory ? 0.0175 : 0.0155))}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText(
      `#MyPrettyPiggie   •   ${persona.vibeTags.join(' · ')}`,
      width * 0.5,
      Math.round(height * (isStory ? 0.968 : 0.974))
    );

    // Delicate rose-gold editorial outer frame border
    ctx.strokeStyle = isY2K
      ? 'rgba(255, 255, 255, 0.72)'
      : 'rgba(245, 206, 190, 0.56)';
    ctx.lineWidth = Math.max(3, Math.round(width * 0.0038));
    const frameInset = Math.round(width * 0.02);
    roundedRect(
      ctx,
      frameInset,
      frameInset,
      width - frameInset * 2,
      height - frameInset * 2,
      Math.round(width * 0.026)
    );
    ctx.stroke();
  } else if (template === 'holo-collector') {
    // ========================================================================
    // TEMPLATE 3: HOLO COLLECTOR TRADING CARD + GLAM STAT BARS
    // ========================================================================
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#FFF8FB');
    bg.addColorStop(0.35, preset.backdropTopHex);
    bg.addColorStop(0.75, preset.backdropBottomHex);
    bg.addColorStop(1, '#F2B8CC');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Iridescent holographic prism sheen
    const prism = ctx.createLinearGradient(0, height * 0.1, width, height * 0.9);
    prism.addColorStop(0, 'rgba(255,255,255,0)');
    prism.addColorStop(0.4, 'rgba(255,255,255,0.34)');
    prism.addColorStop(0.55, 'rgba(218,196,255,0.28)');
    prism.addColorStop(0.7, 'rgba(255,232,190,0.24)');
    prism.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = prism;
    ctx.fillRect(0, 0, width, height);

    const foilGrad = ctx.createLinearGradient(0, 0, width, height);
    foilGrad.addColorStop(0, '#F5CEBE');
    foilGrad.addColorStop(0.3, '#C97B63');
    foilGrad.addColorStop(0.55, '#FFF0E6');
    foilGrad.addColorStop(0.8, '#B85A7A');
    foilGrad.addColorStop(1, '#E5A999');

    const outerPad = Math.round(width * 0.024);
    ctx.strokeStyle = foilGrad;
    ctx.lineWidth = Math.max(5, Math.round(width * 0.0052));
    roundedRect(ctx, outerPad, outerPad, width - outerPad * 2, height - outerPad * 2, Math.round(width * 0.04));
    ctx.stroke();

    const innerPad = outerPad + Math.round(width * 0.012);
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 2;
    roundedRect(ctx, innerPad, innerPad, width - innerPad * 2, height - innerPad * 2, Math.round(width * 0.032));
    ctx.stroke();

    drawSparkle(ctx, width * 0.056, height * 0.048, width * 0.015, '#C97B63');
    drawSparkle(ctx, width * 0.944, height * 0.048, width * 0.015, '#C97B63');
    drawSparkle(ctx, width * 0.056, height * 0.954, width * 0.015, '#A6335A');
    drawSparkle(ctx, width * 0.944, height * 0.954, width * 0.017, '#C97B63');

    const cardMargin = Math.round(width * 0.064);
    const headerH = Math.round(height * (isStory ? 0.1 : isFourFive ? 0.106 : 0.12));
    const footerH = Math.round(height * (isStory ? 0.305 : isFourFive ? 0.315 : 0.345));
    const stageX = cardMargin;
    const stageY = headerH;
    const stageW = width - cardMargin * 2;
    const stageH = height - headerH - footerH;

    // Header: Crest + Starring Name + Serial Nº Badge
    try {
      const logo = await loadImg('/brand/prettypiggie-logo.png');
      const logoSize = Math.round(headerH * 0.56);
      const lx = cardMargin;
      const ly = Math.round((headerH - logoSize) * 0.5) + 6;
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx + logoSize / 2, ly + logoSize / 2, logoSize / 2 + 4, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E5A999';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(logo, lx + 4, ly + 4, logoSize - 8, logoSize - 8);
      ctx.restore();

      ctx.fillStyle = '#260B15';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      drawFittedText(
        ctx,
        copy.starringName,
        lx + logoSize + 18,
        ly + logoSize * 0.36,
        width * 0.48,
        (px) => `700 ${px}px Georgia, "Bodoni MT", serif`,
        Math.round(width * 0.032),
        18
      );
      ctx.fillStyle = '#9C2B54';
      ctx.font = `800 ${Math.round(width * 0.015)}px "Avenir Next", "Segoe UI", sans-serif`;
      ctx.fillText(
        `${copy.editionBadge}  •  #PP-${issueNum}`,
        lx + logoSize + 18,
        ly + logoSize * 0.74
      );
    } catch {
      ctx.fillStyle = '#260B15';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(width * 0.032)}px Georgia, serif`;
      ctx.fillText(copy.starringName, cardMargin, headerH * 0.54);
    }

    // Collection rarity pill (Top-Right)
    const pillLabel = `${persona.glamScore.toUpperCase()}`;
    ctx.font = `800 ${Math.round(width * 0.0165)}px "Avenir Next", "Segoe UI", sans-serif`;
    const pillW = Math.round(ctx.measureText(pillLabel).width + width * 0.048);
    const pillH = Math.round(width * 0.046);
    const pillX = width - cardMargin - pillW;
    const pillY = Math.round((headerH - pillH) * 0.5) + 6;
    ctx.fillStyle = '#260B15';
    roundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.strokeStyle = '#E5A999';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFF8FA';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillLabel, pillX + pillW / 2, pillY + pillH / 2 + 1);

    // Portrait aperture
    const fullImg = await loadImg(params.characterSnapshotDataUrl);
    ctx.save();
    ctx.shadowColor = 'rgba(74, 24, 41, 0.24)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#FFFFFF';
    roundedRect(ctx, stageX, stageY, stageW, stageH, 38);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundedRect(ctx, stageX, stageY, stageW, stageH, 38);
    ctx.clip();
    drawCover(ctx, fullImg, fullImg.naturalWidth, fullImg.naturalHeight, stageX, stageY, stageW, stageH, 0.42);
    if (beforeImg) {
      const polW = Math.round(stageW * 0.28);
      const polH = Math.round(polW * 1.24);
      drawBeforePolaroidInset(ctx, beforeImg, stageX + 24, stageY + 24, polW, polH);
    }
    ctx.restore();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(6, Math.round(width * 0.0065));
    roundedRect(ctx, stageX, stageY, stageW, stageH, 38);
    ctx.stroke();

    // Footer: Archetype + Headline + 3 Glossy Glam Stat Bars + Swatches + CTA!
    const fTop = stageY + stageH;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#260B15';
    drawFittedText(
      ctx,
      `✦  ${persona.title}  ✦`,
      width * 0.5,
      fTop + footerH * 0.13,
      width - cardMargin * 2,
      (px) => `700 ${px}px Georgia, "Bodoni MT", serif`,
      Math.round(width * (isStory ? 0.04 : 0.033)),
      20
    );

    ctx.fillStyle = '#7C2344';
    drawFittedText(
      ctx,
      `“${copy.headline}”`,
      width * 0.5,
      fTop + footerH * 0.25,
      width - cardMargin * 2,
      (px) => `italic 600 ${px}px Georgia, serif`,
      Math.round(width * (isStory ? 0.025 : 0.021)),
      14
    );

    // 3 Glossy Collector Glam Stat Bars!
    const statItems = [
      { label: 'GLAM POWER', value: persona.stats.glam },
      { label: 'RADIANCE', value: persona.stats.radiance },
      { label: 'MAIN CHARACTER', value: persona.stats.mainCharacter },
    ];
    const barPanelX = cardMargin + Math.round(width * 0.02);
    const barPanelW = width - barPanelX * 2;
    const barStartY = fTop + footerH * 0.37;
    const barStepY = footerH * 0.108;

    for (let i = 0; i < statItems.length; i += 1) {
      const st = statItems[i];
      const by = barStartY + i * barStepY;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#52152E';
      ctx.font = `800 ${Math.round(width * 0.0155)}px "Avenir Next", "Segoe UI", sans-serif`;
      ctx.fillText(st.label, barPanelX, by);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#A6335A';
      ctx.fillText(`${st.value}/100`, barPanelX + barPanelW, by);

      const trackX = barPanelX + Math.round(barPanelW * 0.34);
      const trackW = Math.round(barPanelW * 0.51);
      const trackH = Math.max(10, Math.round(width * 0.013));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      roundedRect(ctx, trackX, by - trackH / 2, trackW, trackH, trackH / 2);
      ctx.fill();

      const fillW = Math.max(trackH, Math.round(trackW * (st.value / 100)));
      const barGrad = ctx.createLinearGradient(trackX, by, trackX + fillW, by);
      barGrad.addColorStop(0, '#D94B80');
      barGrad.addColorStop(0.6, '#EC83AD');
      barGrad.addColorStop(1, '#F5CEBE');
      ctx.fillStyle = barGrad;
      roundedRect(ctx, trackX, by - trackH / 2, fillW, trackH, trackH / 2);
      ctx.fill();
    }

    // Swatch Dots + CTA Pill
    drawSwatchRow(
      ctx,
      width * 0.5,
      fTop + footerH * 0.7,
      swatches,
      Math.round(width * (isStory ? 0.012 : 0.01)),
      false
    );

    drawCtaPill(
      ctx,
      width,
      Math.round(fTop + footerH * 0.835),
      cardMargin,
      isStory,
      'obsidian-gold'
    );

    ctx.fillStyle = '#8A2B4C';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(width * 0.016)}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText(
      `#MyPrettyPiggie   •   ${copy.issueLabel}`,
      width * 0.5,
      Math.round(fTop + footerH * 0.94)
    );
  } else {
    // ========================================================================
    // TEMPLATE 4: MINIMAL EDITORIAL MUSE (GALLERY PORCELAIN MAT)
    // ========================================================================
    ctx.fillStyle = '#FFFBF9';
    ctx.fillRect(0, 0, width, height);

    const matInset = Math.round(width * 0.032);
    ctx.strokeStyle = 'rgba(180, 128, 138, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(matInset, matInset, width - matInset * 2, height - matInset * 2);

    const sideM = Math.round(width * 0.085);
    const headerH = Math.round(height * (isStory ? 0.135 : 0.145));
    const footerH = Math.round(height * (isStory ? 0.25 : 0.27));
    const artX = sideM;
    const artY = headerH;
    const artW = width - sideM * 2;
    const artH = height - headerH - footerH;

    // Understated Bodoni Header
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#260B15';
    ctx.font = `700 ${Math.round(width * 0.056)}px Georgia, "Bodoni MT", serif`;
    ctx.fillText('PRETTY PIGGIE', width * 0.5, headerH * 0.45);

    ctx.fillStyle = '#9C516C';
    ctx.font = `700 ${Math.round(width * 0.0155)}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText(
      `${copy.editionBadge}   ·   ${copy.issueLabel}`,
      width * 0.5,
      headerH * 0.78
    );

    // Crisp Sharp-Corner Gallery Portrait Aperture
    const fullImg = await loadImg(params.characterSnapshotDataUrl);
    ctx.save();
    ctx.shadowColor = 'rgba(38, 11, 21, 0.12)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#F9EBF0';
    ctx.fillRect(artX, artY, artW, artH);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(artX, artY, artW, artH);
    ctx.clip();
    drawCover(ctx, fullImg, fullImg.naturalWidth, fullImg.naturalHeight, artX, artY, artW, artH, 0.42);
    if (beforeImg) {
      const polW = Math.round(artW * 0.28);
      const polH = Math.round(polW * 1.24);
      drawBeforePolaroidInset(ctx, beforeImg, artX + 24, artY + 24, polW, polH);
    }
    ctx.restore();

    // Clean Editorial Footer
    const fTop = artY + artH;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#9C516C';
    ctx.font = `800 ${Math.round(width * 0.0155)}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText(
      `STARRING  ·  ${copy.leftFeatureLabel}  ·  ${copy.rightFeatureLabel}`,
      width * 0.5,
      fTop + footerH * 0.16
    );

    ctx.fillStyle = '#260B15';
    drawFittedText(
      ctx,
      copy.starringName,
      width * 0.5,
      fTop + footerH * 0.34,
      artW,
      (px) => `700 ${px}px Georgia, "Bodoni MT", serif`,
      Math.round(width * (isStory ? 0.052 : 0.044)),
      22
    );

    ctx.fillStyle = '#6E2A44';
    drawFittedText(
      ctx,
      `“${copy.headline}”`,
      width * 0.5,
      fTop + footerH * 0.5,
      artW,
      (px) => `italic 400 ${px}px Georgia, serif`,
      Math.round(width * (isStory ? 0.026 : 0.022)),
      14
    );

    // Minimalist bottom row: Barcode left, Swatches center, Domain right
    const rowY = fTop + footerH * 0.78;
    const bcW = Math.round(width * 0.2);
    const bcH = Math.round(footerH * 0.28);
    drawMagazineBarcode(ctx, sideM, Math.round(rowY - bcH / 2), bcW, bcH, `#PP-${issueNum}`, '#FFFFFF');

    drawSwatchRow(ctx, width * 0.5, rowY, swatches, Math.round(width * 0.0105), false);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#260B15';
    ctx.font = `800 ${Math.round(width * 0.017)}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText('PRETTYPIGGIE.COM', width - sideM, rowY - Math.round(width * 0.012));
    ctx.fillStyle = '#9C516C';
    ctx.font = `700 ${Math.round(width * 0.0145)}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText('#MyPrettyPiggie', width - sideM, rowY + Math.round(width * 0.014));
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))),
      'image/png'
    );
  });

  const dataUrl = canvas.toDataURL('image/png');
  const ratioSlug = isStory ? '9x16' : isFourFive ? '4x5' : '1x1';
  const fileName = `pretty-piggie-${template}-${params.characterParams.collectionId}-${ratioSlug}.png`;

  return { blob, dataUrl, fileName, width, height, format: params.format };
}
