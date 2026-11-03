import { describe, it, expect } from 'vitest';
import { buildReminderEmailHtml } from './resend';

describe('Transactional Reminder Email Templates', () => {
  const baseParams = {
    recipient: {
      name: 'Pooja Accounts',
      email: 'finance@sponsor.com',
      role: 'finance',
    },
    creator: {
      full_name: 'Tanmay Bhat',
      business_name: 'Tanmay Bhat Studios',
      email: 'tanmay@creator.in',
      upi_id: 'tanmay@okhdfcbank',
      bank_details: {
        account_number: '1234567890',
        ifsc: 'HDFC0001234',
        bank_name: 'HDFC Bank',
        beneficiary_name: 'Tanmay Bhat Studios',
      },
    },
    deal: {
      id: 'deal-1',
      campaign_name: 'Diwali Festive Video',
      deliverables: '1 YouTube Dedicated Video',
    },
    milestone: {
      id: 'm-1',
      label: 'advance',
      custom_label: null,
      amount_paise: 12500000, // ₹1,25,000
      due_date: '2026-11-10',
      daysDiff: 3,
    },
    invoice: {
      id: 'inv-1',
      invoice_number: 'INV-2026-001',
      total_paise: 14750000,
    },
    offsetDays: 3,
  };

  it('generates compliant overdue email template with UPI and bank details', () => {
    const result = buildReminderEmailHtml(baseParams);

    expect(result.subject).toContain('Payment Follow-up: Diwali Festive Video');
    expect(result.html).toContain('₹1,25,000');
    expect(result.html).toContain('tanmay@okhdfcbank');
    expect(result.html).toContain('HDFC0001234');
    expect(result.html).toContain('INV-2026-001');
    expect(result.text).toContain('Pooja Accounts');
  });

  it('generates polite upcoming reminder for negative offset', () => {
    const upcomingParams = {
      ...baseParams,
      offsetDays: -3,
      milestone: { ...baseParams.milestone, daysDiff: -3 },
    };

    const result = buildReminderEmailHtml(upcomingParams);
    expect(result.subject).toContain('Upcoming Payment:');
    expect(result.html).toContain('friendly reminder regarding the upcoming payment milestone');
  });

  it('escapes malicious HTML and script tags to prevent XSS injection in email templates', () => {
    const maliciousParams = {
      ...baseParams,
      creator: {
        ...baseParams.creator,
        business_name: '<script>alert("xss")</script> Studios',
      },
      deal: {
        ...baseParams.deal,
        campaign_name: 'Summer Promo <img src=x onerror=alert(1)>',
      },
      recipient: {
        ...baseParams.recipient,
        name: '<b>Finance Boss</b>',
      },
    };

    const result = buildReminderEmailHtml(maliciousParams);

    expect(result.html).not.toContain('<script>');
    expect(result.html).not.toContain('<img src=x');
    expect(result.html).not.toContain('<b>Finance Boss</b>');
    expect(result.html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;&#x2F;script&gt; Studios');
    expect(result.html).toContain('&lt;b&gt;Finance Boss&lt;&#x2F;b&gt;');
  });
});
