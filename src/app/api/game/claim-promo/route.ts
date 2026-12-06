import { NextResponse } from 'next/server';
import {
  GAME_MAX_CLAIMS_PER_24H,
  GAME_PROMO_TTL_HOURS,
} from '@/lib/game/gameConfig';
import { verifyDeterministicRoundReplay } from '@/lib/game/gameAntiCheat';
import {
  buildSignedRewardSetCookie,
  consumeGameSessionOnce,
  deriveClientFingerprint,
  generateUniqueGamePromoCode,
  readSignedRewardCookie,
  saveIssuedGamePromo,
  validateGamePromoCode,
  verifyGameSessionToken,
} from '@/lib/gamePromoStore';
import { checkLayeredAbuseLimit } from '@/lib/rateLimit';
import {
  createShopifySingleUseDiscountCode,
  getServerShopifyAdminConfig,
} from '@/lib/shopifyAdminDiscounts';

const MAX_BODY_BYTES = 8 * 1024; // 8 KB strict cap for event log + pointer checkpoints
const ALLOWED_TOP_LEVEL_KEYS = new Set(['sessionToken', 'telemetry']);

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

function isSameOriginOrAllowed(request: Request): boolean {
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite === 'cross-site') {
    return false;
  }

  const originHeader = request.headers.get('origin');
  if (!originHeader) return true;

  try {
    const originHost = new URL(originHeader).host.toLowerCase();
    const requestHost = (
      request.headers.get('x-forwarded-host') ||
      request.headers.get('host') ||
      ''
    )
      .split(',')[0]
      .trim()
      .toLowerCase();

    if (requestHost && originHost === requestHost) return true;
    const originHostname = new URL(originHeader).hostname.toLowerCase();
    return (
      originHostname === 'prettypiggie.com' ||
      originHostname === 'www.prettypiggie.com' ||
      originHostname.endsWith('.vercel.app')
    );
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  // 1. CSRF / Origin & Sec-Fetch-Site isolation
  if (!isSameOriginOrAllowed(request)) {
    return NextResponse.json(
      {
        error: 'Cross-origin promo claim requests are not permitted.',
        code: 'ORIGIN_MISMATCH',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  // 2. Enforce strict application/json Content-Type
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    return NextResponse.json(
      {
        error: 'Content-Type must be application/json.',
        code: 'UNSUPPORTED_MEDIA_TYPE',
      },
      { status: 415, headers: NO_STORE_HEADERS }
    );
  }

  // 3. Enforce strict 8 KB ceiling before JSON parsing
  const declaredLen = Number(request.headers.get('content-length') || 0);
  if (declaredLen > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        error: 'Game claim payload exceeds maximum allowed size.',
        code: 'PAYLOAD_TOO_LARGE',
      },
      { status: 413, headers: NO_STORE_HEADERS }
    );
  }

  // 4. Layered burst & 24-hour IP + cookie anti-farming guard
  const burstLimit = await checkLayeredAbuseLimit(
    request,
    'game-claim-burst',
    4,
    120_000
  );
  if (!burstLimit.allowed) {
    const res = NextResponse.json(
      {
        error: 'Too many promo claim attempts. Please wait a minute before trying again.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(burstLimit.retryAfterSeconds),
        },
      }
    );
    if (burstLimit.setCookieHeader) {
      res.headers.append('Set-Cookie', burstLimit.setCookieHeader);
    }
    return res;
  }

  const dailyLimit = await checkLayeredAbuseLimit(
    request,
    'game-claim-24h',
    6,
    24 * 60 * 60 * 1000
  );
  if (!dailyLimit.allowed) {
    const res = NextResponse.json(
      {
        error: 'Daily Pretty Piggies promo claim limit reached. Come back tomorrow to play for a fresh code!',
        code: 'DAILY_CLAIM_LIMIT_EXCEEDED',
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(dailyLimit.retryAfterSeconds),
        },
      }
    );
    if (dailyLimit.setCookieHeader) {
      res.headers.append('Set-Cookie', dailyLimit.setCookieHeader);
    }
    return res;
  }

  // 5. Parse & validate closed-world request schema
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          error: 'Game claim payload exceeds maximum allowed size.',
          code: 'PAYLOAD_TOO_LARGE',
        },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: 'Payload must be a JSON object.', code: 'INVALID_JSON' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    body = parsed as Record<string, unknown>;
    for (const key of Object.keys(body)) {
      if (!ALLOWED_TOP_LEVEL_KEYS.has(key)) {
        return NextResponse.json(
          {
            error: `Unexpected claim field '${key}'.`,
            code: 'INVALID_CLAIM_SCHEMA',
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body.', code: 'INVALID_JSON' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  // 6. Verify HMAC-signed, client-fingerprint-bound game session token
  const fpHash = deriveClientFingerprint(request);
  const sessionCheck = verifyGameSessionToken(body.sessionToken, fpHash);
  if (!sessionCheck.valid) {
    return NextResponse.json(
      {
        error:
          sessionCheck.code === 'SESSION_CLIENT_MISMATCH'
            ? 'Game session does not match this browser session.'
            : 'Invalid or tampered game session token.',
        code: sessionCheck.code,
      },
      {
        status: sessionCheck.code === 'SESSION_CLIENT_MISMATCH' ? 403 : 401,
        headers: NO_STORE_HEADERS,
      }
    );
  }

  const nowMs = Date.now();

  // 7. Execute deterministic server-side gameplay replay & anti-cheat verification
  const replay = verifyDeterministicRoundReplay({
    seed: sessionCheck.session.seed,
    sessionIssuedAtMs: sessionCheck.session.issuedAtMs,
    nowMs,
    telemetry: body.telemetry,
  });

  if (!replay.valid) {
    const status =
      replay.code === 'SCORE_BELOW_THRESHOLD' ||
      replay.code === 'INVALID_TELEMETRY_SCHEMA'
        ? 400
        : 422;
    return NextResponse.json(
      {
        claimed: false,
        error: replay.reason,
        code: replay.code,
        ...(typeof replay.authoritativeScore === 'number'
          ? { authoritativeScore: replay.authoritativeScore }
          : {}),
      },
      { status, headers: NO_STORE_HEADERS }
    );
  }

  // 8. Atomically burn this session ID BEFORE minting to block concurrent replay races
  const consumed = await consumeGameSessionOnce(sessionCheck.session.sid, nowMs);
  if (!consumed) {
    return NextResponse.json(
      {
        claimed: false,
        error: 'A promo code has already been claimed for this round.',
        code: 'SESSION_ALREADY_CLAIMED',
      },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  // 9. Upgrade-only 24-hour signed cookie check: reuse existing active code unless player
  //    strictly upgraded their discount tier (e.g. 3% -> 5% or 5% -> 8%)
  const existingCookie = readSignedRewardCookie(request, nowMs);
  if (existingCookie && existingCookie.expiresAtMs > nowMs) {
    const existingValidity = await validateGamePromoCode(
      existingCookie.code,
      existingCookie.promoToken,
      nowMs
    );
    const hasActiveUnredeemed = existingValidity.valid;
    const isStrictUpgrade =
      replay.tier.discountPercent > existingCookie.discountPercent &&
      existingCookie.claimsInWindow < GAME_MAX_CLAIMS_PER_24H;

    if (hasActiveUnredeemed && !isStrictUpgrade) {
      const res = NextResponse.json(
        {
          claimed: true,
          reusedExisting: true,
          authoritativeScore: replay.authoritativeScore,
          itemsCaught: replay.itemsCaught,
          sparklesBurst: replay.sparklesBurst,
          maxCombo: replay.maxCombo,
          code: existingValidity.record.code,
          promoToken: existingValidity.record.promoToken,
          tierId: existingValidity.record.tierId,
          tierLabel: existingValidity.record.tierLabel,
          discountPercent: existingValidity.record.discountPercent,
          expiresAtUtc: existingValidity.record.expiresAtUtc,
          fulfillmentMode: existingValidity.record.fulfillmentMode,
          notice:
            replay.tier.discountPercent <= existingCookie.discountPercent
              ? `Your active ${existingCookie.discountPercent}% OFF code is ready to use — beat a higher tier to upgrade!`
              : 'You have reached the 2-code daily upgrade limit. Your highest active code remains ready to use!',
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
      if (burstLimit.setCookieHeader) {
        res.headers.append('Set-Cookie', burstLimit.setCookieHeader);
      }
      if (dailyLimit.setCookieHeader) {
        res.headers.append('Set-Cookie', dailyLimit.setCookieHeader);
      }
      return res;
    }

    if (!hasActiveUnredeemed && existingCookie.claimsInWindow >= GAME_MAX_CLAIMS_PER_24H) {
      return NextResponse.json(
        {
          claimed: false,
          error:
            'You have already claimed your 2 Pretty Piggies game rewards in the last 24 hours. Play again tomorrow for a new code!',
          code: 'CLAIM_QUOTA_REACHED',
          authoritativeScore: replay.authoritativeScore,
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }
  }

  // 10. Mint unique single-use code (Live Shopify Admin GraphQL when configured, or verified site preview)
  const uniqueCode = generateUniqueGamePromoCode(replay.tier.codePrefix);
  const startsAtUtc = new Date(nowMs).toISOString();
  const endsAtUtc = new Date(
    nowMs + GAME_PROMO_TTL_HOURS * 60 * 60 * 1000
  ).toISOString();

  const adminConfig = getServerShopifyAdminConfig();
  let fulfillmentMode: 'shopify-admin-live' | 'site-verified-preview' =
    'site-verified-preview';
  let shopifyDiscountId: string | undefined;

  if (adminConfig.configured) {
    const shopifyRes = await createShopifySingleUseDiscountCode({
      code: uniqueCode,
      discountPercent: replay.tier.discountPercent,
      title: `Pretty Piggies Game ${replay.tier.discountPercent}% Off (${uniqueCode})`,
      startsAtUtc,
      endsAtUtc,
    });
    if (!shopifyRes.ok) {
      // Fail closed when live Shopify Admin is configured so we never hand out an unprovisioned code
      return NextResponse.json(
        {
          claimed: false,
          error:
            'Unable to provision your live Shopify discount code right now. Please try again in a moment.',
          code: 'SHOPIFY_DISCOUNT_PROVISION_FAILED',
        },
        { status: 502, headers: NO_STORE_HEADERS }
      );
    }
    fulfillmentMode = 'shopify-admin-live';
    shopifyDiscountId = shopifyRes.shopifyDiscountId;
  }

  const record = await saveIssuedGamePromo(replay.tier, {
    code: uniqueCode,
    fulfillmentMode,
    shopifyDiscountId,
    nowMs,
  });

  const rewardSetCookie = buildSignedRewardSetCookie(
    record,
    existingCookie,
    nowMs
  );

  console.info(
    JSON.stringify({
      channel: 'PRETTY_PIGGIES_GAME_PROMO_MINTED',
      issuedAtUtc: record.issuedAtUtc,
      tierId: record.tierId,
      discountPercent: record.discountPercent,
      authoritativeScore: replay.authoritativeScore,
      itemsCaught: replay.itemsCaught,
      sparklesBurst: replay.sparklesBurst,
      fulfillmentMode,
    })
  );

  const res = NextResponse.json(
    {
      claimed: true,
      reusedExisting: false,
      authoritativeScore: replay.authoritativeScore,
      itemsCaught: replay.itemsCaught,
      sparklesBurst: replay.sparklesBurst,
      maxCombo: replay.maxCombo,
      code: record.code,
      promoToken: record.promoToken,
      tierId: record.tierId,
      tierLabel: record.tierLabel,
      discountPercent: record.discountPercent,
      expiresAtUtc: record.expiresAtUtc,
      fulfillmentMode: record.fulfillmentMode,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );

  if (burstLimit.setCookieHeader) {
    res.headers.append('Set-Cookie', burstLimit.setCookieHeader);
  }
  if (dailyLimit.setCookieHeader) {
    res.headers.append('Set-Cookie', dailyLimit.setCookieHeader);
  }
  res.headers.append('Set-Cookie', rewardSetCookie);
  return res;
}
