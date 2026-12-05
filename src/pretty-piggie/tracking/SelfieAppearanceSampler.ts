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

  // 4. Sample Eye Iris Color around eye centers (filtering out white sclera & pure black pupil)
  const eyeRgb = ctx
    ? combineSamples([
        samplePatchAverage(ctx, w, h, leftEyePt.x, leftEyePt.y, Math.max(3, w * faceW * 0.032), {
          minLuma: 26,
          maxLuma: 185,
        }),
        samplePatchAverage(ctx, w, h, rightEyePt.x, rightEyePt.y, Math.max(3, w * faceW * 0.032), {
          minLuma: 26,
          maxLuma: 185,
        }),
      ])
    : null;

  let matchedEye = PIGGIE_EYE_COLORS[0]; // Velvet Cocoa default
  if (eyeRgb) {
    // Only pick blue/green/violet irises if the sampled iris genuinely shows chromatic tint
    const isBlueish = eyeRgb.b > eyeRgb.r + 12 && eyeRgb.b > eyeRgb.g - 4;
    const isGreenish = eyeRgb.g > eyeRgb.r + 6 && eyeRgb.g > eyeRgb.b + 4;
    const isWarmHazel =
      rgbLuminance(eyeRgb) > 82 && eyeRgb.r > eyeRgb.b + 18 && eyeRgb.g > eyeRgb.b + 6;

    if (isBlueish) {
      matchedEye =
        PIGGIE_EYE_COLORS.find((e) => e.id === 'sapphire-sky') ?? matchedEye;
    } else if (isGreenish) {
      matchedEye =
        PIGGIE_EYE_COLORS.find((e) => e.id === 'emerald-mist') ?? matchedEye;
    } else if (isWarmHazel) {
      matchedEye =
        PIGGIE_EYE_COLORS.find((e) => e.id === 'honey-hazel') ?? matchedEye;
    } else {
      matchedEye =
        PIGGIE_EYE_COLORS.find((e) => e.id === 'velvet-cocoa') ?? matchedEye;
    }
  }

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
