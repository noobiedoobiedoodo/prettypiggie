import crypto from 'node:crypto';
import {
  GAME_MAX_CLAIMS_PER_24H,
  GAME_MAX_WALL_ELAPSED_MS,
  GAME_PROMO_TTL_HOURS,
  GameDiscountTier,
  GameDiscountTierId,
} from '@/lib/game/gameConfig';
import { getClientIp } from '@/lib/rateLimit';

/**
 * Strictly server-only cryptographic session, single-use burn registry,
 * and unique game promo-code store (with automatic Upstash/Vercel KV backing
 * when configured, plus HMAC-SHA256 stateless verification & warm isolate locks).
 */

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SAFE_PROMO_CODE_REGEX = /^PPGAME(3|5|8)-[A-HJ-NP-Z2-9]{6}$/;

export type PromoFulfillmentMode = 'shopify-admin-live' | 'site-verified-preview';

export interface SignedGameSessionPayload {
  sid: string;
  seed: number;
  issuedAtMs: number;
  fpHash: string;
}

export interface IssuedGamePromoRecord {
  code: string;
  promoToken: string;
  tierId: GameDiscountTierId;
  tierLabel: string;
  discountPercent: 3 | 5 | 8;
  issuedAtUtc: string;
  expiresAtUtc: string;
  expiresAtMs: number;
  fulfillmentMode: PromoFulfillmentMode;
  shopifyDiscountId?: string;
  redeemed: boolean;
  redeemedAtUtc?: string;
}

export interface SignedRewardCookieState {
  code: string;
  promoToken: string;
  tierId: GameDiscountTierId;
  tierLabel: string;
  discountPercent: 3 | 5 | 8;
  expiresAtMs: number;
  fulfillmentMode: PromoFulfillmentMode;
  claimsInWindow: number;
  windowResetAtMs: number;
}

const consumedSessionIds = new Map<string, number>(); // sid -> expiresAtMs
const promoRecords = new Map<string, IssuedGamePromoRecord>(); // UPPERCASE code -> record
const redeemedCodes = new Set<string>(); // UPPERCASE code

const REWARD_COOKIE_NAME = 'pp_game_reward';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function getSigningSecret(): string {
  return (
    process.env.GAME_PROMO_SIGNING_SECRET?.trim() ||
    process.env.RATE_LIMIT_SIGNING_SECRET?.trim() ||
    process.env.SHOPIFY_WEBHOOK_SECRET?.trim() ||
    EPHEMERAL_FALLBACK_SECRET
  );
}

function getKvConfig(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ''
  ).trim();
  return url && token ? { url, token } : null;
}

