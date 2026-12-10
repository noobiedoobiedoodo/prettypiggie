import {
  PIGGIE_EYE_COLORS,
  PIGGIE_HAIR_COLORS,
  PIGGIE_HAIRSTYLE_OPTIONS,
  PIGGIE_SKIN_TONES,
  PiggieCollectionId,
  PiggieHairstyleId,
} from '../character/CharacterParameters';
import { ExtractedFacialFeatures } from './FaceLandmarkProcessor';

export interface SampledSelfieAppearance {
  skinToneId: string;
  skinToneLabel: string;
  hairColorId: string;
  hairColorLabel: string;
  hairstyleId: PiggieHairstyleId;
  hairstyleLabel: string;
  eyeColorId: string;
  eyeColorLabel: string;
  recommendedCollectionId: PiggieCollectionId;
  usedLandmarks: boolean;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16) || 128,
    g: parseInt(clean.slice(2, 4), 16) || 128,
    b: parseInt(clean.slice(4, 6), 16) || 128,
  };
}

/** Perceptually-weighted RGB distance (redmean approximation) */
function colorDistance(a: Rgb, b: Rgb): number {
  const rMean = (a.r + b.r) * 0.5;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );
}

function rgbLuminance(c: Rgb): number {
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

function rgbSaturation(c: Rgb): number {
  const max = Math.max(c.r, c.g, c.b);
  const min = Math.min(c.r, c.g, c.b);
  return max === 0 ? 0 : (max - min) / max;
}

function rgbToHsv(c: Rgb): { h: number; s: number; v: number } {
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 1e-5) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

/**
 * Samples strictly the annular iris ring (excluding central black pupil, top eyelid shadow,
 * dark eyelashes, and white specular glare) so real iris color is never diluted.
 */
function sampleIrisRing(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nx: number,
  ny: number,
  irisRadiusPx: number,
  wbGain: { r: number; g: number; b: number }
): { rgb: Rgb; count: number } | null {
  const cx = nx * w;
  const cy = ny * h;
  const outerR = Math.max(3.5, irisRadiusPx * 0.88);
  const innerR = Math.max(1.2, irisRadiusPx * 0.4);
  const rCeil = Math.ceil(outerR);
  const x0 = Math.max(0, Math.floor(cx - rCeil));
  const y0 = Math.max(0, Math.floor(cy - rCeil));
  const sw = Math.min(w - x0, rCeil * 2 + 1);
  const sh = Math.min(h - y0, rCeil * 2 + 1);
  if (sw <= 0 || sh <= 0) return null;

  const data = ctx.getImageData(x0, y0, sw, sh).data;
  const candidates: Array<{ r: number; g: number; b: number; luma: number; sat: number }> = [];

  for (let py = 0; py < sh; py += 1) {
    const dy = y0 + py - cy;
    // Skip upper eyelid lash overhang (top 35% of iris is often shaded by upper lashes)
    if (dy < -outerR * 0.48) continue;
    for (let px = 0; px < sw; px += 1) {
      const dx = x0 + px - cx;
      const dist = Math.hypot(dx, dy);
      if (dist < innerR || dist > outerR) continue;

      const idx = (py * sw + px) * 4;
      if (data[idx + 3] < 180) continue;

      // Apply ambient sclera white-balance compensation
      const r = Math.max(0, Math.min(255, data[idx] * wbGain.r));
      const g = Math.max(0, Math.min(255, data[idx + 1] * wbGain.g));
      const b = Math.max(0, Math.min(255, data[idx + 2] * wbGain.b));
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = rgbSaturation({ r, g, b });

      // Skip bright white catchlight reflections and pure pitch-black pupil/lash bleed
      if (luma > 218 && sat < 0.18) continue;
      if (luma < 14) continue;
      candidates.push({ r, g, b, luma, sat });
    }
  }

  if (candidates.length === 0) return null;

  // Sort by luminance and take the middle 60% (trimmed mean rejects outlier highlights & shadow specks)
  candidates.sort((a, b) => a.luma - b.luma);
  const start = Math.floor(candidates.length * 0.2);
  const end = Math.max(start + 1, Math.ceil(candidates.length * 0.85));

  let sr = 0;
  let sg = 0;
  let sb = 0;
  let totalW = 0;
  for (let i = start; i < end; i += 1) {
    const c = candidates[i];
    // Weight clearer chromatic iris fibers slightly higher than muddy shadow pixels
    const weight = 1 + c.sat * 1.4;
    sr += c.r * weight;
    sg += c.g * weight;
    sb += c.b * weight;
    totalW += weight;
  }

  if (totalW <= 0) return null;
  return {
    rgb: {
      r: Math.round(sr / totalW),
      g: Math.round(sg / totalW),
      b: Math.round(sb / totalW),
    },
    count: end - start,
  };
}

/**
 * Classifies a white-balanced iris RGB into Pretty Piggie's natural + editorial eye palette.
 */
export function classifyEyeColorFromRgb(eyeRgb: Rgb): (typeof PIGGIE_EYE_COLORS)[number] {
  const { h, s } = rgbToHsv(eyeRgb);
  const luma = rgbLuminance(eyeRgb);
  const bMinusR = eyeRgb.b - eyeRgb.r;
  const gMinusR = eyeRgb.g - eyeRgb.r;
  const gMinusB = eyeRgb.g - eyeRgb.b;

  const byId = (id: string) =>
    PIGGIE_EYE_COLORS.find((e) => e.id === id) ?? PIGGIE_EYE_COLORS[0];

  // 1. Cool Gray / Ice Blue-Gray eyes (very low saturation, bright, NOT warm brown)
  if (s < 0.15 && luma >= 74 && eyeRgb.r - eyeRgb.b <= 12) {
    return byId('silver-mist');
  }

  // 2. Blue / Sapphire / Aqua eyes
  if (
    (h >= 178 && h <= 255 && s >= 0.15 && luma >= 42) ||
    (bMinusR >= 12 && s >= 0.15 && eyeRgb.b >= eyeRgb.g - 6 && luma >= 46)
  ) {
    return byId('sapphire-sky');
  }

  // 3. Green / Emerald / Olive-Green eyes
  if (
    (h >= 72 && h < 178 && s >= 0.14 && luma >= 42) ||
    (gMinusR >= 4 && gMinusB >= 4 && luma >= 44)
  ) {
    return byId('emerald-mist');
  }

  // 4. Violet / Amethyst tinted contacts or lighting
  if (h > 255 && h <= 318 && s >= 0.22 && luma >= 55) {
    return byId('amethyst-glow');
  }

  // 5. Bright Golden Amber eyes (luminous warm gold-orange)
  if (h >= 22 && h <= 46 && s >= 0.42 && luma >= 116) {
    return byId('golden-amber');
  }

  // 6. Hazel / Warm Light-Medium Brown-Green eyes
  if (
    (h >= 38 && h < 72 && s >= 0.15 && luma >= 64) ||
    (luma >= 84 && eyeRgb.r > eyeRgb.b + 12 && eyeRgb.g > eyeRgb.b + 5)
  ) {
    return byId('honey-hazel');
  }

  // 7. Deep Dark Brown / Almost-Black Espresso eyes
  if (luma < 52) {
    return byId('espresso-noir');
  }

  // 8. Classic Warm Chocolate Brown eyes
  return byId('velvet-cocoa');
}

function samplePatchAverage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nx: number,
  ny: number,
  radiusPx: number,
  options?: {
    minLuma?: number;
    maxLuma?: number;
    excludeNear?: Rgb;
    excludeThreshold?: number;
  }
): { rgb: Rgb; count: number } | null {
  const cx = Math.round(Math.max(0, Math.min(w - 1, nx * w)));
  const cy = Math.round(Math.max(0, Math.min(h - 1, ny * h)));
  const r = Math.max(2, Math.round(radiusPx));
  const x0 = Math.max(0, cx - r);
  const y0 = Math.max(0, cy - r);
  const sw = Math.min(w - x0, r * 2 + 1);
  const sh = Math.min(h - y0, r * 2 + 1);
  if (sw <= 0 || sh <= 0) return null;

  const data = ctx.getImageData(x0, y0, sw, sh).data;
  const minLuma = options?.minLuma ?? 12;
  const maxLuma = options?.maxLuma ?? 248;
  const excludeNear = options?.excludeNear;
  const excludeThreshold = options?.excludeThreshold ?? 42;

  let sr = 0;
  let sg = 0;
  let sb = 0;
  let count = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;
    const px = { r: data[i], g: data[i + 1], b: data[i + 2] };
    const luma = rgbLuminance(px);
    if (luma < minLuma || luma > maxLuma) continue;
    if (excludeNear && colorDistance(px, excludeNear) < excludeThreshold) {
      continue;
    }
    sr += px.r;
    sg += px.g;
    sb += px.b;
    count += 1;
  }

  if (count === 0) return null;
  return {
    rgb: {
      r: Math.round(sr / count),
      g: Math.round(sg / count),
      b: Math.round(sb / count),
    },
    count,
  };
}

