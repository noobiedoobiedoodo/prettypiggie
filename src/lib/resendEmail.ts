import crypto from 'node:crypto';

const RESEND_API_BASE = 'https://api.resend.com';
const UPSTREAM_TIMEOUT_MS = 8000;

export interface ResendEnvConfig {
  configured: boolean;
  apiKey: string | null;
  fromEmail: string | null;
  replyToEmail: string | null;
  segmentId: string | null;
  mailingAddress: string | null;
  siteUrl: string;
}

export interface ResendContactSyncResult {
  provider: 'resend' | 'sandbox-unconfigured';
  saved: boolean;
  contactId: string | null;
  error?: string;
}

export interface ResendSendResult {
  provider: 'resend' | 'sandbox-unconfigured';
  sent: boolean;
  emailId: string | null;
  error?: string;
}

export interface VipPassEmailPayload {
  toEmail: string;
  reservationCode: string;
  bundleName: string;
  discountCode: string;
  discountPercent: number;
  preorderPrice: number;
  retailTotal: number;
  marketingOptIn: boolean;
  reservedShades: Array<{
    productTitle: string;
    shadeName: string;
    shadeHex: string;
  }>;
  requestOrigin?: string;
}

export interface NewsletterWelcomePayload {
  toEmail: string;
  requestOrigin?: string;
}

function getUnsubscribeSecret(): string {
  const configured =
    process.env.EMAIL_UNSUBSCRIBE_SECRET?.trim() ||
    process.env.GAME_PROMO_SIGNING_SECRET?.trim() ||
    process.env.RESEND_API_KEY?.trim();
  if (configured) return configured;
  // Deterministic dev/audit fallback only when no server secret is configured yet
  return 'prettypiggie-dev-local-unsubscribe-secret-v1';
}

export function getResendConfig(): ResendEnvConfig {
  const apiKey = process.env.RESEND_API_KEY?.trim() || null;
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || null;
  const replyToEmail = process.env.RESEND_REPLY_TO_EMAIL?.trim() || null;
  // Supports modern Resend Segments (RESEND_SEGMENT_ID) and legacy Audience ID fallback
  const segmentId =
    process.env.RESEND_SEGMENT_ID?.trim() ||
    process.env.RESEND_AUDIENCE_ID?.trim() ||
    null;
  const mailingAddress = process.env.BUSINESS_MAILING_ADDRESS?.trim() || null;
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://prettypiggie.com'
  ).replace(/\/+$/, '');

  return {
    configured: Boolean(apiKey),
    apiKey,
    fromEmail,
    replyToEmail,
    segmentId,
    mailingAddress,
    siteUrl,
  };
}

export function normalizeEmailAddress(raw: string): string {
  return raw.trim().toLowerCase();
}

export function computeUnsubscribeToken(email: string): string {
  const normalized = normalizeEmailAddress(email);
  return crypto
    .createHmac('sha256', getUnsubscribeSecret())
    .update(`pp-unsub-v1:${normalized}`)
    .digest('hex')
    .slice(0, 40);
}

export function verifyUnsubscribeToken(email: string, token: string): boolean {
  if (!email || !token || typeof token !== 'string') return false;
  const expected = computeUnsubscribeToken(email);
  const candidate = token.trim().toLowerCase();
  if (candidate.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(candidate, 'utf8'),
      Buffer.from(expected, 'utf8')
    );
  } catch {
    return false;
  }
}

