'use client';

import * as React from 'react';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { serializeJsonLd } from '@/lib/security/sanitize';

export interface FaqItem {
  question: string;
  answer: string;
}

export type ToolFaqItem = FaqItem;

interface ToolFaqAccordionProps {
  items: FaqItem[];
  title?: string;
  subtitle?: string;
  className?: string;
}

export function ToolFaqAccordion({
  items,
  title = 'Frequently Asked Questions',
  subtitle = 'Everything you need to know about creator invoicing, TDS, and payment recovery.',
  className,
}: ToolFaqAccordionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  // Schema.org FAQPage Structured Data
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };

  return (
    <section className={cn('space-y-6 pt-12 pb-8 border-t border-border', className)}>
      {/* Injected FAQ Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="text-center max-w-2xl mx-auto space-y-2">
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {subtitle}
        </p>
      </div>

      <div className="max-w-3xl mx-auto divide-y divide-border border-y border-border">
        {items.map((item, index) => {
          const isOpen = openIndex === index;
          return (
            <div key={index} className="py-4">
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : index)}
                aria-expanded={isOpen}
                className="w-full flex items-center justify-between text-left gap-4 group focus-visible:outline-hidden"
              >
                <span className="font-display text-sm sm:text-base font-semibold text-foreground group-hover:text-brand transition-colors">
                  {item.question}
                </span>
                <ChevronDown
                  className={cn(
                    'size-4 text-muted-foreground transition-transform duration-200 shrink-0',
                    isOpen && 'rotate-180 text-brand'
                  )}
                />
              </button>

              {isOpen && (
                <div className="pt-3 pr-6 text-xs sm:text-sm text-muted-foreground leading-relaxed animate-in fade-in-50 duration-200">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
