import { GameDiscountTierId } from '@/lib/game/gameConfig';

export const GAME_PROMO_STORAGE_KEY = 'prettypiggie_game_promo_v1';
export const GAME_ATTRIBUTION_STORAGE_KEY = 'prettypiggie_fb_game_utm_v1';

export interface SavedGamePromo {
  code: string;
  promoToken?: string;
  tierId: GameDiscountTierId;
  tierLabel: string;
  discountPercent: 3 | 5 | 8;
  expiresAtUtc: string;
  fulfillmentMode: 'shopify-admin-live' | 'site-verified-preview';
  score?: number;
}

export function isSavedGamePromoUnexpired(
  promo: SavedGamePromo | null | undefined
): promo is SavedGamePromo {
  if (!promo || !promo.code || !promo.expiresAtUtc) return false;
  const exp = Date.parse(promo.expiresAtUtc);
  return Number.isFinite(exp) && exp > Date.now();
}

export function saveGamePromoLocally(promo: SavedGamePromo): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GAME_PROMO_STORAGE_KEY, JSON.stringify(promo));
  } catch {
    // Ignore storage restrictions
  }
}

export function loadActiveGamePromo(): SavedGamePromo | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GAME_PROMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedGamePromo;
    if (!isSavedGamePromoUnexpired(parsed)) {
      window.localStorage.removeItem(GAME_PROMO_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedGamePromo(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GAME_PROMO_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function parseGamePromoFromUrlSearch(search: string): {
  code: string;
  promoToken?: string;
} | null {
  try {
    const sp = new URLSearchParams(search);
    const rawCode = (sp.get('promo') || '').trim().toUpperCase();
    if (!/^PPGAME(3|5|8)-[A-HJ-NP-Z2-9]{6}$/.test(rawCode)) {
      return null;
    }
    const rawToken = (sp.get('pt') || '').trim();
    return {
      code: rawCode,
      ...(rawToken.startsWith('ppg1.') ? { promoToken: rawToken } : {}),
    };
  } catch {
    return null;
  }
}

export async function validatePromoCodeWithServer(
  code: string,
  promoToken?: string
): Promise<
  | { valid: true; promo: SavedGamePromo }
  | { valid: false; code: string; error: string }
> {
  try {
    const res = await fetch('/api/game/validate-promo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: code.trim().toUpperCase(),
        ...(promoToken ? { promoToken } : {}),
      }),
    });
    const data = (await res.json()) as {
      valid?: boolean;
      code?: string;
      promoToken?: string;
      tierId?: GameDiscountTierId;
      tierLabel?: string;
      discountPercent?: 3 | 5 | 8;
      expiresAtUtc?: string;
      fulfillmentMode?: 'shopify-admin-live' | 'site-verified-preview';
      error?: string;
    };

    if (
      res.ok &&
      data.valid &&
      data.code &&
      data.tierId &&
      data.tierLabel &&
      data.discountPercent &&
      data.expiresAtUtc
    ) {
      return {
        valid: true,
        promo: {
          code: data.code,
          promoToken: data.promoToken ?? promoToken,
          tierId: data.tierId,
          tierLabel: data.tierLabel,
          discountPercent: data.discountPercent,
          expiresAtUtc: data.expiresAtUtc,
          fulfillmentMode: data.fulfillmentMode ?? 'site-verified-preview',
        },
      };
    }

    return {
      valid: false,
      code: data.code || 'INVALID_PROMO',
      error:
        data.error ||
        'Promo code is invalid, expired, or has already been redeemed.',
    };
  } catch {
    return {
      valid: false,
      code: 'NETWORK_ERROR',
      error: 'Could not verify promo code right now. Please try again.',
    };
  }
}

export function captureFacebookAttributionFromUrl(search: string): void {
  if (typeof window === 'undefined') return;
  try {
    const sp = new URLSearchParams(search);
    const utmSource = sp.get('utm_source')?.trim().slice(0, 64);
    const utmMedium = sp.get('utm_medium')?.trim().slice(0, 64);
    const utmCampaign = sp.get('utm_campaign')?.trim().slice(0, 80);
    const hasFbclid = Boolean(sp.get('fbclid')?.trim());
    if (!utmSource && !utmMedium && !utmCampaign && !hasFbclid) return;

    window.sessionStorage.setItem(
      GAME_ATTRIBUTION_STORAGE_KEY,
      JSON.stringify({
        utmSource: utmSource || (hasFbclid ? 'facebook' : 'direct'),
        utmMedium: utmMedium || 'social',
        utmCampaign: utmCampaign || 'pretty-piggies-game',
        hasFbclid,
        capturedAtUtc: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage errors
  }
}
