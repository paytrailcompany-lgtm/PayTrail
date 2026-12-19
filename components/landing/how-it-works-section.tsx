import Image from 'next/image';
import { ArrowRight, CheckCircle2, QrCode, MailCheck, FileSpreadsheet, ShieldCheck } from 'lucide-react';

export function HowItWorksSection() {
  const steps = [
    {
      number: '01',
      title: 'Log your deal',
      description:
        'Enter the brand name, deliverables (Reel, YouTube video, UGC), agreed payment terms (Net-15 or Net-30), and finance contact in under 30 seconds.',
      tag: 'Deal Setup',
      visualType: 'deal-snippet',
    },
    {
      number: '02',
      title: 'Send a GST-ready invoice',
      description:
        'One-click tax invoice generation. PayTrail auto-calculates 18% GST (CGST+SGST or IGST) and 10% TDS (Sec 194J), appending a dynamic UPI QR code on the PDF.',
      tag: 'Tax Invoicing',
      visualType: 'tax-invoice',
    },
    {
      number: '03',
      title: 'Reminders go out automatically on WhatsApp and email',
      description:
        'PayTrail sends courteous, professional reminders on the default cadence (-3 days, due date, +3, +7, and +14 days overdue)—without you lifting a finger.',
      tag: 'Auto-Reminders',
      visualType: 'timeline',
    },
    {
      number: '04',
      title: 'Get paid and track it',
      description:
        'Brands scan the QR to pay via UPI or transfer via NEFT. Mark milestones paid, attach payment receipts, and watch your creator cashflow update in real time.',
      tag: 'Settlement',
      visualType: 'image-paid',
    },
  ];

  return (
    <section id="how-it-works" className="py-12 md:py-16 border-b-2 border-foreground/15 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            Automated 4-Step Engine
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            How PayTrail Works
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed">
            From closing a handshake deal on Instagram to seeing the money hit your bank account.
          </p>
        </div>

        {/* 4 Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {steps.map((step) => (
            <div
              key={step.number}
              className="relative rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard flex flex-col justify-between group hover:-translate-y-1 transition-transform"
            >
              <div className="space-y-4">
                {/* Step Number & Tag */}
                <div className="flex items-center justify-between">
                  <div className="size-11 rounded-xl bg-brand text-brand-foreground font-display font-black text-xl flex items-center justify-center border-2 border-foreground shadow-xs">
                    {step.number}
                  </div>
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground bg-secondary px-2.5 py-1 rounded-md border border-border">
                    {step.tag}
                  </span>
                </div>

                {/* Step Visual Block */}
                {step.visualType === 'image-paid' ? (
                  <div className="relative aspect-[16/11] w-full rounded-xl overflow-hidden border-2 border-foreground shadow-xs bg-muted">
                    <Image
                      src="/images/invoice-paid.webp"
                      alt="Invoice stack stamped PAID with celebratory golden coins and checkmarks"
                      fill
                      sizes="(max-width: 768px) 100vw, 300px"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute top-2 right-2 stamp-badge stamp-paid text-[9px] py-0.5 px-2">
                      PAID
                    </div>
                  </div>
                ) : step.visualType === 'deal-snippet' ? (
                  <div className="aspect-[16/11] w-full rounded-xl border border-border bg-secondary/40 dark:bg-card/60 p-3 flex flex-col justify-between font-mono text-[11px]">
                    <div className="space-y-1">
                      <div className="text-foreground font-bold font-sans">Nova Skincare Reel</div>
                      <div className="text-muted-foreground text-[10px]">Deliverable: 1x 60s Reel</div>
                    </div>
                    <div className="bg-card p-2 rounded border border-border space-y-1">
                      <div className="flex justify-between">
                        <span>Milestone 1:</span>
                        <span className="font-bold text-emerald-600">50% Advance (Paid)</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Milestone 2:</span>
                        <span className="font-bold text-brand-dark">50% on Live Reel</span>
                      </div>
                    </div>
                    <div className="text-[10px] text-muted-foreground flex items-center justify-between">
                      <span>Terms: Net-15</span>
                      <span className="font-bold text-foreground">₹2,00,000</span>
                    </div>
                  </div>
                ) : step.visualType === 'tax-invoice' ? (
                  <div className="aspect-[16/11] w-full rounded-xl border border-border bg-secondary/40 dark:bg-card/60 p-3 flex flex-col justify-between font-mono text-[10px]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-foreground">TAX INVOICE</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold">
                        GSTIN format checked
                      </span>
                    </div>
                    <div className="bg-card p-2 rounded border border-border space-y-1">
                      <div className="flex justify-between text-muted-foreground">
                        <span>SAC Code: 9983</span>
                        <span>₹1,50,000</span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>18% GST (CGST+SGST):</span>
                        <span>+₹27,000</span>
                      </div>
                      <div className="flex justify-between text-brand-dark font-bold">
                        <span>UPI QR Attached</span>
                        <span>Dynamic BHIM</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-bold">
                      <span>One-click PDF</span>
                      <span>Ready to Send</span>
                    </div>
                  </div>
                ) : (
                  <div className="aspect-[16/11] w-full rounded-xl border border-border bg-secondary/40 dark:bg-card/60 p-3 flex flex-col justify-between font-mono text-[10px]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-foreground">Dual-Channel Cadence</span>
                      <span className="text-brand-dark font-bold">WhatsApp + Email</span>
                    </div>
                    <div className="space-y-1.5 py-1">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <CheckCircle2 className="size-3 text-emerald-600 shrink-0" />
                        <span>-3 Days: Friendly heads-up</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <CheckCircle2 className="size-3 text-emerald-600 shrink-0" />
                        <span>Due Date: Payment statement</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-brand-dark font-bold">
                        <ArrowRight className="size-3 text-brand shrink-0" />
                        <span>+3 Days: Overdue follow-up</span>
                      </div>
                    </div>
                    <div className="text-[9px] text-muted-foreground">
                      Sent directly to brand finance desks
                    </div>
                  </div>
                )}

                <h3 className="font-display text-xl font-bold tracking-tight text-foreground">
                  {step.title}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {step.description}
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-border flex items-center gap-2 font-mono text-xs text-brand-dark font-semibold">
                <CheckCircle2 className="size-3.5 text-emerald-600" />
                <span>Zero manual chase</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

