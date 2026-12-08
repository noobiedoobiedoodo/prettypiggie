'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { LegalPolicyTab } from '@/types/boutique';

interface VipDropEmailStripProps {
  onOpenLegalTab: (tab: LegalPolicyTab) => void;
  onGlamBurst: (clientX: number, clientY: number, hex?: string) => void;
}

export function VipDropEmailStrip({
  onOpenLegalTab,
  onGlamBurst,
}: VipDropEmailStripProps) {
  const [email, setEmail] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    email: string;
    welcomeEmailSent: boolean;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (!marketingOptIn) {
      setErrorMessage(
        'Please check the consent box so we have your permission to email you.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          marketingOptIn: true,
          source: 'homepage-drop-club',
        }),
      });

      const data = (await res.json()) as {
        subscribed?: boolean;
        email?: string;
        welcomeEmailSent?: boolean;
        error?: string;
      };

      if (!res.ok || !data.subscribed) {
        setErrorMessage(
          data.error || 'Could not complete signup right now. Please retry.'
        );
        return;
      }

      setConfirmation({
        email: data.email || trimmed,
        welcomeEmailSent: Boolean(data.welcomeEmailSent),
      });
      onGlamBurst(window.innerWidth / 2, window.innerHeight * 0.7, '#DF648F');
    } catch {
      setErrorMessage(
        'Network error submitting your email. Please check your connection.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="vip-email-club"
      aria-labelledby="vip-email-club-heading"
      className="reveal-section mx-auto max-w-6xl px-4 pb-12 pt-2 sm:px-6 md:px-8"
    >
      <div className="rounded-[2rem] border border-piggie-200/90 bg-white/95 p-6 shadow-card-lift backdrop-blur-xl sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy */}
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-piggie-200 bg-piggie-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-700">
              <Sparkles className="h-3 w-3 text-piggie-500" />
              <span>Batch #1 VIP Drop List</span>
            </span>
            <h2
              id="vip-email-club-heading"
              className="mt-3 font-serif text-2xl font-bold leading-tight text-piggie-950 sm:text-3xl"
            >
              Get Restock Alerts &amp; Early Shade Drops
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-piggie-800 sm:text-sm">
              Join the U.S. Pretty Piggie list for Batch #1 launch updates, new
              verified-INCI shade releases, and Founders vault codes up to 20%
              off. Zero spam — 1-click unsubscribe anytime.
            </p>
          </div>

          {/* Right Form / Confirmation */}
          <div className="lg:col-span-7">
            {confirmation ? (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 sm:flex-row sm:items-center"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-serif text-lg font-bold text-emerald-950">
                    You&apos;re on the Batch #1 VIP List!
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-emerald-900">
                    {confirmation.welcomeEmailSent
                      ? `We sent a welcome email with your Founders codes to ${confirmation.email}.`
                      : `Your opt-in for ${confirmation.email} is confirmed. Unsubscribe in 1 click from any email.`}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <label htmlFor="drop-club-email" className="sr-only">
                      Email address for Batch #1 drop alerts
                    </label>
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-piggie-400" />
                    <input
                      id="drop-club-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email address"
                      className="min-h-[50px] w-full rounded-full border border-piggie-200 bg-piggie-50/50 pl-11 pr-4 text-sm text-piggie-950 placeholder:text-piggie-400 focus:border-piggie-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-luxury-sheen flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-950 via-piggie-800 to-piggie-700 px-6 text-sm font-bold text-white shadow-md transition hover:from-piggie-900 hover:to-piggie-600 active:scale-[0.98] disabled:opacity-60"
                  >
                    <span>{isSubmitting ? 'Joining…' : 'Join VIP List'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Unchecked-by-default Explicit Affirmative Consent (CAN-SPAM / CCPA / CASL) */}
                <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-piggie-100 bg-piggie-50/60 px-3.5 py-2.5 text-[11px] leading-relaxed text-piggie-800">
                  <input
                    id="drop-club-consent"
                    type="checkbox"
                    checked={marketingOptIn}
                    onChange={(e) => setMarketingOptIn(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-piggie-300 text-piggie-600 focus:ring-piggie-500"
                  />
                  <span>
                    Yes, email me Pretty Piggie Batch #1 drop alerts, restocks,
                    and exclusive offers. Unsubscribe in 1 click anytime.
                  </span>
                </label>

                {errorMessage && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-900"
                  >
                    {errorMessage}
                  </p>
                )}

                <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10.5px] leading-relaxed text-piggie-600">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    We never sell your email. By joining, you acknowledge our{' '}
                    <button
                      type="button"
                      onClick={() => onOpenLegalTab('privacy')}
                      className="font-bold text-piggie-800 underline underline-offset-2 hover:text-piggie-950"
                    >
                      Privacy Policy
                    </button>{' '}
                    &amp;{' '}
                    <button
                      type="button"
                      onClick={() => onOpenLegalTab('terms')}
                      className="font-bold text-piggie-800 underline underline-offset-2 hover:text-piggie-950"
                    >
                      Terms of Sale
                    </button>
                    .
                  </span>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
