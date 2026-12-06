import { PRETTYPIGGIE_PRODUCTS } from '@/data/boutiqueData';
import { BoutiqueProduct, CartItem } from '@/types/boutique';

export type PreorderBundleTierId =
  | 'glow-trio'
  | 'signature-glam-vault'
  | 'vip-atelier-box';

export type VibePresetId =
  | 'soft-rose-glow'
  | 'warm-honey-bronze'
  | 'editorial-24k-glam';

export interface PreorderBundleTierDefinition {
  id: PreorderBundleTierId;
  name: string;
  shortName: string;
  tagline: string;
  badge: string;
  isHeroTier: boolean;
  artworkImage: string;
  artworkAlt: string;
  discountCode: 'PIGGIE10' | 'PIGGIE15' | 'PIGGIE20';
  discountPercent: number;
  productHandles: string[];
  perks: string[];
  batchNote: string;
  accentFrom: string;
  accentTo: string;
}

export interface ResolvedPreorderBundleTier extends PreorderBundleTierDefinition {
  products: BoutiqueProduct[];
  retailTotal: number;
  discountAmount: number;
  preorderPrice: number;
  shippingSavings: number;
  totalSavingsWithShipping: number;
}

export interface VibeShadePreset {
  id: VibePresetId;
  name: string;
  subtitle: string;
  swatches: string[];
  /** Maps productHandle -> canonical shadeId */
  shadeMap: Record<string, string>;
}

export interface SensoryHotspot {
  id: string;
  productHandle: string;
  label: string;
  textureNote: string;
  /** Percentage coordinates on the studio flatlay showcase */
  xPercent: number;
  yPercent: number;
  surface: 'flatlay' | 'swatches';
}

export interface PreorderFaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FREE_US_SHIPPING_THRESHOLD = 65;
export const STANDARD_US_SHIPPING_USD = 7;

const PREORDER_BUNDLE_DEFINITIONS: PreorderBundleTierDefinition[] = [
  {
    id: 'glow-trio',
    name: 'The Rose-Gold Glow Trio',
    shortName: 'Glow Trio',
    tagline: '3 full-size radiance icons for lit-from-within warmth & glass-skin sheen.',
    badge: 'STARTER EDIT • SAVE 10%',
    isHeroTier: false,
    artworkImage: '/preorder/bundle-starter-trio-art.jpg',
    artworkAlt: 'Photorealistic Rose-Gold Glow Trio featuring matte-black Pretty Piggie Luminizing Powder compact, Bronzer compact, pigment swatches, and Classic Blender sponge on blush marble',
    discountCode: 'PIGGIE10',
    discountPercent: 10,
    productHandles: ['luminizing-powder', 'bronzer', 'classic-blender'],
    perks: [
      '3 full-size verified-INCI complexion essentials',
      'Customize your Luminizing Powder & Bronzer shades',
      'Free U.S. Express Shipping automatically unlocked ($7 value)',
      'Priority Batch #1 preorder fulfillment',
    ],
    batchNote: 'Batch #1 Founders Allocation • Ships to U.S. 50 States & D.C.',
    accentFrom: '#FCEBF0',
    accentTo: '#F8E3D8',
  },
  {
    id: 'signature-glam-vault',
    name: 'The Signature Full-Glam Vault',
    shortName: 'Signature Vault',
    tagline: 'Our complete 5-piece Pretty Piggie face & eye edit — curated for instant glam.',
    badge: 'MOST POPULAR • SAVE 15%',
    isHeroTier: true,
    artworkImage: '/preorder/bundle-signature-vault-art.jpg',
    artworkAlt: 'Photorealistic Signature Full-Glam Vault featuring 5 full-size Pretty Piggie icons: Luminizing Powder, Bronzer, Single Pan Eyeshadow, dual-ended Automatic Eyebrow Pencil, and Classic Blender on blush marble',
    discountCode: 'PIGGIE15',
    discountPercent: 15,
    productHandles: [
      'luminizing-powder',
      'bronzer',
      'single-pan-eyeshadow',
      'automatic-eyebrow-pencil',
      'classic-blender',
    ],
    perks: [
      '5 full-size complexion, brow & eye heroes in one curated vault',
      'Custom shade selection across 4 multi-shade pigments',
      '15% Founders Preorder savings + Free U.S. Express Shipping',
      'Priority Batch #1 dispatch & Pretty Piggie Studio shade card',
    ],
    batchNote: 'Most-Reserved Batch #1 Vault • Ships to U.S. 50 States & D.C.',
    accentFrom: '#DF648F',
    accentTo: '#D38B78',
  },
  {
    id: 'vip-atelier-box',
    name: "The VIP Collector's Atelier Box",
    shortName: 'VIP Atelier Box',
    tagline: '8 full-size makeup, glass-skin elixir & artistry brush icons with maximum savings.',
    badge: 'VIP COLLECTOR • SAVE 20%',
    isHeroTier: false,
    artworkImage: '/preorder/bundle-vip-atelier-art.jpg',
    artworkAlt: "Photorealistic VIP Collector's Atelier Box featuring all 8 full-size Pretty Piggie icons: Luminizing Powder, Bronzer, Single Pan Eyeshadow, Automatic Eyebrow Pencil, Classic Blender, 24K Glitter Dust, Anti-aging Rose Gold Oil, and Cheek Fan Brush",
    discountCode: 'PIGGIE20',
    discountPercent: 20,
    productHandles: [
      'luminizing-powder',
      'bronzer',
      'single-pan-eyeshadow',
      'automatic-eyebrow-pencil',
      'classic-blender',
      'glitter-dust',
      'anti-aging-rose-gold-oil',
      'cheek-fan-brush',
    ],
    perks: [
      'All 5 Signature Vault icons + Glitter Dust, Rose Gold Oil & Cheek Fan Brush',
      'Full 5-product custom pigment curation across face, brows & eyes',
      'Maximum 20% Founders Preorder savings + Free U.S. Express Shipping',
      'First-wave VIP Batch #1 dispatch queue',
    ],
    batchNote: 'Limited VIP Collector Allocation • Ships to U.S. 50 States & D.C.',
    accentFrom: '#4A1829',
    accentTo: '#A96654',
  },
];