function combineSamples(samples: Array<{ rgb: Rgb; count: number } | null>): Rgb | null {
  let sr = 0;
  let sg = 0;
  let sb = 0;
  let total = 0;
  for (const s of samples) {
    if (!s || s.count <= 0) continue;
    sr += s.rgb.r * s.count;
    sg += s.rgb.g * s.count;
    sb += s.rgb.b * s.count;
    total += s.count;
  }
  if (total === 0) return null;
  return {
    r: Math.round(sr / total),
    g: Math.round(sg / total),
    b: Math.round(sb / total),
  };
}

/**
 * Decodes an uploaded user File onto a normalized <=720px local scratch canvas.
 * Never sets crossOrigin on local blob/data URLs and respects browser EXIF orientation.
 */
export async function decodeUploadedFileToCanvas(
  file: File,
  maxEdge = 720
): Promise<{ canvas: HTMLCanvasElement; previewDataUrl: string }> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('2D canvas unavailable');
  }

  // Prefer createImageBitmap (auto-applies EXIF rotation on iPhone/Android selfies)
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const scale = Math.min(
          1,
          maxEdge / Math.max(bitmap.width, bitmap.height, 1)
        );
        const w = Math.max(180, Math.round(bitmap.width * scale));
        const h = Math.max(180, Math.round(bitmap.height * scale));
        canvas.width = w;
        canvas.height = h;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(bitmap, 0, 0, w, h);
        const previewDataUrl = canvas.toDataURL('image/jpeg', 0.86);
        return { canvas, previewDataUrl };
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall through cleanly to FileReader + HTMLImageElement
    }
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Could not read file'));
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image'));
    el.src = dataUrl;
  });

  const scale = Math.min(
    1,
    maxEdge / Math.max(img.naturalWidth, img.naturalHeight, 1)
  );
  const w = Math.max(180, Math.round(img.naturalWidth * scale));
  const h = Math.max(180, Math.round(img.naturalHeight * scale));
  canvas.width = w;
  canvas.height = h;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const previewDataUrl = canvas.toDataURL('image/jpeg', 0.86);
  return { canvas, previewDataUrl };
}

