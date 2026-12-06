'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Gift,
  Plus,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import {
  PREORDER_ADDON_BENEFITS,
  PREORDER_ADDON_PRODUCTS,
  PREORDER_BUNDLES,
  PreorderBundleTierId,
  ResolvedPreorderBundleTier,
  VIBE_SHADE_PRESETS,
  VibePresetId,
} from '@/data/preorderBundles';
import { BoutiqueProduct, ProductShade } from '@/types/boutique';

interface PreorderBundleStudioProps {
  selectedTierId: PreorderBundleTierId;
  activePresetId: VibePresetId | null;
  shadeSelections: Record<string, string>;
  selectedAddonHandles: string[];
  highlightedProductHandle: string | null;
  onSelectTier: (tierId: PreorderBundleTierId) => void;
  onApplyVibePreset: (presetId: VibePresetId) => void;
  onSelectProductShade: (productHandle: string, shade: ProductShade) => void;
  onToggleAddon: (productHandle: string) => void;
  onPreorderNow: (overrideTierId?: PreorderBundleTierId) => void;
  onOpenVipModal: () => void;
  onJumpToMakeoverStudio?: () => void;
  onGlamBurst: (clientX: number, clientY: number, hex?: string) => void;
}

export function PreorderBundleStudio({
  selectedTierId,
  activePresetId,
  shadeSelections,
  selectedAddonHandles,
  highlightedProductHandle,
  onSelectTier,
  onApplyVibePreset,
  onSelectProductShade,
  onToggleAddon,
  onPreorderNow,
  onOpenVipModal,
  onJumpToMakeoverStudio,
  onGlamBurst,
}: PreorderBundleStudioProps) {
  const [expandedInciHandle, setExpandedInciHandle] = useState<string | null>(
    null
  );

  const activeTier: ResolvedPreorderBundleTier =
    PREORDER_BUNDLES.find((b) => b.id === selectedTierId) ??
    PREORDER_BUNDLES[1];

  const selectedAddons = PREORDER_ADDON_PRODUCTS.filter((p) =>
    selectedAddonHandles.includes(p.handle)
  );
  const addonsSubtotal = Number(
    selectedAddons.reduce((sum, p) => sum + p.price, 0).toFixed(2)
  );
  const combinedRetailTotal = Number(
    (activeTier.retailTotal + addonsSubtotal).toFixed(2)
  );
  const combinedPreorderTotal = Number(
    (activeTier.preorderPrice + addonsSubtotal).toFixed(2)
  );

  const resolveSelectedShade = (product: BoutiqueProduct): ProductShade => {
    const chosenId = shadeSelections[product.handle];
    return (
      product.shades.find((s) => s.id === chosenId) ?? product.shades[0]
    );
  };

  return (
    <section
      id="bundle-studio"
      className="reveal-section relative z-20 mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 md:px-8 lg:py-20"
    >
      {/* Section Header */}
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-piggie-200 bg-white/95 px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-piggie-700 shadow-sm sm:text-[11px]">
          <Crown className="h-3.5 w-3.5 text-piggie-500" />
          <span>Batch #1 Curated Preorder Vaults</span>
        </span>
        <h2 className="mt-3 font-serif text-[clamp(1.9rem,5.2vw,3.3rem)] font-bold leading-tight text-piggie-950">
          Choose Your Pretty Piggie Bundle
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-piggie-800 sm:text-base">
          Every vault combines full-size, verified in-stock icons with Founders
          Preorder savings up to <strong className="text-piggie-950">20% off</strong>{' '}
          and <strong className="text-piggie-950">Free U.S. Express Shipping</strong>.
          Pick your tier, then tailor your shades below.
        </p>
      </div>

      {/* Mobile Compact 3-Tier Quick Switcher (Fast One-Thumb Comparison on 360px–767px) */}
      <div className="mt-6 grid grid-cols-3 gap-1.5 rounded-2xl border border-piggie-200 bg-white/92 p-1.5 shadow-sm backdrop-blur-md md:hidden">
        {PREORDER_BUNDLES.map((tier) => {
          const isSelected = tier.id === activeTier.id;
          return (
            <button
              key={tier.id}
              type="button"
              onClick={(e) => {
                onSelectTier(tier.id);
                onGlamBurst(e.clientX, e.clientY, tier.isHeroTier ? '#DF648F' : '#E5A999');
              }}
              className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl px-1.5 py-1.5 text-center transition ${
                isSelected
                  ? 'bg-piggie-950 text-white shadow'
                  : 'bg-piggie-50/70 text-piggie-900 hover:bg-piggie-100'
              }`}
            >
              <span className="text-[10px] font-extrabold leading-tight">
                {tier.shortName}
              </span>
              <span
                className={`mt-0.5 text-[11px] font-bold tabular-nums ${
                  isSelected ? 'text-rosegold-champagne' : 'text-piggie-600'
                }`}
              >
                ${tier.preorderPrice.toFixed(2)}
                {tier.isHeroTier ? ' ★' : ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3-Tier Luxury Bundle Comparison Grid (Mobile: active tier first; Tablet 768px: 2-col w/ Hero Vault wide; Desktop 1024px+: 3-col side-by-side) */}
      <div className="mt-6 grid grid-cols-1 items-stretch gap-5 md:mt-10 md:grid-cols-2 lg:grid-cols-3 lg:gap-7">
        {PREORDER_BUNDLES.map((tier) => {
          const isSelected = tier.id === activeTier.id;
          const responsiveOrderClass = tier.isHeroTier
            ? 'order-none md:order-first md:col-span-2 lg:order-none lg:col-span-1'
            : isSelected
            ? 'order-first md:order-none'
            : '';
          const heroOrderClass =
            tier.isHeroTier && isSelected
              ? 'order-first md:col-span-2 lg:order-none lg:col-span-1'
              : responsiveOrderClass;
          return (
            <article
              key={tier.id}
              onClick={() => onSelectTier(tier.id)}
              className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[2rem] border-2 bg-white/95 transition duration-300 ${heroOrderClass} ${
                tier.isHeroTier
                  ? isSelected
                    ? 'border-piggie-600 shadow-luxury-glass ring-4 ring-piggie-200/75 lg:-translate-y-2'
                    : 'border-piggie-400 shadow-card-lift lg:-translate-y-1.5 hover:border-piggie-600'
                  : isSelected
                  ? 'border-piggie-950 shadow-card-lift ring-4 ring-piggie-200/60'
                  : 'border-piggie-200/90 shadow-sm hover:border-piggie-400 hover:shadow-card-lift'
              }`}
            >
              {/* Top Tier Badge Bar */}
              <div
                className={`flex items-center justify-between gap-2 px-4 py-2.5 text-[10px] font-extrabold uppercase tracking-[0.11em] sm:px-5 ${
                  tier.isHeroTier
                    ? 'bg-gradient-to-r from-piggie-950 via-piggie-700 to-piggie-950 text-rosegold-champagne'
                    : isSelected
                    ? 'bg-piggie-950 text-white'
                    : 'bg-piggie-100/90 text-piggie-900'
                }`}
              >
                <span className="truncate">{tier.badge}</span>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                  {tier.products.length} Full-Size
                </span>
              </div>

              <div className="flex flex-1 flex-col p-4 sm:p-5 lg:p-6">
                {/* Bespoke 2D Editorial Bundle Artwork */}
                <div className="relative overflow-hidden rounded-2xl bg-piggie-50 ring-1 ring-piggie-200/70">
                  <img
                    src={tier.artworkImage}
                    alt={tier.artworkAlt}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                  />
                  <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-white/85 bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800 shadow-sm">
                    <Truck className="h-3 w-3 text-emerald-600" />
                    <span>Free U.S. Shipping</span>
                  </span>
                </div>

                {/* Title & Tagline */}
                <h3 className="mt-4 font-serif text-xl font-bold leading-snug text-piggie-950 lg:text-2xl">
                  {tier.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-piggie-800 sm:text-[13px]">
                  {tier.tagline}
                </p>

                {/* Transparent Value Pricing Block + Per-Piece Value Anchor */}
                <div className="mt-4 rounded-2xl border border-piggie-100 bg-piggie-50/75 p-3.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-serif text-3xl font-bold tabular-nums text-piggie-950">
                        ${tier.preorderPrice.toFixed(2)}
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-piggie-500 line-through">
                        ${tier.retailTotal.toFixed(2)}
                      </span>
                    </div>
                    <span className="rounded-full bg-piggie-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                      Save ${tier.totalSavingsWithShipping.toFixed(2)}
                    </span>
                  </div>

                  {/* Per-Piece Value Anchor Pill */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                        tier.isHeroTier
                          ? 'bg-piggie-950 text-rosegold-champagne'
                          : 'bg-white text-piggie-900 ring-1 ring-piggie-200'
                      }`}
                    >
                      $
                      {(
                        tier.preorderPrice / Math.max(1, tier.products.length)
                      ).toFixed(2)}{' '}
                      / full-size piece
                      {tier.isHeroTier ? ' • Lowest Per Item' : ''}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] font-semibold text-piggie-700">
                    Code{' '}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-piggie-950">
                      {tier.discountCode}
                    </code>{' '}
                    auto-applied ({tier.discountPercent}% off + $7 shipping)
                  </p>

                  {tier.id === 'signature-glam-vault' && (
                    <p className="mt-1.5 rounded-lg bg-white/90 px-2.5 py-1 text-[10.5px] font-bold text-piggie-900 ring-1 ring-piggie-200/80">
                      +$34.34 vs. Trio unlocks $45.50 in eye/brow icons &amp;
                      boosts your entire discount to 15% off.
                    </p>
                  )}
                  {tier.id === 'vip-atelier-box' && (
                    <p className="mt-1.5 rounded-lg bg-white/90 px-2.5 py-1 text-[10.5px] font-bold text-piggie-900 ring-1 ring-piggie-200/80">
                      Adds $99.80 in Rose Gold Oil, 24K Glitter &amp; Fan Brush
                      for +$73.23 net (max 20% off).
                    </p>
                  )}
                </div>

                {/* Perks List */}
                <ul className="mt-4 flex-1 space-y-2 text-xs text-piggie-900">
                  {tier.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-piggie-600" />
                      <span className="leading-snug">{perk}</span>
                    </li>
                  ))}
                </ul>

                {/* Express 1-Tap Preorder CTA + Optional Shade Customize Link */}
                <div className="mt-5 space-y-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectTier(tier.id);
                      onGlamBurst(
                        e.clientX,
                        e.clientY,
                        tier.isHeroTier ? '#DF648F' : '#E5A999'
                      );
                      onPreorderNow(tier.id);
                    }}
                    className={`btn-luxury-sheen flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-extrabold transition active:scale-[0.98] sm:text-sm ${
                      tier.isHeroTier || isSelected
                        ? 'bg-gradient-to-r from-piggie-950 via-piggie-800 to-piggie-700 text-white shadow-md'
                        : 'border-2 border-piggie-950 bg-white text-piggie-950 hover:bg-piggie-950 hover:text-white'
                    }`}
                  >
                    <Sparkles className="h-4 w-4 shrink-0 text-rosegold-champagne" />
                    <span>
                      Preorder {tier.shortName} — ${tier.preorderPrice.toFixed(2)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectTier(tier.id);
                      const el = document.getElementById('shade-customizer');
                      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="flex min-h-[36px] w-full items-center justify-center gap-1 rounded-full text-[11px] font-bold text-piggie-700 transition hover:bg-piggie-50 hover:text-piggie-950"
                  >
                    <span>or Customize Your Shades First ↓</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* =====================================================================
          INTERACTIVE SHADE CUSTOMIZER WORKBENCH + EXPRESS PREORDER CHECKOUT
         ===================================================================== */}
      <div
        id="shade-customizer"
        className="mt-10 scroll-mt-24 rounded-[2rem] border-2 border-piggie-200/90 bg-white/95 p-4 shadow-luxury-glass backdrop-blur-xl sm:p-6 md:p-8"
      >
        {/* Workbench Header + 1-Click Auto-Match My Vibe Presets */}
        <div className="flex flex-col gap-4 border-b border-piggie-100 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-piggie-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-800">
              <Sparkles className="h-3 w-3 text-piggie-600" />
              <span>Step 2 • Personalize Your {activeTier.name}</span>
            </span>
            <h3 className="mt-2 font-serif text-2xl font-bold text-piggie-950 sm:text-3xl">
              Tailor Your Shades or Pick a 1-Click Vibe
            </h3>
            <p className="mt-1 text-xs text-piggie-700 sm:text-sm">
              We pre-selected our signature shades so you can preorder in 1 tap,
              or customize every pigment below.
              {onJumpToMakeoverStudio && (
                <>
                  {' '}
                  <button
                    type="button"
                    onClick={onJumpToMakeoverStudio}
                    className="font-extrabold text-piggie-950 underline decoration-piggie-400 underline-offset-2 hover:text-piggie-700"
                  >
                    Unsure of your shade? Auto-match with a selfie + free cover →
                  </button>
                </>
              )}
            </p>
          </div>

          {/* 3 Auto-Match My Vibe Buttons */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:w-auto">
            {VIBE_SHADE_PRESETS.map((preset) => {
              const isPresetActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={(e) => {
                    onApplyVibePreset(preset.id);
                    onGlamBurst(e.clientX, e.clientY, preset.swatches[2]);
                  }}
                  className={`flex min-h-[48px] flex-col items-start justify-center rounded-2xl border px-3.5 py-2 text-left transition active:scale-95 ${
                    isPresetActive
                      ? 'border-piggie-950 bg-piggie-950 text-white shadow-md'
                      : 'border-piggie-200 bg-piggie-50/75 text-piggie-950 hover:border-piggie-400 hover:bg-white'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-bold">{preset.name}</span>
                    <div className="flex -space-x-1">
                      {preset.swatches.slice(0, 4).map((hex, i) => (
                        <span
                          key={`${preset.id}-${i}`}
                          className="h-3.5 w-3.5 rounded-full ring-1 ring-white"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <span
                    className={`mt-0.5 line-clamp-1 text-[10px] ${
                      isPresetActive ? 'text-rosegold-light' : 'text-piggie-700'
                    }`}
                  >
                    {preset.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Customizer Grid: Left Shade Rows / Right Sticky Order Summary */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Per-Product Shade Picker Rows */}
          <div className="space-y-3.5 lg:col-span-7">
            {activeTier.products.map((product, index) => {
              const currentShade = resolveSelectedShade(product);
              const isMultiShade = product.shades.length > 1;
              const isInciOpen = expandedInciHandle === product.handle;
              const isHighlighted = highlightedProductHandle === product.handle;

              return (
                <div
                  key={product.id}
                  className={`rounded-2xl border p-3.5 transition sm:p-4 ${
                    isHighlighted
                      ? 'border-piggie-500 bg-piggie-50/90 ring-2 ring-piggie-300'
                      : 'border-piggie-100 bg-piggie-50/45 hover:border-piggie-200'
                  }`}
                >
                  <div className="flex items-start gap-3 sm:gap-4">
                    {/* First-Party Studio Packshot */}
                    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-piggie-100 bg-white p-1.5 shadow-sm sm:h-20 sm:w-20">
                      {product.primaryImage ? (
                        <img
                          src={product.primaryImage}
                          alt={product.title}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <Sparkles className="h-6 w-6 text-piggie-400" />
                      )}
                      <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-piggie-950/90 text-[10px] font-extrabold text-white">
                        {index + 1}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-serif text-base font-bold leading-snug text-piggie-950 sm:text-lg">
                            {product.title}
                          </h4>
                          <p className="text-[11px] font-semibold text-piggie-700">
                            Shade:{' '}
                            <strong className="text-piggie-950">
                              {currentShade.name}
                            </strong>{' '}
                            <span className="text-piggie-500">
                              • {currentShade.finish}
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold tabular-nums text-piggie-700">
                            ${product.price.toFixed(2)} val.
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedInciHandle((curr) =>
                                curr === product.handle ? null : product.handle
                              )
                            }
                            aria-expanded={isInciOpen}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-piggie-200 bg-white px-2.5 text-[10px] font-bold text-piggie-800 transition hover:border-piggie-400"
                          >
                            <span>INCI</span>
                            {isInciOpen ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Tactile Shade Swatches */}
                      {isMultiShade ? (
                        <div
                          role="radiogroup"
                          aria-label={`Choose shade for ${product.title}`}
                          className="mt-2.5 flex flex-wrap gap-1.5"
                        >
                          {product.shades.map((shade) => {
                            const selected = shade.id === currentShade.id;
                            return (
                              <button
                                key={shade.id}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={(e) => {
                                  onSelectProductShade(product.handle, shade);
                                  onGlamBurst(e.clientX, e.clientY, shade.hex);
                                }}
                                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                                  selected
                                    ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                                    : 'border-piggie-200 bg-white text-piggie-900 hover:border-piggie-400'
                                }`}
                              >
                                <span
                                  className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-white/70"
                                  style={{ backgroundColor: shade.hex }}
                                />
                                <span>{shade.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-piggie-700 ring-1 ring-piggie-200/70">
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span>Included full-size universal formula</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Expandable INCI Panel */}
                  {isInciOpen && (
                    <div className="mt-3 rounded-xl border border-piggie-200/70 bg-white p-3 text-[11px] leading-relaxed text-piggie-800">
                      <p>
                        <strong className="text-piggie-950">
                          Complete INCI:
                        </strong>{' '}
                        {product.ingredients}
                      </p>
                      <p className="mt-1.5 text-[10px] text-piggie-600">
                        {product.safetyAdvisory}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Optional 1-Click Verified Add-On Boosters */}
            <div className="rounded-2xl border border-rosegold/55 bg-gradient-to-br from-rosegold-light/35 to-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-700">
                    <Gift className="h-3.5 w-3.5 text-piggie-600" />
                    <span>Optional 1-Click Ritual Boosters</span>
                  </p>
                  <p className="mt-0.5 text-xs text-piggie-800">
                    Ships free alongside your Batch #1 vault.
                  </p>
                </div>
                {selectedAddonHandles.length > 0 && (
                  <span className="rounded-full bg-piggie-950 px-2.5 py-1 text-[10px] font-bold text-white">
                    +{selectedAddonHandles.length} added
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PREORDER_ADDON_PRODUCTS.map((addon) => {
                  const isAdded = selectedAddonHandles.includes(addon.handle);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={(e) => {
                        onToggleAddon(addon.handle);
                        if (!isAdded) {
                          onGlamBurst(e.clientX, e.clientY, '#E5A999');
                        }
                      }}
                      aria-pressed={isAdded}
                      className={`flex min-h-[56px] items-center gap-2.5 rounded-xl border p-2 text-left transition active:scale-[0.98] ${
                        isAdded
                          ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                          : 'border-piggie-200 bg-white/95 text-piggie-950 hover:border-piggie-400'
                      }`}
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 ring-1 ring-piggie-100">
                        {addon.primaryImage && (
                          <img
                            src={addon.primaryImage}
                            alt={addon.title}
                            loading="lazy"
                            className="h-full w-full object-contain"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold">
                          {addon.title}
                        </p>
                        {PREORDER_ADDON_BENEFITS[addon.handle] && (
                          <p
                            className={`truncate text-[10px] ${
                              isAdded ? 'text-piggie-200' : 'text-piggie-600'
                            }`}
                          >
                            {PREORDER_ADDON_BENEFITS[addon.handle]}
                          </p>
                        )}
                        <p
                          className={`text-[11px] font-semibold tabular-nums ${
                            isAdded ? 'text-rosegold-champagne' : 'text-piggie-700'
                          }`}
                        >
                          +${addon.price.toFixed(2)} • Ships Free
                        </p>
                      </div>
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          isAdded
                            ? 'bg-emerald-500 text-white'
                            : 'bg-piggie-100 text-piggie-800'
                        }`}
                      >
                        {isAdded ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Sticky Express Preorder Checkout Summary Card */}
          <aside className="lg:sticky lg:top-24 lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border-2 border-piggie-950/90 bg-gradient-to-b from-piggie-950 via-[#381120] to-piggie-950 p-5 text-white shadow-luxury-glass sm:p-6">
              <div className="flex items-center gap-3 border-b border-white/15 pb-4">
                <img
                  src={activeTier.artworkImage}
                  alt={activeTier.name}
                  className="h-16 w-20 shrink-0 rounded-xl object-cover ring-1 ring-rosegold/50"
                />
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-rosegold-champagne">
                    Your Customized Preorder
                  </span>
                  <h4 className="truncate font-serif text-xl font-bold text-white">
                    {activeTier.name}
                  </h4>
                  <p className="text-[11px] text-piggie-200">
                    {activeTier.products.length} vault icons
                    {selectedAddons.length > 0
                      ? ` + ${selectedAddons.length} booster${
                          selectedAddons.length > 1 ? 's' : ''
                        }`
                      : ''}{' '}
                    • Verified In Stock
                  </p>
                </div>
              </div>

              {/* Live Customized Shade Summary Pills */}
              <div className="mt-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-piggie-300">
                  Selected Pigment Palette
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeTier.products.map((prod) => {
                    const shade = resolveSelectedShade(prod);
                    return (
                      <span
                        key={prod.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-piggie-100 ring-1 ring-white/15"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full ring-1 ring-white/50"
                          style={{ backgroundColor: shade.hex }}
                        />
                        <span className="max-w-[130px] truncate">
                          {prod.shades.length > 1 ? shade.name : prod.title}
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Price & Founders Discount Breakdown */}
              <div className="mt-5 space-y-2 rounded-2xl bg-white/8 p-4 text-xs ring-1 ring-white/10">
                <div className="flex items-center justify-between text-piggie-200">
                  <span>Full-Size Retail Value</span>
                  <span className="tabular-nums line-through">
                    ${combinedRetailTotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-emerald-300">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <span>Founders Preorder ({activeTier.discountPercent}% Off)</span>
                    <code className="rounded bg-emerald-400/20 px-1.5 py-0.5 font-mono text-[10px] text-emerald-200">
                      {activeTier.discountCode}
                    </code>
                  </span>
                  <span className="font-bold tabular-nums">
                    −${activeTier.discountAmount.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-emerald-300">
                  <span>U.S. Express Shipping ($65+ Unlocked)</span>
                  <span className="font-bold">FREE ($7 value)</span>
                </div>
                <div className="flex items-baseline justify-between border-t border-white/15 pt-3 text-base font-bold text-white">
                  <span>Preorder Total</span>
                  <span className="font-serif text-2xl tabular-nums text-rosegold-champagne">
                    ${combinedPreorderTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Primary Instant Preorder CTA */}
              <button
                type="button"
                onClick={(e) => {
                  onGlamBurst(e.clientX, e.clientY, '#DF648F');
                  onPreorderNow();
                }}
                className="btn-luxury-sheen mt-5 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-500 via-piggie-400 to-rosegold px-5 py-3.5 text-sm font-extrabold text-piggie-950 shadow-rose-glow transition hover:brightness-105 active:scale-[0.98]"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>
                  Preorder Vault Now — ${combinedPreorderTotal.toFixed(2)}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>

              {/* Hybrid VIP Early Access Secondary Option */}
              <button
                type="button"
                onClick={(e) => {
                  onGlamBurst(e.clientX, e.clientY, '#F5DDC4');
                  onOpenVipModal();
                }}
                className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-piggie-100 transition hover:bg-white/20 active:scale-[0.98]"
              >
                <BookmarkCheck className="h-4 w-4 shrink-0 text-rosegold-champagne" />
                <span>Save my custom shades &amp; {activeTier.discountPercent}% code free →</span>
              </button>

              {/* Honest Compliance Footer inside Summary */}
              <div className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-piggie-200/90">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>
                  {activeTier.batchNote}. Server-verified INCI catalog &amp;
                  Shopify hosted checkout protection.
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