const PRODUCT_BY_HANDLE = new Map<string, BoutiqueProduct>(
  PRETTYPIGGIE_PRODUCTS.map((p) => [p.handle, p])
);

function roundUsd(amount: number): number {
  return Number(amount.toFixed(2));
}

export const PREORDER_BUNDLES: ResolvedPreorderBundleTier[] =
  PREORDER_BUNDLE_DEFINITIONS.map((def) => {
    const products = def.productHandles
      .map((handle) => PRODUCT_BY_HANDLE.get(handle))
      .filter(
        (p): p is BoutiqueProduct =>
          p !== undefined &&
          p.availabilityState === 'VERIFIED_IN_STOCK' &&
          p.canPurchase
      );

    const retailTotal = roundUsd(
      products.reduce((sum, p) => sum + p.price, 0)
    );
    const discountAmount = roundUsd(retailTotal * (def.discountPercent / 100));
    const preorderPrice = roundUsd(retailTotal - discountAmount);
    const shippingSavings =
      retailTotal >= FREE_US_SHIPPING_THRESHOLD ? STANDARD_US_SHIPPING_USD : 0;

    return {
      ...def,
      products,
      retailTotal,
      discountAmount,
      preorderPrice,
      shippingSavings,
      totalSavingsWithShipping: roundUsd(discountAmount + shippingSavings),
    };
  });

