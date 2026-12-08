import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getPreorderBundleById } from '@/data/preorderBundles';
import { checkApiRateLimit } from '@/lib/rateLimit';
import {
  normalizeEmailAddress,
  sendVipPaletteConfirmationEmail,
  upsertResendContact,
} from '@/lib/resendEmail';

const MAX_BODY_BYTES = 4 * 1024; // 4 KB strict ceiling
const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

function jsonNoStore(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {}
) {
  return NextResponse.json(body, {
    status: init.status ?? 200,
    headers: {
      ...NO_STORE_HEADERS,
      ...(init.headers || {}),
    },
  });
}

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
  // 1. Per-IP rate limiting
  const rate = checkApiRateLimit(request, 'preorder-vip-post', 20);
  if (!rate.allowed) {
    return jsonNoStore(
      {
        error: 'Too many VIP reservation attempts. Please wait a moment.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      }
    );
  }

  // 2. Same-origin / CSRF guard
  if (!isSameOriginOrAllowed(request)) {
    return jsonNoStore(
      {
        error: 'Cross-origin VIP reservation requests are not permitted.',
        code: 'ORIGIN_MISMATCH',
      },
      { status: 403 }
    );
  }

  // 3. Enforce JSON Content-Type
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    return jsonNoStore(
      {
        error: 'Content-Type must be application/json.',
        code: 'UNSUPPORTED_MEDIA_TYPE',
      },
      { status: 415 }
    );
  }

  // 4. Enforce 4 KB ceiling
  const declaredLen = Number(request.headers.get('content-length') || 0);
  if (declaredLen > MAX_BODY_BYTES) {
    return jsonNoStore(
      {
        error: 'Reservation payload exceeds 4 KB limit.',
        code: 'PAYLOAD_TOO_LARGE',
      },
      { status: 413 }
    );
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
      return jsonNoStore(
        {
          error: 'Reservation payload exceeds 4 KB limit.',
          code: 'PAYLOAD_TOO_LARGE',
        },
        { status: 413 }
      );
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonNoStore(
        { error: 'Payload must be a JSON object.', code: 'INVALID_JSON' },
        { status: 400 }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonNoStore(
      { error: 'Invalid JSON body.', code: 'INVALID_JSON' },
      { status: 400 }
    );
  }

  // 5. Validate email
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!email || email.length > 254 || !BASIC_EMAIL_REGEX.test(email)) {
    return jsonNoStore(
      {
        error: 'Please enter a valid email address to reserve VIP early access.',
        code: 'INVALID_EMAIL',
      },
      { status: 400 }
    );
  }

  // 6. Validate bundle tier strictly against canonical VERIFIED_IN_STOCK tiers
  const bundleTierId =
    typeof body.bundleTierId === 'string' ? body.bundleTierId.trim() : '';
  const bundle = getPreorderBundleById(bundleTierId);
  if (!bundle) {
    return jsonNoStore(
      {
        error: 'Selected preorder bundle tier is invalid.',
        code: 'INVALID_BUNDLE_TIER',
      },
      { status: 400 }
    );
  }

  // 7. Validate selected shades strictly against canonical product shade IDs (zero arbitrary strings)
  const rawShades =
    body.selectedShades &&
    typeof body.selectedShades === 'object' &&
    !Array.isArray(body.selectedShades)
      ? (body.selectedShades as Record<string, unknown>)
      : {};

  const reservedShades: Array<{
    productHandle: string;
    productTitle: string;
    shadeId: string;
    shadeName: string;
    shadeHex: string;
  }> = [];

  for (const product of bundle.products) {
    const requestedShadeId =
      typeof rawShades[product.handle] === 'string'
        ? String(rawShades[product.handle]).trim()
        : '';
    const matchedShade =
      product.shades.find((s) => s.id === requestedShadeId) ?? product.shades[0];
    if (matchedShade) {
      reservedShades.push({
        productHandle: product.handle,
        productTitle: product.title,
        shadeId: matchedShade.id,
        shadeName: matchedShade.name,
        shadeHex: matchedShade.hex,
      });
    }
  }

  const normalizedEmail = normalizeEmailAddress(email);
  const marketingOptIn = body.marketingOptIn === true;
  const reservedAtUtc = new Date().toISOString();
  const reservationCode = `PP-VIP-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  const requestOrigin = request.headers.get('origin') || undefined;

  // Persist subscriber in Resend Global Contacts (+ Segment) with strict consent state,
  // and send branded transactional shade-palette pass email with RFC 8058 1-click unsubscribe.
  const [contactSync, emailSend] = await Promise.all([
    upsertResendContact({
      email: normalizedEmail,
      marketingOptIn,
    }),
    sendVipPaletteConfirmationEmail({
      toEmail: normalizedEmail,
      reservationCode,
      bundleName: bundle.name,
      discountCode: bundle.discountCode,
      discountPercent: bundle.discountPercent,
      preorderPrice: bundle.preorderPrice,
      retailTotal: bundle.retailTotal,
      marketingOptIn,
      reservedShades: reservedShades.map((s) => ({
        productTitle: s.productTitle,
        shadeName: s.shadeName,
        shadeHex: s.shadeHex,
      })),
      requestOrigin,
    }),
  ]);

  // Structured redacted first-party server log (no raw PII in stdout logs)
  console.info(
    JSON.stringify({
      channel: 'PREORDER_VIP_RESERVATION',
      reservationCode,
      reservedAtUtc,
      bundleTierId: bundle.id,
      discountCode: bundle.discountCode,
      marketingOptIn,
      emailDomain: normalizedEmail.split('@')[1]?.toLowerCase() ?? 'unknown',
      shadeCount: reservedShades.length,
      emailProvider: contactSync.provider,
      savedToResend: contactSync.saved,
      confirmationEmailSent: emailSend.sent,
    })
  );

  return jsonNoStore({
    reserved: true,
    reservationCode,
    reservedAtUtc,
    consentTimestampUtc: marketingOptIn ? reservedAtUtc : null,
    email: normalizedEmail,
    marketingOptIn,
    emailProvider: contactSync.provider,
    savedToResend: contactSync.saved,
    confirmationEmailSent: emailSend.sent,
    bundle: {
      id: bundle.id,
      name: bundle.name,
      discountCode: bundle.discountCode,
      discountPercent: bundle.discountPercent,
      preorderPrice: bundle.preorderPrice,
      retailTotal: bundle.retailTotal,
    },
    reservedShades,
    reservationStoredLocally: !contactSync.saved,
  });
}
