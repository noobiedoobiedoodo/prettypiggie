import { NextResponse } from 'next/server';
import {
  GAME_MAX_WALL_ELAPSED_MS,
  GAME_MIN_WALL_ELAPSED_MS,
  GAME_ROUND_DURATION_SEC,
} from '@/lib/game/gameConfig';
import {
  deriveClientFingerprint,
  issueGameSessionToken,
} from '@/lib/gamePromoStore';
import { checkLayeredAbuseLimit } from '@/lib/rateLimit';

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
        error: 'Cross-origin game session requests are not permitted.',
        code: 'ORIGIN_MISMATCH',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const abuse = await checkLayeredAbuseLimit(
    request,
    'game-session',
    25,
    60_000
  );
  if (!abuse.allowed) {
    const res = NextResponse.json(
      {
        error: 'Too many game rounds started. Please wait a moment and try again.',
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

  const nowMs = Date.now();
  const fpHash = deriveClientFingerprint(request);
  const { sessionToken, session } = issueGameSessionToken(fpHash, nowMs);

  const res = NextResponse.json(
    {
      sessionToken,
      seed: session.seed,
      roundDurationSec: GAME_ROUND_DURATION_SEC,
      minPlayMs: GAME_MIN_WALL_ELAPSED_MS,
      issuedAtUtc: new Date(nowMs).toISOString(),
      expiresAtUtc: new Date(nowMs + GAME_MAX_WALL_ELAPSED_MS).toISOString(),
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
  if (abuse.setCookieHeader) {
    res.headers.append('Set-Cookie', abuse.setCookieHeader);
  }
  return res;
}