export const VIBE_SHADE_PRESETS: VibeShadePreset[] = [
  {
    id: 'soft-rose-glow',
    name: 'Soft Rose Glow',
    subtitle: 'Dewy pearl, blossom pink & airy taupe',
    swatches: ['#CC9572', '#D69882', '#DDBBB0', '#926F5A', '#B3B7B9'],
    shadeMap: {
      'luminizing-powder': 'luminizing-powder-2', // Dewy
      bronzer: 'bronzer-1', // Caramel
      'single-pan-eyeshadow': 'single-pan-eyeshadow-3', // Blossom
      'automatic-eyebrow-pencil': 'automatic-eyebrow-pencil-5', // Taupe
      'glitter-dust': 'glitter-dust-1', // Silver
    },
  },
  {
    id: 'warm-honey-bronze',
    name: 'Warm Honey Bronze',
    subtitle: 'Sunlit champagne, pecan sculpt & 24K gold',
    swatches: ['#BC885A', '#BA755F', '#C68E75', '#583C37', '#B69F73'],
    shadeMap: {
      'luminizing-powder': 'luminizing-powder-1', // Glowy
      bronzer: 'bronzer-3', // Pecan
      'single-pan-eyeshadow': 'single-pan-eyeshadow-4', // Dawn
      'automatic-eyebrow-pencil': 'automatic-eyebrow-pencil-3', // Brown
      'glitter-dust': 'glitter-dust-4', // 24K
    },
  },
  {
    id: 'editorial-24k-glam',
    name: 'Editorial 24K Glam',
    subtitle: 'Deep mocha contour, golden shimmer & amethyst spark',
    swatches: ['#BC885A', '#8E5A49', '#D1B878', '#2F201E', '#9C8DB8'],
    shadeMap: {
      'luminizing-powder': 'luminizing-powder-1', // Glowy
      bronzer: 'bronzer-2', // Mocha
      'single-pan-eyeshadow': 'single-pan-eyeshadow-5', // Golden Egg
      'automatic-eyebrow-pencil': 'automatic-eyebrow-pencil-1', // Charcoal
      'glitter-dust': 'glitter-dust-3', // Amethyst
    },
  },
];

export const PREORDER_ADDON_HANDLES: string[] = [
  'setting-spray',
  'foundation-primer',
  'eyebrow-gel',
  'niacinamide-vitamin-boost-serum',
  'stipple-blend-foundation-brush',
];

export const PREORDER_ADDON_BENEFITS: Record<string, string> = {
  'setting-spray': 'Locks glow 12+ hrs',
  'foundation-primer': 'Silky grip & pore blur',
  'eyebrow-gel': 'Feathered all-day hold',
  'niacinamide-vitamin-boost-serum': 'Plumps & brightens prep',
  'stipple-blend-foundation-brush': 'Airbrushed streak-free blend',
};

export const PREORDER_ADDON_PRODUCTS: BoutiqueProduct[] = PREORDER_ADDON_HANDLES
  .map((h) => PRODUCT_BY_HANDLE.get(h))
  .filter(
    (p): p is BoutiqueProduct =>
      p !== undefined &&
      p.availabilityState === 'VERIFIED_IN_STOCK' &&
      p.canPurchase
  );

export const SENSORY_HOTSPOTS: SensoryHotspot[] = [
  {
    id: 'spot-luminizer',
    productHandle: 'luminizing-powder',
    label: 'Luminizing Powder',
    textureNote: 'Micro-milled champagne luminosity that catches studio light softly',
    xPercent: 24,
    yPercent: 55,
    surface: 'flatlay',
  },
  {
    id: 'spot-bronzer',
    productHandle: 'bronzer',
    label: 'Sculpting Bronzer',
    textureNote: 'Silky buildable matte-velvet warmth across 4 curated skin undertones',
    xPercent: 55,
    yPercent: 28,
    surface: 'flatlay',
  },
  {
    id: 'spot-brow',
    productHandle: 'automatic-eyebrow-pencil',
    label: 'Automatic Eyebrow Pencil',
    textureNote: 'Ultra-fine precision tip + spoolie in 5 natural brow tones',
    xPercent: 58,
    yPercent: 51,
    surface: 'flatlay',
  },
  {
    id: 'spot-eyeshadow',
    productHandle: 'single-pan-eyeshadow',
    label: 'Single Pan Eyeshadow',
    textureNote: 'Satin-shimmer high-payoff pigment pan in 7 editorial shades',
    xPercent: 52,
    yPercent: 80,
    surface: 'flatlay',
  },
  {
    id: 'spot-blender',
    productHandle: 'classic-blender',
    label: 'Classic Blender',
    textureNote: 'Plush bouncy teardrop sponge for seamless airbrushed blending',
    xPercent: 84,
    yPercent: 63,
    surface: 'flatlay',
  },
  {
    id: 'spot-oil',
    productHandle: 'anti-aging-rose-gold-oil',
    label: 'Anti-aging Rose Gold Oil',
    textureNote: 'Luminous botanical facial oil for dewy pre-makeup glass-skin prep',
    xPercent: 74,
    yPercent: 28,
    surface: 'swatches',
  },
  {
    id: 'spot-glitter',
    productHandle: 'glitter-dust',
    label: 'Glitter Dust',
    textureNote: 'Multi-dimensional loose sparkle pigment in 24K, Silver, Amethyst & Aquamarine',
    xPercent: 47,
    yPercent: 60,
    surface: 'swatches',
  },
  {
    id: 'spot-fan-brush',
    productHandle: 'cheek-fan-brush',
    label: 'Cheek Fan Brush',
    textureNote: 'Feather-light synthetic fan bristles for diffused cheekbone radiance',
    xPercent: 30,
    yPercent: 83,
    surface: 'swatches',
  },
];

