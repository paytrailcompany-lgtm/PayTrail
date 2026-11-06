'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Calculator,
  ArrowRight,
  ShieldCheck,
  HelpCircle,
  TrendingUp,
  FileCheck2,
  Info,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  FileText,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  COMMON_TDS_RATES,
  calculateCreatorTds,
  type TdsSectionOption,
} from '@/lib/tools/tax-rates';
import { formatINR, cn } from '@/lib/utils';

export function TdsCalculatorClient() {
  const [dealAmountINR, setDealAmountINR] = useState<number>(75000);
  const [selectedSectionId, setSelectedSectionId] = useState<string>('194J_10');
  const [customRate, setCustomRate] = useState<number>(10);
  const [isGstRegistered, setIsGstRegistered] = useState<boolean>(true);
  const [gstRatePercent, setGstRatePercent] = useState<number>(18);

  // Active TDS section option
  const selectedOption = useMemo<TdsSectionOption | undefined>(() => {
    return COMMON_TDS_RATES.find((r) => r.id === selectedSectionId);
  }, [selectedSectionId]);

  const effectiveTdsRate = useMemo(() => {
    if (selectedSectionId === 'custom') return customRate;
    return selectedOption?.ratePercent ?? 10;
  }, [selectedSectionId, selectedOption, customRate]);

  // Calculation computation
  const result = useMemo(() => {
    return calculateCreatorTds({
      dealAmountINR,
      tdsRatePercent: effectiveTdsRate,
      gstRatePercent: isGstRegistered ? gstRatePercent : 0,
      isGstRegistered,
    });
  }, [dealAmountINR, effectiveTdsRate, isGstRegistered, gstRatePercent]);

  // Quick preset chips
  const presets = [25000, 50000, 100000, 250000, 500000];

  return (
    <div className="w-full space-y-8">
      {/* Interactive Calculator Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Inputs Card */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-6">
            {/* Input 1: Deal Amount */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-bold text-foreground">
                  Brand Deal Amount (Excluding Taxes)
                </label>
                <span className="text-xs font-mono text-muted-foreground">in INR (₹)</span>
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold font-mono text-lg">
                  ₹
                </span>
                <Input
                  type="number"
                  min="0"
                  step="1000"
                  value={dealAmountINR || ''}
                  onChange={(e) => setDealAmountINR(Math.max(0, Number(e.target.value)))}
                  className="pl-8 text-xl font-mono font-bold h-12"
                  placeholder="50000"
                />
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <span className="text-xs text-muted-foreground font-medium">Quick amounts:</span>
                {presets.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setDealAmountINR(amt)}
                    className={cn(
                      'px-2.5 py-1 text-xs font-mono font-semibold rounded-md border transition-all',
                      dealAmountINR === amt
                        ? 'bg-foreground text-background border-foreground shadow-xs'
                        : 'bg-muted/50 border-foreground/15 text-foreground hover:bg-muted'
                    )}
                  >
                    {amt >= 100000 ? `₹${amt / 100000}L` : `₹${amt / 1000}k`}
                  </button>
                ))}
              </div>
            </div>

            {/* Input 2: TDS Section Selector */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-bold text-foreground">
                  Applicable TDS Section
                </label>
                <span className="text-xs text-muted-foreground">Income Tax Act</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {COMMON_TDS_RATES.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedSectionId(opt.id)}
                    className={cn(
                      'p-3 text-left rounded-xl border-2 transition-all flex flex-col justify-between',
                      selectedSectionId === opt.id
                        ? 'border-brand bg-brand-tint/20 dark:bg-brand/10 shadow-xs'
                        : 'border-foreground/15 bg-card hover:border-foreground/30'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-foreground font-mono">
                        {opt.section}
                      </span>
                      <span
                        className={cn(
                          'text-xs font-black font-mono px-1.5 py-0.5 rounded',
                          selectedSectionId === opt.id
                            ? 'bg-brand text-brand-foreground'
                            : 'bg-muted text-foreground'
                        )}
                      >
                        {opt.ratePercent}%
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-foreground/80 mt-1 line-clamp-1">
                      {opt.name}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1 line-clamp-2 leading-tight">
                      {opt.description}
                    </p>
                  </button>
                ))}

                {/* Custom TDS Rate */}
                <button
                  type="button"
                  onClick={() => setSelectedSectionId('custom')}
                  className={cn(
                    'p-3 text-left rounded-xl border-2 transition-all flex flex-col justify-between',
                    selectedSectionId === 'custom'
                      ? 'border-brand bg-brand-tint/20 dark:bg-brand/10 shadow-xs'
                      : 'border-foreground/15 bg-card hover:border-foreground/30'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-foreground font-mono">Custom Rate</span>
                    <span className="text-xs font-black font-mono px-1.5 py-0.5 rounded bg-muted text-foreground">
                      {customRate}%
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-foreground/80 mt-1">
                    Other Special Rate
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Enter any treaty or special certificate deduction rate.
                  </p>
                </button>
              </div>

              {selectedSectionId === 'custom' && (
                <div className="mt-3 p-3 rounded-lg border border-brand/40 bg-brand/5 flex items-center gap-3">
                  <label className="text-xs font-semibold text-foreground">Custom TDS Rate:</label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={customRate}
                      onChange={(e) => setCustomRate(Math.max(0, Number(e.target.value)))}
                      className="w-20 font-mono text-sm h-8"
                    />
                    <span className="text-xs font-bold font-mono">%</span>
                  </div>
                </div>
              )}
            </div>

            {/* Input 3: GST Configuration */}
            <div className="pt-2 border-t border-foreground/10 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-bold text-foreground">GST Registration</span>
                  <p className="text-xs text-muted-foreground">
                    Do you charge GST on this invoice?
                  </p>
                </div>
                <div className="flex items-center rounded-lg border border-foreground/20 p-0.5 bg-muted">
                  <button
                    type="button"
                    onClick={() => setIsGstRegistered(false)}
                    className={cn(
                      'px-3 py-1 text-xs font-semibold rounded-md transition-colors',
                      !isGstRegistered
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    No (Exempt)
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsGstRegistered(true)}
                    className={cn(
                      'px-3 py-1 text-xs font-semibold rounded-md transition-colors',
                      isGstRegistered
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Yes (Registered)
                  </button>
                </div>
              </div>

              {isGstRegistered && (
                <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-muted/40 border border-foreground/10">
                  <span className="text-xs font-semibold text-foreground">GST Rate:</span>
                  <select
                    value={gstRatePercent}
                    onChange={(e) => setGstRatePercent(Number(e.target.value))}
                    className="h-8 px-2.5 rounded-md border border-input bg-card text-foreground text-xs font-mono font-bold"
                  >
                    <option value={18}>18% (Standard Creator Services)</option>
                    <option value={12}>12% (Specified Services)</option>
                    <option value={5}>5% (Special Concession)</option>
                    <option value={28}>28% (Luxury / Gaming)</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Output Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-2xl border-2 border-foreground/20 bg-card shadow-hard space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="size-5 text-brand" />
                <h3 className="font-display font-bold text-foreground text-lg">
                  Payout Breakdown
                </h3>
              </div>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                INR Calculation
              </span>
            </div>

            {/* Primary Hero Result: Net Bank Take-Home */}
            <div className="p-5 rounded-xl border-2 border-emerald-500/30 bg-emerald-500/10 space-y-1">
              <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                Expected in Your Bank
              </span>
              <div className="text-3xl sm:text-4xl font-mono font-black text-emerald-700 dark:text-emerald-400">
                {formatINR(result.expectedBankAmountINR)}
              </div>
              <p className="text-[11px] text-emerald-900/80 dark:text-emerald-300/80">
                Amount the brand finance desk should transfer after withholding TDS.
              </p>
            </div>

            {/* Detailed Waterfall */}
            <div className="space-y-3 pt-2 text-sm font-mono">
              <div className="flex items-center justify-between pb-2 border-b border-foreground/10">
                <span className="text-xs font-sans text-muted-foreground">Deal Gross Amount:</span>
                <span className="font-semibold text-foreground">{formatINR(result.dealAmountINR)}</span>
              </div>

              {isGstRegistered && (
                <div className="flex items-center justify-between pb-2 border-b border-foreground/10">
                  <span className="text-xs font-sans text-muted-foreground">
                    + GST ({result.gstRatePercent}%):
                  </span>
                  <span className="font-semibold text-foreground">
                    +{formatINR(result.gstAmountINR)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pb-2 border-b border-foreground/10 bg-muted/40 p-2 rounded-lg">
                <span className="text-xs font-sans font-bold text-foreground">
                  Invoice Gross Value:
                </span>
                <span className="font-bold text-foreground">
                  {formatINR(result.invoiceTotalINR)}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-foreground/10 text-destructive dark:text-rose-400">
                <span className="text-xs font-sans">
                  - TDS Withheld ({result.tdsRatePercent}%):
                </span>
                <span className="font-bold">
                  -{formatINR(result.tdsAmountINR)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-sans font-bold text-foreground">
                  Net Bank Inflow:
                </span>
                <span className="text-base font-black text-foreground">
                  {formatINR(result.expectedBankAmountINR)}
                </span>
              </div>
            </div>

            {/* Threshold Notice */}
            <div className="p-3.5 rounded-xl border border-foreground/15 bg-muted/50 space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-foreground">
                <Info className="size-4 text-brand" />
                <span>Annual Exemption Threshold</span>
              </div>
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                {result.isAboveThreshold ? (
                  <>
                    This single deal of <strong>{formatINR(result.dealAmountINR)}</strong> meets or exceeds the{' '}
                    <strong>₹{result.thresholdINR.toLocaleString('en-IN')}</strong> annual threshold per client. The brand is legally required to deduct TDS.
                  </>
                ) : (
                  <>
                    If total contracts from this brand remain below <strong>₹{result.thresholdINR.toLocaleString('en-IN')}</strong> in the financial year, TDS deduction is not mandatory under the Act.
                  </>
                )}
              </p>
            </div>

            {/* Deep link button to Invoice Generator */}
            <Link
              href={`/tools/invoice-generator?dealAmount=${result.dealAmountINR}&gstRate=${result.gstRatePercent}&tdsRate=${result.tdsRatePercent}`}
              className={cn(
                buttonVariants({ variant: 'brand', size: 'default' }),
                'w-full font-bold gap-2 shadow-hard-orange'
              )}
            >
              <FileText className="size-4" />
              Generate Invoice with these Rates
              <ArrowRight className="size-4" />
            </Link>
          </div>

          {/* CBDT Circular 23/2017 & CA Disclaimer Callout */}
          <div className="p-4 rounded-xl border border-foreground/15 bg-card shadow-soft space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
              <span>CBDT Circular 23/2017 Compliance</span>
            </div>
            <p className="text-muted-foreground text-[11px] leading-relaxed">
              {result.cbdtRuleNote}
            </p>
            <p className="text-[10px] text-muted-foreground/80 italic pt-1 border-t border-foreground/10">
              Disclaimer: {result.caDisclaimer}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