export function buildSignedUnsubscribeUrl(
  email: string,
  originOverride?: string
): string {
  const cfg = getResendConfig();
  const base = (originOverride || cfg.siteUrl).replace(/\/+$/, '');
  const normalized = normalizeEmailAddress(email);
  const token = computeUnsubscribeToken(normalized);
  return `${base}/api/email/unsubscribe?e=${encodeURIComponent(
    normalized
  )}&t=${encodeURIComponent(token)}`;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHexColor(hex: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(hex) ? hex : '#DF648F';
}

/**
 * Persists a subscriber into Resend Global Contacts (+ optional Segment).
 * Compliance rule: if marketingOptIn is false, stores contact with unsubscribed=true
 * so they never receive marketing broadcasts (and never flips an opted-out user back to subscribed).
 */
export async function upsertResendContact(input: {
  email: string;
  marketingOptIn: boolean;
  firstName?: string;
}): Promise<ResendContactSyncResult> {
  const cfg = getResendConfig();
  if (!cfg.configured || !cfg.apiKey) {
    return {
      provider: 'sandbox-unconfigured',
      saved: false,
      contactId: null,
    };
  }

  const normalized = normalizeEmailAddress(input.email);
  const createPayload: Record<string, unknown> = {
    email: normalized,
    unsubscribed: !input.marketingOptIn,
  };
  if (input.firstName?.trim()) {
    createPayload.first_name = input.firstName.trim().slice(0, 80);
  }
  if (cfg.segmentId) {
    createPayload.segments = [{ id: cfg.segmentId }];
  }

  try {
    const createRes = await fetch(`${RESEND_API_BASE}/contacts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(createPayload),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const createJson = (await createRes.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    if (createRes.ok) {
      return {
        provider: 'resend',
        saved: true,
        contactId: createJson.id ?? null,
      };
    }

    // Contact may already exist — update cleanly by email address.
    // Only flip unsubscribed -> false if the user explicitly opted in on this request.
    if (createRes.status === 409 || createRes.status === 422) {
      const patchPayload: Record<string, unknown> = {};
      if (input.marketingOptIn) {
        patchPayload.unsubscribed = false;
      }
      if (input.firstName?.trim()) {
        patchPayload.first_name = input.firstName.trim().slice(0, 80);
      }

      if (Object.keys(patchPayload).length > 0) {
        const patchRes = await fetch(
          `${RESEND_API_BASE}/contacts/${encodeURIComponent(normalized)}`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${cfg.apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(patchPayload),
            signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
          }
        );
        const patchJson = (await patchRes.json().catch(() => ({}))) as {
          id?: string;
          message?: string;
        };
        if (!patchRes.ok) {
          return {
            provider: 'resend',
            saved: false,
            contactId: null,
            error: patchJson.message || `Resend PATCH failed (${patchRes.status})`,
          };
        }

        if (cfg.segmentId) {
          await fetch(
            `${RESEND_API_BASE}/contacts/${encodeURIComponent(
              normalized
            )}/segments/${encodeURIComponent(cfg.segmentId)}`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${cfg.apiKey}`,
                'Content-Type': 'application/json',
              },
              signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
            }
          ).catch(() => undefined);
        }

        return {
          provider: 'resend',
          saved: true,
          contactId: patchJson.id ?? null,
        };
      }

      // Existing contact submitted transactional palette save with marketingOptIn=false:
      // preserve their existing subscription preference untouched.
      return {
        provider: 'resend',
        saved: true,
        contactId: null,
      };
    }

    return {
      provider: 'resend',
      saved: false,
      contactId: null,
      error: createJson.message || `Resend contact sync failed (${createRes.status})`,
    };
  } catch (err) {
    return {
      provider: 'resend',
      saved: false,
      contactId: null,
      error: err instanceof Error ? err.message : 'Resend network error',
    };
  }
}

/**
 * Globally unsubscribes a contact in Resend (honors RFC 8058 1-click & CAN-SPAM immediately).
 */