export const PREORDER_FAQS: PreorderFaqItem[] = [
  {
    id: 'faq-shipping',
    question: 'When does Batch #1 ship and where do you deliver?',
    answer:
      'All Batch #1 Preorder Vaults qualify automatically for Free U.S. Express Shipping (orders $65+). Initial launch fulfillment ships exclusively within the United States (50 States & D.C.), with priority dispatch queued in order of reservation.',
  },
  {
    id: 'faq-shades',
    question: 'Can I customize every shade inside my preorder bundle?',
    answer:
      'Yes! Pick any of our 3 bundle tiers and customize every multi-shade product—Luminizing Powder, Bronzer, Single Pan Eyeshadow, Automatic Eyebrow Pencil, and Glitter Dust—or tap one of our 3 "Auto-Match My Vibe" presets to set a coordinated palette in one second.',
  },
  {
    id: 'faq-ingredients',
    question: 'Are full ingredient lists (INCI) available before I preorder?',
    answer:
      'Every product in all 3 Preorder Vaults is strictly selected from our 52 Verified In-Stock catalog items with complete, untruncated INCI ingredient transcriptions and bilingual cosmetic safety advisories inspectable right on this page before checkout.',
  },
  {
    id: 'faq-vip',
    question: 'What is the difference between Preordering Now vs. VIP Early Access?',
    answer:
      'Preordering Now locks in your Batch #1 bundle shades and Founders discount code immediately via secure Shopify Hosted Checkout. If you prefer to decide later, VIP Early Access saves your customized bundle & shades free of charge with zero payment required today.',
  },
  {
    id: 'faq-returns',
    question: 'What is your return & cosmetic safety policy?',
    answer:
      'Unopened, unused items in original Pretty Piggie packaging are eligible for return within 30 days of delivery. Full U.S. shipping, FDA/MoCRA cosmetic safety advisories, privacy, and accessibility policies are always accessible via our Policies drawer below.',
  },
];

export function getPreorderBundleById(
  tierId?: string | null
): ResolvedPreorderBundleTier | undefined {
  if (!tierId) return undefined;
  return PREORDER_BUNDLES.find((b) => b.id === tierId);
}

export interface QualifiedBundleEvaluation {
  tier: ResolvedPreorderBundleTier;
  bundleRetailSubtotal: number;
  discountAmount: number;
  discountCode: ResolvedPreorderBundleTier['discountCode'];
  discountPercent: number;
}

/**
 * Authoritative shared client + server bundle verifier.
 * - Guarantees a discount is ONLY applied when every required VERIFIED_IN_STOCK
 *   product handle of that bundle tier is genuinely present in the validated cart.
 * - Prevents forged bundleTierId payloads from receiving discounts on partial carts.
 */
