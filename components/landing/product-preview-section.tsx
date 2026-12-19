'use client';

import Image from 'next/image';
import {
  Lock,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  QrCode,
  Mail,
  MessageSquare,
  FileText,
  ShieldCheck,
  CheckCheck,
} from 'lucide-react';
import { formatINR } from '@/lib/utils';
import { DEMO_SAMPLE_DEALS, computeDemoDashboardSummary } from '@/lib/demo-sample-data';

export function ProductPreviewSection() {
  const summary = computeDemoDashboardSummary(DEMO_SAMPLE_DEALS);
  return (
    <section id="preview" className="py-12 md:py-16 border-b-2 border-foreground/15 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            Live Application Preview
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            A Calm, Powerful Command Center
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed">
            All your brand sponsorships, milestone payments, GST invoices, and automated WhatsApp/email reminders in one unified view.
          </p>
        </div>

        {/* High-Fidelity Browser Mockup Frame */}
        <div className="max-w-6xl mx-auto rounded-2xl border-2 border-foreground bg-card shadow-hard-lg overflow-hidden">
          {/* Browser Chrome Toolbar */}
          <div className="border-b-2 border-foreground bg-secondary/80 px-4 py-3 flex items-center justify-between gap-4">
            {/* Window Controls */}
            <div className="flex items-center gap-2">
              <span className="size-3.5 rounded-full bg-red-400 border border-foreground/30 inline-block" />
              <span className="size-3.5 rounded-full bg-amber-400 border border-foreground/30 inline-block" />
              <span className="size-3.5 rounded-full bg-emerald-400 border border-foreground/30 inline-block" />
            </div>

            {/* Address Bar with Highlighted Logo */}
            <div className="flex-1 max-w-lg mx-auto bg-card rounded-lg border border-border px-3.5 py-1.5 flex items-center justify-center gap-2 shadow-xs">
              <Lock className="size-3.5 text-emerald-600 shrink-0" />
              <div className="size-4 shrink-0 rounded bg-white flex items-center justify-center overflow-hidden">
                <Image
                  src="/images/logo-mark.webp"
                  alt="PayTrail Favicon"
                  width={16}
                  height={16}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-mono text-xs text-foreground/80 truncate max-w-[130px] sm:max-w-none">
                https://www.paytrail.online/dashboard
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Auto-Sync Active</span>
            </div>
          </div>

          {/* Browser Interior Canvas */}
          <div className="p-4 sm:p-8 bg-secondary/30 dark:bg-card/40 space-y-6">
            {/* App Topbar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-white border-2 border-foreground shadow-xs flex items-center justify-center p-0.5 overflow-hidden">
                  <Image
                    src="/images/logo-mark.webp"
                    alt="PayTrail"
                    width={32}
                    height={32}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg text-foreground flex items-center gap-2">
                    Aarav Sharma
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-brand text-brand-foreground font-bold">
                      PRO CREATOR
                    </span>
                  </h3>
                  <p className="text-xs text-muted-foreground font-mono">
                    GSTIN: 27AAAAA0000A1Z5 &bull; Fictional Profile Demo
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-muted-foreground bg-card border border-border px-2.5 py-1 rounded-md">
                  Sample Deals: <strong className="text-foreground">{summary.totalDeals}</strong>
                </span>
                <span className="text-xs font-mono text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 px-2.5 py-1 rounded-md font-bold flex items-center gap-1">
                  <ShieldCheck className="size-3.5" />
                  WABA Connected
                </span>
              </div>
            </div>

            {/* Dashboard 4-Metric Grid (Derived directly from DEMO_SAMPLE_DEALS) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard">
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Total Outstanding
                </div>
                <div className="font-display text-2xl font-black text-foreground mt-1">
                  {formatINR(summary.outstandingPaise)}
                </div>
                <div className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1 font-mono">
                  <span>{summary.pendingCount + summary.overdueCount} unpaid deals shown</span>
                </div>
              </div>

              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard">
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Collected This Month
                </div>
                <div className="font-display text-2xl font-black text-emerald-600 mt-1">
                  {formatINR(summary.collectedPaise)}
                </div>
                <div className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-1 flex items-center gap-1 font-mono font-bold">
                  <TrendingUp className="size-3" />
                  <span>Settled directly via UPI/NEFT</span>
                </div>
              </div>

              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard">
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Overdue Receivables
                </div>
                <div className="font-display text-2xl font-black text-destructive mt-1">
                  {formatINR(summary.overduePaise)}
                </div>
                <div className="text-[10px] text-destructive mt-1 flex items-center gap-1 font-mono font-bold">
                  <AlertTriangle className="size-3" />
                  <span>{summary.overdueCount} overdue deal shown</span>
                </div>
              </div>

              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard">
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  WhatsApp Auto-Chaser
                </div>
                <div className="font-display text-2xl font-black text-brand-dark mt-1">
                  Active
                </div>
                <div className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1 font-mono">
                  <span>Next run: 10:00 AM IST</span>
                </div>
              </div>
            </div>

            {/* Active Brand Deals Ledger */}
            <div className="rounded-xl border-2 border-foreground bg-card shadow-hard overflow-hidden">
              <div className="px-5 py-3.5 border-b border-border bg-card flex items-center justify-between">
                <span className="font-display font-bold text-sm text-foreground">
                  Active Brand Deal Ledger
                </span>
                <span className="text-xs font-mono text-muted-foreground">
                  Simulated Deal Records
                </span>
              </div>

              <div className="divide-y divide-border text-xs">
                {/* Deal Row 1: Paid */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/40 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground">Aura Audio</span>
                      <span className="font-mono text-[10px] text-muted-foreground">#AURA-2026</span>
                    </div>
                    <div className="text-muted-foreground text-[11px]">
                      Studio Headphone Review &bull; Deliverables: 1x YouTube Video + 2x Shorts
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-0 border-border/40">
                    <div className="text-left sm:text-right">
                      <div className="font-display font-bold text-sm text-foreground">₹1,50,000</div>
                      <div className="font-mono text-[10px] text-emerald-600 font-bold">Settled via UPI</div>
                    </div>
                    <div className="stamp-badge stamp-paid text-[10px] py-0.5 px-2.5">
                      PAID
                    </div>
                  </div>
                </div>

                {/* Deal Row 2: Pending Milestone */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/40 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground">Nova Skincare</span>
                      <span className="font-mono text-[10px] text-muted-foreground">#NOVA-882</span>
                    </div>
                    <div className="text-muted-foreground text-[11px]">
                      Hydrating Serum Launch &bull; Milestone 2 (50% Balance due in 2 days)
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-0 border-border/40">
                    <div className="text-left sm:text-right">
                      <div className="font-display font-bold text-sm text-foreground">₹1,00,000</div>
                      <div className="font-mono text-[10px] text-amber-700 dark:text-amber-400">Due: Nov 5, 2026</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                      PENDING
                    </span>
                  </div>
                </div>

                {/* Deal Row 3: Overdue Auto-Chasing */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/40 transition-colors bg-red-50/40 dark:bg-red-950/20">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground">Zenith Living</span>
                      <span className="font-mono text-[10px] text-muted-foreground">#ZEN-441</span>
                    </div>
                    <div className="text-muted-foreground text-[11px] flex flex-wrap items-center gap-2">
                      <span>Home Workspace UGC &bull; 4 days overdue</span>
                      <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                        <MessageSquare className="size-2.5" />
                        WhatsApp Read
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-0 border-border/40">
                    <div className="text-left sm:text-right">
                      <div className="font-display font-bold text-sm text-destructive">₹75,000</div>
                      <div className="font-mono text-[10px] text-muted-foreground">Auto-chaser active</div>
                    </div>
                    <div className="stamp-badge stamp-overdue text-[10px] py-0.5 px-2.5">
                      OVERDUE
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Deal Timeline & Invoice Preview Split */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Timeline Card */}
              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <div className="font-display font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <Clock className="size-3.5 text-brand" />
                    Deal Activity &amp; Reminder Log
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">Nova Skincare (#NOVA-882)</span>
                </div>
                <div className="space-y-2.5 text-xs font-mono">
                  <div className="flex items-start gap-2.5">
                    <CheckCheck className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="text-foreground font-semibold">WhatsApp Reminder Sent (-3d)</div>
                      <div className="text-muted-foreground text-[10px]">Delivered to finance contact Neha &bull; Read at 10:18 AM</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Mail className="size-3.5 text-brand shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="text-foreground font-semibold">Tax Invoice PDF Dispatched</div>
                      <div className="text-muted-foreground text-[10px]">Emailed to accounts@novaskincare.demo</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="text-foreground font-semibold">Milestone 1 Advance Received</div>
                      <div className="text-muted-foreground text-[10px]">₹1,00,000 credited via UPI VPA</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Invoice Card */}
              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <div className="font-display font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <FileText className="size-3.5 text-brand" />
                    Generated Tax Invoice Preview
                  </div>
                  <span className="font-mono text-[10px] text-emerald-600 font-bold">PDF Ready</span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-muted-foreground">Invoice Number:</span>
                    <span className="font-bold text-foreground">INV-2026-0042</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-muted-foreground">Tax Scheme:</span>
                    <span className="text-foreground">18% GST (CGST 9% + SGST 9%)</span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-muted-foreground">TDS Deduction:</span>
                    <span className="text-brand-dark font-bold">Sec 194J 10% Auto-Calculated</span>
                  </div>
                  <div className="pt-2 border-t border-border flex items-center justify-between font-mono">
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <QrCode className="size-3.5" /> Dynamic UPI QR Attached
                    </span>
                    <span className="font-bold text-emerald-600">Scan-to-Pay</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
