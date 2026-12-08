'use client';

import React from 'react';
import {
  Eye,
  FileText,
  HeartHandshake,
  Lock,
  ShieldAlert,
  Truck,
  X,
} from 'lucide-react';
import { CATALOG_RECONCILIATION } from '@/data/boutiqueData';
import { LegalPolicyTab } from '@/types/boutique';

interface LegalComplianceModalProps {
  isOpen: boolean;
  activeTab: LegalPolicyTab;
  onSelectTab: (tab: LegalPolicyTab) => void;
  onClose: () => void;
}

const TABS: Array<{
  id: LegalPolicyTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'shipping', label: 'Shipping & Market Scope', icon: Truck },
  { id: 'safety', label: 'FDA / MoCRA & Health Canada', icon: ShieldAlert },
  { id: 'privacy', label: 'Privacy (CCPA / PIPEDA)', icon: Lock },
  { id: 'terms', label: 'Terms of Sale', icon: FileText },
  { id: 'accessibility', label: 'Accessibility (ADA)', icon: Eye },
];

export function LegalComplianceModal({
  isOpen,
  activeTab,
  onSelectTab,
  onClose,
}: LegalComplianceModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-piggie-950/65 p-0 backdrop-blur-sm md:items-center md:p-4"
    >
      <div className="animate-sheet-up flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-piggie-100 bg-white text-piggie-950 shadow-2xl md:max-h-[86dvh] md:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-piggie-100 bg-gradient-to-r from-piggie-50 via-white to-piggie-50 px-4 py-3.5 md:px-5 md:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/brand/prettypiggie-logo.png"
              alt="Pretty Piggie Makeup"
              className="h-10 w-10 shrink-0 rounded-full border border-piggie-200 bg-white object-contain p-0.5 shadow-sm"
            />
            <div className="min-w-0">
              <h2
                id="legal-modal-title"
                className="truncate font-serif text-base font-bold text-piggie-950 md:text-xl"
              >
                Regulatory, Privacy &amp; Customer Care
              </h2>
              <p className="truncate text-[11px] text-piggie-600">
                US FDA / MoCRA • Health Canada • CCPA / PIPEDA / CASL • WCAG 2.1 AA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal and customer care policies"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-piggie-100 text-piggie-800 transition hover:bg-piggie-200 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Policy Tab Bar (Single-Row Scrollable on Mobile, Wrapping on Desktop) */}
        <div
          role="tablist"
          aria-label="Legal and compliance policy sections"
          className="flex flex-nowrap gap-1.5 overflow-x-auto border-b border-piggie-100 bg-piggie-50/60 px-4 py-2 no-scrollbar md:flex-wrap md:px-5 md:py-2.5"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectTab(tab.id)}
                className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                  isSelected
                    ? 'bg-piggie-950 text-white shadow-sm'
                    : 'bg-white text-piggie-700 hover:bg-piggie-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Policy Body */}
        <div className="piggie-scrollbar flex-1 space-y-4 overflow-y-auto px-5 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-xs leading-relaxed text-piggie-800 md:px-6 md:py-5">
          {activeTab === 'shipping' && (
            <div className="space-y-3">
              <h3 className="font-serif text-base font-bold text-piggie-950">
                U.S. Domestic Shipping Scope & 30-Day Shade Guarantee
              </h3>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
                <strong>Initial Launch Market Scope (U.S. Only):</strong>{' '}
                Orders and carrier delivery are strictly limited to addresses
                within the <strong>50 United States and D.C.</strong> Canadian
                and international shipping are disabled until Canadian bilingual
                labelling, Health Canada Hotlist concentration certificates,
                Quebec French requirements, and post-sale CNF workflows are
                completed. Storefront checkout requests enforce U.S.-only
                shipping at the API layer, and live Shopify Admin shipping zones
                must independently block non-U.S. destinations before General
                Availability.
              </div>
              <p>
                <strong>Free Express Boutique Shipping ($65+ USD):</strong>{' '}
                Orders totaling $65.00 USD or more before tax qualify
                automatically for complimentary tracked shipping within the
                United States. Orders under $65.00 ship at a flat rate of $7.00
                USD.
              </p>
              <p>
                <strong>Fulfillment Timeline (FTC 16 CFR Part 435):</strong>{' '}
                Verified in-stock items are processed within 1–2 business days
                and typically arrive within 3–7 business days via tracked
                carrier. If an unexpected delay occurs, we will notify you
                promptly with the option to consent to the revised timeline or
                receive an immediate full refund.
              </p>
              <p>
                <strong>30-Day Shade Guarantee & Easy Returns:</strong> If a
                verified product or shade is not your match, you may request a
                free exchange or full refund to your original payment method
                within 30 days of delivery.
              </p>
            </div>
          )}

          {activeTab === 'safety' && (
            <div className="space-y-3">
              <h3 className="font-serif text-base font-bold text-piggie-950">
                US FDA / MoCRA & Health Canada Cosmetic Regulatory Controls
              </h3>
              <p>
                <strong>Ingredient Evidence Classification & Purchase-Lock Policy (21 CFR § 701.3):</strong>{' '}
                PrettyPiggie.com prohibits synthetic, reconstructed, or inferred
                ingredient declarations and explicitly distinguishes between{' '}
                <strong>
                  complete ingredient lists transcribed verbatim from supplier
                  catalog listings
                </strong>{' '}
                and{' '}
                <strong>
                  authoritative manufacturer-certified documentation
                </strong>{' '}
                (signed PIFs, official manufacturer INCI specification sheets,
                and Certificates of Analysis). Across our{' '}
                <strong>{CATALOG_RECONCILIATION.totalProducts}-product</strong>{' '}
                catalogue:{' '}
                <strong>
                  {CATALOG_RECONCILIATION.verifiedInStock} products
                </strong>{' '}
                have complete supplier-listing INCI transcriptions and are in
                stock (<code>VERIFIED_IN_STOCK</code> /{' '}
                <code>SUPPLIER_LISTING_COMPLETE_TRANSCRIPTION</code>),{' '}
                <strong>
                  {CATALOG_RECONCILIATION.verifiedOutOfStock} products
                </strong>{' '}
                have complete supplier-listing INCI transcriptions but are out
                of stock (<code>VERIFIED_OUT_OF_STOCK</code> — checkout
                disabled), and{' '}
                <strong>
                  {CATALOG_RECONCILIATION.unverifiedPurchaseLocked} products
                </strong>{' '}
                have truncated ({CATALOG_RECONCILIATION.unverifiedTruncatedSpec})
                or missing ({CATALOG_RECONCILIATION.unverifiedMissingSpec})
                supplier listings and remain programmatically purchase-locked (
                <code>UNVERIFIED_PURCHASE_LOCKED</code>). Authoritative
                manufacturer-certified documents currently logged:{' '}
                <strong>
                  {CATALOG_RECONCILIATION.manufacturerCertifiedDocumentsOnFile}{' '}
                  of {CATALOG_RECONCILIATION.totalProducts}
                </strong>{' '}
                (a supplier-page transcription is never represented as
                manufacturer-certified evidence). No locked product may be
                unlocked without authoritative manufacturer documentation and
                documented human review.
              </p>
              <p>
                <strong>
                  Bilingual English & French Cautionary Warnings (
                  <em>Cosmetic Regulations</em> s. 18 & 24):
                </strong>{' '}
                All product presentation sheets display bilingual English (
                <code>WARNING</code>) and French (<code>MISE EN GARDE</code>)
                cautionary disclosures, including AHA/Retinoid Sunburn Alerts,
                21 CFR § 740.19 Sunless Tanner Warnings, CPSC Candle Fire-Safety
                Warnings, and External Use / Patch-Test Advisories.
              </p>
              <p>
                <strong>
                  Health Canada Cosmetic Notification Form (CNF) Workflow (
                  <em>Cosmetic Regulations</em> s. 30):
                </strong>{' '}
                Under section 30 of Canada&apos;s <em>Cosmetic Regulations</em>,
                manufacturers and importers must submit a Cosmetic Notification
                Form (CNF) to Health Canada <strong>within 10 days after first
                sale in Canada</strong>. PrettyPiggie maintains a pre-sale
                Health Canada Hotlist and CNF preparation register; Canadian
                shipping remains disabled until all Canadian obligations are
                finalized and verified.
              </p>
              <div className="rounded-2xl border border-piggie-200 bg-piggie-50 p-3.5 space-y-1.5">
                <strong className="block text-piggie-950">
                  MoCRA Responsible Person & Adverse Event Reporting Contact
                  (FD&C Act § 609(a), 21 U.S.C. § 364e):
                </strong>
                <p className="text-piggie-800">
                  Under MoCRA, each applicable cosmetic product label must bear
                  a <strong>domestic address, domestic phone number, OR
                  electronic contact information</strong> through which the
                  legally designated Responsible Person can receive
                  adverse-event reports. Both a street address and phone number
                  are not mandatory in every case.
                </p>
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-950">
                  Pre-GA Governance Hold — Pending Business Owner Confirmation
                  (no placeholder or unmonitored contact details are published):
                  before General Availability, the Owner must confirm (1) who
                  legally qualifies as the Responsible Person for each product,
                  (2) whose name appears on the physical product label, (3)
                  which compliant contact method will be used, and (4) that the
                  designated channel is actively monitored to receive adverse
                  event reports.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-3">
              <h3 className="font-serif text-base font-bold text-piggie-950">
                Privacy Policy &amp; Notice at Collection (CAN-SPAM • CCPA /
                CPRA • PIPEDA • CASL)
              </h3>
              <p>
                <strong>1. Information Collected &amp; Email Processing (Resend &amp; Shopify):</strong>{' '}
                PrettyPiggie.com stores your active Shopping Bag locally in your
                browser (<code>localStorage</code>) containing only public
                product identifiers, shade selections, and retail prices. When
                you save a custom shade palette pass or opt in to our Batch #1
                VIP Drop List, we collect your email address, selected shade
                preferences, and explicit opt-in consent timestamp, processed
                securely via <strong>Resend</strong> (encrypted TLS) solely to
                deliver your requested pass and (only if you check the opt-in
                box) Pretty Piggie launch alerts. Checkout emails are processed
                by Shopify solely for order receipts and carrier tracking.
              </p>
              <p>
                <strong>2. U.S. CAN-SPAM &amp; One-Click Unsubscribe (RFC 8058):</strong>{' '}
                Every Pretty Piggie email identifies our brand, includes a
                signed one-click unsubscribe link and{' '}
                <code>List-Unsubscribe-Post</code> header, and honors opt-out
                requests immediately (well within CAN-SPAM&apos;s 10-business-day
                requirement). Submitting your email strictly to save a shade
                palette without checking the marketing consent box never adds
                you to marketing broadcasts.
              </p>
              <p>
                <strong>3. Canadian PIPEDA &amp; CASL Express Consent:</strong>{' '}
                We never send commercial electronic messages (CEMs) without your
                separate, unchecked-by-default <strong>Express Consent</strong>.
                Transactional order receipts and requested shade-palette passes
                are strictly non-promotional. You may withdraw marketing consent
                at any time in one click.
              </p>
              <p>
                <strong>4. CCPA / CPRA Rights (Know, Delete &amp; Opt-Out):</strong>{' '}
                We do not sell or share personal information for cross-context
                behavioral advertising. California and U.S. residents may
                unsubscribe immediately via any email link or request deletion
                of stored email records. Verified Privacy Officer contact
                details will be published by the Business Owner prior to General
                Availability (no placeholder contact details are listed in this
                release candidate).
              </p>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-3">
              <h3 className="font-serif text-base font-bold text-piggie-950">
                Terms of Service & Conditions of Sale
              </h3>
              <p>
                <strong>Pricing & Availability:</strong> All prices are listed
                in United States Dollars (USD). Products designated{' '}
                <code>UNVERIFIED</code> are displayed strictly for 3D virtual
                showroom preview and do not constitute an offer for sale until
                manufacturer documentation verification is complete.
              </p>
              <p>
                <strong>Cosmetic Appearance Representations:</strong> All
                product descriptions refer strictly to cosmetic cleansing,
                beautifying, or appearance-enhancing benefits and are not
                intended to diagnose, treat, cure, or prevent any disease or
                alter physiological structure.
              </p>
            </div>
          )}

          {activeTab === 'accessibility' && (
            <div className="space-y-3">
              <h3 className="font-serif text-base font-bold text-piggie-950">
                ADA & WCAG 2.1 AA Digital Accessibility Statement
              </h3>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Instant 2D &amp; Calm Motion Controls:</strong> All
                  preorder vaults, shade pickers, and the Glam Avatar studio run
                  natively in accessible 2D mode, with a one-tap{' '}
                  <strong>Calm Art</strong> toggle in the header to pause
                  background animation at any time.
                </li>
                <li>
                  <strong>Reduced Motion & Context Recovery:</strong> Respects{' '}
                  <code>prefers-reduced-motion</code> and automatically
                  transitions to 2D Mode if a mobile browser reclaims the WebGL
                  context.
                </li>
                <li>
                  <strong>Zoom & Keyboard Navigation:</strong> Supports 500%
                  pinch-to-zoom, semantic buttons, ARIA dialogs/tabs, and full
                  keyboard navigation.
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-piggie-100 bg-piggie-50/70 px-6 py-3.5">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-piggie-700">
            <HeartHandshake className="h-4 w-4 text-piggie-600" />
            Pretty Piggie Makeup • Official Brand Policies
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-piggie-950 px-5 py-2 text-xs font-bold text-white shadow hover:bg-piggie-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
