'use client';

import React, { useState } from 'react';
import {
  ArrowDown,
  CheckCircle2,
  Pause,
  Play,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  Wand2,
} from 'lucide-react';
import { PREORDER_BUNDLES } from '@/data/preorderBundles';

interface HeroSwatchDemo {
  id: string;
  name: string;
  product: string;
  finish: string;
  hex: string;
}

const HERO_SWATCH_DEMOS: HeroSwatchDemo[] = [
  {
    id: 'swatch-dewy',
    name: 'Dewy Pearl',
    product: 'Luminizing Powder',
    finish: 'Rose Shimmer',
    hex: '#CC9572',
  },
  {
    id: 'swatch-blossom',
    name: 'Blossom Petal',
    product: 'Single Pan Eyeshadow',
    finish: 'Satin Shimmer',
    hex: '#DDBBB0',
  },
  {
    id: 'swatch-caramel',
    name: 'Caramel Sculpt',
    product: 'Bronzer',
    finish: 'Velvet Warmth',
    hex: '#D69882',
  },
  {
    id: 'swatch-24k',
    name: '24K Stardust',
    product: 'Glitter Dust',
    finish: 'Luminous Spark',
    hex: '#B69F73',
  },
  {
    id: 'swatch-amethyst',
    name: 'Amethyst Mist',
    product: 'Glitter Dust',
    finish: 'Crystal Veil',
    hex: '#9C8DB8',
  },
];

const MARQUEE_ITEMS = [
  'BATCH #1 FOUNDERS PREORDER LIVE',
  'SAVE UP TO 20% ON CURATED BUNDLES',
  'FREE U.S. EXPRESS SHIPPING ($65+)',
  '100% VERIFIED IN-STOCK FULL-SIZE ICONS',
  'CUSTOMIZE EVERY PIGMENT SHADE',
  'COMPLETE INCI INGREDIENT TRANSPARENCY',
  '30-DAY BEAUTY RETURN GUARANTEE',
];

interface PreorderHeroStageProps {
  bagCount: number;
  isMotionPaused: boolean;
  hasVipPass: boolean;
  vipCode?: string | null;
  onToggleMotion: () => void;
  onOpenBag: () => void;
  onOpenVipModal: () => void;
  onScrollToSection: (sectionId: string) => void;
  onGlamBurst: (clientX: number, clientY: number, hex?: string) => void;
}

