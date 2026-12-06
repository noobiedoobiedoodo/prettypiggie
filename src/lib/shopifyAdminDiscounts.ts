/**
 * Strictly server-only Shopify Admin GraphQL discount code creator.
 * NEVER import this module from any client component ('use client').
 *
 * When `SHOPIFY_ADMIN_ACCESS_TOKEN` (with `write_discounts` scope) and
 * `SHOPIFY_STORE_DOMAIN` are configured in server environment variables,
 * this module mints real single-use, 48-hour-expiry unique discount codes
 * directly in Shopify Admin via `discountCodeBasicCreate`.
 */

const SHOPIFY_ADMIN_API_VERSION = '2026-10';
const ADMIN_TIMEOUT_MS = 8_000;
const SAFE_HOSTNAME_REGEX = /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i;

export interface ShopifyAdminDiscountConfig {
  domain: string;
  adminToken: string;
  configured: boolean;
}

export function getServerShopifyAdminConfig(): ShopifyAdminDiscountConfig {
  const rawDomain =
    process.env.SHOPIFY_STORE_DOMAIN ||
    process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN ||
    '';
  const domain = rawDomain
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
  const adminToken = (process.env.SHOPIFY_ADMIN_ACCESS_TOKEN || '').trim();

  const configured = Boolean(
    domain &&
      SAFE_HOSTNAME_REGEX.test(domain) &&
      !domain.includes('your-store') &&
      adminToken.length >= 16 &&
      !adminToken.includes('your-admin')
  );

  return { domain, adminToken, configured };
}

const DISCOUNT_CODE_BASIC_CREATE_MUTATION = `
  mutation CreatePrettyPiggiesGameDiscount($basicCodeDiscount: DiscountCodeBasicInput!) {
    discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
      codeDiscountNode {
        id
      }
      userErrors {
        field
        code
        message
      }
    }
  }
`;

export interface CreateShopifyDiscountResult {
  ok: boolean;
  configured: boolean;
  shopifyDiscountId?: string;
  error?: string;
}

export async function createShopifySingleUseDiscountCode(input: {
  code: string;
  discountPercent: number;
  title: string;
  startsAtUtc: string;
  endsAtUtc: string;
}): Promise<CreateShopifyDiscountResult> {
  const config = getServerShopifyAdminConfig();
  if (!config.configured) {
    return {
      ok: false,
      configured: false,
      error: 'SHOPIFY_ADMIN_NOT_CONFIGURED',
    };
  }

  try {
    const endpoint = `https://${config.domain}/admin/api/${SHOPIFY_ADMIN_API_VERSION}/graphql.json`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': config.adminToken,
      },
      body: JSON.stringify({
        query: DISCOUNT_CODE_BASIC_CREATE_MUTATION,
        variables: {
          basicCodeDiscount: {
            title: input.title,
            code: input.code,
            startsAt: input.startsAtUtc,
            endsAt: input.endsAtUtc,
            usageLimit: 1,
            appliesOncePerCustomer: true,
            customerSelection: { all: true },
            customerGets: {
              value: {
                percentage: Number((input.discountPercent / 100).toFixed(4)),
              },
              items: { all: true },
            },
            combinesWith: {
              orderDiscounts: false,
              productDiscounts: false,
              shippingDiscounts: true,
            },
          },
        },
      }),
      signal: AbortSignal.timeout(ADMIN_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        ok: false,
        configured: true,
        error: `SHOPIFY_ADMIN_HTTP_${response.status}`,
      };
    }

    const json = (await response.json()) as {
      data?: {
        discountCodeBasicCreate?: {
          codeDiscountNode?: { id?: string } | null;
          userErrors?: Array<{ field?: string[]; code?: string; message?: string }>;
        };
      };
    };

    const result = json.data?.discountCodeBasicCreate;
    if (result?.codeDiscountNode?.id) {
      return {
        ok: true,
        configured: true,
        shopifyDiscountId: result.codeDiscountNode.id,
      };
    }

    const firstErr = result?.userErrors?.[0]?.message || 'SHOPIFY_DISCOUNT_CREATE_REJECTED';
    return {
      ok: false,
      configured: true,
      error: firstErr,
    };
  } catch {
    return {
      ok: false,
      configured: true,
      error: 'SHOPIFY_ADMIN_UNREACHABLE',
    };
  }
}
