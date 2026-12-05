'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  ShieldCheck,
  Sparkles,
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
  const [activeSurface, setActiveSurface] = useState<'flatlay' | 'swatches'>(
    'flatlay'
  );
  const [selectedHotspotId, setSelectedHotspotId] = useState<string>(
    SENSORY_HOTSPOTS[0].id
  );
  const [showInci, setShowInci] = useState<boolean>(false);

  const productByHandle = useMemo(
    () => new Map<string, BoutiqueProduct>(PRETTYPIGGIE_PRODUCTS.map((p) => [p.handle, p])),
    []
  );

  const activeHotspot: SensoryHotspot =
    SENSORY_HOTSPOTS.find((s) => s.id === selectedHotspotId) ??
    SENSORY_HOTSPOTS[0];

  const activeProduct = productByHandle.get(activeHotspot.productHandle);
  const surfaceHotspots = SENSORY_HOTSPOTS.filter(
    (h) => h.surface === activeSurface
  );

  const handleSelectHotspot = (
    spot: SensoryHotspot,
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    setSelectedHotspotId(spot.id);
    setActiveSurface(spot.surface);
    setShowInci(false);
    const prod = productByHandle.get(spot.productHandle);
    if (e) {
      onGlamBurst(
        e.clientX,
        e.clientY,
        prod?.shades[0]?.hex || '#DF648F'
      );
    }
  };

  return (
    <section
      id="sensory-showcase"
      className="reveal-section relative z-20 mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 md:px-8 lg:py-20"
    >
      {/* Editorial Pigment Ribbon Art Banner */}
      <div className="overflow-hidden rounded-[2rem] border border-piggie-200/90 bg-white/92 shadow-card-lift backdrop-blur-xl">
        <div className="grid grid-cols-1 items-center lg:grid-cols-12">
          <div className="p-5 sm:p-8 lg:col-span-5 lg:p-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-piggie-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-700">
              <Sparkles className="h-3 w-3" />
              <span>Sensory Pigment Artistry</span>
            </span>
            <h2 className="mt-3 font-serif text-2xl font-bold leading-tight text-piggie-950 sm:text-3xl lg:text-4xl">
              Painted in Rose Gold. Verified Down to Every Ingredient.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-piggie-800 sm:text-[15px]">
              Every texture inside our Batch #1 Preorder Vaults is formulated
              for effortless layering—silky champagne luminosity, velvet bronze
              sculpt, and buildable blossom shimmer. Tap any hotspot below to
              inspect real packshots, shades, and full INCI lists.
            </p>
          </div>
          <div className="relative lg:col-span-7">
            <img
              src="/preorder/editorial-swatch-ribbon-art.jpg"
              alt="Painterly 2D champagne highlighter, caramel bronzer, blossom pink powder, and rose-gold oil swatch ribbon on blush marble"
              loading="lazy"
              className="aspect-[16/9] h-full w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Interactive Tap-to-Inspect Studio Gallery + Live Product Card */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:mt-10 lg:grid-cols-12 lg:items-start">
        {/* Left: Interactive Hotspot Canvas */}
        <div className="rounded-[2rem] border border-piggie-200/90 bg-white/92 p-3 shadow-card-lift backdrop-blur-xl sm:p-4 lg:col-span-7">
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
                Signature Edit Flatlay
              </button>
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
                VIP Glass-Skin &amp; 24K Macro
              </button>
            </div>

            <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-piggie-700 sm:inline-flex">
              <Eye className="h-3.5 w-3.5 text-piggie-500" />
              <span>Tap any glowing dot to inspect</span>
            </span>
          </div>

          {/* Interactive Image Frame with Pulsing Hotspots */}
          <div className="relative aspect-square w-full overflow-hidden rounded-[1.5rem] bg-piggie-100 ring-1 ring-piggie-200/80 sm:aspect-[4/3]">
            <img
              src={
                activeSurface === 'flatlay'
                  ? '/preorder/studio-glow-edit-flatlay.jpg'
                  : '/preorder/studio-glass-skin-swatches.jpg'
              }
              alt={
                activeSurface === 'flatlay'
                  ? 'Pretty Piggie Signature Glow Edit flatlay featuring compacts, brow pencil, eyeshadow, and blush sponge'
                  : 'Pretty Piggie Glass-Skin macro swatch proof with rose-gold serum, 24K glitter dust, and cheek fan brush'
              }
              loading="lazy"
              className="h-full w-full object-cover"
            />

            {surfaceHotspots.map((spot) => {
              const isSelected = spot.id === activeHotspot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  aria-label={`Inspect ${spot.label}`}
                  aria-pressed={isSelected}
                  onClick={(e) => handleSelectHotspot(spot, e)}
                  style={{
                    left: `${spot.xPercent}%`,
                    top: `${spot.yPercent}%`,
                  }}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute h-7 w-7 rounded-full ${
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
                </button>
              );
            })}
          </div>

          {/* Mobile & Quick-Tap Icon Chip Strip */}
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {SENSORY_HOTSPOTS.map((spot) => {
              const isSelected = spot.id === activeHotspot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={(e) => handleSelectHotspot(spot, e)}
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

        {/* Right: Atelier Product Inspector Card */}
        {activeProduct && (
          <div className="rounded-[2rem] border border-piggie-200/90 bg-white/95 p-5 shadow-card-lift backdrop-blur-xl sm:p-6 lg:col-span-5">
            <div className="flex items-start gap-4">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-piggie-100 bg-white p-2 shadow-sm sm:h-28 sm:w-28">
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
                <h3 className="mt-1.5 font-serif text-xl font-bold leading-snug text-piggie-950 sm:text-2xl">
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

            <p className="mt-4 rounded-2xl bg-piggie-50/85 px-4 py-3 text-xs font-medium leading-relaxed text-piggie-900 sm:text-sm">
              {activeHotspot.textureNote}
            </p>

            {/* Shade Preview Chips */}
            <div className="mt-4">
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
            <div className="mt-4 border-t border-piggie-100 pt-3.5">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-piggie-600">
                Atelier Application Tip
              </p>
              <p className="mt-1 text-xs leading-relaxed text-piggie-800">
                {activeProduct.howToApply}
              </p>
            </div>

            {/* Expandable Full INCI Ingredients & Regulatory Disclosure */}
            <div className="mt-4 rounded-2xl border border-piggie-200/80 bg-piggie-50/50">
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
              onClick={() => onJumpToBundleWithProduct(activeProduct.handle)}
              className="btn-luxury-sheen mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-piggie-950 px-5 py-3 text-xs font-bold text-white shadow-md transition hover:bg-piggie-800 active:scale-[0.98] sm:text-sm"
            >
              <span>Customize Inside Preorder Vault</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