/**
 * 100% On-Device Portrait Appearance Sampler.
 * Reads pixels from the local scratch canvas (guided by MediaPipe landmarks when available,
 * or centered portrait anchors otherwise) to match skin tone, hair color, hairstyle silhouette,
 * eye color, and a flattering Pretty Piggie makeup collection.
 */
export function sampleSelfieAppearance(
  canvas: HTMLCanvasElement,
  extraction?: ExtractedFacialFeatures | null
): SampledSelfieAppearance {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width;
  const h = canvas.height;

  const regions = extraction?.valid ? extraction.sampleRegions : undefined;
  const usedLandmarks = Boolean(regions);

  // Fallback portrait geometry if landmarks were unavailable (e.g. angled/stylized selfie)
  const faceW = regions?.faceWidth ?? 0.36;
  const faceH = regions?.faceHeight ?? 0.44;
  const foreheadPt = regions?.forehead ?? { x: 0.5, y: 0.3 };
  const leftCheekPt = regions?.leftCheek ?? { x: 0.39, y: 0.52 };
  const rightCheekPt = regions?.rightCheek ?? { x: 0.61, y: 0.52 };
  const leftEyePt = regions?.leftEye ?? { x: 0.41, y: 0.44 };
  const rightEyePt = regions?.rightEye ?? { x: 0.59, y: 0.44 };
  const chinPt = regions?.chin ?? { x: 0.5, y: 0.72 };

  // Estimate background color from top corners so hair sampling ignores plain walls/sky
  const bgSample = ctx
    ? combineSamples([
        samplePatchAverage(ctx, w, h, 0.06, 0.06, w * 0.04, { minLuma: 0, maxLuma: 255 }),
        samplePatchAverage(ctx, w, h, 0.94, 0.06, w * 0.04, { minLuma: 0, maxLuma: 255 }),
      ])
    : null;

  // 1. Sample Skin Tone across cheeks + mid-forehead
  const skinRgb = ctx
    ? combineSamples([
        samplePatchAverage(ctx, w, h, leftCheekPt.x, leftCheekPt.y, w * faceW * 0.09, {
          minLuma: 35,
          maxLuma: 242,
        }),
        samplePatchAverage(ctx, w, h, rightCheekPt.x, rightCheekPt.y, w * faceW * 0.09, {
          minLuma: 35,
          maxLuma: 242,
        }),
        samplePatchAverage(
          ctx,
          w,
          h,
          foreheadPt.x,
          Math.min(0.85, foreheadPt.y + faceH * 0.11),
          w * faceW * 0.08,
          { minLuma: 35, maxLuma: 242 }
        ),
      ])
    : null;

  let matchedSkin = PIGGIE_SKIN_TONES[2]; // Warm Peach neutral default
  if (skinRgb) {
    let bestDist = Infinity;
    for (const tone of PIGGIE_SKIN_TONES) {
      const target = hexToRgb(tone.skinHex);
      // Weight luminance slightly higher so dark/medium/fair complexions match faithfully
      const lumaDiff = Math.abs(rgbLuminance(skinRgb) - rgbLuminance(target));
      const d = colorDistance(skinRgb, target) + lumaDiff * 1.15;
      if (d < bestDist) {
        bestDist = d;
        matchedSkin = tone;
      }
    }
  }

  // 2. Sample Hair Color above forehead & temples (excluding wall background)
  const hairCrownY = Math.max(0.05, foreheadPt.y - faceH * 0.17);
  const hairTempleY = Math.max(0.08, foreheadPt.y + faceH * 0.05);
  const hairRgb = ctx
    ? combineSamples([
        samplePatchAverage(ctx, w, h, foreheadPt.x, hairCrownY, w * faceW * 0.11, {
          minLuma: 4,
          maxLuma: 245,
          excludeNear: bgSample ?? undefined,
          excludeThreshold: 34,
        }),
        samplePatchAverage(
          ctx,
          w,
          h,
          Math.max(0.06, foreheadPt.x - faceW * 0.42),
          hairTempleY,
          w * faceW * 0.09,
          {
            minLuma: 4,
            maxLuma: 245,
            excludeNear: bgSample ?? undefined,
            excludeThreshold: 34,
          }
        ),
        samplePatchAverage(
          ctx,
          w,
          h,
          Math.min(0.94, foreheadPt.x + faceW * 0.42),
          hairTempleY,
          w * faceW * 0.09,
          {
            minLuma: 4,
            maxLuma: 245,
            excludeNear: bgSample ?? undefined,
            excludeThreshold: 34,
          }
        ),
      ])
    : null;

  let matchedHair = PIGGIE_HAIR_COLORS[0]; // Chestnut Rose default
  if (hairRgb) {
    let bestDist = Infinity;
    for (const hc of PIGGIE_HAIR_COLORS) {
      const target = hexToRgb(hc.hex);
      const lumaDiff = Math.abs(rgbLuminance(hairRgb) - rgbLuminance(target));
      // Require strong pink/red saturation before choosing Cotton Candy Pink
      const satPenalty =
        hc.id === 'cotton-candy' && rgbSaturation(hairRgb) < 0.28 ? 140 : 0;
      const d = colorDistance(hairRgb, target) + lumaDiff * 0.9 + satPenalty;
      if (d < bestDist) {
        bestDist = d;
        matchedHair = hc;
      }
    }
  }

  // 3. Infer Hairstyle Silhouette by checking hair presence at shoulder/jaw sides vs crown volume
  let matchedHairstyleId: PiggieHairstyleId = 'soft-waves';
  if (ctx && hairRgb) {
    const lowerSideY = Math.min(0.94, chinPt.y + faceH * 0.04);
    const leftSide = samplePatchAverage(
      ctx,
      w,
      h,
      Math.max(0.06, foreheadPt.x - faceW * 0.62),
      lowerSideY,
      w * faceW * 0.1,
      { minLuma: 4, maxLuma: 248 }
    );
    const rightSide = samplePatchAverage(
      ctx,
      w,
      h,
      Math.min(0.94, foreheadPt.x + faceW * 0.62),
      lowerSideY,
      w * faceW * 0.1,
      { minLuma: 4, maxLuma: 248 }
    );
    const upperVolume = samplePatchAverage(
      ctx,
      w,
      h,
      Math.max(0.06, foreheadPt.x - faceW * 0.68),
      Math.max(0.06, foreheadPt.y - faceH * 0.04),
      w * faceW * 0.09,
      { minLuma: 4, maxLuma: 248 }
    );

    const sideMatchesHair =
      (leftSide && colorDistance(leftSide.rgb, hairRgb) < 88) ||
      (rightSide && colorDistance(rightSide.rgb, hairRgb) < 88);
    const wideCrownMatchesHair =
      upperVolume && colorDistance(upperVolume.rgb, hairRgb) < 85;

    if (sideMatchesHair && wideCrownMatchesHair) {
      matchedHairstyleId = 'curly-halo';
    } else if (sideMatchesHair) {
      matchedHairstyleId = 'soft-waves';
    } else if (wideCrownMatchesHair) {
      matchedHairstyleId = 'sleek-bob';
    } else {
      matchedHairstyleId = 'high-pony';
    }
  }
  const matchedHairstyleObj =
    PIGGIE_HAIRSTYLE_OPTIONS.find((s) => s.id === matchedHairstyleId) ??
    PIGGIE_HAIRSTYLE_OPTIONS[0];

  // 4. Sample Eye Iris Color using Exact Iris Rings + Sclera Ambient White-Balance
  const leftScleraPt = regions?.leftSclera;
  const rightScleraPt = regions?.rightSclera;
  const scleraSample =
    ctx && leftScleraPt && rightScleraPt
      ? combineSamples([
          samplePatchAverage(
            ctx,
            w,
            h,
            leftScleraPt.x,
            leftScleraPt.y,
            Math.max(2, w * faceW * 0.018),
            { minLuma: 135, maxLuma: 248 }
          ),
          samplePatchAverage(
            ctx,
            w,
            h,
            rightScleraPt.x,
            rightScleraPt.y,
            Math.max(2, w * faceW * 0.018),
            { minLuma: 135, maxLuma: 248 }
          ),
        ])
      : null;

  // Neutralize warm indoor/lamp color cast using sclera white reference (clamped safely)
  let wbGain = { r: 1, g: 1, b: 1 };
  if (scleraSample && rgbSaturation(scleraSample) < 0.32) {
    const grayRef = (scleraSample.r + scleraSample.g + scleraSample.b) / 3;
    const clampGain = (v: number) => Math.max(0.76, Math.min(1.32, v));
    wbGain = {
      r: clampGain(grayRef / Math.max(40, scleraSample.r)),
      g: clampGain(grayRef / Math.max(40, scleraSample.g)),
      b: clampGain(grayRef / Math.max(40, scleraSample.b)),
    };
  }

  const leftIrisPx = Math.max(
    4,
    (regions?.leftIrisRadius ?? faceW * 0.055) * Math.hypot(w, h) * 0.707
  );
  const rightIrisPx = Math.max(
    4,
    (regions?.rightIrisRadius ?? faceW * 0.055) * Math.hypot(w, h) * 0.707
  );

  const eyeRgb = ctx
    ? combineSamples([
        sampleIrisRing(ctx, w, h, leftEyePt.x, leftEyePt.y, leftIrisPx, wbGain),
        sampleIrisRing(ctx, w, h, rightEyePt.x, rightEyePt.y, rightIrisPx, wbGain),
      ]) ??
      combineSamples([
        samplePatchAverage(ctx, w, h, leftEyePt.x, leftEyePt.y, Math.max(3, leftIrisPx * 0.7), {
          minLuma: 18,
          maxLuma: 205,
        }),
        samplePatchAverage(ctx, w, h, rightEyePt.x, rightEyePt.y, Math.max(3, rightIrisPx * 0.7), {
          minLuma: 18,
          maxLuma: 205,
        }),
      ])
    : null;

  const matchedEye = eyeRgb
    ? classifyEyeColorFromRgb(eyeRgb)
    : PIGGIE_EYE_COLORS[0];

  // 5. Recommend a flattering Pretty Piggie Glam Collection based on complexion warmth & contrast
  const skinLuma = skinRgb ? rgbLuminance(skinRgb) : 180;
  const hairLuma = hairRgb ? rgbLuminance(hairRgb) : 70;
  const contrast = Math.abs(skinLuma - hairLuma);
  let recommendedCollectionId: PiggieCollectionId = 'glam-piggie';
  if (skinLuma < 155) {
    recommendedCollectionId = 'royal-piggie';
  } else if (contrast > 115) {
    recommendedCollectionId = 'glam-piggie';
  } else if (skinLuma > 205 && hairLuma > 130) {
    recommendedCollectionId = 'sweet-piggie';
  } else {
    recommendedCollectionId = 'glitter-piggie';
  }

  return {
    skinToneId: matchedSkin.id,
    skinToneLabel: matchedSkin.label,
    hairColorId: matchedHair.id,
    hairColorLabel: matchedHair.label,
    hairstyleId: matchedHairstyleObj.id,
    hairstyleLabel: matchedHairstyleObj.label,
    eyeColorId: matchedEye.id,
    eyeColorLabel: matchedEye.label,
    recommendedCollectionId,
    usedLandmarks,
  };
}
