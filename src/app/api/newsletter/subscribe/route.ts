import { NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/lib/rateLimit';
import {
  normalizeEmailAddress,
  sendNewsletterWelcomeEmail,
  upsertResendContact,
} from '@/lib/resendEmail';

const MAX_BODY_BYTES = 4 * 1024; // 4 KB strict ceiling
const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_SOURCES = new Set([
  'homepage-drop-club',
  'makeover-studio',
  'footer',
]);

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
  const rate = checkApiRateLimit(request, 'newsletter-subscribe-post', 15);
  if (!rate.allowed) {
    return jsonNoStore(
      {
        error: 'Too many signup attempts. Please wait a moment and try again.',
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
        error: 'Cross-origin subscription requests are not permitted.',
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
        error: 'Subscription payload exceeds 4 KB limit.',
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
          error: 'Subscription payload exceeds 4 KB limit.',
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

  // 5. Strict Email Validation
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!email || email.length > 254 || !BASIC_EMAIL_REGEX.test(email)) {
    return jsonNoStore(
      {
        error: 'Please enter a valid email address.',
        code: 'INVALID_EMAIL',
      },
      { status: 400 }
    );
  }

  // 6. Mandatory Explicit Affirmative Marketing Consent (CAN-SPAM / CASL / CCPA)
  if (body.marketingOptIn !== true) {
    return jsonNoStore(
      {
        error:
          'Please check the consent box to confirm you would like to receive Pretty Piggie drop alerts and offers.',
        code: 'CONSENT_REQUIRED',
      },
      { status: 400 }
    );
  }

  const rawSource = typeof body.source === 'string' ? body.source.trim() : '';
  const source = ALLOWED_SOURCES.has(rawSource)
    ? rawSource
    : 'homepage-drop-club';

  const normalizedEmail = normalizeEmailAddress(email);
  const consentTimestampUtc = new Date().toISOString();
  const requestOrigin = request.headers.get('origin') || undefined;

  const [contactSync, emailSend] = await Promise.all([
    upsertResendContact({
      email: normalizedEmail,
      marketingOptIn: true,
    }),
    sendNewsletterWelcomeEmail({
      toEmail: normalizedEmail,
      requestOrigin,
    }),
  ]);

  console.info(
    JSON.stringify({
      channel: 'NEWSLETTER_SUBSCRIBE',
      consentTimestampUtc,
      source,
      emailDomain: normalizedEmail.split('@')[1]?.toLowerCase() ?? 'unknown',
      emailProvider: contactSync.provider,
      savedToResend: contactSync.saved,
      welcomeEmailSent: emailSend.sent,
    })
  );

  if (contactSync.provider === 'resend' && !contactSync.saved) {
    return jsonNoStore(
      {
        error:
          'We could not save your subscription right now. Please try again in a moment.',
        code: 'EMAIL_PROVIDER_ERROR',
      },
      { status: 502 }
    );
  }

  return jsonNoStore({
    subscribed: true,
    email: normalizedEmail,
    consentTimestampUtc,
    emailProvider: contactSync.provider,
    savedToResend: contactSync.saved,
    welcomeEmailSent: emailSend.sent,
  });
}
