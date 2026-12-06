'use client';

import React, { useState } from 'react';
import {
  ArrowDown,
  CheckCircle2,
  Gamepad2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  Wand2,
} from 'lucide-react';

interface HeroGalleryView {
  id: string;
  label: string;
  shortLabel: string;
  badge: string;
  caption: string;
  image: string;
  alt: string;
  accentHex: string;
}

const HERO_GALLERY_VIEWS: HeroGalleryView[] = [
  {
    id: 'campaign',
    label: 'Batch #1 Hero Edit',
    shortLabel: 'Hero Edit',
    badge: 'FULL-SIZE MATTE BLACK & ROSE GOLD',
    caption: 'Luminizer, Bronzer, Blossom Shadow, Rose Gold Oil & Fan Brush',
    image: '/preorder/hero-atelier-keyart.jpg',
    alt: 'Photorealistic Pretty Piggie luxury cosmetics campaign on sunlit blush Carrara marble featuring matte-black Luminizing Powder, Bronzer, Single Pan Eyeshadow, frosted Rose Gold Oil dropper, Classic Blender, and Cheek Fan Brush',
    accentHex: '#DF648F',
  },
  {
    id: 'macro',
    label: 'Glass-Skin & 24K Macro',
    shortLabel: '24K Macro',
    badge: 'REAL PIGMENT & OIL TEXTURE PROOF',
    caption: 'Micro-milled champagne glow, botanical oil & 24K glitter dust',
    image: '/preorder/studio-glass-skin-swatches.jpg',
    alt: 'Photorealistic macro studio swatch proof of Pretty Piggie champagne Luminizing Powder, Anti-aging Rose Gold Oil serum swirl, 24K Glitter Dust, and Cheek Fan Brush',
    accentHex: '#C99B66',
  },
  {
    id: 'vault',
    label: '5-Piece Signature Vault',
    shortLabel: '5-Pc Vault',
    badge: 'MOST POPULAR • $22.47 / FULL-SIZE PIECE',
    caption: 'Complete face, brow & eye edit — save $26.83 with code PIGGIE15',
    image: '/preorder/bundle-signature-vault-art.jpg',
    alt: 'Photorealistic Pretty Piggie 5-piece Signature Full-Glam Vault on blush Carrara marble with Luminizing Powder, Bronzer, Single Pan Eyeshadow, dual-ended Automatic Eyebrow Pencil, and Classic Blender',
    accentHex: '#B85A7A',
  },
];

const MARQUEE_ITEMS = [
  'BATCH #1 FOUNDERS PREORDER LIVE',
  'SAVE UP TO 20% ON FULL-SIZE VAULTS',
  'FREE U.S. EXPRESS SHIPPING ($65+)',
  'SELFIE-MATCHED SHADES + FREE MAGAZINE COVER',
  '100% VERIFIED IN-STOCK FORMULAS',
  'COMPLETE INCI INGREDIENT TRANSPARENCY',
  '30-DAY BEAUTY RETURN GUARANTEE',
];

interface PreorderHeroStageProps {
  bagCount: number;
  onOpenBag: () => void;
  onScrollToSection: (sectionId: string) => void;
  onGlamBurst: (clientX: number, clientY: number, hex?: string) => void;
}

