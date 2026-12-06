'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { PRETTYPIGGIE_PRODUCTS } from '@/data/boutiqueData';
import { SENSORY_HOTSPOTS, SensoryHotspot } from '@/data/preorderBundles';
import { BoutiqueProduct } from '@/types/boutique';

interface SensorySwatchShowcaseProps {
  onJumpToBundleWithProduct: (productHandle: string) => void;
  onGlamBurst: (clientX: number, clientY: number, hex?: string) => void;
}

export function SensorySwatchShowcase({
  onJumpToBundleWithProduct,
  onGlamBurst,
}: SensorySwatchShowcaseProps) {
  const [activeSurface, setActiveSurface] = useState<'swatches' | 'flatlay'>(
    'swatches'
  );
  const [selectedHotspotId, setSelectedHotspotId] = useState<string>(
    SENSORY_HOTSPOTS.find((h) => h.surface === 'swatches')?.id ??
      SENSORY_HOTSPOTS[0].id
  );
  const [showInci, setShowInci] = useState<boolean>(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(false);
  const [desktopCardPulse, setDesktopCardPulse] = useState<boolean>(false);

  const productByHandle = useMemo(
    () =>
      new Map<string, BoutiqueProduct>(
        PRETTYPIGGIE_PRODUCTS.map((p) => [p.handle, p])
      ),
    []
  );

  const activeHotspot: SensoryHotspot =
    SENSORY_HOTSPOTS.find((s) => s.id === selectedHotspotId) ??
    SENSORY_HOTSPOTS[0];

  const activeProduct = productByHandle.get(activeHotspot.productHandle);
  const surfaceHotspots = SENSORY_HOTSPOTS.filter(
    (h) => h.surface === activeSurface
  );

  // Close mobile pop-up sheet on Escape or if viewport resizes up to desktop
  useEffect(() => {
    if (!mobileSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSheetOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [mobileSheetOpen]);

  const handleSelectHotspot = (
    spot: SensoryHotspot,
    e?: React.MouseEvent<HTMLButtonElement>,
    openMobilePopup = true
  ) => {
    setSelectedHotspotId(spot.id);
    setActiveSurface(spot.surface);
    setShowInci(false);
    const prod = productByHandle.get(spot.productHandle);
    if (e) {
      onGlamBurst(e.clientX, e.clientY, prod?.shades[0]?.hex || '#DF648F');
    }
    if (typeof window !== 'undefined') {
      if (window.innerWidth < 1024 && openMobilePopup) {
        setMobileSheetOpen(true);
      } else {
        setDesktopCardPulse(true);
        window.setTimeout(() => setDesktopCardPulse(false), 500);
      }
    }
  };

  const handleCycleSurfaceHotspot = () => {
    if (surfaceHotspots.length <= 1) return;
    const currentIdx = surfaceHotspots.findIndex(
      (h) => h.id === activeHotspot.id
    );
    const nextSpot =
      surfaceHotspots[(currentIdx + 1) % surfaceHotspots.length] ??
      surfaceHotspots[0];
    setSelectedHotspotId(nextSpot.id);
    setShowInci(false);
  };

  const renderInspectorBody = (isMobileModal: boolean) => {
    if (!activeProduct) return null;
    return (
      <>
        <div className="flex items-start gap-3.5 sm:gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-piggie-100 bg-white p-2 shadow-sm sm:h-28 sm:w-28">
            {activeProduct.primaryImage ? (
              <img
                src={activeProduct.primaryImage}
                alt={activeProduct.title}
                loading="lazy"
                className="h-full w-full object-contain"
              />
            ) : (
              <Sparkles className="h-8 w-8 text-piggie-400" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 ring-1 ring-emerald-200">
                Verified In Stock
              </span>
              <span className="rounded-full bg-piggie-50 px-2.5 py-0.5 text-[10px] font-bold text-piggie-700">
                {activeProduct.category}
              </span>
            </div>
            <h3 className="mt-1.5 font-serif text-lg font-bold leading-snug text-piggie-950 sm:text-2xl">
              {activeProduct.title}
            </h3>
            <p className="mt-1 text-sm font-bold tabular-nums text-piggie-700">
              ${activeProduct.price.toFixed(2)}{' '}
              <span className="text-xs font-medium text-piggie-600">
                solo retail • up to 20% off in vault
              </span>
            </p>
          </div>
        </div>

        <p className="mt-3.5 rounded-2xl bg-piggie-50/85 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-piggie-900 sm:mt-4 sm:px-4 sm:py-3 sm:text-sm">
          {activeHotspot.textureNote}
        </p>

        {/* Shade Preview Chips */}
        <div className="mt-3.5 sm:mt-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
            Available Shades ({activeProduct.shades.length})
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {activeProduct.shades.map((shade) => (
              <span
                key={shade.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-piggie-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-piggie-900"
              >
                <span
                  className="h-3 w-3 rounded-full ring-1 ring-black/15"
                  style={{ backgroundColor: shade.hex }}
                />
                <span>{shade.name}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Ritual Tip */}
        <div className="mt-3.5 border-t border-piggie-100 pt-3 sm:mt-4 sm:pt-3.5">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
            Atelier Application Tip
          </p>
          <p className="mt-1 text-xs leading-relaxed text-piggie-800">
            {activeProduct.howToApply}
          </p>
        </div>

        {/* Expandable Full INCI Ingredients & Regulatory Disclosure */}
        <div className="mt-3.5 rounded-2xl border border-piggie-200/80 bg-piggie-50/50 sm:mt-4">
          <button
            type="button"
            onClick={() => setShowInci((prev) => !prev)}
            aria-expanded={showInci}
            className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2 text-left text-xs font-bold text-piggie-900"
          >
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>Full Verified INCI &amp; Safety Advisory</span>
            </span>
            {showInci ? (
              <ChevronUp className="h-4 w-4 text-piggie-600" />
            ) : (
              <ChevronDown className="h-4 w-4 text-piggie-600" />
            )}
          </button>
          {showInci && (
            <div className="space-y-2 border-t border-piggie-200/70 px-3.5 py-3 text-[11px] leading-relaxed text-piggie-800">
              <p>
                <strong className="text-piggie-950">Ingredients:</strong>{' '}
                {activeProduct.ingredients}
              </p>
              <p className="text-[10px] text-piggie-700">
                {activeProduct.safetyAdvisory}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isMobileModal) setMobileSheetOpen(false);
            onJumpToBundleWithProduct(activeProduct.handle);
          }}
          className="btn-luxury-sheen mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-piggie-950 px-5 py-3 text-xs font-bold text-white shadow-md transition hover:bg-piggie-800 active:scale-[0.98] sm:mt-5 sm:text-sm"
        >
          <span>Customize Inside Preorder Vault</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </>
    );
  };

  return (
    <section
      id="sensory-showcase"
      className="reveal-section relative z-20 mx-auto max-w-7xl scroll-mt-20 px-4 py-12 sm:px-6 sm:py-16 md:px-8"
    >
      {/* Focused Editorial Section Header (Replaces Bloated Ribbon Banner) */}
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-piggie-200 bg-white/95 px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-700 shadow-sm">
          <Sparkles className="h-3 w-3 text-piggie-500" />
          <span>Real Studio Textures &amp; Full INCI Proof</span>
        </span>
        <h2 className="mt-3 font-serif text-2xl font-bold leading-tight text-piggie-950 sm:text-3xl lg:text-4xl">
          Inspect Every Formula, Shade &amp; Ingredient Before You Preorder
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-piggie-800 sm:text-sm">
          Tap any glowing studio hotspot to examine real matte-black packaging,
          verified shade options, application tips, and complete untruncated
          INCI ingredient lists.
        </p>
      </div>

      {/* Unified Interactive Tap-to-Inspect Studio Gallery + Live Product Inspector */}
      <div className="mt-7 grid grid-cols-1 gap-6 lg:mt-9 lg:grid-cols-12 lg:items-start">
        {/* Left: Interactive 1:1 Hotspot Canvas (Exact Source Ratio — Zero Hotspot Crop Drift!) */}
        <div className="rounded-[2rem] border border-piggie-200/90 bg-white/92 p-3 shadow-card-lift backdrop-blur-xl sm:p-4 lg:col-span-6">
          {/* Surface Switcher Tabs */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Studio showcase views"
              className="inline-flex w-full rounded-full bg-piggie-100/90 p-1 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeSurface === 'swatches'}
                onClick={() => {
                  setActiveSurface('swatches');
                  const first = SENSORY_HOTSPOTS.find(
                    (s) => s.surface === 'swatches'
                  );
                  if (first) setSelectedHotspotId(first.id);
                }}
                className={`min-h-[40px] flex-1 rounded-full px-3.5 text-xs font-bold transition sm:flex-none ${
                  activeSurface === 'swatches'
                    ? 'bg-piggie-950 text-white shadow'
                    : 'text-piggie-800 hover:text-piggie-950'
                }`}
              >
                Glass-Skin &amp; 24K Macro
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSurface === 'flatlay'}
                onClick={() => {
                  setActiveSurface('flatlay');
                  const first = SENSORY_HOTSPOTS.find(
                    (s) => s.surface === 'flatlay'
                  );
                  if (first) setSelectedHotspotId(first.id);
                }}
                className={`min-h-[40px] flex-1 rounded-full px-3.5 text-xs font-bold transition sm:flex-none ${
                  activeSurface === 'flatlay'
                    ? 'bg-piggie-950 text-white shadow'
                    : 'text-piggie-800 hover:text-piggie-950'
                }`}
              >
                Signature 5-Piece Flatlay
              </button>
            </div>

            <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-piggie-700 xl:inline-flex">
              <Eye className="h-3.5 w-3.5 text-piggie-500" />
              <span>Tap any dot to inspect</span>
            </span>
          </div>

          {/* Exact 1:1 Interactive Image Frame */}
          <div className="relative aspect-square w-full overflow-hidden rounded-[1.5rem] bg-piggie-100 ring-1 ring-piggie-200/80">
            <img
              src={
                activeSurface === 'swatches'
                  ? '/preorder/studio-glass-skin-swatches.jpg'
                  : '/preorder/studio-glow-edit-flatlay.jpg'
              }
              alt={
                activeSurface === 'swatches'
                  ? 'Pretty Piggie Glass-Skin macro swatch proof with matte-black Luminizing Powder, rose-gold oil serum, 24K glitter dust, and cheek fan brush'
                  : 'Pretty Piggie Signature 5-Piece overhead flatlay featuring Luminizing Powder, Bronzer, Automatic Eyebrow Pencil, Single Pan Eyeshadow, and Classic Blender on blush silk'
              }
              loading="lazy"
              className="h-full w-full object-cover"
            />

            {surfaceHotspots.map((spot) => {
              const isSelected = spot.id === activeHotspot.id;
              const alignLabelLeft = spot.xPercent > 62;
              return (
                <button
                  key={spot.id}
                  type="button"
                  aria-label={`Inspect ${spot.label}`}
                  aria-pressed={isSelected}
                  onClick={(e) => handleSelectHotspot(spot, e, true)}
                  style={{
                    left: `${spot.xPercent}%`,
                    top: `${spot.yPercent}%`,
                  }}
                  className="group absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none"
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute h-7 w-7 rounded-full ${
                      isSelected
                        ? 'animate-hotspot-ping bg-piggie-500/70'
                        : 'animate-hotspot-ping bg-white/80'
                    }`}
                  />
                  <span
                    className={`relative flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-lg transition duration-200 group-hover:scale-110 ${
                      isSelected
                        ? 'scale-115 border-white bg-piggie-600 text-white'
                        : 'border-piggie-950 bg-white/95 text-piggie-950'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-current" />
                  </span>
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-white/80 bg-piggie-950/92 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-lg backdrop-blur-md ${
                        alignLabelLeft ? 'right-10' : 'left-10'
                      }`}
                    >
                      {spot.label}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Mobile Quick-Open Floating Pill at Top of Image (Clear of All 28%–83% Hotspots) */}
            {activeProduct && (
              <button
                type="button"
                onClick={() => setMobileSheetOpen(true)}
                className="absolute inset-x-2.5 top-2.5 z-20 flex min-h-[40px] items-center justify-between gap-2 rounded-full border border-white/85 bg-piggie-950/90 px-3.5 py-1.5 text-left text-white shadow-luxury-glass backdrop-blur-md transition active:scale-[0.98] lg:hidden"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-piggie-400" />
                  <span className="truncate text-[11px] font-extrabold">
                    {activeProduct.title}
                  </span>
                  <span className="shrink-0 text-[11px] font-bold tabular-nums text-rosegold-champagne">
                    ${activeProduct.price.toFixed(2)}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">
                  <span>Inspect</span>
                  <ChevronRight className="h-3 w-3" />
                </span>
              </button>
            )}
          </div>

          {/* Quick-Tap Icon Chip Strip */}
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {SENSORY_HOTSPOTS.map((spot) => {
              const isSelected = spot.id === activeHotspot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={(e) => handleSelectHotspot(spot, e, true)}
                  className={`min-h-[38px] shrink-0 rounded-full border px-3 text-[11px] font-bold transition ${
                    isSelected
                      ? 'border-piggie-950 bg-piggie-950 text-white shadow-sm'
                      : 'border-piggie-200 bg-piggie-50/90 text-piggie-900 hover:border-piggie-400 hover:bg-white'
                  }`}
                >
                  {spot.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Atelier Product Inspector Card (Side-by-Side on Desktop, Synced Inline Summary Below on Mobile) */}
        {activeProduct && (
          <div
            className={`rounded-[2rem] border bg-white/95 p-5 shadow-card-lift backdrop-blur-xl transition-all duration-300 sm:p-6 lg:col-span-6 ${
              desktopCardPulse
                ? 'border-piggie-500 ring-2 ring-piggie-300/80'
                : 'border-piggie-200/90'
            }`}
          >
            {renderInspectorBody(false)}
          </div>
        )}
      </div>

      {/* Mobile / Tablet Instant Pop-Up Product Inspector Bottom Sheet (<1024px) */}
      {mobileSheetOpen &&
        activeProduct &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Inspect ${activeProduct.title}`}
            className="fixed inset-0 z-[90] flex items-end justify-center bg-piggie-950/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileSheetOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-toast-pop max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border-t border-piggie-200/90 bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl"
            >
              {/* Drag Handle + Header Bar */}
              <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-piggie-200" />
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-piggie-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-piggie-100 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-piggie-800">
                    <Eye className="h-3 w-3 text-piggie-600" />
                    <span>
                      {activeSurface === 'flatlay'
                        ? '5-Piece Flatlay'
                        : '24K Macro'}
                    </span>
                  </span>
                  {surfaceHotspots.length > 1 && (
                    <button
                      type="button"
                      onClick={handleCycleSurfaceHotspot}
                      className="inline-flex min-h-[32px] items-center gap-0.5 rounded-full border border-piggie-200 bg-piggie-50 px-2.5 text-[11px] font-bold text-piggie-900 active:scale-95"
                    >
                      <span>Next Item</span>
                      <ChevronRight className="h-3.5 w-3.5 text-piggie-600" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Close product inspector"
                  onClick={() => setMobileSheetOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-piggie-100 text-piggie-900 transition hover:bg-piggie-200 active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {renderInspectorBody(true)}
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
