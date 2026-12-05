import {
  EXPORT_FORMAT_SPECS,
  MAKEOVER_CAMPAIGN,
  MakeoverExportFormat,
  MakeoverPersonality,
} from '@/lib/makeoverStyles';

export interface ComposedBrandedImage {
  blob: Blob;
  dataUrl: string;
  fileName: string;
  width: number;
  height: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Never set crossOrigin on local blob: or data: URLs (can fail on mobile WebKit)
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Unable to load image: ${src}`));
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawFourPointSparkle(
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

function drawBlushPetal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function sanitizeCardDisplayName(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

/**
 * Draw image with aspect-fill cover crop biased slightly upward (0.32)
 * so pig ears, crowns, hair, and eyes stay centered and unobstructed.
 */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  verticalBias = 0.32
) {
  const srcRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const dstRatio = dw / Math.max(1, dh);

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) * verticalBias;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * Downscales large mobile camera photos client-side into an upright, EXIF-stripped
 * <=1280px JPEG while staying safely under the 6 MB server cap.
 */
export async function prepareSelfieForUpload(
  file: File
): Promise<{ blob: Blob; previewUrl: string }> {
  const maxEdge = 1280;
  let sourceW = 0;
  let sourceH = 0;
  let bitmap: ImageBitmap | null = null;
  let fallbackImg: HTMLImageElement | null = null;
  let objectUrl: string | null = null;

  try {
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file, {
          imageOrientation: 'from-image',
        });
      } catch {
        try {
          bitmap = await createImageBitmap(file);
        } catch {
          bitmap = null;
        }
      }
    }

    if (bitmap) {
      sourceW = bitmap.width;
      sourceH = bitmap.height;
    } else {
      objectUrl = URL.createObjectURL(file);
      fallbackImg = await loadImageElement(objectUrl);
      sourceW = fallbackImg.naturalWidth;
      sourceH = fallbackImg.naturalHeight;
    }

    const scale = Math.min(1, maxEdge / Math.max(sourceW, sourceH, 1));
    const targetW = Math.max(256, Math.round(sourceW * scale));
    const targetH = Math.max(256, Math.round(sourceH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    } else if (fallbackImg) {
      ctx.drawImage(fallbackImg, 0, 0, targetW, targetH);
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode JPEG'))),
        'image/jpeg',
        0.9
      );
    });

    const previewUrl = canvas.toDataURL('image/jpeg', 0.9);
    return { blob, previewUrl };
  } finally {
    bitmap?.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Pure client-side HD Branded Social Poster Compositor.
 * Generates 9:16 Vertical (1080x1920), 1:1 Square (1080x1080), or 4:5 Portrait (1200x1500).
 * Keeps the Pretty Piggie character large and prominent while framing it with
 * unmistakable PrettyPiggie.com + #MyPrettyPiggie viral discovery branding.
 */
export async function composePrettyPiggieOutput(params: {
  imageSrc: string;
  personality: MakeoverPersonality;
  format: MakeoverExportFormat;
  includeFrame: boolean;
  isPreviewDemo?: boolean;
  displayName?: string;
  beforeImageSrc?: string | null;
  includeBeforeAfter?: boolean;
}): Promise<ComposedBrandedImage> {
  const spec = EXPORT_FORMAT_SPECS[params.format];
  const { width, height } = spec;
  const cleanName = sanitizeCardDisplayName(params.displayName);
  const useBeforeAfter =
    Boolean(params.includeBeforeAfter) &&
    Boolean(params.beforeImageSrc) &&
    !params.isPreviewDemo;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize canvas compositor.');

  const characterImg = await loadImageElement(params.imageSrc);
  let beforeImg: HTMLImageElement | null = null;
  if (useBeforeAfter && params.beforeImageSrc) {
    try {
      beforeImg = await loadImageElement(params.beforeImageSrc);
    } catch {
      beforeImg = null;
    }
  }

  if (!params.includeFrame) {
    if (beforeImg) {
      const halfW = Math.floor(width / 2);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, halfW, height);
      ctx.clip();
      drawImageCover(ctx, beforeImg, 0, 0, halfW, height, 0.3);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(halfW, 0, width - halfW, height);
      ctx.clip();
      drawImageCover(ctx, characterImg, halfW, 0, width - halfW, height, 0.32);
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(halfW - 3, 0, 6, height);
    } else {
      drawImageCover(ctx, characterImg, 0, 0, width, height, 0.32);
    }
  } else {
    // 1. Luxury Pretty Piggie Blush-Pink & Rose-Gold Studio Backdrop Gradient
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#FFF8FA');
    bgGrad.addColorStop(0.42, '#FCEBF0');
    bgGrad.addColorStop(1, '#F6C2D2');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle painterly floating blush petals & 24K sparkles in outer margin
    drawBlushPetal(ctx, width * 0.08, height * 0.16, width * 0.032, width * 0.016, -0.5, 'rgba(236, 142, 174, 0.32)');
    drawBlushPetal(ctx, width * 0.93, height * 0.22, width * 0.028, width * 0.014, 0.7, 'rgba(229, 169, 153, 0.36)');
    drawBlushPetal(ctx, width * 0.07, height * 0.84, width * 0.026, width * 0.013, 0.4, 'rgba(200, 70, 115, 0.22)');
    drawBlushPetal(ctx, width * 0.92, height * 0.87, width * 0.034, width * 0.016, -0.6, 'rgba(236, 142, 174, 0.34)');
    drawFourPointSparkle(ctx, width * 0.06, height * 0.09, width * 0.016, 'rgba(211, 139, 120, 0.75)');
    drawFourPointSparkle(ctx, width * 0.94, height * 0.11, width * 0.014, 'rgba(200, 70, 115, 0.65)');
    drawFourPointSparkle(ctx, width * 0.055, height * 0.91, width * 0.014, 'rgba(200, 70, 115, 0.55)');
    drawFourPointSparkle(ctx, width * 0.945, height * 0.92, width * 0.018, 'rgba(211, 139, 120, 0.82)');

    // Subtle rose-gold outer editorial hairline border
    const outerInset = Math.round(width * 0.028);
    ctx.strokeStyle = 'rgba(211, 139, 120, 0.6)';
    ctx.lineWidth = Math.max(2, Math.round(width * 0.003));
    drawRoundedRectPath(
      ctx,
      outerInset,
      outerInset,
      width - outerInset * 2,
      height - outerInset * 2,
      Math.round(width * 0.04)
    );
    ctx.stroke();

    // Proportional frame bands so the character takes ~72-76% of visual focus and is NEVER covered
    const isTall = params.format === 'story-9-16';
    const isSquare = params.format === 'square-1-1';
    const sidePad = Math.round(width * (isSquare ? 0.072 : 0.064));
    const topBandH = Math.round(
      height * (isTall ? 0.132 : isSquare ? 0.138 : 0.128)
    );
    const bottomBandH = Math.round(
      height * (isTall ? 0.172 : isSquare ? 0.168 : 0.162)
    );
    const photoX = sidePad;
    const photoY = topBandH;
    const photoW = width - sidePad * 2;
    const photoH = height - topBandH - bottomBandH;
    const cornerR = Math.round(width * 0.046);

    // 2. Top Branded Header Band (Official Logo Medallion + Optional Local Display Name + Personality Pill)
    try {
      const logoImg = await loadImageElement('/brand/prettypiggie-logo.png');
      const logoSize = Math.round(topBandH * 0.54);
      const logoX = sidePad;
      const logoY =
        Math.round((topBandH - logoSize) / 2) + Math.round(outerInset * 0.25);

      ctx.save();
      ctx.beginPath();
      ctx.arc(
        logoX + logoSize / 2,
        logoY + logoSize / 2,
        logoSize / 2 + 4,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E5A999';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(logoImg, logoX + 4, logoY + 4, logoSize - 8, logoSize - 8);
      ctx.restore();

      const textX = logoX + logoSize + Math.round(width * 0.022);
      ctx.fillStyle = '#260B15';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(width * 0.034)}px Georgia, "Bodoni MT", serif`;
      ctx.fillText(
        cleanName ? cleanName : 'Pretty Piggie™',
        textX,
        logoY + logoSize * 0.36
      );