export function PreorderHeroStage({
  bagCount,
  onOpenBag,
  onScrollToSection,
  onGlamBurst,
}: PreorderHeroStageProps) {
  const [activeView, setActiveView] = useState<HeroGalleryView>(
    HERO_GALLERY_VIEWS[0]
  );

  const heroVisualCard = (
    <div className="relative mx-auto w-full max-w-xl overflow-hidden rounded-[1.75rem] border-2 border-white/95 bg-white/92 p-2 shadow-luxury-glass backdrop-blur-xl sm:rounded-[2rem] sm:p-3">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-piggie-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-rosegold/30 blur-3xl"
      />

      {/* Photorealistic Prestige Campaign Photography */}
      <div className="relative overflow-hidden rounded-[1.35rem] bg-piggie-50 ring-1 ring-piggie-200/75 sm:rounded-[1.5rem]">
        <img
          src={activeView.image}
          alt={activeView.alt}
          fetchPriority="high"
          className="aspect-[16/10] w-full object-cover transition duration-500 sm:aspect-[4/3]"
        />

        {/* Crisp Top-Left Prestige Pill */}
        <div className="absolute left-2.5 top-2.5 flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-full border border-white/85 bg-white/92 px-2.5 py-1 text-[9.5px] font-extrabold uppercase tracking-wider text-piggie-950 shadow-md backdrop-blur-md sm:left-3 sm:top-3 sm:px-3 sm:py-1.5 sm:text-[10.5px]">
          <span
            className="h-2 w-2 shrink-0 rounded-full ring-1 ring-black/15"
            style={{ backgroundColor: activeView.accentHex }}
          />
          <span className="truncate">{activeView.badge}</span>
        </div>

        {/* Bottom-Right Founders Savings Callout */}
        <div className="absolute bottom-2.5 right-2.5 rounded-xl border border-rosegold/70 bg-piggie-950/90 px-2.5 py-1.5 text-right text-white shadow-lg backdrop-blur-md sm:bottom-3 sm:right-3 sm:rounded-2xl sm:px-3 sm:py-2">
          <span className="block text-[8.5px] font-bold uppercase tracking-widest text-rosegold-champagne sm:text-[9px]">
            Founders Savings
          </span>
          <span className="font-serif text-xs font-bold sm:text-base">
            Save Up to $53.40
          </span>
        </div>
      </div>

      {/* Real 3-View Luxury Photography Switcher */}
      <div className="mt-2 flex flex-col gap-2 rounded-2xl border border-piggie-100 bg-piggie-50/80 p-2 sm:mt-2.5 sm:p-2.5">
        <div
          role="tablist"
          aria-label="Inspect luxury campaign photography views"
          className="grid grid-cols-3 gap-1.5"
        >
          {HERO_GALLERY_VIEWS.map((view) => {
            const isSelected = activeView.id === view.id;
            return (
              <button
                key={view.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={(e) => {
                  setActiveView(view);
                  onGlamBurst(e.clientX, e.clientY, view.accentHex);
                }}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-2 text-[11px] font-extrabold transition active:scale-95 ${
                  isSelected
                    ? 'bg-piggie-950 text-white shadow-sm'
                    : 'bg-white/90 text-piggie-900 hover:bg-white'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/60"
                  style={{ backgroundColor: view.accentHex }}
                />
                <span className="truncate sm:hidden">{view.shortLabel}</span>
                <span className="hidden truncate sm:inline">{view.label}</span>
              </button>
            );
          })}
        </div>
        <p className="hidden truncate text-center text-[11px] font-medium text-piggie-700 sm:block">
          {activeView.caption}
        </p>
      </div>
    </div>
  );

  return (
    <div className="relative z-20">
      {/* Compact Single-Line 32px Batch #1 Announcement Ribbon */}
      <div className="bg-gradient-to-r from-piggie-950 via-piggie-900 to-piggie-950 px-3 py-1.5 text-center text-[10.5px] font-semibold tracking-wide text-piggie-100 sm:py-2 sm:text-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-1.5 truncate">
          <Sparkles className="h-3 w-3 shrink-0 text-rosegold-champagne" />
          <span className="truncate">
            Batch #1 Preorder <span className="text-piggie-400">•</span>{' '}
            <strong className="text-white">Up to 20% Off</strong> +{' '}
            <strong className="text-white">Free U.S. Ship</strong>
          </span>
        </div>
      </div>

      {/* Clean Sticky Glassmorphic Header (Zero Cryptic Icons — 56px Mobile / 64px Desktop) */}
      <header className="sticky top-0 z-40 border-b border-piggie-200/70 bg-white/86 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1.5 sm:px-5 sm:py-2 md:px-8">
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
              <span className="block truncate font-serif text-[13.5px] font-bold leading-tight text-piggie-950 sm:text-base">
                Pretty Piggie
              </span>
              <span className="block truncate text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-piggie-600 sm:text-[9px] sm:tracking-[0.16em]">
                Batch #1 Atelier
              </span>
            </div>
          </button>

          {/* Desktop Section Anchors (Matches High-Converting Section Order) */}
          <nav
            aria-label="Preorder sections"
            className="hidden items-center gap-1 lg:flex"
          >
            {[
              { id: 'bundle-studio', label: 'Preorder Vaults' },
              { id: 'shade-customizer', label: 'Customize Shades' },
              { id: 'makeover-studio', label: 'Free Magazine Cover' },
              { id: 'sensory-showcase', label: 'Textures & INCI' },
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
            <a
              href="/game"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-piggie-100/80 px-3 text-xs font-extrabold text-piggie-800 transition hover:bg-piggie-200/80 hover:text-piggie-950"
            >
              <Gamepad2 className="h-3.5 w-3.5 text-piggie-600" />
              <span>Play Game</span>
            </a>
          </nav>

          {/* Right Action Cluster */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Crystal-Clear Viral Makeover / Magazine Cover Jump Pill */}
            <button
              type="button"
              onClick={() => onScrollToSection('makeover-studio')}
              className="flex h-10 items-center gap-1 rounded-full border border-rosegold/75 bg-rosegold-light/50 px-3 text-[11px] font-extrabold text-piggie-950 shadow-sm transition hover:bg-rosegold-light/85 active:scale-95 sm:h-11 sm:gap-1.5 sm:px-3.5 sm:text-xs"
            >
              <Wand2 className="h-3.5 w-3.5 shrink-0 text-piggie-700" />
              <span>Free Cover</span>
            </button>

            {/* Persistent Preorder Bag Pill */}
            <button
              type="button"
              onClick={onOpenBag}
              aria-label={`Open shopping bag (${bagCount} items)`}
              className="btn-luxury-sheen flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-rosegold/70 bg-gradient-to-r from-piggie-950 to-piggie-800 px-3 text-xs font-bold text-white shadow-pill-float transition hover:from-piggie-900 hover:to-piggie-700 active:scale-95 sm:h-11 sm:px-4"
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

      {/* Main Editorial Hero Section — Mobile Image-First Above the Fold (390px) & Split Desktop (1440px) */}
      <section
        id="preorder-hero-top"
        className="mx-auto max-w-7xl px-4 pb-8 pt-4 sm:px-6 sm:pb-12 sm:pt-8 md:px-8 lg:pb-14 lg:pt-10"
      >
        <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy & Conversion Stack */}
          <div className="lg:col-span-6">
            <div className="hero-stagger inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-piggie-200/90 bg-white/92 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.09em] text-piggie-800 shadow-sm backdrop-blur-md sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-[11px] sm:tracking-[0.14em]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span>Batch #1 Preorder</span>
              <span className="text-piggie-400">•</span>
              <span className="text-piggie-600">Up to 20% Off + Free Ship</span>
            </div>

            <h1 className="hero-stagger mt-2.5 font-serif text-[clamp(2rem,7.2vw,4.1rem)] font-bold leading-[1.03] tracking-tight text-piggie-950 sm:mt-4">
              Glass-Skin Glow.{' '}
              <span className="text-rosegold-foil animate-foil-shimmer inline-block">
                Custom-Matched to You.
              </span>
            </h1>

            <p className="hero-stagger mt-2.5 max-w-xl text-[13px] leading-relaxed text-piggie-900/90 sm:mt-4 sm:text-base md:text-[17px]">
              Curated full-size complexion, eye &amp; glow sets—tailored to your
              exact shades. Save up to{' '}
              <strong className="font-bold text-piggie-950">20%</strong> +{' '}
              <strong className="font-bold text-piggie-950">
                Free U.S. Express Shipping
              </strong>{' '}
              in Batch #1.
            </p>

            {/* Mobile/Tablet Image-First Placement: 100% Above the 844px iPhone Fold! */}
            <div className="hero-stagger mt-3.5 lg:hidden">{heroVisualCard}</div>

            {/* Dual High-Intent + Viral Acquisition CTAs */}
            <div className="hero-stagger mt-4 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button
                type="button"
                onClick={(e) => {
                  onGlamBurst(e.clientX, e.clientY, '#DF648F');
                  onScrollToSection('bundle-studio');
                }}
                className="btn-luxury-sheen flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-950 via-piggie-800 to-piggie-700 px-6 py-3 text-sm font-bold text-white shadow-luxury-glass transition hover:from-piggie-900 hover:to-piggie-600 active:scale-[0.98] sm:min-h-[52px] sm:w-auto sm:px-7"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-rosegold-champagne" />
                <span>Shop Batch #1 Vaults — Up to 20% Off</span>
                <ArrowDown className="h-4 w-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  onGlamBurst(e.clientX, e.clientY, '#E5A999');
                  onScrollToSection('makeover-studio');
                }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border-2 border-piggie-300 bg-white/92 px-5 py-2.5 text-sm font-bold text-piggie-950 shadow-sm backdrop-blur-md transition hover:border-piggie-500 hover:bg-piggie-50 active:scale-[0.98] sm:min-h-[52px] sm:w-auto sm:px-6"
              >
                <Wand2 className="h-4 w-4 shrink-0 text-piggie-600" />
                <span>Make My Free Magazine Cover</span>
              </button>
            </div>

            {/* Compact 3-Column Trust Row on Mobile (Zero Clipping) / 4-Pill Grid on Tablet+ */}
            <div className="hero-stagger mt-3.5 grid grid-cols-3 gap-1.5 sm:mt-6 sm:grid-cols-4 sm:gap-3">
              {[
                {
                  icon: Truck,
                  title: 'Free U.S. Ship',
                  mobileTitle: 'Free U.S. Ship',
                  sub: 'All vaults ($65+)',
                  mobileVisible: true,
                },
                {
                  icon: Sparkles,
                  title: 'Custom Shades',
                  mobileTitle: 'Custom Shades',
                  sub: 'Selfie or 1-tap',
                  mobileVisible: true,
                },
                {
                  icon: ShieldCheck,
                  title: 'Full INCI Listed',
                  mobileTitle: 'Full INCI',
                  sub: 'Verified in-stock',
                  mobileVisible: true,
                },
                {
                  icon: CheckCircle2,
                  title: '30-Day Guarantee',
                  mobileTitle: '30-Day Return',
                  sub: 'Shopify checkout',
                  mobileVisible: false,
                },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <div
                    key={pill.title}
                    className={`${
                      pill.mobileVisible ? 'flex' : 'hidden'
                    } items-center justify-center gap-1 rounded-full border border-piggie-200/80 bg-white/88 px-2 py-1.5 shadow-sm backdrop-blur-md sm:block sm:rounded-2xl sm:px-3 sm:py-2.5`}
                  >
                    <Icon className="h-3 w-3 shrink-0 text-piggie-600 sm:h-4 sm:w-4" />
                    <p className="truncate text-[10.5px] font-bold leading-tight text-piggie-950 sm:hidden">
                      {pill.mobileTitle}
                    </p>
                    <p className="hidden text-[11px] font-bold leading-tight text-piggie-950 sm:mt-1 sm:block">
                      {pill.title}
                    </p>
                    <p className="hidden text-[10px] leading-tight text-piggie-700 sm:mt-0.5 sm:block">
                      {pill.sub}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Desktop Right Photorealistic Key-Art Frame + 3-View Switcher */}
          <div className="hero-stagger relative hidden lg:col-span-6 lg:block">
            {heroVisualCard}
          </div>
        </div>
      </section>

      {/* Infinite Rose-Gold Luxury Marquee Strip */}
      <div className="relative overflow-hidden border-y border-piggie-200/80 bg-gradient-to-r from-piggie-100/90 via-white/95 to-rosegold-light/60 py-2.5 backdrop-blur-md sm:py-3">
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
                  className="inline-flex items-center gap-3 text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-piggie-900 sm:text-xs"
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
