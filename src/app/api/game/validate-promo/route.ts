import { NextResponse } from 'next/server';
import { validateGamePromoCode } from '@/lib/gamePromoStore';
import { checkLayeredAbuseLimit } from '@/lib/rateLimit';

const MAX_BODY_BYTES = 2 * 1024;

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
  if (!isSameOriginOrAllowed(request)) {
    return NextResponse.json(
      {
        valid: false,
        error: 'Cross-origin promo checks are not permitted.',
        code: 'ORIGIN_MISMATCH',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    return NextResponse.json(
      {
        valid: false,
        error: 'Content-Type must be application/json.',
        code: 'UNSUPPORTED_MEDIA_TYPE',
      },
      { status: 415, headers: NO_STORE_HEADERS }
    );
  }

  const abuse = await checkLayeredAbuseLimit(
    request,
    'game-validate-promo',
    30,
    60_000
  );
  if (!abuse.allowed) {
    const res = NextResponse.json(
      {
        valid: false,
        error: 'Too many promo validation attempts. Please wait a moment.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(abuse.retryAfterSeconds),
        },
      }
    );
    if (abuse.setCookieHeader) {
      res.headers.append('Set-Cookie', abuse.setCookieHeader);
    }
    return res;
  }

  const declaredLen = Number(request.headers.get('content-length') || 0);
  if (declaredLen > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        valid: false,
        error: 'Request exceeds maximum allowed size.',
        code: 'PAYLOAD_TOO_LARGE',
      },
      { status: 413, headers: NO_STORE_HEADERS }
    );
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          valid: false,
          error: 'Request exceeds maximum allowed size.',
          code: 'PAYLOAD_TOO_LARGE',
        },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json(
        { valid: false, error: 'Payload must be a JSON object.', code: 'INVALID_JSON' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { valid: false, error: 'Invalid JSON payload.', code: 'INVALID_JSON' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const result = await validateGamePromoCode(body.code, body.promoToken);
  if (!result.valid) {
    const res = NextResponse.json(
      {
        valid: false,
        code: result.code,
        error: result.error,
      },
      { status: 422, headers: NO_STORE_HEADERS }
    );
    if (abuse.setCookieHeader) {
      res.headers.append('Set-Cookie', abuse.setCookieHeader);
    }
    return res;
  }

  const res = NextResponse.json(
    {
      valid: true,
      code: result.record.code,
      promoToken: result.record.promoToken,
      tierId: result.record.tierId,
      tierLabel: result.record.tierLabel,
      discountPercent: result.record.discountPercent,
      expiresAtUtc: result.record.expiresAtUtc,
      fulfillmentMode: result.record.fulfillmentMode,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
  if (abuse.setCookieHeader) {
    res.headers.append('Set-Cookie', abuse.setCookieHeader);
  }
  return res;
}