export function PreorderHeroStage({
  bagCount,
  isMotionPaused,
  hasVipPass,
  vipCode,
  onToggleMotion,
  onOpenBag,
  onOpenVipModal,
  onScrollToSection,
  onGlamBurst,
}: PreorderHeroStageProps) {
  const [activeSwatch, setActiveSwatch] = useState<HeroSwatchDemo>(
    HERO_SWATCH_DEMOS[1]
  );

  const lowestBundlePrice = PREORDER_BUNDLES[0]?.preorderPrice ?? 78.03;

  return (
    <div className="relative z-20">
      {/* Top Batch #1 Announcement Ribbon */}
      <div className="bg-gradient-to-r from-piggie-950 via-piggie-900 to-piggie-950 px-3 py-2 text-center text-[11px] font-semibold tracking-wide text-piggie-100 sm:text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
          <span className="inline-flex items-center gap-1.5 text-rosegold-champagne">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>Batch #1 Preorder Live</span>
          </span>
          <span className="hidden text-piggie-400 sm:inline">•</span>
          <span>
            Save up to <strong className="text-white">20%</strong> on Curated
            Vaults + <strong className="text-white">Free U.S. Shipping</strong>
          </span>
        </div>
      </div>

      {/* Sticky Glassmorphic Navigation Bar (Zero-Overflow 360px -> Ultrawide) */}
      <header className="sticky top-0 z-40 border-b border-piggie-200/70 bg-white/82 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-1.5 px-2.5 py-2.5 sm:gap-2 sm:px-5 md:px-8">
          {/* Brand Crest */}
          <button
            type="button"
            onClick={() => onScrollToSection('preorder-hero-top')}
            className="flex min-h-[44px] min-w-0 shrink items-center gap-1.5 rounded-full pr-1 text-left transition active:scale-95 sm:shrink-0 sm:gap-2 sm:pr-2"
          >
            <img
              src="/brand/prettypiggie-logo.png"
              alt="Pretty Piggie Makeup"
              className="h-8 w-8 shrink-0 rounded-full border border-piggie-200 bg-white object-contain p-0.5 shadow-sm sm:h-10 sm:w-10"
            />
            <div className="min-w-0">
              <span className="block truncate font-serif text-[13px] font-bold leading-tight text-piggie-950 sm:text-base">
                Pretty Piggie
              </span>
              <span className="block truncate text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-piggie-600 sm:text-[9px] sm:tracking-[0.16em]">
                Preorder Atelier
              </span>
            </div>
          </button>

          {/* Desktop Section Anchors (100% On-Page Preorder Flow) */}
          <nav
            aria-label="Preorder sections"
            className="hidden items-center gap-1 lg:flex"
          >
            {[
              { id: 'sensory-showcase', label: 'Inside the Art' },
              { id: 'bundle-studio', label: 'Preorder Vaults' },
              { id: 'shade-customizer', label: 'Customize Shades' },
              { id: 'makeover-studio', label: 'Makeover Studio' },
              { id: 'preorder-faq', label: 'FAQ' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onScrollToSection(item.id)}
                className="min-h-[40px] rounded-full px-3 text-xs font-semibold text-piggie-900 transition hover:bg-piggie-100/80 hover:text-piggie-950"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Action Cluster */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Motion Pause / Resume Accessibility Toggle */}
            <button
              type="button"
              onClick={onToggleMotion}
              aria-label={
                isMotionPaused
                  ? 'Resume falling makeup art animation'
                  : 'Pause falling makeup art animation'
              }
              title={isMotionPaused ? 'Play Motion' : 'Calm Motion'}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-piggie-200 bg-white/95 text-piggie-800 shadow-sm transition hover:border-piggie-400 hover:bg-piggie-50 active:scale-95 sm:w-auto sm:gap-1.5 sm:px-3"
            >
              {isMotionPaused ? (
                <Play className="h-3.5 w-3.5 text-piggie-600" />
              ) : (
                <Pause className="h-3.5 w-3.5 text-piggie-600" />
              )}
              <span className="hidden text-[11px] font-bold xl:inline">
                {isMotionPaused ? 'Play Art' : 'Calm Art'}
              </span>
            </button>

            {/* In-Page Makeover Studio Jump Pill (Keeps Shopper on / to Order!) */}
            <button
              type="button"
              onClick={() => onScrollToSection('makeover-studio')}
              className="flex h-11 items-center gap-1 rounded-full border border-rosegold/70 bg-rosegold-light/45 px-2.5 text-[11px] font-bold text-piggie-950 shadow-sm transition hover:bg-rosegold-light/80 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
            >
              <Wand2 className="h-3.5 w-3.5 shrink-0 text-piggie-700" />
              <span className="sm:hidden">Piggie</span>
              <span className="hidden sm:inline">Makeover</span>
            </button>

            {/* Persistent Preorder Bag Pill */}
            <button
              type="button"
              onClick={onOpenBag}
              aria-label={`Open shopping bag (${bagCount} items)`}
              className="btn-luxury-sheen flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-rosegold/70 bg-gradient-to-r from-piggie-950 to-piggie-800 px-3 text-xs font-bold text-white shadow-pill-float transition hover:from-piggie-900 hover:to-piggie-700 active:scale-95 sm:px-4"
            >
              <ShoppingBag className="h-4 w-4 shrink-0 text-rosegold-light" />
              <span className="hidden sm:inline">Bag</span>
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-piggie-500 px-1.5 text-[11px] font-extrabold tabular-nums text-white">
                {bagCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Editorial Hero Section */}
      <section
        id="preorder-hero-top"
        className="mx-auto max-w-7xl px-4 pb-10 pt-7 sm:px-6 sm:pb-14 sm:pt-10 md:px-8 lg:pb-16 lg:pt-12"
      >
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Editorial Copy & Conversion Stack */}
          <div className="lg:col-span-6">
            <div className="hero-stagger inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-piggie-200/90 bg-white/92 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.09em] text-piggie-800 shadow-sm backdrop-blur-md sm:gap-2 sm:px-3.5 sm:text-[11px] sm:tracking-[0.14em]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span>Batch #1 Preorder</span>
              <span className="text-piggie-400">•</span>
              <span className="text-piggie-600">Save Up to 20%</span>
            </div>

            <h1 className="hero-stagger mt-4 font-serif text-[clamp(2.25rem,7.2vw,4.35rem)] font-bold leading-[1.03] tracking-tight text-piggie-950">
              Beauty That{' '}
              <span className="text-rosegold-foil animate-foil-shimmer inline-block">
                Falls Into Place.
              </span>
            </h1>

            <p className="hero-stagger mt-4 max-w-xl text-sm leading-relaxed text-piggie-900/90 sm:text-base md:text-[17px]">
              Step into the Pretty Piggie Preorder Atelier. We curated our most
              coveted full-size luminizers, bronzers, eyeshadows, brow icons,
              and rose-gold tools into{' '}
              <strong className="font-bold text-piggie-950">
                3 customizable Founders Vaults
              </strong>
              —backed by full INCI transparency and{' '}
              <strong className="font-bold text-piggie-950">
                Free U.S. Express Shipping
              </strong>
              .
            </p>

            {/* Primary & Secondary Conversion CTAs */}
            <div className="hero-stagger mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={(e) => {
                  onGlamBurst(e.clientX, e.clientY, '#DF648F');
                  onScrollToSection('bundle-studio');
                }}
                className="btn-luxury-sheen flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-950 via-piggie-800 to-piggie-700 px-6 py-3.5 text-sm font-bold text-white shadow-luxury-glass transition hover:from-piggie-900 hover:to-piggie-600 active:scale-[0.98] sm:w-auto sm:px-7"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-rosegold-champagne" />
                <span className="sm:hidden">
                  Build My Vault — From ${lowestBundlePrice.toFixed(2)}
                </span>
                <span className="hidden sm:inline">
                  Build My Preorder Vault — From ${lowestBundlePrice.toFixed(2)}
                </span>
                <ArrowDown className="h-4 w-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  onGlamBurst(e.clientX, e.clientY, '#E5A999');
                  onOpenVipModal();
                }}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border-2 border-piggie-300 bg-white/92 px-5 py-3 text-sm font-bold text-piggie-950 shadow-sm backdrop-blur-md transition hover:border-piggie-500 hover:bg-piggie-50 active:scale-[0.98] sm:w-auto sm:px-6"
              >
                {hasVipPass ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>VIP Pass Saved ({vipCode})</span>
                  </>
                ) : (
                  <>
                    <span>Reserve VIP Early Access</span>
                  </>
                )}
              </button>
            </div>

            {/* Truthful Trust & Guarantee Strip (2x2 on small mobile, 4-col inline on tablet+) */}
            <div className="hero-stagger mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              {[
                {
                  icon: Truck,
                  title: 'Free U.S. Shipping',
                  sub: 'Unlocked on all vaults',
                },
                {
                  icon: ShieldCheck,
                  title: 'Full INCI Verified',
                  sub: 'Complete ingredient lists',
                },
                {
                  icon: Sparkles,
                  title: 'Custom Shades',
                  sub: 'Match your exact vibe',
                },
                {
                  icon: CheckCircle2,
                  title: '30-Day Guarantee',
                  sub: 'Secure Shopify checkout',
                },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <div
                    key={pill.title}
                    className="rounded-2xl border border-piggie-200/80 bg-white/85 px-3 py-2.5 shadow-sm backdrop-blur-md"
                  >
                    <Icon className="h-4 w-4 text-piggie-600" />
                    <p className="mt-1 text-[11px] font-bold leading-tight text-piggie-950">
                      {pill.title}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-tight text-piggie-700">
                      {pill.sub}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Bespoke 2D Editorial Key-Art Frame + Interactive Pigment Swatches */}
          <div className="hero-stagger relative lg:col-span-6">
            <div className="relative mx-auto max-w-xl overflow-hidden rounded-[2rem] border-2 border-white/90 bg-white/90 p-2.5 shadow-luxury-glass backdrop-blur-xl sm:p-3.5">
              {/* Decorative Rose-Gold Glow Halo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-piggie-300/35 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-12 -left-12 h-44 w-44 rounded-full bg-rosegold/35 blur-3xl"
              />

              {/* Generated 2D Editorial Key Art */}
              <div className="relative overflow-hidden rounded-[1.5rem] bg-piggie-50 ring-1 ring-piggie-200/70">
                <img
                  src="/preorder/hero-atelier-keyart.jpg"
                  alt="Pretty Piggie Luxury 2D Editorial Cosmetics Composition with rose-gold compact, velvet lipstick, eyeshadow pan, fan brush, and piggie charm"
                  className="animate-float-slow aspect-[4/3] w-full object-cover"
                />

                {/* Top Floating Atelier Pill */}
                <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full border border-white/85 bg-white/92 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-piggie-900 shadow-md backdrop-blur-md sm:text-[11px]">
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                    style={{ backgroundColor: activeSwatch.hex }}
                  />
                  <span>
                    {activeSwatch.name} • {activeSwatch.product}
                  </span>
                </div>

                {/* Bottom Right Savings Callout */}
                <div className="absolute bottom-3 right-3 rounded-2xl border border-rosegold/70 bg-piggie-950/90 px-3 py-2 text-right text-white shadow-lg backdrop-blur-md">
                  <span className="block text-[9px] font-bold uppercase tracking-widest text-rosegold-champagne">
                    Founders Savings
                  </span>
                  <span className="font-serif text-sm font-bold sm:text-base">
                    Up to $53.40 Value
                  </span>
                </div>
              </div>

              {/* Interactive Live Shade Bar (Tap for Sparkle Burst + Pigment Preview) */}
              <div className="mt-3 flex flex-col gap-2.5 rounded-2xl border border-piggie-100 bg-piggie-50/80 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-piggie-600">
                    Tap a Vault Shade to Sparkle
                  </p>
                  <p className="truncate text-xs font-bold text-piggie-950">
                    {activeSwatch.name}{' '}
                    <span className="font-medium text-piggie-700">
                      ({activeSwatch.finish})
                    </span>
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Preview vault pigments"
                  className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar"
                >
                  {HERO_SWATCH_DEMOS.map((sw) => {
                    const isSelected = activeSwatch.id === sw.id;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        aria-label={`Preview ${sw.name} (${sw.product})`}
                        aria-pressed={isSelected}
                        onClick={(e) => {
                          setActiveSwatch(sw);
                          onGlamBurst(e.clientX, e.clientY, sw.hex);
                        }}
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90 ${
                          isSelected
                            ? 'scale-105 border-piggie-950 bg-white shadow-md'
                            : 'border-white bg-white/80 hover:scale-105 hover:border-piggie-400'
                        }`}
                      >
                        <span
                          className="h-7 w-7 rounded-full shadow-inner ring-1 ring-black/10"
                          style={{ backgroundColor: sw.hex }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Infinite Rose-Gold Luxury Marquee Strip */}
      <div className="relative overflow-hidden border-y border-piggie-200/80 bg-gradient-to-r from-piggie-100/90 via-white/95 to-rosegold-light/60 py-3 backdrop-blur-md">
        <div className="flex w-max animate-marquee-scroll items-center whitespace-nowrap">
          {[0, 1].map((trackIdx) => (
            <div
              key={trackIdx}
              aria-hidden={trackIdx === 1}
              className="flex shrink-0 items-center gap-6 pr-6 sm:gap-10 sm:pr-10"
            >
              {MARQUEE_ITEMS.map((text) => (
                <span
                  key={`${trackIdx}-${text}`}
                  className="inline-flex items-center gap-3 text-[11px] font-extrabold uppercase tracking-[0.18em] text-piggie-900 sm:text-xs"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-piggie-500" />
                  <span>{text}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
