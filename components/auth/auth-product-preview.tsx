'use client';

import * as React from 'react';
import { Check, ArrowRight, FileText, BellRing, Briefcase } from 'lucide-react';
import { AuthMascot, type AuthMascotPose } from '@/components/auth/auth-mascot';
import type { AuthStrings } from '@/lib/i18n/auth';

interface AuthProductPreviewProps {
  strings: AuthStrings['brandPanel'];
  mascotPose?: AuthMascotPose;
  mascotAvailable?: boolean;
}

/**
 * Product-led left brand panel content for PayTrail auth screens.
 * Displays 3 live-coded example cards ("Example data"), headline, benefits, and quiet footer,
 * plus an optional transparent mascot cutout overlapping the right panel edge.
 */
export function AuthProductPreview({
  strings,
  mascotPose = 'login',
  mascotAvailable = false,
}: AuthProductPreviewProps) {
  return (
    <div className="relative flex flex-col gap-5">
      {/* Headline & Subline */}
      <div className="space-y-2.5 animate-auth-slide-in">
        <h2 className="font-display text-[36px] xl:text-[44px] font-bold leading-[1.08] tracking-[-0.03em] text-zinc-950 dark:text-zinc-50">
          {strings.headline}
        </h2>
        <p className="text-[16px] xl:text-[17px] leading-[1.5] text-zinc-600 dark:text-zinc-300 max-w-[510px]">
          {strings.subline}
        </p>
      </div>

      {/* Product Preview Cluster */}
      <div className={`space-y-2.5 ${mascotAvailable ? 'lg:pr-28 xl:pr-32' : ''}`}>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--auth-orange-text)]">
          <span className="size-2 rounded-full bg-[#FF5A1F]" aria-hidden="true" />
          <span>{strings.exampleDataLabel}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 items-start">
          {/* Card 1: Deal Card with 3 Milestone Rows */}
          <div className="rounded-2xl bg-[var(--auth-preview-bg)] border border-[var(--auth-preview-border)] p-3.5 shadow-[0_12px_28px_-12px_rgba(10,10,10,0.12)] backdrop-blur-md animate-auth-float-slow">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Briefcase className="size-3.5 shrink-0 text-[var(--auth-orange-text)]" aria-hidden="true" />
                <span className="text-[13px] font-bold text-zinc-900 dark:text-zinc-100 truncate">
                  {strings.dealCardTitle}
                </span>
              </div>
              <span className="shrink-0 text-[12px] font-semibold px-2 py-0.5 rounded-full bg-[#FF5A1F]/15 text-[var(--auth-orange-text)]">
                {strings.dealStatus}
              </span>
            </div>

            <div className="divide-y divide-[var(--auth-preview-border)] text-[12px]">
              <div className="flex items-center justify-between py-1.5 text-zinc-700 dark:text-zinc-300">
                <span className="truncate pr-2">{strings.milestone1}</span>
                <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">₹15,000</span>
              </div>
              <div className="flex items-center justify-between py-1.5 text-zinc-700 dark:text-zinc-300">
                <span className="truncate pr-2">{strings.milestone2}</span>
                <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">₹20,000</span>
              </div>
              <div className="flex items-center justify-between pt-1.5 text-zinc-700 dark:text-zinc-300">
                <span className="truncate pr-2">{strings.milestone3}</span>
                <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">₹10,000</span>
              </div>
            </div>
          </div>

          {/* Card 2: Invoice Card with UPI QR & GST-ready Tag */}
          <div
            className="rounded-2xl bg-[var(--auth-preview-bg)] border border-[var(--auth-preview-border)] p-3.5 shadow-[0_12px_28px_-12px_rgba(10,10,10,0.12)] backdrop-blur-md animate-auth-float-slow"
            style={{ animationDelay: '1.2s' }}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <FileText className="size-3.5 shrink-0 text-[var(--auth-orange-text)]" aria-hidden="true" />
                <span className="text-[13px] font-bold text-zinc-900 dark:text-zinc-100 truncate">
                  {strings.invoiceTitle}
                </span>
              </div>
              <span className="shrink-0 text-[12px] font-semibold px-2 py-0.5 rounded-full bg-[#FF5A1F]/15 text-[var(--auth-orange-text)]">
                {strings.invoiceTag}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-lg font-bold tabular-nums text-zinc-950 dark:text-zinc-50 leading-tight">
                  ₹23,600
                </div>
                <div className="text-[12px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                  {strings.invoiceMeta}
                </div>
                <div className="text-[12px] font-semibold text-[var(--auth-orange-text)] mt-1">
                  {strings.invoiceUpiReady}
                </div>
              </div>

              {/* Minimal UPI QR SVG */}
              <div
                aria-hidden="true"
                className="size-12 rounded-xl border border-[var(--auth-preview-border)] bg-white p-1.5 shrink-0 flex items-center justify-center"
              >
                <svg viewBox="0 0 24 24" className="w-full h-full fill-[#0A0A0A]">
                  <rect x="2" y="2" width="7" height="7" rx="1" />
                  <rect x="15" y="2" width="7" height="7" rx="1" />
                  <rect x="2" y="15" width="7" height="7" rx="1" />
                  <rect x="11" y="11" width="3" height="3" />
                  <rect x="16" y="16" width="5" height="5" />
                  <rect x="11" y="16" width="3" height="5" />
                </svg>
              </div>
            </div>
          </div>

          {/* Card 3: Reminder Timeline & PAID Stamp */}
          <div
            className="col-span-2 rounded-2xl bg-[var(--auth-preview-bg)] border border-[var(--auth-preview-border)] px-4 py-3 shadow-[0_12px_28px_-12px_rgba(10,10,10,0.12)] backdrop-blur-md flex items-center justify-between gap-3 animate-auth-float-slow"
            style={{ animationDelay: '2.4s' }}
          >
            <div className="flex items-center gap-2 flex-wrap text-[12px] text-zinc-600 dark:text-zinc-300">
              <BellRing className="size-3.5 shrink-0 text-[var(--auth-orange-text)]" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#FF5A1F]" aria-hidden="true" />
                {strings.timelineStep1}
              </span>
              <ArrowRight className="size-3 text-zinc-500" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#FF5A1F]" aria-hidden="true" />
                {strings.timelineStep2}
              </span>
              <ArrowRight className="size-3 text-zinc-500" aria-hidden="true" />
              <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                {strings.timelineStep3}
              </span>
            </div>

            <span className="shrink-0 text-[12px] font-bold tracking-wider px-2.5 py-0.5 rounded-md border-[1.5px] border-[var(--auth-orange-text)] text-[var(--auth-orange-text)] bg-[#FF5A1F]/10 -rotate-3">
              {strings.paidStamp}
            </span>
          </div>
        </div>
      </div>

      {/* Three Short Benefit Lines */}
      <ul className={`space-y-2 text-[14px] text-zinc-800 dark:text-zinc-200 ${mascotAvailable ? 'lg:pr-40 xl:pr-44' : ''}`}>
        {[strings.benefit1, strings.benefit2, strings.benefit3].map((benefit) => (
          <li key={benefit} className="flex items-start gap-2.5 font-medium">
            <span className="mt-0.5 size-5 rounded-full bg-[#FF5A1F]/15 text-[var(--auth-orange-text)] flex items-center justify-center shrink-0">
              <Check className="size-3 stroke-[2.75]" aria-hidden="true" />
            </span>
            <span>{benefit}</span>
          </li>
        ))}
      </ul>

      {/* Quiet Footer Line */}
      <p className="text-[13px] font-medium text-zinc-600 dark:text-zinc-400 animate-auth-slide-in" style={{ animationDelay: '120ms' }}>
        {strings.quietFooter}
      </p>

      {/* Optional Transparent Mascot Cutout overlapping the panel edge */}
      {mascotAvailable && (
        <div className="hidden lg:block absolute -right-14 xl:-right-20 -bottom-8 z-20">
          <AuthMascot pose={mascotPose} available={mascotAvailable} />
        </div>
      )}
    </div>
  );
}
