'use client';

import { useState } from 'react';
import Link from 'next/link';
import { HelpCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { serializeJsonLd } from '@/lib/security/sanitize';
import { PRICING_PLANS } from '@/lib/plans';
import { siteConfig } from '@/lib/site-config';
import { SupportEmailLink } from '@/components/shared/support-email-link';

interface FAQItem {
  question: string;
  answer: string;
  category: 'whatsapp' | 'payments' | 'invoicing' | 'plans' | 'support';
}

const FAQS: FAQItem[] = [
  {
    category: 'whatsapp',
    question: 'How do automated WhatsApp reminders work?',
    answer:
      'You connect your own eligible Meta WhatsApp Business Account (WABA) using our guided Embedded Signup. When you log a brand collaboration, PayTrail monitors milestone due dates and dispatches pre-approved Meta utility reminder templates to the brand’s designated accounts contact. Live delivery receipts (Sent, Delivered, Read) appear directly on your deal timeline.',
  },
  {
    category: 'whatsapp',
    question: 'Whose phone number is used to send the WhatsApp reminders?',
    answer:
      'Your own verified business phone number. Messages originate from your verified WhatsApp Business profile, so brand finance managers recognize your business identity. PayTrail does not send reminders from a shared, anonymous, or generic platform number.',
  },
  {
    category: 'whatsapp',
    question: 'Can brand contacts opt out of WhatsApp reminders?',
    answer:
      'Yes, absolutely. Every automated WhatsApp reminder respects recipient privacy. If a brand contact replies "STOP", PayTrail immediately halts future automated WhatsApp reminders for that milestone and logs the opt-out status on your deal timeline. You can also pause follow-ups or switch the channel to email at any moment.',
  },
  {
    category: 'whatsapp',
    question: 'Why are pre-approved WhatsApp templates required?',
    answer:
      'The official WhatsApp Business Platform requires verified businesses to use Meta-approved utility message templates for outbound notifications outside of an active customer support window. This prevents spam, protects your phone number’s sender quality rating, and guarantees polite, professional wording for corporate finance desks.',
  },
  {
    category: 'payments',
    question: 'Does PayTrail hold or escrow my brand deal payments?',
    answer:
      'No, never. PayTrail is not an escrow service, payment gateway, or wallet. All payments from brands flow directly into your own bank account via NEFT/RTGS/IMPS or your personal/business UPI VPA. PayTrail never touches your money and takes 0% cut of your earnings.',
  },
  {
    category: 'invoicing',
    question: 'How does the GST and TDS calculation work on invoices?',
    answer:
      'PayTrail auto-detects intra-state vs inter-state transactions based on your GSTIN state code and the brand’s state code. For same-state clients, it splits 18% GST into 9% CGST and 9% SGST. For other states, it applies 18% IGST. It also itemizes Section 194J 10% TDS deductions on professional fees, ensuring your invoice math matches corporate accounts standards.',
  },
  {
    category: 'invoicing',
    question: 'Can I use PayTrail if I do not have a registered GST number?',
    answer:
      'Yes. If your annual turnover is below the mandatory GST threshold in India (typically ₹20 Lakhs for service providers), you can create standard non-GST commercial invoices with your PAN and attach your UPI QR code and bank details for payment.',
  },
  {
    category: 'plans',
    question: 'What happens if I exceed my monthly WhatsApp reminder quota?',
    answer: `If you reach your plan’s monthly WhatsApp limit (${PRICING_PLANS.basic.limits.whatsappBusinessReminders.monthlyLimit} on Basic, ${PRICING_PLANS.pro.limits.whatsappBusinessReminders.monthlyLimit} on Pro), PayTrail automatically falls back to dispatching scheduled follow-ups via automated email so your payment timeline is never interrupted. You can also upgrade your plan or adjust reminder rules at any time.`,
  },
  {
    category: 'plans',
    question: 'Can I cancel or switch my subscription at any time?',
    answer:
      'Yes. There are no lock-in contracts or cancellation penalties. You can upgrade, downgrade, or cancel your subscription at any time directly from your billing settings. If you cancel, your plan remains active until the end of the paid billing period.',
  },
  {
    category: 'support',
    question: 'How do I contact PayTrail customer support?',
    answer: `You can reach our team directly via email at ${siteConfig.supportEmail || 'support@notifications.paytrail.online'}, message us on WhatsApp, or submit a request through our Contact page (/contact). Our support desk operates ${siteConfig.supportHours}, and ${siteConfig.responseTimeNote.toLowerCase()}.`,
  },
];

export function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  const jsonLdData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };

  return (
    <section id="faq" className="landing-section border-b border-foreground/15 bg-background relative overflow-x-clip">
      {/* Schema.org JSON-LD Structured Data for SEO */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLdData) }}
      />

      <div className="landing-container">
        <div className="max-w-4xl mx-auto space-y-8">
        {/* Section Heading */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <HelpCircle className="size-3.5" />
            Frequently Asked Questions
          </div>
          <h2 className="font-display landing-heading font-black tracking-tight text-foreground">
            Clear, Honest Answers
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed max-w-xl mx-auto">
            Everything you need to know about our WhatsApp Business reminders, direct payments, and invoicing.
          </p>
        </div>

        {/* Accordion List */}
        <div className="space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={faq.question}
                className={cn(
                  'rounded-xl border-2 transition-all duration-200 overflow-hidden bg-card',
                  isOpen
                    ? 'border-brand shadow-hard-orange'
                    : 'border-foreground shadow-hard hover:-translate-y-0.5'
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleFAQ(index)}
                  className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-display font-bold text-base sm:text-lg text-foreground hover:text-brand-dark transition-colors min-h-[52px] touch-manipulation"
                  aria-expanded={isOpen}
                >
                  <span>{faq.question}</span>
                  <div
                    className={cn(
                      'size-7 rounded-lg border-2 border-foreground flex items-center justify-center shrink-0 transition-transform duration-200',
                      isOpen
                        ? 'bg-brand text-brand-foreground rotate-180'
                        : 'bg-secondary text-foreground'
                    )}
                  >
                    <ChevronDown className="size-4" />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-sm text-muted-foreground leading-relaxed border-t border-border/60">
                    <p>{faq.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Help Note */}
        <div className="rounded-xl border border-border bg-secondary/40 p-4 text-center text-xs text-muted-foreground flex flex-wrap items-center justify-center gap-1.5">
          <span>Have a specific integration question? Write to us at</span>
          <SupportEmailLink variant="minimal" showIcon={false} />
          {siteConfig.hasWhatsApp && siteConfig.defaultWhatsAppUrl && (
            <>
              <span>or message us on</span>
              <a
                href={siteConfig.defaultWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                WhatsApp
              </a>
            </>
          )}
          <span>&bull;</span>
          <Link href="/contact" className="text-brand font-bold hover:underline">
            Visit Contact Center &rarr;
          </Link>
        </div>
        </div>
      </div>
    </section>
  );
}