export function evaluateBundleQualification(
  items: Pick<CartItem, 'productHandle' | 'quantity' | 'price'>[],
  requestedTierId?: string | null
): QualifiedBundleEvaluation | null {
  if (!Array.isArray(items) || items.length === 0) return null;

  const qtyByHandle = new Map<string, number>();
  for (const item of items) {
    if (!item || typeof item.productHandle !== 'string' || item.quantity < 1) {
      continue;
    }
    const handle = item.productHandle.toLowerCase();
    qtyByHandle.set(handle, (qtyByHandle.get(handle) ?? 0) + item.quantity);
  }

  const tierSatisfied = (tier: ResolvedPreorderBundleTier): boolean =>
    tier.productHandles.length > 0 &&
    tier.products.length === tier.productHandles.length &&
    tier.productHandles.every((h) => (qtyByHandle.get(h) ?? 0) >= 1);

  if (requestedTierId) {
    const requested = getPreorderBundleById(requestedTierId);
    if (!requested || !tierSatisfied(requested)) {
      return null;
    }
    return {
      tier: requested,
      bundleRetailSubtotal: requested.retailTotal,
      discountAmount: requested.discountAmount,
      discountCode: requested.discountCode,
      discountPercent: requested.discountPercent,
    };
  }

  // Auto-detect highest qualifying bundle tier (VIP 8pc -> Signature 5pc -> Trio 3pc)
  const orderedHighestFirst = [...PREORDER_BUNDLES].sort(
    (a, b) => b.discountPercent - a.discountPercent
  );
  for (const tier of orderedHighestFirst) {
    if (tierSatisfied(tier)) {
      return {
        tier,
        bundleRetailSubtotal: tier.retailTotal,
        discountAmount: tier.discountAmount,
        discountCode: tier.discountCode,
        discountPercent: tier.discountPercent,
      };
    }
  }

  return null;
}

export function buildDefaultShadeSelections(
  presetId: VibePresetId = 'soft-rose-glow'
): Record<string, string> {
  const preset =
    VIBE_SHADE_PRESETS.find((p) => p.id === presetId) ?? VIBE_SHADE_PRESETS[0];
  const selections: Record<string, string> = {};

  for (const tier of PREORDER_BUNDLES) {
    for (const product of tier.products) {
      const presetShadeId = preset.shadeMap[product.handle];
      const matched =
        product.shades.find((s) => s.id === presetShadeId) ?? product.shades[0];
      if (matched) {
        selections[product.handle] = matched.id;
      }
    }
  }

  return selections;
}

export interface AvatarMatchedVaultShade {
  productHandle: string;
  productTitle: string;
  shadeId: string;
  shadeName: string;
  shadeHex: string;
}

export interface AvatarVaultMatchResult {
  shadeMap: Record<string, string>;
  matchedShades: AvatarMatchedVaultShade[];
  recommendedTierId: PreorderBundleTierId;
  fallbackPresetId: VibePresetId;
}

/**
 * Deterministic on-device Selfie/Avatar -> VERIFIED_IN_STOCK Shopify Vault Shade Matcher.
 * Maps detected/selected skinToneId, hairColorId, and collectionId directly to real
 * purchasable shades across Luminizing Powder, Bronzer, Single Pan Eyeshadow,
 * Automatic Eyebrow Pencil, and Glitter Dust.
 */