async function kvCommand(
  command: Array<string | number>
): Promise<{ ok: boolean; result: unknown }> {
  const kv = getKvConfig();
  if (!kv) return { ok: false, result: null };
  try {
    const res = await fetch(`${kv.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([command]),
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return { ok: false, result: null };
    const data = (await res.json()) as Array<{ result?: unknown }>;
    return { ok: true, result: data?.[0]?.result ?? null };
  } catch {
    return { ok: false, result: null };
  }
}

function hmacSign(namespace: string, payloadBase64: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${namespace}:${payloadBase64}`)
    .digest('base64url');
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Binds each game session to the requesting client's IP + User-Agent hash
 * so a session minted in one browser cannot be replayed from another host/script.
 */
export function deriveClientFingerprint(request: Request): string {
  const ip = getClientIp(request);
  const ua = (request.headers.get('user-agent') || 'unknown')
    .trim()
    .slice(0, 180)
    .toLowerCase();
  return crypto
    .createHash('sha256')
    .update(`${ip}|${ua}`)
    .digest('hex')
    .slice(0, 16);
}

/**
 * Issues a cryptographically signed game round session token + deterministic seed.
 */
export function issueGameSessionToken(
  fpHash: string,
  nowMs = Date.now()
): {
  sessionToken: string;
  session: SignedGameSessionPayload;
} {
  const sid = crypto.randomBytes(12).toString('base64url');
  const seed = crypto.randomBytes(4).readUInt32BE(0) || 0x9e3779b9;
  const session: SignedGameSessionPayload = {
    sid,
    seed,
    issuedAtMs: nowMs,
    fpHash,
  };
  const body = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = hmacSign('pp_game_session_v1', body);
  return {
    sessionToken: `pps1.${body}.${sig}`,
    session,
  };
}

export function verifyGameSessionToken(
  token: unknown,
  expectedFpHash: string
):
  | { valid: true; session: SignedGameSessionPayload }
  | { valid: false; code: 'INVALID_SESSION_TOKEN' | 'SESSION_CLIENT_MISMATCH' } {
  if (typeof token !== 'string' || token.length < 24 || token.length > 512) {
    return { valid: false, code: 'INVALID_SESSION_TOKEN' };
  }
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'pps1') {
    return { valid: false, code: 'INVALID_SESSION_TOKEN' };
  }
  const [, body, sig] = parts;
  const expectedSig = hmacSign('pp_game_session_v1', body);
  if (!safeEqualStrings(sig, expectedSig)) {
    return { valid: false, code: 'INVALID_SESSION_TOKEN' };
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as Partial<SignedGameSessionPayload>;
    if (
      typeof parsed.sid !== 'string' ||
      parsed.sid.length < 8 ||
      typeof parsed.seed !== 'number' ||
      !Number.isInteger(parsed.seed) ||
      typeof parsed.issuedAtMs !== 'number' ||
      !Number.isFinite(parsed.issuedAtMs) ||
      typeof parsed.fpHash !== 'string'
    ) {
      return { valid: false, code: 'INVALID_SESSION_TOKEN' };
    }
    if (!safeEqualStrings(parsed.fpHash, expectedFpHash)) {
      return { valid: false, code: 'SESSION_CLIENT_MISMATCH' };
    }
    return {
      valid: true,
      session: {
        sid: parsed.sid,
        seed: parsed.seed >>> 0,
        issuedAtMs: parsed.issuedAtMs,
        fpHash: parsed.fpHash,
      },
    };
  } catch {
    return { valid: false, code: 'INVALID_SESSION_TOKEN' };
  }
}

/**
 * Atomically burns a game session ID before minting a promo code.
 * Prevents parallel race-condition double claims (`Promise.all` attacks).
 */
export async function consumeGameSessionOnce(
  sid: string,
  nowMs = Date.now()
): Promise<boolean> {
  // Prune expired local session burns
  if (consumedSessionIds.size > 2000) {
    consumedSessionIds.forEach((exp, key) => {
      if (exp <= nowMs) consumedSessionIds.delete(key);
    });
  }

  if (consumedSessionIds.has(sid)) {
    return false;
  }
  consumedSessionIds.set(sid, nowMs + GAME_MAX_WALL_ELAPSED_MS + 60_000);

  // Also enforce atomic SET NX in distributed KV when configured
  const kvRes = await kvCommand([
    'SET',
    `pp:game:sid:${sid}`,
    '1',
    'EX',
    600,
    'NX',
  ]);
  if (kvRes.ok && kvRes.result !== 'OK') {
    return false;
  }
  return true;
}

export function normalizePromoCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isGamePromoCodeFormat(code: string): boolean {
  return SAFE_PROMO_CODE_REGEX.test(code);
}

export function generateUniqueGamePromoCode(
  prefix: GameDiscountTier['codePrefix']
): string {
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${prefix}-${suffix}`;
}

export function signPromoToken(payload: {
  code: string;
  tierId: GameDiscountTierId;
  tierLabel: string;
  discountPercent: 3 | 5 | 8;
  expiresAtMs: number;
  fulfillmentMode: PromoFulfillmentMode;
}): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = hmacSign('pp_game_promo_v1', body);
  return `ppg1.${body}.${sig}`;
}

export function verifySignedPromoToken(
  token: unknown,
  expectedCode?: string
): {
  valid: boolean;
  payload?: {
    code: string;
    tierId: GameDiscountTierId;
    tierLabel: string;
    discountPercent: 3 | 5 | 8;
    expiresAtMs: number;
    fulfillmentMode: PromoFulfillmentMode;
  };
} {
  if (typeof token !== 'string' || token.length < 24 || token.length > 600) {
    return { valid: false };
  }
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'ppg1') {
    return { valid: false };
  }
  const [, body, sig] = parts;
  const expectedSig = hmacSign('pp_game_promo_v1', body);
  if (!safeEqualStrings(sig, expectedSig)) {
    return { valid: false };
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as {
      code?: string;
      tierId?: GameDiscountTierId;
      tierLabel?: string;
      discountPercent?: 3 | 5 | 8;
      expiresAtMs?: number;
      fulfillmentMode?: PromoFulfillmentMode;
    };
    if (
      typeof parsed.code !== 'string' ||
      !isGamePromoCodeFormat(parsed.code) ||
      (expectedCode && parsed.code !== expectedCode) ||
      (parsed.discountPercent !== 3 &&
        parsed.discountPercent !== 5 &&
        parsed.discountPercent !== 8) ||
      typeof parsed.expiresAtMs !== 'number' ||
      !Number.isFinite(parsed.expiresAtMs) ||
      typeof parsed.tierId !== 'string' ||
      typeof parsed.tierLabel !== 'string' ||
      (parsed.fulfillmentMode !== 'shopify-admin-live' &&
        parsed.fulfillmentMode !== 'site-verified-preview')
    ) {
      return { valid: false };
    }
    return {
      valid: true,
      payload: {
        code: parsed.code,
        tierId: parsed.tierId,
        tierLabel: parsed.tierLabel,
        discountPercent: parsed.discountPercent,
        expiresAtMs: parsed.expiresAtMs,
        fulfillmentMode: parsed.fulfillmentMode,
      },
    };
  } catch {
    return { valid: false };
  }
}

export async function saveIssuedGamePromo(
  tier: GameDiscountTier,
  options: {
    fulfillmentMode: PromoFulfillmentMode;
    shopifyDiscountId?: string;
    code?: string;
    nowMs?: number;
  }
): Promise<IssuedGamePromoRecord> {
  const nowMs = options.nowMs ?? Date.now();
  const expiresAtMs = nowMs + GAME_PROMO_TTL_HOURS * 60 * 60 * 1000;
  const code = options.code ?? generateUniqueGamePromoCode(tier.codePrefix);
  const promoToken = signPromoToken({
    code,
    tierId: tier.id,
    tierLabel: tier.label,
    discountPercent: tier.discountPercent,
    expiresAtMs,
    fulfillmentMode: options.fulfillmentMode,
  });

  const record: IssuedGamePromoRecord = {
    code,
    promoToken,
    tierId: tier.id,
    tierLabel: tier.label,
    discountPercent: tier.discountPercent,
    issuedAtUtc: new Date(nowMs).toISOString(),
    expiresAtUtc: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
    fulfillmentMode: options.fulfillmentMode,
    ...(options.shopifyDiscountId
      ? { shopifyDiscountId: options.shopifyDiscountId }
      : {}),
    redeemed: false,
  };

  if (promoRecords.size > 5000) {
    promoRecords.forEach((rec, key) => {
      if (rec.expiresAtMs <= nowMs) promoRecords.delete(key);
    });
  }
  promoRecords.set(code, record);

  const ttlSeconds = Math.max(60, Math.ceil((expiresAtMs - nowMs) / 1000));
  await kvCommand([
    'SET',
    `pp:game:promo:${code}`,
    JSON.stringify(record),
    'EX',
    ttlSeconds,
  ]);

  return record;
}

export type PromoValidationResult =
  | {
      valid: true;
      record: IssuedGamePromoRecord;
    }
  | {
      valid: false;
      code:
        | 'INVALID_PROMO_FORMAT'
        | 'PROMO_NOT_FOUND'
        | 'PROMO_EXPIRED'
        | 'PROMO_ALREADY_REDEEMED';
      error: string;
    };

export async function validateGamePromoCode(
  rawCode: unknown,
  promoToken?: unknown,
  nowMs = Date.now()
): Promise<PromoValidationResult> {
  const code = normalizePromoCode(rawCode);
  if (!isGamePromoCodeFormat(code)) {
    return {
      valid: false,
      code: 'INVALID_PROMO_FORMAT',
      error: 'Enter a valid Pretty Piggies game code (e.g. PPGAME5-XXXXXX).',
    };
  }

  // 1. Check explicit redeemed set in warm isolate + distributed KV
  if (redeemedCodes.has(code)) {
    return {
      valid: false,
      code: 'PROMO_ALREADY_REDEEMED',
      error: 'This single-use Pretty Piggies game promo code has already been redeemed.',
    };
  }
  const kvRedeemed = await kvCommand(['GET', `pp:game:redeemed:${code}`]);
  if (kvRedeemed.ok && kvRedeemed.result) {
    redeemedCodes.add(code);
    return {
      valid: false,
      code: 'PROMO_ALREADY_REDEEMED',
      error: 'This single-use Pretty Piggies game promo code has already been redeemed.',
    };
  }

  // 2. Lookup server record in warm isolate or distributed KV
  let record: IssuedGamePromoRecord | null = promoRecords.get(code) ?? null;
  if (!record) {
    const kvRec = await kvCommand(['GET', `pp:game:promo:${code}`]);
    if (kvRec.ok && typeof kvRec.result === 'string') {
      try {
        record = JSON.parse(kvRec.result) as IssuedGamePromoRecord;
        promoRecords.set(code, record);
      } catch {
        record = null;
      }
    }
  }

  // 3. Stateless HMAC fallback when running across serverless cold starts without KV
  if (!record && promoToken) {
    const verifiedToken = verifySignedPromoToken(promoToken, code);
    if (verifiedToken.valid && verifiedToken.payload) {
      const p = verifiedToken.payload;
      record = {
        code: p.code,
        promoToken: String(promoToken),
        tierId: p.tierId,
        tierLabel: p.tierLabel,
        discountPercent: p.discountPercent,
        issuedAtUtc: new Date(
          p.expiresAtMs - GAME_PROMO_TTL_HOURS * 60 * 60 * 1000
        ).toISOString(),
        expiresAtUtc: new Date(p.expiresAtMs).toISOString(),
        expiresAtMs: p.expiresAtMs,
        fulfillmentMode: p.fulfillmentMode,
        redeemed: false,
      };
    }
  }

  if (!record) {
    return {
      valid: false,
      code: 'PROMO_NOT_FOUND',
      error: 'Promo code not recognized. Play Pretty Piggies: The Game to earn a unique code.',
    };
  }

  if (record.redeemed) {
    return {
      valid: false,
      code: 'PROMO_ALREADY_REDEEMED',
      error: 'This single-use Pretty Piggies game promo code has already been redeemed.',
    };
  }

  if (record.expiresAtMs <= nowMs) {
    return {
      valid: false,
      code: 'PROMO_EXPIRED',
      error: 'This Pretty Piggies game promo code has expired. Play a quick round to earn a fresh one!',
    };
  }

  return { valid: true, record };
}

/**
 * Atomically marks a single-use game promo code as redeemed so it cannot be
 * replayed across concurrent or sequential checkouts.
 */
export async function markGamePromoRedeemed(
  rawCode: string,
  nowMs = Date.now()
): Promise<boolean> {
  const code = normalizePromoCode(rawCode);
  if (!code) return false;
  if (redeemedCodes.has(code)) return false;

  const kvLock = await kvCommand([
    'SET',
    `pp:game:redeemed:${code}`,
    new Date(nowMs).toISOString(),
    'EX',
    GAME_PROMO_TTL_HOURS * 3600 + 3600,
    'NX',
  ]);
  if (kvLock.ok && kvLock.result !== 'OK') {
    redeemedCodes.add(code);
    return false;
  }

  redeemedCodes.add(code);
  const existing = promoRecords.get(code);
  if (existing) {
    existing.redeemed = true;
    existing.redeemedAtUtc = new Date(nowMs).toISOString();
    promoRecords.set(code, existing);
  }
  return true;
}

/**
 * Reads & verifies the HMAC-signed `HttpOnly` 24-hour reward state cookie used
 * to enforce upgrade-only claims and cap total mints per browser.
 */
export function readSignedRewardCookie(
  request: Request,
  nowMs = Date.now()
): SignedRewardCookieState | null {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(
    new RegExp(`(?:^|;\\s*)${REWARD_COOKIE_NAME}=([^;]+)`)
  );
  if (!match?.[1]) return null;
  const raw = decodeURIComponent(match[1]);
  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== 'ppr1') return null;
  const [, body, sig] = parts;
  const expectedSig = hmacSign('pp_game_reward_cookie_v1', body);
  if (!safeEqualStrings(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as Partial<SignedRewardCookieState>;
    if (
      typeof parsed.code !== 'string' ||
      typeof parsed.promoToken !== 'string' ||
      typeof parsed.tierId !== 'string' ||
      typeof parsed.tierLabel !== 'string' ||
      (parsed.discountPercent !== 3 &&
        parsed.discountPercent !== 5 &&
        parsed.discountPercent !== 8) ||
      typeof parsed.expiresAtMs !== 'number' ||
      typeof parsed.claimsInWindow !== 'number' ||
      typeof parsed.windowResetAtMs !== 'number'
    ) {
      return null;
    }
    if (parsed.windowResetAtMs <= nowMs) {
      return null;
    }
    return {
      code: parsed.code,
      promoToken: parsed.promoToken,
      tierId: parsed.tierId,
      tierLabel: parsed.tierLabel,
      discountPercent: parsed.discountPercent,
      expiresAtMs: parsed.expiresAtMs,
      fulfillmentMode:
        parsed.fulfillmentMode === 'shopify-admin-live'
          ? 'shopify-admin-live'
          : 'site-verified-preview',
      claimsInWindow: parsed.claimsInWindow,
      windowResetAtMs: parsed.windowResetAtMs,
    };
  } catch {
    return null;
  }
}

export function buildSignedRewardSetCookie(
  record: IssuedGamePromoRecord,
  previousState: SignedRewardCookieState | null,
  nowMs = Date.now()
): string {
  const windowResetAtMs =
    previousState && previousState.windowResetAtMs > nowMs
      ? previousState.windowResetAtMs
      : nowMs + TWENTY_FOUR_HOURS_MS;
  const claimsInWindow =
    previousState && previousState.windowResetAtMs > nowMs
      ? Math.min(GAME_MAX_CLAIMS_PER_24H + 1, previousState.claimsInWindow + 1)
      : 1;

  const state: SignedRewardCookieState = {
    code: record.code,
    promoToken: record.promoToken,
    tierId: record.tierId,
    tierLabel: record.tierLabel,
    discountPercent: record.discountPercent,
    expiresAtMs: record.expiresAtMs,
    fulfillmentMode: record.fulfillmentMode,
    claimsInWindow,
    windowResetAtMs,
  };

  const body = Buffer.from(JSON.stringify(state), 'utf8').toString('base64url');
  const sig = hmacSign('pp_game_reward_cookie_v1', body);
  const maxAgeSec = Math.max(60, Math.ceil((windowResetAtMs - nowMs) / 1000));
  return `${REWARD_COOKIE_NAME}=${encodeURIComponent(
    `ppr1.${body}.${sig}`
  )}; Path=/api/game; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Strict`;
}
