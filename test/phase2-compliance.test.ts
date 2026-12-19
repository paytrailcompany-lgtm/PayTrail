import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { COMMON_TDS_RATES, calculateCreatorTds } from '@/lib/tools/tax-rates';
import { HELP_ARTICLES } from '@/lib/help-articles';
import { RECOMMENDED_TEMPLATES } from '@/lib/whatsapp/templates';
import { selectBestWhatsAppContact, type EngineContact } from '@/lib/reminder-engine';
import { TestimonialsSection, VERIFIED_TESTIMONIALS } from '@/components/landing/testimonials-section';

describe('Phase 2: Trust & Compliance Verification', () => {
  it('includes Section 194R (10%) and No TDS (0%) options with valid calculations', () => {
    const r194r = COMMON_TDS_RATES.find((r) => r.id === '194R_10');
    const none = COMMON_TDS_RATES.find((r) => r.id === 'none_0');
    expect(r194r).toBeDefined();
    expect(r194r?.ratePercent).toBe(10);
    expect(none).toBeDefined();
    expect(none?.ratePercent).toBe(0);

    const calc = calculateCreatorTds({ dealAmountINR: 50000, tdsRatePercent: 10, gstRatePercent: 18 });
    expect(calc.tdsAmountINR).toBe(5000);
    expect(calc.gstAmountINR).toBe(9000);
    expect(calc.expectedBankPayoutINR).toBe(54000);
  });

  it('includes clear STOP opt-out instructions in every recommended WhatsApp template', () => {
    for (const [key, tpl] of Object.entries(RECOMMENDED_TEMPLATES)) {
      expect(tpl.bodyText.toLowerCase(), `Template ${key} missing STOP opt-out`).toContain('reply stop');
    }
  });

  it('blocks WhatsApp contact selection when requireConsent=true and contact lacks attestation', () => {
    const contacts: EngineContact[] = [
      {
        id: 'no-consent',
        brand_id: 'b1',
        name: 'No Consent Finance',
        role: 'finance',
        email: 'fin@brand.com',
        phone: '+919876543210',
        whatsapp_consent_at: null,
      },
      {
        id: 'with-consent',
        brand_id: 'b1',
        name: 'Consented Manager',
        role: 'manager',
        email: 'mgr@brand.com',
        phone: '+919123456789',
        whatsapp_consent_at: '2026-12-20T00:00:00Z',
      },
    ];

    expect(selectBestWhatsAppContact(contacts, { requireConsent: true })?.id).toBe('with-consent');
    expect(selectBestWhatsAppContact([contacts[0]], { requireConsent: true })).toBeNull();
  });

  it('ships 12 Help Center starter articles covering key creator workflows', () => {
    expect(HELP_ARTICLES.length).toBe(12);
    const ids = HELP_ARTICLES.map((a) => a.id);
    expect(ids).toContain('connect-whatsapp');
    expect(ids).toContain('gst-vs-bill-of-supply');
    expect(ids).toContain('opt-outs-and-stop');
    expect(ids).toContain('meta-quality-rating');
    expect(ids).toContain('data-privacy-dpdp');
  });

  it('keeps TestimonialsSection hidden (returns empty markup) until real testimonials exist', () => {
    expect(VERIFIED_TESTIMONIALS).toEqual([]);
    expect(renderToStaticMarkup(React.createElement(TestimonialsSection))).toBe('');

    const html = renderToStaticMarkup(
      React.createElement(TestimonialsSection, {
        items: [
          {
            id: 't1',
            creatorName: 'Test Creator',
            handle: '@test',
            niche: 'Tech',
            quote: 'Saved me hours of follow-ups.',
          },
        ],
      })
    );
    expect(html).toContain('Test Creator');
    expect(html).toContain('Saved me hours of follow-ups.');
  });
});
