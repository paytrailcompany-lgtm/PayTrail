'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import {
  Clock,
  AlertCircle,
  Copy,
  Check,
  Send,
  Mail,
  MessageSquare,
  ShieldAlert,
  ArrowRight,
  TrendingDown,
  Sparkles,
  Scale,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  calculateLateFee,
  generateFollowUpTemplates,
  type LateFeeRateType,
} from '@/lib/tools/follow-up-templates';
import { formatINR, cn } from '@/lib/utils';

function getDefaultDueDate(): string {
  return new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
}

function getDefaultTodayDate(): string {
  return new Date().toISOString().split('T')[0];
}

export function LateFeeClient() {
  const [invoiceAmountINR, setInvoiceAmountINR] = useState<number>(60000);
  const [dueDate, setDueDate] = useState<string>(getDefaultDueDate);
  const [todayDate, setTodayDate] = useState<string>(getDefaultTodayDate);
  const [rateType, setRateType] = useState<LateFeeRateType>('percent_per_month');
  const [rateValue, setRateValue] = useState<number>(1.5);

  // Creator & Brand details for prefilling follow-up copy
  const [creatorName, setCreatorName] = useState<string>('Rahul Sharma');
  const [brandName, setBrandName] = useState<string>('Nykaa Marketing Desk');
  const [invoiceNumber, setInvoiceNumber] = useState<string>('INV-2026-004');

  // Active follow-up copy tab
  const [activeTone, setActiveTone] = useState<'friendly' | 'formal' | 'finalDemand'>('friendly');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Compute late fee
  const calculation = useMemo(() => {
    return calculateLateFee({
      invoiceAmountINR,
      dueDate,
      todayDate,
      rateType,
      rateValue,
    });
  }, [invoiceAmountINR, dueDate, todayDate, rateType, rateValue]);

  // Generate follow-up templates
  const templates = useMemo(() => {
    return generateFollowUpTemplates({
      creatorName,
      brandName,
      invoiceNumber,
      calculation,
    });
  }, [creatorName, brandName, invoiceNumber, calculation]);

  const activeTemplate = templates[activeTone];

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey(null);
    }, 2000);
  };

  return (
    <div className="w-full space-y-8">
      {/* Top Grid: Calculator Form + Overdue Summary Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Inputs Card */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-6">
            <div>
              <h3 className="font-display font-bold text-foreground text-lg flex items-center gap-2">
                <Clock className="size-5 text-brand" />
                Overdue Invoice Details
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Enter your original agreed contract terms and due date.
              </p>
            </div>

            {/* Invoice Amount */}
            <div>
              <label className="block text-xs font-semibold text-foreground/80 mb-1">
                Original Invoice Amount (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold font-mono">
                  ₹
                </span>
                <Input
                  type="number"
                  min="0"
                  value={invoiceAmountINR || ''}
                  onChange={(e) => setInvoiceAmountINR(Math.max(0, Number(e.target.value)))}
                  className="pl-8 text-base font-mono font-bold"
                  placeholder="50000"
                />
              </div>
            </div>

            {/* Dates: Due Date & Today's Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Agreed Due Date *
                </label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  As of Date (Calculation Date)
                </label>
                <Input
                  type="date"
                  value={todayDate}
                  onChange={(e) => setTodayDate(e.target.value)}
                  className="text-sm font-mono"
                />
              </div>
            </div>

            {/* Rate Structure */}
            <div>
              <label className="block text-xs font-semibold text-foreground/80 mb-2">
                Late Fee Structure / Rate
              </label>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRateType('percent_per_month');
                    setRateValue(1.5);
                  }}
                  className={cn(
                    'p-2.5 text-center rounded-lg border-2 transition-all flex flex-col items-center gap-1',
                    rateType === 'percent_per_month'
                      ? 'border-brand bg-brand-tint/20 dark:bg-brand/10 font-bold'
                      : 'border-foreground/15 bg-card hover:border-foreground/30 font-medium'
                  )}
                >
                  <span className="text-xs text-foreground">Monthly %</span>
                  <span className="text-[10px] text-muted-foreground font-mono">1.5% - 2%/mo</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRateType('percent_per_year');
                    setRateValue(18);
                  }}
                  className={cn(
                    'p-2.5 text-center rounded-lg border-2 transition-all flex flex-col items-center gap-1',
                    rateType === 'percent_per_year'
                      ? 'border-brand bg-brand-tint/20 dark:bg-brand/10 font-bold'
                      : 'border-foreground/15 bg-card hover:border-foreground/30 font-medium'
                  )}
                >
                  <span className="text-xs text-foreground">Annual %</span>
                  <span className="text-[10px] text-muted-foreground font-mono">18%/yr MSME</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRateType('flat_per_day');
                    setRateValue(250);
                  }}
                  className={cn(
                    'p-2.5 text-center rounded-lg border-2 transition-all flex flex-col items-center gap-1',
                    rateType === 'flat_per_day'
                      ? 'border-brand bg-brand-tint/20 dark:bg-brand/10 font-bold'
                      : 'border-foreground/15 bg-card hover:border-foreground/30 font-medium'
                  )}
                >
                  <span className="text-xs text-foreground">Flat Daily</span>
                  <span className="text-[10px] text-muted-foreground font-mono">₹/day penalty</span>
                </button>
              </div>

              <div className="mt-3 flex items-center gap-3 p-3 rounded-lg bg-muted/40 border border-foreground/10">
                <label className="text-xs font-semibold text-foreground">
                  {rateType === 'flat_per_day' ? 'Fee per Day (₹):' : 'Interest Rate (%):'}
                </label>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    min="0"
                    step={rateType === 'flat_per_day' ? '50' : '0.1'}
                    value={rateValue}
                    onChange={(e) => setRateValue(Math.max(0, Number(e.target.value)))}
                    className="w-24 font-mono text-sm h-8"
                  />
                  <span className="text-xs font-bold font-mono">
                    {rateType === 'flat_per_day' ? '₹ / day' : '%'}
                  </span>
                </div>
              </div>
            </div>

            {/* Template Personalization Info */}
            <div className="pt-4 border-t border-foreground/10 space-y-3">
              <span className="text-xs font-bold text-foreground">
                Follow-up Copy Personalization
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                    Your Name
                  </label>
                  <Input
                    value={creatorName}
                    onChange={(e) => setCreatorName(e.target.value)}
                    placeholder="Rahul Sharma"
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                    Brand / Agency Name
                  </label>
                  <Input
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="Nykaa Marketing Desk"
                    className="text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                    Invoice #
                  </label>
                  <Input
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="INV-2026-004"
                    className="text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Output Metrics Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-2xl border-2 border-foreground/20 bg-card shadow-hard space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-foreground text-lg">
                Overdue Assessment
              </h3>
              <span
                className={cn(
                  'text-xs font-mono font-black px-2.5 py-1 rounded-full border',
                  calculation.daysLate > 0
                    ? 'bg-destructive/10 text-destructive border-destructive/30'
                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                )}
              >
                {calculation.daysLate > 0 ? `${calculation.daysLate} Days Overdue` : 'Not Overdue'}
              </span>
            </div>

            {/* Total Payable Hero */}
            <div className="p-5 rounded-xl border-2 border-destructive/30 bg-destructive/10 space-y-1">
              <span className="text-xs font-bold text-destructive uppercase tracking-wider">
                Total Amount Currently Payable
              </span>
              <div className="text-3xl sm:text-4xl font-mono font-black text-destructive">
                {formatINR(calculation.totalPayableINR)}
              </div>
              <p className="text-[11px] text-destructive/80">
                Principal amount + accumulated late fee charges.
              </p>
            </div>

            {/* Breakdown List */}
            <div className="space-y-3 pt-2 text-sm font-mono">
              <div className="flex items-center justify-between pb-2 border-b border-foreground/10">
                <span className="text-xs font-sans text-muted-foreground">Original Invoice:</span>
                <span className="font-semibold text-foreground">
                  {formatINR(calculation.invoiceAmountINR)}
                </span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-foreground/10">
                <span className="text-xs font-sans text-muted-foreground">Days Past Due:</span>
                <span className="font-semibold text-foreground">{calculation.daysLate} calendar days</span>
              </div>

              <div className="flex items-center justify-between pb-2 border-b border-foreground/10 text-destructive">
                <span className="text-xs font-sans">
                  Accrued Late Fee:
                </span>
                <span className="font-bold">
                  +{formatINR(calculation.suggestedLateFeeINR)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-sans font-bold text-foreground">Total Claim:</span>
                <span className="text-base font-black text-foreground">
                  {formatINR(calculation.totalPayableINR)}
                </span>
              </div>
            </div>

            {/* Legal Notice Disclaimer Box */}
            <div className="p-4 rounded-xl border border-foreground/15 bg-muted/40 space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-foreground">
                <Scale className="size-4 text-brand" />
                <span>Legal &amp; Contract Enforceability</span>
              </div>
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                {templates.legalDisclaimer}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Follow-up Templates Section (Email & WhatsApp Copy) */}
      <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-foreground text-xl">
              Professional Follow-up Templates
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Carefully calibrated, respectful, non-AI copy ready to paste into Gmail or WhatsApp.
            </p>
          </div>

          {/* Tone Selector Pills */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-foreground/20 p-1 bg-muted max-w-full">
            <button
              type="button"
              onClick={() => setActiveTone('friendly')}
              className={cn(
                'px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap min-h-[38px] sm:min-h-0 touch-manipulation',
                activeTone === 'friendly'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              1. Friendly Reminder
            </button>
            <button
              type="button"
              onClick={() => setActiveTone('formal')}
              className={cn(
                'px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap min-h-[38px] sm:min-h-0 touch-manipulation',
                activeTone === 'formal'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              2. Formal Notice
            </button>
            <button
              type="button"
              onClick={() => setActiveTone('finalDemand')}
              className={cn(
                'px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap min-h-[38px] sm:min-h-0 touch-manipulation',
                activeTone === 'finalDemand'
                  ? 'bg-card text-destructive shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              3. Final Demand
            </button>
          </div>
        </div>

        {/* Tone Context Note */}
        <div className="p-3.5 rounded-xl border border-brand/20 bg-brand-tint/20 dark:bg-brand/10 text-xs flex items-center gap-2">
          <Sparkles className="size-4 text-brand shrink-0" />
          <span className="text-foreground/90">
            <strong>Recommended when:</strong> {activeTemplate.recommendedWhen}
          </span>
        </div>

        {/* Template Copy Boxes: Email and WhatsApp */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Email Template Box */}
          <div className="p-5 rounded-xl border border-foreground/15 bg-muted/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Mail className="size-4 text-brand" />
                Email Copy
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  handleCopy(
                    `Subject: ${activeTemplate.emailSubject}\n\n${activeTemplate.emailBody}`,
                    'email'
                  )
                }
                className="gap-1 text-xs font-semibold"
              >
                {copiedKey === 'email' ? (
                  <>
                    <Check className="size-3 text-emerald-600" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="size-3" />
                    Copy Email
                  </>
                )}
              </Button>
            </div>

            <div>
              <span className="text-[11px] font-mono font-bold text-muted-foreground uppercase">
                Subject Line:
              </span>
              <div className="mt-1 p-2.5 rounded-md bg-card border border-foreground/10 text-xs font-semibold text-foreground">
                {activeTemplate.emailSubject}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-mono font-bold text-muted-foreground uppercase">
                Email Body:
              </span>
              <textarea
                readOnly
                value={activeTemplate.emailBody}
                rows={9}
                className="w-full mt-1 p-3 rounded-md bg-card border border-foreground/10 text-xs text-foreground/90 font-mono resize-none focus:outline-hidden"
              />
            </div>
          </div>

          {/* WhatsApp Template Box */}
          <div className="p-5 rounded-xl border border-foreground/15 bg-muted/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <MessageSquare className="size-4 text-emerald-600 dark:text-emerald-400" />
                WhatsApp Message
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => handleCopy(activeTemplate.whatsappMessage, 'whatsapp')}
                  className="gap-1 text-xs font-semibold"
                >
                  {copiedKey === 'whatsapp' ? (
                    <>
                      <Check className="size-3 text-emerald-600" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" />
                      Copy Text
                    </>
                  )}
                </Button>
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(activeTemplate.whatsappMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <Send className="size-3" />
                  Open WhatsApp
                </a>
              </div>
            </div>

            <div>
              <span className="text-[11px] font-mono font-bold text-muted-foreground uppercase">
                Chat Message Copy:
              </span>
              <textarea
                readOnly
                value={activeTemplate.whatsappMessage}
                rows={12}
                className="w-full mt-1 p-3 rounded-md bg-card border border-foreground/10 text-xs text-foreground/90 font-mono resize-none focus:outline-hidden"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
