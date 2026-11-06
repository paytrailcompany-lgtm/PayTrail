import Image from 'next/image';
import { AlertCircle, Clock, FileWarning, MessageSquareOff, ArrowRight } from 'lucide-react';

export function ProblemSection() {
  return (
    <section id="problem" className="py-20 md:py-28 border-b-2 border-foreground/15 bg-secondary/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-destructive/10 border border-destructive/20 text-destructive text-xs font-mono font-bold uppercase tracking-wider">
            <AlertCircle className="size-3.5" />
            The Creator Payment Crisis
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            Creating content is exciting.{' '}
            <span className="text-brand-dark">Chasing money is exhausting.</span>
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed">
            Every creator in India knows the routine: the reel went viral, the brand loved it, but the money is nowhere to be seen 60 days later.
          </p>
        </div>

        {/* 4 Pain Point Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Pain Point 1: Overdue Clock */}
          <div className="rounded-2xl border-2 border-foreground bg-card p-5 shadow-hard flex flex-col justify-between group hover:-translate-y-1 transition-transform">
            <div className="space-y-4">
              <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-border bg-muted">
                <Image
                  src="/images/overdue-clock.webp"
                  alt="Melting clock on a desk calendar highlighting overdue payment deadlines"
                  fill
                  sizes="(max-width: 768px) 100vw, 300px"
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
                <div className="absolute top-2.5 right-2.5 stamp-badge stamp-overdue text-[9px] py-0.5 px-2">
                  45D OVERDUE
                </div>
              </div>
              <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                30 to 90 Days Late Payouts
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Brand contracts say Net-30, but finance desks delay for 60 to 90 days. Deals quietly sit forgotten in accounts payable queues.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-border font-mono text-[11px] text-destructive font-semibold flex items-center justify-between">
              <span>Avg Industry Delay:</span>
              <span>42 Days</span>
            </div>
          </div>

          {/* Pain Point 2: Empty Wallet */}
          <div className="rounded-2xl border-2 border-foreground bg-card p-5 shadow-hard flex flex-col justify-between group hover:-translate-y-1 transition-transform">
            <div className="space-y-4">
              <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-border bg-muted">
                <Image
                  src="/images/empty-wallet.webp"
                  alt="Empty wallet indicating no pending deals or invoices logged yet"
                  fill
                  sizes="(max-width: 768px) 100vw, 300px"
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
                <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-black/80 text-white font-mono text-[10px]">
                  Pending: ₹2,80,000
                </div>
              </div>
              <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                Cashflow Droughts
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                You closed ₹3 Lakhs this month, but your bank account is empty while you pay video editors and studio rent from your personal savings.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-border font-mono text-[11px] text-brand-dark font-semibold flex items-center justify-between">
              <span>Creator Cash Gap:</span>
              <span>High Risk</span>
            </div>
          </div>

          {/* Pain Point 3: Bounced Invoices (Clean Styled Placeholder Block) */}
          <div className="rounded-2xl border-2 border-foreground bg-card p-5 shadow-hard flex flex-col justify-between group hover:-translate-y-1 transition-transform">
            <div className="space-y-4">
              <div className="aspect-[16/10] w-full rounded-xl border border-border bg-secondary/40 dark:bg-card/60 p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase font-bold text-muted-foreground">
                    Tax Math Rejection
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-destructive/15 text-destructive font-mono text-[9px] font-bold">
                    BOUNCED
                  </span>
                </div>
                <div className="space-y-1 bg-card rounded p-2 border border-border font-mono text-[10px]">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Base Amount:</span>
                    <span>₹1,00,000</span>
                  </div>
                  <div className="flex justify-between text-destructive line-through">
                    <span>IGST 18%:</span>
                    <span>₹18,000</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>CGST + SGST (9%+9%):</span>
                    <span>₹18,000</span>
                  </div>
                  <div className="flex justify-between text-brand-dark">
                    <span>TDS Sec 194J (10%):</span>
                    <span>-₹10,000</span>
                  </div>
                </div>
                <span className="text-[10px] text-destructive font-semibold">
                  &times; Brand reset 30-day payment term to Day 1
                </span>
              </div>
              <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                Invoices Bounced Over Tax Math
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Finance teams reject your PDF after 3 weeks because IGST was charged instead of CGST/SGST or TDS wasn&apos;t itemized, restarting the payment clock.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-border font-mono text-[11px] text-muted-foreground font-semibold flex items-center justify-between">
              <span>GST/TDS Compliance:</span>
              <span className="text-destructive font-bold">Failed Manually</span>
            </div>
          </div>

          {/* Pain Point 4: Awkward Follow-ups (Clean Styled Placeholder Block) */}
          <div className="rounded-2xl border-2 border-foreground bg-card p-5 shadow-hard flex flex-col justify-between group hover:-translate-y-1 transition-transform">
            <div className="space-y-4">
              <div className="aspect-[16/10] w-full rounded-xl border border-border bg-secondary/40 dark:bg-card/60 p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase font-bold text-muted-foreground">
                    Ghosted on WhatsApp
                  </span>
                  <MessageSquareOff className="size-3.5 text-muted-foreground" />
                </div>
                <div className="space-y-1.5">
                  <div className="bg-brand-tint/60 text-brand-dark text-[10px] p-2 rounded-lg rounded-br-none max-w-[85%] ml-auto border border-brand/20">
                    &ldquo;Hey! Any update on invoice #1042? Due date was last week 🙏&rdquo;
                  </div>
                  <div className="bg-card text-muted-foreground text-[10px] p-2 rounded-lg rounded-bl-none max-w-[85%] border border-border">
                    &ldquo;Hey bro, I forwarded to accounts team. Out of my hands rn.&rdquo;
                  </div>
                </div>
                <div className="text-[10px] font-mono text-muted-foreground flex items-center justify-between">
                  <span>Seen 3 days ago</span>
                  <span className="text-destructive font-bold">No Accounts Contact</span>
                </div>
              </div>
              <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                Awkward Follow-up Chats
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Chasing the marketing manager who loved your video, only to be redirected to an unmonitored accounts email address.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-border font-mono text-[11px] text-muted-foreground font-semibold flex items-center justify-between">
              <span>Relationship Friction:</span>
              <span className="text-destructive font-bold">Uncomfortable</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

