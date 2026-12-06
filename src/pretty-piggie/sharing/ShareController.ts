import {
  CharacterParameters,
  encodePiggieShareToken,
} from '../character/CharacterParameters';
import {
  MagazineCoverConfig,
  sanitizeLocalCoverText,
} from '../character/MagazineCoverConfig';
import {
  PiggieStyleExtras,
  computePiggiePersona,
  encodeStyleExtrasToken,
} from '../character/StyleExtras';
import { getMakeupPreset } from '../makeup/MakeupPresets';
import { ExportedPiggieCreation } from '../capture/ImageCapture';

const REF_STORAGE_KEY = 'pp_anon_referral_id';

/**
 * Generates or retrieves a lightweight non-PII anonymous referral code (`ref_xxxxxx`).
 */
export function getOrCreateAnonymousReferralCode(): string {
  if (typeof window === 'undefined') return 'ref_piggie';
  try {
    const existing = window.sessionStorage.getItem(REF_STORAGE_KEY);
    if (existing && /^ref_[a-z0-9]{6}$/.test(existing)) {
      return existing;
    }
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    let suffix = '';
    const rand = new Uint8Array(6);
    crypto.getRandomValues(rand);
    for (let i = 0; i < 6; i += 1) {
      suffix += chars[rand[i] % chars.length];
    }
    const code = `ref_${suffix}`;
    window.sessionStorage.setItem(REF_STORAGE_KEY, code);
    return code;
  } catch {
    return 'ref_piggie';
  }
}

/**
 * Builds a deterministic, integrity-checked, zero-PII shareable creation URL.
 * Defaults to the flagship `/` Preorder Landing Page so friends land directly
 * on PrettyPiggie.com's makeover studio & Batch #1 Preorder Vaults.
 * Keeps `?c=` exact v1 CRC32 compatible while optionally attaching `&x=` for StyleExtras.
 */
export function buildShareableCreationUrl(
  params: CharacterParameters,
  origin?: string,
  targetPath = '/',
  extras?: PiggieStyleExtras
): { url: string; token: string; refCode: string } {
  const token = encodePiggieShareToken(params);
  const refCode = getOrCreateAnonymousReferralCode();
  const base =
    origin ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : 'https://prettypiggie.com');
  const cleanPath = targetPath === '/' ? '/' : targetPath;
  const anchor = cleanPath === '/' ? '#makeover-studio' : '';
  const extrasParam = extras
    ? `&x=${encodeURIComponent(encodeStyleExtrasToken(extras))}`
    : '';
  const url = `${base}${cleanPath}?c=${encodeURIComponent(
    token
  )}${extrasParam}&ref=${encodeURIComponent(refCode)}${anchor}`;
  return { url, token, refCode };
}

export function buildViralShareCaption(
  params: CharacterParameters,
  extras?: PiggieStyleExtras,
  coverConfig?: MagazineCoverConfig
): string {
  const customHeadline = coverConfig
    ? sanitizeLocalCoverText(coverConfig.coverHeadline, 36)
    : '';
  if (extras) {
    const persona = computePiggiePersona(params, extras);
    if (customHeadline) {
      return `Pretty Piggie put me on the cover as "${persona.title}" (${persona.glamScore}) — "${customHeadline}" 💅🐷 Takes 10 sec free — what beauty era do you get? PrettyPiggie.com #MyPrettyPiggie`;
    }
    return `Pretty Piggie put me on the cover as "${persona.title}" (${persona.glamScore}) 💅🐷 Takes 10 sec free — what beauty era do you get? PrettyPiggie.com #MyPrettyPiggie`;
  }
  const preset = getMakeupPreset(params.collectionId);
  return `Meet my ${preset.name}! 💅🐷 Takes 10 sec free — what's yours? PrettyPiggie.com #MyPrettyPiggie`;
}

export function triggerPngDownload(creation: ExportedPiggieCreation): void {
  const url = URL.createObjectURL(creation.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = creation.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export type ShareAttemptOutcome =
  | { status: 'shared-native' }
  | { status: 'cancelled' }
  | { status: 'fallback-downloaded'; message: string };

/**
 * Best-effort native Web Share API with verified download + clipboard fallback.
 */
export async function sharePiggieCreation(
  creation: ExportedPiggieCreation,
  params: CharacterParameters,
  extras?: PiggieStyleExtras,
  coverConfig?: MagazineCoverConfig
): Promise<ShareAttemptOutcome> {
  const caption = buildViralShareCaption(params, extras, coverConfig);
  const { url } = buildShareableCreationUrl(params, undefined, '/', extras);
  const file = new File([creation.blob], creation.fileName, {
    type: 'image/png',
  });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const canShareFiles =
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canShareFiles) {
        await navigator.share({
          title: 'My Pretty Piggie™ Collector Card',
          text: `${caption}\n${url}`,
          files: [file],
        });
        return { status: 'shared-native' };
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
    }
  }

  triggerPngDownload(creation);
  try {
    await navigator.clipboard.writeText(`${caption} ${url}`);
    return {
      status: 'fallback-downloaded',
      message:
        'Your Collectible Magazine Poster PNG was downloaded and your viral caption + PrettyPiggie.com link were copied!',
    };
  } catch {
    return {
      status: 'fallback-downloaded',
      message:
        'Your Collectible Magazine Poster PNG was downloaded! Tap Copy Caption or Challenge Link below to post it.',
    };
  }
}
