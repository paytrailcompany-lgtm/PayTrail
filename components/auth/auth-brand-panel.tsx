'use client';

import * as React from 'react';
import Image from 'next/image';
import { Check, ShieldCheck, Sparkles } from 'lucide-react';

interface AuthBrandPanelProps {
  headline?: string;
  subhead?: string;
}

export function AuthBrandPanel({
  headline = 'Stop chasing brands for payments.',
  subhead = 'Create GST-ready tax invoices in seconds, automate professional WhatsApp & email follow-ups, and track milestones effortlessly.',
}: AuthBrandPanelProps) {
  return (
    <aside
      aria-label="Brand Overview"
      className="hidden lg:flex lg:w-1/2 bg-[#0A0A0A] text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden border-r border-zinc-800 select-none"
    >
      {/* Ambient warm orange blur */}
      <div
        className="absolute -top-32 -left-32 w-96 h-96 bg-[#FF5A1F]/15 rounded-full blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#FF5A1F]/10 rounded-full blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Brand Header & Headline */}
      <div className="relative z-10 space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-zinc-300">
          <span className="w-2 h-2 rounded-full bg-[#FF5A1F] animate-pulse" aria-hidden="true" />
          <span>Designed for Indian Creators &amp; Agencies</span>
        </div>

        <h1 className="font-display text-4xl xl:text-5xl font-bold tracking-tight text-white leading-[1.15]">
          {headline}
        </h1>
        <p className="text-base text-zinc-400 max-w-md leading-relaxed">
          {subhead}
        </p>

        {/* 3 Verified Benefits */}
        <ul className="space-y-3.5 pt-4 text-sm text-zinc-200">
          <li className="flex items-start gap-3">
            <span className="w-5 h-5 rounded-full bg-[#FF5A1F]/20 border border-[#FF5A1F]/40 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3.5 h-3.5 text-[#FF5A1F] stroke-[3]" />
            </span>
            <span className="font-medium">Track deals and milestones</span>
          </li>

          <li className="flex items-start gap-3">
            <span className="w-5 h-5 rounded-full bg-[#FF5A1F]/20 border border-[#FF5A1F]/40 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3.5 h-3.5 text-[#FF5A1F] stroke-[3]" />
            </span>
            <span className="font-medium">GST-ready invoices with UPI links</span>
          </li>

          <li className="flex items-start gap-3">
            <span className="w-5 h-5 rounded-full bg-[#FF5A1F]/20 border border-[#FF5A1F]/40 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3.5 h-3.5 text-[#FF5A1F] stroke-[3]" />
            </span>
            <span className="font-medium">Automatic reminders by email, and by WhatsApp when you connect your account</span>
          </li>
        </ul>
      </div>

      {/* Live Campaign Status Preview Mock */}
      <div className="relative z-10 pt-8" aria-hidden="true">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 backdrop-blur-md p-5 shadow-2xl space-y-3.5">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center p-1.5 overflow-hidden">
                <Image
                  src="/images/logo-mark.webp"
                  alt=""
                  width={32}
                  height={32}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Nykaa Q4 Creator Campaign</p>
                <p className="text-[11px] text-zinc-400">Milestone 2 of 3 • ₹1,25,000</p>
              </div>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Paid in 4 hrs
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Automated WhatsApp alert sent via your number</span>
            <span className="text-white font-mono font-medium">99.8% On-time</span>
          </div>
        </div>
      </div>

      {/* Trust & Security Footnote */}
      <div className="relative z-10 pt-6 flex items-center gap-2 text-xs text-zinc-500 border-t border-zinc-900">
        <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
        <span>Protected with bank-grade 256-bit encryption • Indian Data Governance</span>
      </div>
    </aside>
  );
}