      ctx.fillStyle = '#A6335A';
      ctx.font = `700 ${Math.round(width * 0.017)}px "Avenir Next", "Segoe UI", sans-serif`;
      ctx.fillText(
        cleanName ? 'PRETTY PIGGIE™ STUDIO' : 'AI MAKEOVER STUDIO',
        textX,
        logoY + logoSize * 0.74
      );
    } catch {
      ctx.fillStyle = '#260B15';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(width * 0.038)}px Georgia, serif`;
      ctx.fillText(cleanName || 'Pretty Piggie™', sidePad, topBandH * 0.54);
    }

    // Personality Style Pill (Top-Right)
    const pillLabel = params.personality.name.toUpperCase();
    ctx.font = `700 ${Math.round(width * 0.019)}px "Avenir Next", "Segoe UI", sans-serif`;
    const pillTextW = ctx.measureText(pillLabel).width;
    const pillH = Math.round(width * 0.056);
    const pillW = Math.round(pillTextW + width * 0.068);
    const pillX = width - sidePad - pillW;
    const pillY =
      Math.round((topBandH - pillH) / 2) + Math.round(outerInset * 0.25);

    ctx.fillStyle = '#260B15';
    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(
      pillX + pillH * 0.44,
      pillY + pillH / 2,
      Math.round(width * 0.008),
      0,
      Math.PI * 2
    );
    ctx.fillStyle = params.personality.accentHex;
    ctx.fill();

    ctx.fillStyle = '#FFF8FA';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillLabel, pillX + pillH * 0.72, pillY + pillH / 2 + 1);

    // 3. Prominent Unobstructed Pretty Piggie Character Aperture (or Opt-In Before/After Split)
    ctx.save();
    ctx.shadowColor = 'rgba(74, 24, 41, 0.22)';
    ctx.shadowBlur = Math.round(width * 0.036);
    ctx.shadowOffsetY = Math.round(width * 0.014);
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, cornerR);
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, cornerR);
    ctx.clip();

    if (beforeImg) {
      const gap = Math.round(width * 0.012);
      if (isTall) {
        // Vertical 9:16 Before/After: small top-left selfie cameo or clean 34% / 66% split so character stays star!
        const topH = Math.round(photoH * 0.34);
        const botH = photoH - topH - gap;
        ctx.save();
        ctx.beginPath();
        ctx.rect(photoX, photoY, photoW, topH);
        ctx.clip();
        drawImageCover(ctx, beforeImg, photoX, photoY, photoW, topH, 0.28);
        ctx.restore();

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(photoX, photoY + topH, photoW, gap);

        ctx.save();
        ctx.beginPath();
        ctx.rect(photoX, photoY + topH + gap, photoW, botH);
        ctx.clip();
        drawImageCover(ctx, characterImg, photoX, photoY + topH + gap, photoW, botH, 0.32);
        ctx.restore();

        // Corner pill tags (never covering faces)
        const drawCornerTag = (label: string, tx: number, ty: number, dark: boolean) => {
          ctx.font = `800 ${Math.round(width * 0.018)}px "Avenir Next", "Segoe UI", sans-serif`;
          const tw = ctx.measureText(label).width + Math.round(width * 0.036);
          const th = Math.round(width * 0.04);
          ctx.fillStyle = dark ? 'rgba(38, 11, 21, 0.85)' : 'rgba(255, 255, 255, 0.92)';
          drawRoundedRectPath(ctx, tx, ty, tw, th, th / 2);
          ctx.fill();
          ctx.fillStyle = dark ? '#F8E3D8' : '#260B15';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, tx + tw / 2, ty + th / 2 + 1);
        };
        drawCornerTag('BEFORE', photoX + 18, photoY + 18, false);
        drawCornerTag('MY PRETTY PIGGIE', photoX + 18, photoY + topH + gap + 18, true);
      } else {
        // Side-by-side 42% / 58% split for 1:1 and 4:5
        const leftW = Math.round(photoW * 0.42);
        const rightW = photoW - leftW - gap;
        ctx.save();
        ctx.beginPath();
        ctx.rect(photoX, photoY, leftW, photoH);
        ctx.clip();
        drawImageCover(ctx, beforeImg, photoX, photoY, leftW, photoH, 0.3);
        ctx.restore();

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(photoX + leftW, photoY, gap, photoH);

        ctx.save();
        ctx.beginPath();
        ctx.rect(photoX + leftW + gap, photoY, rightW, photoH);
        ctx.clip();
        drawImageCover(ctx, characterImg, photoX + leftW + gap, photoY, rightW, photoH, 0.32);
        ctx.restore();

        const drawBottomTag = (label: string, tx: number, ty: number, dark: boolean) => {
          ctx.font = `800 ${Math.round(width * 0.017)}px "Avenir Next", "Segoe UI", sans-serif`;
          const tw = ctx.measureText(label).width + Math.round(width * 0.034);
          const th = Math.round(width * 0.038);
          ctx.fillStyle = dark ? 'rgba(38, 11, 21, 0.86)' : 'rgba(255, 255, 255, 0.92)';
          drawRoundedRectPath(ctx, tx, ty, tw, th, th / 2);
          ctx.fill();
          ctx.fillStyle = dark ? '#F8E3D8' : '#260B15';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, tx + tw / 2, ty + th / 2 + 1);
        };
        drawBottomTag('ME', photoX + 16, photoY + photoH - Math.round(width * 0.056), false);
        drawBottomTag(
          'MY PRETTY PIGGIE',
          photoX + leftW + gap + 16,
          photoY + photoH - Math.round(width * 0.056),
          true
        );
      }
    } else {
      drawImageCover(ctx, characterImg, photoX, photoY, photoW, photoH, 0.32);
    }
    ctx.restore();

    // Crisp white + rose-gold ring around character aperture
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(4, Math.round(width * 0.007));
    drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, cornerR);
    ctx.stroke();

    // Honest Preview Label ONLY when rendering the Master Reference Demo
    if (params.isPreviewDemo) {
      const demoText = 'STUDIO REFERENCE PREVIEW';
      ctx.font = `700 ${Math.round(width * 0.017)}px "Avenir Next", "Segoe UI", sans-serif`;
      const dw = ctx.measureText(demoText).width + Math.round(width * 0.05);
      const dh = Math.round(width * 0.044);
      const dx = photoX + Math.round((photoW - dw) / 2);
      const dy = photoY + photoH - dh - Math.round(width * 0.025);
      ctx.fillStyle = 'rgba(38, 11, 21, 0.84)';
      drawRoundedRectPath(ctx, dx, dy, dw, dh, dh / 2);
      ctx.fill();
      ctx.fillStyle = '#F8E3D8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(demoText, dx + dw / 2, dy + dh / 2 + 1);
    }

    // 4. High-Converting Viral Discovery Footer Band
    const footerTop = photoY + photoH;
    const footerCenterY = footerTop + bottomBandH * 0.5;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#260B15';
    ctx.font = `700 ${Math.round(width * (isTall ? 0.046 : 0.039))}px Georgia, "Bodoni MT", serif`;
    ctx.fillText(
      MAKEOVER_CAMPAIGN.headline,
      width / 2,
      footerCenterY - bottomBandH * 0.25
    );

    // Bold Viral CTA Pill ("MAKE YOURS FREE → PRETTYPIGGIE.COM")
    const ctaText = `MAKE YOURS FREE  →  ${MAKEOVER_CAMPAIGN.domain.toUpperCase()}`;
    ctx.font = `800 ${Math.round(width * (isTall ? 0.024 : 0.021))}px "Avenir Next", "Segoe UI", sans-serif`;
    const ctaW = Math.min(
      width - sidePad * 1.4,
      Math.round(ctx.measureText(ctaText).width + width * 0.08)
    );
    const ctaH = Math.round(width * (isTall ? 0.062 : 0.052));
    const ctaX = Math.round((width - ctaW) / 2);
    const ctaY = Math.round(footerCenterY - ctaH * 0.26);

    const ctaGrad = ctx.createLinearGradient(ctaX, ctaY, ctaX + ctaW, ctaY);
    ctaGrad.addColorStop(0, '#260B15');
    ctaGrad.addColorStop(0.5, '#6C1E3A');
    ctaGrad.addColorStop(1, '#260B15');
    ctx.fillStyle = ctaGrad;
    drawRoundedRectPath(ctx, ctaX, ctaY, ctaW, ctaH, ctaH / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(229, 169, 153, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFF8FA';
    ctx.fillText(ctaText, width / 2, ctaY + ctaH / 2 + 1);

    // Secondary Hashtag + Batch #1 Discovery Line
    ctx.fillStyle = '#8A2B4C';
    ctx.font = `700 ${Math.round(width * (isTall ? 0.021 : 0.018))}px "Avenir Next", "Segoe UI", sans-serif`;
    ctx.fillText(
      `${MAKEOVER_CAMPAIGN.hashtag}   •   Batch #1 Preorder Live`,
      width / 2,
      ctaY + ctaH + bottomBandH * 0.16
    );
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to render PNG'))),
      'image/png'
    );
  });

  const dataUrl = canvas.toDataURL('image/png');
  const suffix = params.includeFrame ? 'framed' : 'clean';
  const fileName = `pretty-piggie-${params.personality.id}-${params.format}-${suffix}.png`;

  return { blob, dataUrl, fileName, width, height };
}