export async function unsubscribeResendContact(
  email: string
): Promise<ResendContactSyncResult> {
  const cfg = getResendConfig();
  if (!cfg.configured || !cfg.apiKey) {
    return {
      provider: 'sandbox-unconfigured',
      saved: false,
      contactId: null,
    };
  }

  const normalized = normalizeEmailAddress(email);
  try {
    const res = await fetch(
      `${RESEND_API_BASE}/contacts/${encodeURIComponent(normalized)}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ unsubscribed: true }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }
    );

    // 404 means the contact does not exist in Resend, which is effectively unsubscribed.
    if (res.ok || res.status === 404) {
      const json = (await res.json().catch(() => ({}))) as { id?: string };
      return {
        provider: 'resend',
        saved: true,
        contactId: json.id ?? null,
      };
    }

    const errJson = (await res.json().catch(() => ({}))) as { message?: string };
    return {
      provider: 'resend',
      saved: false,
      contactId: null,
      error: errJson.message || `Resend unsubscribe failed (${res.status})`,
    };
  } catch (err) {
    return {
      provider: 'resend',
      saved: false,
      contactId: null,
      error: err instanceof Error ? err.message : 'Resend unsubscribe network error',
    };
  }
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl: string;
  tags?: Array<{ name: string; value: string }>;
}): Promise<ResendSendResult> {
  const cfg = getResendConfig();
  if (!cfg.configured || !cfg.apiKey || !cfg.fromEmail) {
    return {
      provider: 'sandbox-unconfigured',
      sent: false,
      emailId: null,
      error: cfg.configured
        ? 'RESEND_FROM_EMAIL is not configured'
        : undefined,
    };
  }

  const body: Record<string, unknown> = {
    from: cfg.fromEmail,
    to: [normalizeEmailAddress(params.to)],
    subject: params.subject,
    html: params.html,
    text: params.text,
    headers: {
      'List-Unsubscribe': `<${params.unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
  if (cfg.replyToEmail) {
    body.reply_to = cfg.replyToEmail;
  }
  if (params.tags?.length) {
    body.tags = params.tags;
  }

  try {
    const res = await fetch(`${RESEND_API_BASE}/emails`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const json = (await res.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    if (res.ok) {
      return {
        provider: 'resend',
        sent: true,
        emailId: json.id ?? null,
      };
    }

    return {
      provider: 'resend',
      sent: false,
      emailId: null,
      error: json.message || `Resend email failed (${res.status})`,
    };
  } catch (err) {
    return {
      provider: 'resend',
      sent: false,
      emailId: null,
      error: err instanceof Error ? err.message : 'Resend email network error',
    };
  }
}

function buildCanSpamFooterHtml(
  unsubscribeUrl: string,
  mailingAddress: string | null,
  reasonLine: string
): string {
  const safeAddress = mailingAddress
    ? escapeHtml(mailingAddress)
    : 'Pretty Piggie Makeup • United States (50 States &amp; D.C.)';
  return `
    <div style="margin-top:28px;padding-top:18px;border-top:1px solid #f3dce4;font-size:11px;line-height:1.6;color:#7a4e5e;text-align:center;">
      <p style="margin:0 0 6px 0;">${escapeHtml(reasonLine)}</p>
      <p style="margin:0 0 8px 0;"><strong>Pretty Piggie Makeup</strong> &bull; ${safeAddress}</p>
      <p style="margin:0;">
        <a href="${escapeHtml(
          unsubscribeUrl
        )}" style="color:#8f2d56;text-decoration:underline;font-weight:600;">Unsubscribe in 1 click</a>
      </p>
    </div>
  `;
}

export async function sendVipPaletteConfirmationEmail(
  payload: VipPassEmailPayload
): Promise<ResendSendResult> {
  const cfg = getResendConfig();
  const unsubscribeUrl = buildSignedUnsubscribeUrl(
    payload.toEmail,
    payload.requestOrigin
  );
  const shopUrl = `${cfg.siteUrl}/#bundle-studio`;

  const shadesHtml = payload.reservedShades
    .map(
      (s) =>
        `<span style="display:inline-block;margin:3px 4px;padding:5px 10px;border-radius:999px;background:#fff7fa;border:1px solid #f0cfd9;font-size:12px;color:#3b1423;">` +
        `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${sanitizeHexColor(
          s.shadeHex
        )};margin-right:6px;vertical-align:middle;"></span>` +
        `<strong>${escapeHtml(s.productTitle)}:</strong> ${escapeHtml(
          s.shadeName
        )}</span>`
    )
    .join('');

  const reasonLine = payload.marketingOptIn
    ? 'You received this pass because you saved your Pretty Piggie custom shade palette and opted into Batch #1 alerts.'
    : 'You received this one-time transactional pass because you requested your Pretty Piggie custom shade palette. You are NOT subscribed to marketing emails.';

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px 12px;background:#fdf4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2e0f1c;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:24px;border:1px solid #f2d5df;padding:28px 24px;box-shadow:0 12px 32px rgba(46,15,28,0.08);">
    <p style="margin:0 0 6px 0;font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#b8426f;text-align:center;">
      Pretty Piggie Makeup &bull; Batch #1 Founders Pass
    </p>
    <h1 style="margin:0 0 12px 0;font-family:Georgia,serif;font-size:26px;line-height:1.2;color:#2e0f1c;text-align:center;">
      Your Custom Shades Are Saved
    </h1>
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#57293a;text-align:center;">
      Pass <strong style="font-family:monospace;color:#2e0f1c;">#${escapeHtml(
        payload.reservationCode
      )}</strong> is confirmed for <strong>${escapeHtml(
    payload.bundleName
  )}</strong>.
    </p>

    <div style="background:#381120;color:#ffffff;border-radius:18px;padding:18px 20px;text-align:center;margin-bottom:18px;">
      <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#f4c7b8;font-weight:700;">
        Your Batch #1 Founders Code (${payload.discountPercent}% Off)
      </div>
      <div style="font-family:monospace;font-size:24px;font-weight:800;letter-spacing:0.12em;margin:6px 0;">
        ${escapeHtml(payload.discountCode)}
      </div>
      <div style="font-size:13px;color:#f8dce6;">
        Preorder Total: <strong>$${payload.preorderPrice.toFixed(
          2
        )}</strong> <span style="text-decoration:line-through;opacity:0.7;">$${payload.retailTotal.toFixed(
    2
  )}</span> &bull; U.S. Shipping (50 States &amp; D.C.)
      </div>
    </div>

    <div style="margin-bottom:20px;text-align:center;">
      <p style="margin:0 0 8px 0;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#994365;">
        Saved Custom Shade Palette
      </p>
      <div>${shadesHtml}</div>
    </div>

    <div style="text-align:center;margin:22px 0 8px 0;">
      <a href="${escapeHtml(
        shopUrl
      )}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#381120;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">
        Complete My Batch #1 Preorder &rarr;
      </a>
    </div>

    ${buildCanSpamFooterHtml(unsubscribeUrl, cfg.mailingAddress, reasonLine)}
  </div>
</body>
</html>`;

  const shadesText = payload.reservedShades
    .map((s) => `- ${s.productTitle}: ${s.shadeName}`)
    .join('\n');

  const text = [
    `PRETTY PIGGIE MAKEUP — BATCH #1 FOUNDERS PASS`,
    ``,
    `Pass #${payload.reservationCode} is confirmed for ${payload.bundleName}.`,
    `Discount Code: ${payload.discountCode} (${payload.discountPercent}% Off)`,
    `Preorder Total: $${payload.preorderPrice.toFixed(2)} (Retail $${payload.retailTotal.toFixed(2)})`,
    ``,
    `Saved Custom Shades:`,
    shadesText,
    ``,
    `Complete your preorder: ${shopUrl}`,
    ``,
    reasonLine,
    cfg.mailingAddress
      ? `Pretty Piggie Makeup • ${cfg.mailingAddress}`
      : `Pretty Piggie Makeup • United States (50 States & D.C.)`,
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n');

  return sendResendEmail({
    to: payload.toEmail,
    subject: `Your Pretty Piggie Pass #${payload.reservationCode} + ${payload.discountPercent}% Code (${payload.discountCode})`,
    html,
    text,
    unsubscribeUrl,
    tags: [
      { name: 'flow', value: 'preorder_vip_pass' },
      { name: 'tier', value: payload.discountCode.toLowerCase() },
    ],
  });
}

export async function sendNewsletterWelcomeEmail(
  payload: NewsletterWelcomePayload
): Promise<ResendSendResult> {
  const cfg = getResendConfig();
  const unsubscribeUrl = buildSignedUnsubscribeUrl(
    payload.toEmail,
    payload.requestOrigin
  );
  const shopUrl = `${cfg.siteUrl}/#bundle-studio`;
  const coverUrl = `${cfg.siteUrl}/#makeover-studio`;

  const reasonLine =
    'You received this email because you opted in to Pretty Piggie Batch #1 Drop Alerts & VIP Shade Offers on PrettyPiggie.com.';

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px 12px;background:#fdf4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2e0f1c;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:24px;border:1px solid #f2d5df;padding:28px 24px;box-shadow:0 12px 32px rgba(46,15,28,0.08);">
    <p style="margin:0 0 6px 0;font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#b8426f;text-align:center;">
      Pretty Piggie Makeup &bull; VIP Drop List
    </p>
    <h1 style="margin:0 0 12px 0;font-family:Georgia,serif;font-size:26px;line-height:1.2;color:#2e0f1c;text-align:center;">
      You&apos;re on the Batch #1 List
    </h1>
    <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#57293a;text-align:center;">
      Welcome to Pretty Piggie! You&apos;ll be first to know about Batch #1 restocks, new verified shade drops, and limited collector bundles.
    </p>

    <div style="background:#381120;color:#ffffff;border-radius:18px;padding:18px 20px;text-align:center;margin-bottom:20px;">
      <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#f4c7b8;font-weight:700;">
        Founders Preorder Savings — Up to 20% Off
      </div>
      <div style="font-family:monospace;font-size:22px;font-weight:800;letter-spacing:0.1em;margin:6px 0;">
        PIGGIE10 &bull; PIGGIE15 &bull; PIGGIE20
      </div>
      <div style="font-size:12px;color:#f8dce6;">
        Save 10% on Glow Trio, 15% on Signature Vault, or 20% on VIP Collector&apos;s Box.
      </div>
    </div>

    <div style="text-align:center;margin:20px 0 8px 0;">
      <a href="${escapeHtml(
        shopUrl
      )}" style="display:inline-block;padding:13px 26px;border-radius:999px;background:#381120;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;margin:4px;">
        Shop Batch #1 Vaults &rarr;
      </a>
      <a href="${escapeHtml(
        coverUrl
      )}" style="display:inline-block;padding:13px 24px;border-radius:999px;border:1px solid #dfb7c6;background:#fff7fa;color:#381120;font-size:13px;font-weight:700;text-decoration:none;margin:4px;">
        Make My Free Magazine Cover
      </a>
    </div>

    ${buildCanSpamFooterHtml(unsubscribeUrl, cfg.mailingAddress, reasonLine)}
  </div>
</body>
</html>`;

  const text = [
    `PRETTY PIGGIE MAKEUP — YOU'RE ON THE BATCH #1 VIP LIST`,
    ``,
    `Welcome! You'll be first to know about Batch #1 restocks, shade drops, and collector bundles.`,
    ``,
    `Founders Preorder Codes: PIGGIE10 (10% off Glow Trio) | PIGGIE15 (15% off Signature Vault) | PIGGIE20 (20% off VIP Atelier Box)`,
    `Shop Vaults: ${shopUrl}`,
    `Make Your Free Magazine Cover: ${coverUrl}`,
    ``,
    reasonLine,
    cfg.mailingAddress
      ? `Pretty Piggie Makeup • ${cfg.mailingAddress}`
      : `Pretty Piggie Makeup • United States (50 States & D.C.)`,
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n');

  return sendResendEmail({
    to: payload.toEmail,
    subject: `Welcome to Pretty Piggie Batch #1 — Up to 20% Off Founders Vaults`,
    html,
    text,
    unsubscribeUrl,
    tags: [{ name: 'flow', value: 'newsletter_welcome' }],
  });
}
