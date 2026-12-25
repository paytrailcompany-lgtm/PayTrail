import Image from 'next/image';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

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
    <section
      id="how-it-works"
      className="landing-section border-b border-foreground/15 bg-background relative overflow-x-clip"
    >
      <div className="landing-container space-y-12 lg:space-y-14">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            Automated 4-Step Engine
          </div>
          <h2 className="font-display landing-heading font-black tracking-tight text-foreground">
            How PayTrail Works
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[60ch] mx-auto">
            From closing a handshake deal on Instagram to seeing the money hit your bank account.
          </p>
        </div>

        {/* 4 Steps: swipeable carousel on mobile, 2 cols tablet/small laptop, 4 spacious cols on wide screens */}
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 -mx-4 px-4 pb-2 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 xl:grid-cols-4 md:gap-6 xl:gap-7">
          {steps.map((step) => (
            <div
              key={step.number}
              className="relative w-[84vw] max-w-[330px] shrink-0 snap-start md:w-auto md:max-w-none md:shrink rounded-2xl border border-foreground/20 dark:border-foreground/25 bg-card p-6 lg:p-7 shadow-hard flex flex-col justify-between group hover:-translate-y-1 hover:border-brand/60 transition-all min-w-0"
            >
              <div className="space-y-5">
                {/* Step Number & Tag */}
                <div className="flex items-center justify-between gap-2">
                  <div className="size-12 rounded-xl bg-brand text-brand-foreground font-display font-black text-xl flex items-center justify-center border-2 border-foreground shadow-xs shrink-0">
                    {step.number}
                  </div>
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground bg-secondary px-3 py-1.5 rounded-md border border-border whitespace-nowrap">
                    {step.tag}
                  </span>
                </div>

                {/* Step Visual Block */}
                {step.visualType === 'image-paid' ? (
                  <div className="relative min-h-[184px] aspect-[16/10] w-full rounded-xl overflow-hidden border border-border shadow-xs bg-muted">
                    <Image
                      src="/images/invoice-paid.webp"
                      alt="Invoice stack stamped PAID with celebratory golden coins and checkmarks"
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 380px"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute top-2.5 right-2.5 stamp-badge stamp-paid text-xs py-0.5 px-2.5">
                      PAID
                    </div>
                  </div>
                ) : step.visualType === 'deal-snippet' ? (
                  <div className="min-h-[184px] w-full rounded-xl border border-border bg-secondary/40 dark:bg-background/60 p-4 flex flex-col justify-between gap-3 font-mono text-xs">
                    <div className="space-y-1">
                      <div className="text-foreground font-bold font-sans text-sm">
                        Nova Skincare Reel
                      </div>
                      <div className="text-muted-foreground">Deliverable: 1x 60s Reel</div>
                    </div>
                    <div className="bg-card p-3 rounded-lg border border-border space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground whitespace-nowrap">Milestone 1</span>
                        <span className="font-bold text-emerald-500 text-right">50% Paid</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground whitespace-nowrap">Milestone 2</span>
                        <span className="font-bold text-brand text-right">50% Live</span>
                      </div>
                    </div>
                    <div className="text-muted-foreground flex items-center justify-between">
                      <span>Terms: Net-15</span>
                      <span className="font-bold text-foreground">₹2,00,000</span>
                    </div>
                  </div>
                ) : step.visualType === 'tax-invoice' ? (
                  <div className="min-h-[184px] w-full rounded-xl border border-border bg-secondary/40 dark:bg-background/60 p-4 flex flex-col justify-between gap-3 font-mono text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold uppercase text-foreground whitespace-nowrap">
                        TAX INVOICE
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold whitespace-nowrap">
                        GSTIN OK
                      </span>
                    </div>
                    <div className="bg-card p-3 rounded-lg border border-border space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-muted-foreground">
                        <span>SAC 9983</span>
                        <span className="tabular-nums">₹1,50,000</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-muted-foreground">
                        <span>GST 18%</span>
                        <span className="tabular-nums">+₹27,000</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-brand font-bold">
                        <span>UPI QR</span>
                        <span>Dynamic BHIM</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                      <span>One-click PDF</span>
                      <span>Ready</span>
                    </div>
                  </div>
                ) : (
                  <div className="min-h-[184px] w-full rounded-xl border border-border bg-secondary/40 dark:bg-background/60 p-4 flex flex-col justify-between gap-3 font-mono text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold uppercase text-foreground">Cadence</span>
                      <span className="text-brand font-bold whitespace-nowrap">
                        WhatsApp + Email
                      </span>
                    </div>
                    <div className="space-y-2 py-1">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                        <span>-3 Days: Friendly heads-up</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                        <span>Due Date: Payment statement</span>
                      </div>
                      <div className="flex items-center gap-2 text-brand font-bold">
                        <ArrowRight className="size-3.5 text-brand shrink-0" />
                        <span>+3 Days: Overdue follow-up</span>
                      </div>
                    </div>
                    <div className="text-muted-foreground">
                      Sent directly to brand finance desks
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <h3 className="font-display text-xl lg:text-[22px] font-bold tracking-tight text-foreground leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-base text-muted-foreground leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>

              <div className="pt-5 mt-6 border-t border-border flex items-center gap-2 font-mono text-xs text-brand font-semibold">
                <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
                <span>Zero manual chase</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
