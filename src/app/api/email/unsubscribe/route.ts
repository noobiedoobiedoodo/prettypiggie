import { NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/lib/rateLimit';
import {
  escapeHtml,
  normalizeEmailAddress,
  unsubscribeResendContact,
  verifyUnsubscribeToken,
} from '@/lib/resendEmail';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

function renderUnsubscribeHtmlPage(params: {
  title: string;
  heading: string;
  message: string;
  success: boolean;
}): NextResponse {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex,nofollow" />
  <title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#fdf4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2e0f1c;">
  <main style="max-width:460px;width:100%;background:#ffffff;border-radius:24px;border:1px solid #f0cfd9;padding:32px 26px;text-align:center;box-shadow:0 16px 40px rgba(46,15,28,0.08);">
    <div style="display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:999px;background:${
      params.success ? '#ecfdf5' : '#fff1f2'
    };color:${
    params.success ? '#047857' : '#be123c'
  };font-size:24px;font-weight:700;margin-bottom:14px;">
      ${params.success ? '&#10003;' : '!'}
    </div>
    <h1 style="margin:0 0 10px 0;font-family:Georgia,serif;font-size:24px;color:#2e0f1c;">
      ${escapeHtml(params.heading)}
    </h1>
    <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#5b2d3e;">
      ${escapeHtml(params.message)}
    </p>
    <a href="/" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#381120;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;">
      Return to PrettyPiggie.com
    </a>
  </main>
</body>
</html>`;

  return new NextResponse(html, {
    status: params.success ? 200 : 403,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      ...NO_STORE_HEADERS,
    },
  });
}

async function processSignedUnsubscribe(request: Request): Promise<{
  ok: boolean;
  status: number;
  code: string;
  emailDomain?: string;
  provider?: 'resend' | 'sandbox-unconfigured';
  synced?: boolean;
}> {
  const rate = checkApiRateLimit(request, 'email-unsubscribe', 30);
  if (!rate.allowed) {
    return { ok: false, status: 429, code: 'RATE_LIMIT_EXCEEDED' };
  }

  const url = new URL(request.url);
  const rawEmail = (url.searchParams.get('e') || '').trim();
  const rawToken = (url.searchParams.get('t') || '').trim();

  if (!rawEmail || !rawToken || !verifyUnsubscribeToken(rawEmail, rawToken)) {
    return { ok: false, status: 403, code: 'INVALID_UNSUBSCRIBE_TOKEN' };
  }

  const normalized = normalizeEmailAddress(rawEmail);
  const sync = await unsubscribeResendContact(normalized);

  console.info(
    JSON.stringify({
      channel: 'EMAIL_UNSUBSCRIBE',
      unsubscribedAtUtc: new Date().toISOString(),
      emailDomain: normalized.split('@')[1]?.toLowerCase() ?? 'unknown',
      emailProvider: sync.provider,
      syncedToResend: sync.saved,
    })
  );

  return {
    ok: true,
    status: 200,
    code: 'UNSUBSCRIBED',
    emailDomain: normalized.split('@')[1]?.toLowerCase() ?? 'unknown',
    provider: sync.provider,
    synced: sync.saved,
  };
}

/**
 * Human-facing 1-click Unsubscribe Link (CAN-SPAM / CASL footer link).
 */
export async function GET(request: Request) {
  const result = await processSignedUnsubscribe(request);
  if (result.status === 429) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.', code: result.code },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }
  if (!result.ok) {
    return renderUnsubscribeHtmlPage({
      title: 'Invalid Unsubscribe Link — Pretty Piggie Makeup',
      heading: 'Unsubscribe Link Invalid or Expired',
      message:
        'This unsubscribe link could not be verified. Please use the latest unsubscribe link from your Pretty Piggie email.',
      success: false,
    });
  }

  return renderUnsubscribeHtmlPage({
    title: 'Unsubscribed — Pretty Piggie Makeup',
    heading: 'You Are Unsubscribed',
    message:
      'Your email address has been immediately removed from Pretty Piggie marketing drops and alerts. You will still receive transactional receipts if you place a Shopify order.',
    success: true,
  });
}

/**
 * RFC 8058 One-Click Unsubscribe Endpoint (called automatically by Gmail, Yahoo & Apple Mail).
 */
export async function POST(request: Request) {
  const result = await processSignedUnsubscribe(request);
  if (!result.ok) {
    return NextResponse.json(
      { unsubscribed: false, code: result.code },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      unsubscribed: true,
      code: result.code,
      emailProvider: result.provider,
      syncedToResend: result.synced,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