export function matchAvatarAppearanceToVaultShades(input: {
  skinToneId: string;
  hairColorId: string;
  collectionId: string;
}): AvatarVaultMatchResult {
  const { skinToneId, hairColorId, collectionId } = input;

  // 1. Complexion -> Luminizing Powder + Bronzer
  let luminizerShadeId = 'luminizing-powder-2'; // Dewy
  let bronzerShadeId = 'bronzer-1'; // Caramel
  if (skinToneId === 'golden-honey' || skinToneId === 'caramel-bronze') {
    luminizerShadeId = 'luminizing-powder-1'; // Glowy
    bronzerShadeId = 'bronzer-3'; // Pecan
  } else if (skinToneId === 'warm-chestnut') {
    luminizerShadeId = 'luminizing-powder-1'; // Glowy
    bronzerShadeId = 'bronzer-4'; // Tawny
  } else if (skinToneId === 'rich-espresso' || skinToneId === 'deep-ebony') {
    luminizerShadeId = 'luminizing-powder-1'; // Glowy
    bronzerShadeId = 'bronzer-2'; // Mocha
  }

  // 2. Hair Color -> Automatic Eyebrow Pencil
  let browShadeId = 'automatic-eyebrow-pencil-3'; // Brown
  if (hairColorId === 'champagne-blonde' || hairColorId === 'rose-quartz') {
    browShadeId = 'automatic-eyebrow-pencil-5'; // Taupe
  } else if (hairColorId === 'honey-caramel' || hairColorId === 'copper-auburn') {
    browShadeId = 'automatic-eyebrow-pencil-2'; // Ash Brown
  } else if (hairColorId === 'espresso-silk') {
    browShadeId = 'automatic-eyebrow-pencil-1'; // Charcoal
  } else if (hairColorId === 'midnight-obsidian') {
    browShadeId = 'automatic-eyebrow-pencil-4'; // Black
  }

  // 3. Beauty Collection -> Eyeshadow + Glitter Dust + Tier Recommendation
  let eyeshadowShadeId = 'single-pan-eyeshadow-3'; // Blossom
  let glitterShadeId = 'glitter-dust-4'; // 24K
  let recommendedTierId: PreorderBundleTierId = 'signature-glam-vault';
  let fallbackPresetId: VibePresetId = 'soft-rose-glow';

  if (collectionId === 'sweet-piggie') {
    eyeshadowShadeId = 'single-pan-eyeshadow-3'; // Blossom
    glitterShadeId = 'glitter-dust-1'; // Silver
    recommendedTierId = 'glow-trio';
    fallbackPresetId = 'soft-rose-glow';
  } else if (collectionId === 'royal-piggie') {
    eyeshadowShadeId = 'single-pan-eyeshadow-5'; // Golden Egg
    glitterShadeId = 'glitter-dust-4'; // 24K
    recommendedTierId = 'signature-glam-vault';
    fallbackPresetId = 'warm-honey-bronze';
  } else if (collectionId === 'glitter-piggie') {
    eyeshadowShadeId = 'single-pan-eyeshadow-3'; // Blossom
    glitterShadeId = 'glitter-dust-3'; // Amethyst
    recommendedTierId = 'signature-glam-vault';
    fallbackPresetId = 'editorial-24k-glam';
  } else if (collectionId === 'fashion-piggie') {
    eyeshadowShadeId = 'single-pan-eyeshadow-1'; // Coconut
    glitterShadeId = 'glitter-dust-2'; // Aquamarine
    recommendedTierId = 'signature-glam-vault';
    fallbackPresetId = 'editorial-24k-glam';
  } else {
    // glam-piggie
    eyeshadowShadeId = 'single-pan-eyeshadow-4'; // Dawn
    glitterShadeId = 'glitter-dust-4'; // 24K
    recommendedTierId = 'signature-glam-vault';
    fallbackPresetId = 'warm-honey-bronze';
  }

  const shadeMap: Record<string, string> = {
    ...buildDefaultShadeSelections(fallbackPresetId),
    'luminizing-powder': luminizerShadeId,
    bronzer: bronzerShadeId,
    'single-pan-eyeshadow': eyeshadowShadeId,
    'automatic-eyebrow-pencil': browShadeId,
    'glitter-dust': glitterShadeId,
  };

  const featuredHandles = [
    'luminizing-powder',
    'bronzer',
    'single-pan-eyeshadow',
    'automatic-eyebrow-pencil',
  ];
  const matchedShades: AvatarMatchedVaultShade[] = [];
  for (const handle of featuredHandles) {
    const product = PRODUCT_BY_HANDLE.get(handle);
    if (!product) continue;
    const shade =
      product.shades.find((s) => s.id === shadeMap[handle]) ?? product.shades[0];
    if (!shade) continue;
    matchedShades.push({
      productHandle: product.handle,
      productTitle: product.title,
      shadeId: shade.id,
      shadeName: shade.name,
      shadeHex: shade.hex,
    });
  }

  return {
    shadeMap,
    matchedShades,
    recommendedTierId,
    fallbackPresetId,
  };
}
