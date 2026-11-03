import Image from 'next/image';
import {
  Lock,
  ArrowUpRight,
  Sparkles,
  Zap,
  TrendingUp,
  Receipt,
  Mail,
  AlertTriangle,
  CheckCircle2,
  Clock,
  QrCode,
} from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';

export function ProductPreviewSection() {
  return (
    <section id="preview" className="py-20 md:py-28 border-b-2 border-foreground/15 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            Live Application Preview
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            A Calm, Powerful Command Center
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed">
            All your brand sponsorships, milestone payments, GST invoices, and automated follow-up statuses at a single glance.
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
              <span className="font-mono text-xs text-foreground/80 truncate">
                https://app.paytrail.com/dashboard
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Auto-Sync Active</span>
            </div>
          </div>

          {/* Browser Interior Canvas */}
          <div className="p-4 sm:p-8 bg-[#FAF7F2] space-y-6">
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
                    Aaditya Sharma
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-brand text-brand-foreground font-bold">
                      PRO CREATOR
                    </span>
                  </h3>
                  <p className="text-xs text-muted-foreground font-mono">
                    GSTIN: 27AAAAA0000A1Z5 &bull; 180K Instagram
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-muted-foreground bg-card border border-border px-2.5 py-1 rounded-md">
                  Active Deals: <strong className="text-foreground">7</strong>
                </span>
                <span className="text-xs font-mono text-emerald-700 bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded-md font-bold">
                  Autopilot: ON
                </span>
              </div>
            </div>

            {/* Dashboard 4-Metric Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard">
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Total Outstanding
                </div>
                <div className="font-display text-2xl font-black text-foreground mt-1">
                  ₹3,25,000
                </div>
                <div className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1 font-mono">
                  <span>3 pending milestones</span>
                </div>
              </div>

              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard">
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Collected This Month
                </div>
                <div className="font-display text-2xl font-black text-emerald-600 mt-1">
                  ₹4,80,000
                </div>
                <div className="text-[10px] text-emerald-700 mt-1 flex items-center gap-1 font-mono font-bold">
                  <TrendingUp className="size-3" />
                  <span>+24% vs last month</span>
                </div>
              </div>

              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard">
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Overdue Receivables
                </div>
                <div className="font-display text-2xl font-black text-destructive mt-1">
                  ₹75,000
                </div>
                <div className="text-[10px] text-destructive mt-1 flex items-center gap-1 font-mono font-bold">
                  <AlertTriangle className="size-3" />
                  <span>1 deal (Reminder #2 sent)</span>
                </div>
              </div>

              <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard">
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Avg Days to Pay
                </div>
                <div className="font-display text-2xl font-black text-brand-dark mt-1">
                  12 Days
                </div>
                <div className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1 font-mono">
                  <span>Industry avg: 45 days</span>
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
                  Showing 3 recent sponsorships
                </span>
              </div>

              <div className="divide-y divide-border text-xs">
                {/* Deal Row 1: Paid */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/40 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground">Boat Lifestyle</span>
                      <span className="font-mono text-[10px] text-muted-foreground">#BOAT-2026</span>
                    </div>
                    <div className="text-muted-foreground text-[11px]">
                      Airdopes 141 Campaign &bull; Deliverables: 1x Dedicated YouTube + 2x Shorts
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="font-display font-bold text-sm text-foreground">₹1,50,000</div>
                      <div className="font-mono text-[10px] text-emerald-600">Settled via UPI</div>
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
                      <span className="font-bold text-sm text-foreground">Mamaearth</span>
                      <span className="font-mono text-[10px] text-muted-foreground">#MAMA-882</span>
                    </div>
                    <div className="text-muted-foreground text-[11px]">
                      Onion Hair Oil Launch &bull; Milestone 2 (50% Balance due in 2 days)
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="font-display font-bold text-sm text-foreground">₹1,00,000</div>
                      <div className="font-mono text-[10px] text-amber-700">Due: Nov 5, 2026</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300">
                      PENDING
                    </span>
                  </div>
                </div>

                {/* Deal Row 3: Overdue Auto-Chasing */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/40 transition-colors bg-red-50/40">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground">Urban Company</span>
                      <span className="font-mono text-[10px] text-muted-foreground">#UC-441</span>
                    </div>
                    <div className="text-muted-foreground text-[11px] flex items-center gap-2">
                      <span>Home Deep Clean UGC &bull; 4 days overdue</span>
                      <span className="text-[10px] font-mono font-bold text-destructive bg-destructive/10 px-1.5 py-0.5 rounded">
                        Reminder #2 Dispatched
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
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
          </div>
        </div>
      </div>
    </section>
  );
}

