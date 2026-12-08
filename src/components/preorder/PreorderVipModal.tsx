'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { ResolvedPreorderBundleTier } from '@/data/preorderBundles';
import {
  BoutiqueProduct,
  LegalPolicyTab,
  ProductShade,
} from '@/types/boutique';

export interface SavedVipReservation {
  reservationCode: string;
  reservedAtUtc: string;
  email: string;
  bundleId: string;
  bundleName: string;
  discountCode: string;
  discountPercent: number;
  preorderPrice: number;
  confirmationEmailSent?: boolean;
  shades: Array<{
    productHandle: string;
    productTitle: string;
    shadeName: string;
    shadeHex: string;
  }>;
}

interface PreorderVipModalProps {
  isOpen: boolean;
  activeTier: ResolvedPreorderBundleTier;
  shadeSelections: Record<string, string>;
  savedReservation: SavedVipReservation | null;
  onClose: () => void;
  onSavedReservation: (reservation: SavedVipReservation) => void;
  onUpgradeToCheckout: () => void;
  onOpenLegalTab?: (tab: LegalPolicyTab) => void;
  onGlamBurst: (clientX: number, clientY: number, hex?: string) => void;
}

export function PreorderVipModal({
  isOpen,
  activeTier,
  shadeSelections,
  savedReservation,
  onClose,
  onSavedReservation,
  onUpgradeToCheckout,
  onOpenLegalTab,
  onGlamBurst,
}: PreorderVipModalProps) {
  const [email, setEmail] = useState(savedReservation?.email ?? '');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [freshReceipt, setFreshReceipt] = useState<SavedVipReservation | null>(
    null
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const displayedReceipt = freshReceipt ?? savedReservation;

  const resolveShade = (prod: BoutiqueProduct): ProductShade =>
    prod.shades.find((s) => s.id === shadeSelections[prod.handle]) ??
    prod.shades[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMessage('Please enter your email address to hold your VIP spot.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/preorder-vip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          bundleTierId: activeTier.id,
          selectedShades: shadeSelections,
          marketingOptIn,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        reservationCode?: string;
        reservedAtUtc?: string;
        email?: string;
        confirmationEmailSent?: boolean;
        bundle?: {
          id: string;
          name: string;
          discountCode: string;
          discountPercent: number;
          preorderPrice: number;
        };
        reservedShades?: Array<{
          productHandle: string;
          productTitle: string;
          shadeName: string;
          shadeHex: string;
        }>;
      };

      if (!res.ok || !data.reservationCode || !data.bundle) {
        setErrorMessage(
          data.error || 'Could not save your VIP reservation. Please try again.'
        );
        setIsSubmitting(false);
        return;
      }

      const receipt: SavedVipReservation = {
        reservationCode: data.reservationCode,
        reservedAtUtc: data.reservedAtUtc || new Date().toISOString(),
        email: data.email || trimmed,
        bundleId: data.bundle.id,
        bundleName: data.bundle.name,
        discountCode: data.bundle.discountCode,
        discountPercent: data.bundle.discountPercent,
        preorderPrice: data.bundle.preorderPrice,
        confirmationEmailSent: Boolean(data.confirmationEmailSent),
        shades: data.reservedShades || [],
      };
      setFreshReceipt(receipt);
      onSavedReservation(receipt);
      onGlamBurst(window.innerWidth / 2, window.innerHeight / 2, '#DF648F');
    } catch {
      setErrorMessage(
        'Network error saving reservation. Please check your connection and retry.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vip-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-piggie-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="animate-sheet-up piggie-scrollbar relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white text-piggie-950 shadow-2xl sm:max-w-lg sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-piggie-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-piggie-100 to-rosegold-light text-piggie-700">
              <BookmarkCheck className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="vip-modal-title"
                className="font-serif text-lg font-bold text-piggie-950"
              >
                Save My Custom Shade Palette Free
              </h2>
              <p className="text-[11px] font-medium text-piggie-600">
                Lock in your shades + {activeTier.discountCode} ({activeTier.discountPercent}% off) — zero payment today
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close VIP reservation modal"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-piggie-50 text-piggie-700 transition hover:bg-piggie-100 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {displayedReceipt ? (
            <div className="text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-emerald-100">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <span className="mt-3 inline-block rounded-full bg-piggie-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-800">
                VIP Spot Confirmed
              </span>
              <h3 className="mt-2 font-serif text-2xl font-bold text-piggie-950">
                Your Shades Are Reserved!
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-piggie-700">
                Pass{' '}
                <strong className="font-mono text-piggie-950">
                  #{displayedReceipt.reservationCode}
                </strong>{' '}
                is saved for{' '}
                <strong className="text-piggie-950">
                  {displayedReceipt.email}
                </strong>
                . Your{' '}
                <strong>
                  {displayedReceipt.discountPercent}% Founders code (
                  {displayedReceipt.discountCode})
                </strong>{' '}
                is locked in for {displayedReceipt.bundleName}.
                {displayedReceipt.confirmationEmailSent
                  ? ' We also sent a copy of your pass & shades to your inbox.'
                  : ''}
              </p>

              <div className="mt-4 rounded-2xl border border-piggie-100 bg-piggie-50/70 p-4 text-left">
                <div className="flex items-center justify-between text-xs font-bold text-piggie-950">
                  <span>{displayedReceipt.bundleName}</span>
                  <span className="tabular-nums text-piggie-700">
                    ${displayedReceipt.preorderPrice.toFixed(2)}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {displayedReceipt.shades.map((s) => (
                    <span
                      key={s.productHandle}
                      className="inline-flex items-center gap-1.5 rounded-full border border-piggie-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-piggie-900"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                        style={{ backgroundColor: s.shadeHex }}
                      />
                      <span>
                        {s.productTitle}: {s.shadeName}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onUpgradeToCheckout();
                  }}
                  className="btn-luxury-sheen flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-950 to-piggie-800 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:from-piggie-900 hover:to-piggie-700"
                >
                  <Sparkles className="h-4 w-4 text-rosegold-champagne" />
                  <span>Upgrade to Instant Preorder Checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFreshReceipt(null);
                    onClose();
                  }}
                  className="min-h-[44px] w-full rounded-full border border-piggie-200 bg-white px-4 py-2 text-xs font-bold text-piggie-800 hover:bg-piggie-50"
                >
                  Continue Exploring
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Selected Bundle Preview */}
              <div className="flex items-center gap-3 rounded-2xl border border-piggie-100 bg-piggie-50/75 p-3">
                <img
                  src={activeTier.artworkImage}
                  alt={activeTier.name}
                  className="h-16 w-20 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-piggie-600">
                    {activeTier.discountPercent}% Off • Code{' '}
                    {activeTier.discountCode}
                  </span>
                  <p className="truncate font-serif text-base font-bold text-piggie-950">
                    {activeTier.name}
                  </p>
                  <p className="text-xs font-semibold tabular-nums text-piggie-800">
                    ${activeTier.preorderPrice.toFixed(2)}{' '}
                    <span className="text-piggie-500 line-through">
                      ${activeTier.retailTotal.toFixed(2)}
                    </span>{' '}
                    • Free U.S. Shipping
                  </p>
                </div>
              </div>

              {/* Customized Shades Snapshot */}
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-piggie-600">
                  Your Customized Shades To Hold
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeTier.products.map((prod) => {
                    const shade = resolveShade(prod);
                    return (
                      <span
                        key={prod.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-piggie-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-piggie-900"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: shade.hex }}
                        />
                        <span>
                          {prod.shades.length > 1 ? shade.name : prod.title}
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Email Input */}
              <div>
                <label
                  htmlFor="vip-preorder-email"
                  className="block text-xs font-bold text-piggie-900"
                >
                  Email Address for VIP Pass &amp; Batch #1 Dispatch Alerts
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-piggie-400" />
                  <input
                    id="vip-preorder-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="min-h-[48px] w-full rounded-2xl border border-piggie-200 bg-piggie-50/40 pl-10 pr-4 text-sm text-piggie-950 placeholder:text-piggie-400 focus:border-piggie-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Explicit Unchecked-by-Default Express Consent Checkbox (CASL / CAN-SPAM) */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-piggie-100 bg-piggie-50/60 p-3 text-[11px] leading-relaxed text-piggie-800">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-piggie-300 text-piggie-600 focus:ring-piggie-500"
                />
                <span>
                  Optional: Send me Pretty Piggie launch alerts and shade-drop
                  invitations. You may unsubscribe at any time.
                </span>
              </label>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-luxury-sheen flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-950 via-piggie-800 to-piggie-700 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:from-piggie-900 hover:to-piggie-600 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4 text-rosegold-champagne" />
                <span>
                  {isSubmitting
                    ? 'Saving Your Palette & Code…'
                    : `Save My Shades & ${activeTier.discountPercent}% Code Free`}
                </span>
              </button>

              <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-[10px] font-medium text-piggie-600">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>
                  Zero payment required • We never sell your email.{' '}
                  {onOpenLegalTab ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenLegalTab('privacy');
                        }}
                        className="font-bold text-piggie-800 underline underline-offset-2 hover:text-piggie-950"
                      >
                        Privacy Policy
                      </button>{' '}
                      &amp;{' '}
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenLegalTab('terms');
                        }}
                        className="font-bold text-piggie-800 underline underline-offset-2 hover:text-piggie-950"
                      >
                        Terms
                      </button>
                    </>
                  ) : (
                    'U.S. Batch #1 allocation'
                  )}
                </span>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
