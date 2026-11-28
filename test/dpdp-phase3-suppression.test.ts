import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  hashIdentifierForSuppression,
  maskIdentifier,
  signOptOutToken,
  verifyOptOutToken,
} from '@/lib/dpdp/hashing';
import {
  contactSchema,
  createContactSchema,
} from '@/lib/validations/brand';
import {
  selectBestContact,
  selectBestWhatsAppContact,
  type EngineContact,
} from '@/lib/reminder-engine';
import { buildReminderEmailHtml } from '@/lib/resend';

describe('DPDP Phase 3: Privacy-Preserving Identifier Hashing & Masking', () => {
  it('normalizes and deterministically hashes emails', () => {
    const email1 = 'Priya.Mehta@Brand.COM';
    const email2 = '  priya.mehta@brand.com  ';
    const hash1 = hashIdentifierForSuppression(email1);
    const hash2 = hashIdentifierForSuppression(email2);

    expect(hash1).toBeTruthy();
    expect(hash1).toHaveLength(64); // SHA-256 hex string
    expect(hash1).toBe(hash2);
  });

  it('normalizes and deterministically hashes phone numbers across spacing and hyphens', () => {
    const phone1 = '+91 98765-43210';
    const phone2 = '+919876543210';
    const hash1 = hashIdentifierForSuppression(phone1);
    const hash2 = hashIdentifierForSuppression(phone2);

    expect(hash1).toBeTruthy();
    expect(hash1).toHaveLength(64);
    expect(hash1).toBe(hash2);
  });

  it('masks emails without revealing sensitive identity parts', () => {
    const masked = maskIdentifier('priya.mehta@brand.com');
    expect(masked).toContain('@');
    expect(masked).not.toBe('priya.mehta@brand.com');
    expect(masked.startsWith('p')).toBe(true);
    expect(masked).toContain('*');
  });

  it('masks phone numbers preserving country prefix and last 2 digits only', () => {
    const masked = maskIdentifier('+919876543210');
    expect(masked.startsWith('+91')).toBe(true);
    expect(masked.endsWith('10')).toBe(true);
    expect(masked).toContain('******');
  });
});

describe('DPDP Phase 3: Signed 1-Click Opt-Out Tokens', () => {
  it('signs and verifies a valid opt-out token with email payload', () => {
    const token = signOptOutToken({
      email: 'finance@brand.com',
      phone: '+919876543210',
      ttlDays: 30,
    });

    expect(token).toBeTruthy();
    expect(token).toContain('.');

    const verified = verifyOptOutToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.email).toBe('finance@brand.com');
    expect(verified?.phone).toBe('+919876543210');
    expect(verified?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it('rejects tampered opt-out tokens', () => {
    const token = signOptOutToken({ email: 'user@brand.com' });
    const parts = token.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({ email: 'hacker@brand.com', exp: Math.floor(Date.now() / 1000) + 1000 })
    ).toString('base64url');
    const tamperedToken = `${tamperedPayload}.${parts[1]}`;

    expect(verifyOptOutToken(tamperedToken)).toBeNull();
  });

  it('rejects expired opt-out tokens', () => {
    const expiredToken = signOptOutToken({
      email: 'expired@brand.com',
      ttlDays: -1, // Expired yesterday
    });

    expect(verifyOptOutToken(expiredToken)).toBeNull();
  });
});

describe('DPDP Phase 3: Creator Contact Warranty Validation', () => {
  const brandId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

  it('rejects createContactSchema when consentWarranty is false or absent', () => {
    const inputWithoutWarranty = {
      brandId,
      name: 'Rohan Sharma',
      role: 'finance',
      email: 'rohan@brand.com',
      phone: '+91 9876543210',
    };

    const res1 = createContactSchema.safeParse(inputWithoutWarranty);
    expect(res1.success).toBe(false);

    const inputWithFalseWarranty = {
      ...inputWithoutWarranty,
      consentWarranty: false,
    };
    const res2 = createContactSchema.safeParse(inputWithFalseWarranty);
    expect(res2.success).toBe(false);
  });

  it('accepts createContactSchema when consentWarranty is confirmed (boolean or on)', () => {
    const inputWithTrue = {
      brandId,
      name: 'Rohan Sharma',
      role: 'finance',
      email: 'rohan@brand.com',
      phone: '+91 9876543210',
      consentWarranty: true,
    };
    expect(createContactSchema.safeParse(inputWithTrue).success).toBe(true);

    const inputWithOn = {
      brandId,
      name: 'Rohan Sharma',
      role: 'marketing',
      email: 'rohan@brand.com',
      consentWarranty: 'on',
    };
    expect(createContactSchema.safeParse(inputWithOn).success).toBe(true);
  });

  it('maintains backward compatibility for contactSchema without warranty required', () => {
    const input = {
      brandId,
      name: 'Rohan Sharma',
      role: 'agency',
      email: 'rohan@agency.com',
    };
    expect(contactSchema.safeParse(input).success).toBe(true);
  });
});

describe('DPDP Phase 3: Reminder Engine Opt-Out & Suppression', () => {
  const contacts: EngineContact[] = [
    {
      id: 'c1',
      brand_id: 'b1',
      name: 'Priya Mehta (Opted Out)',
      role: 'finance',
      email: 'priya@brand.com',
      phone: '+919876543210',
      is_opted_out: true,
    },
    {
      id: 'c2',
      brand_id: 'b1',
      name: 'Amit Kumar (Active)',
      role: 'marketing',
      email: 'amit@brand.com',
      phone: '+919876543211',
      is_opted_out: false,
    },
  ];

  it('selectBestContact ignores opted-out contacts and falls back to active contact', () => {
    const selected = selectBestContact(contacts);
    expect(selected).not.toBeNull();
    expect(selected?.id).toBe('c2');
    expect(selected?.name).toBe('Amit Kumar (Active)');
  });

  it('selectBestWhatsAppContact ignores opted-out contacts', () => {
    const selected = selectBestWhatsAppContact(contacts);
    expect(selected).not.toBeNull();
    expect(selected?.id).toBe('c2');
    expect(selected?.phone).toBe('+919876543211');
  });

  it('returns null if all contacts have opted out', () => {
    const allOptedOut: EngineContact[] = [
      {
        id: 'c1',
        brand_id: 'b1',
        name: 'Contact 1',
        role: 'finance',
        email: 'c1@brand.com',
        phone: '+919876543210',
        is_opted_out: true,
      },
    ];

    expect(selectBestContact(allOptedOut)).toBeNull();
    expect(selectBestWhatsAppContact(allOptedOut)).toBeNull();
  });
});

describe('DPDP Phase 3: Email Reminder Notice of Processing & Opt-Out Link', () => {
  it('includes plain DPDP statutory notice and 1-click opt-out link in reminder emails', () => {
    const emailResult = buildReminderEmailHtml({
      recipient: {
        name: 'Finance Manager',
        email: 'finance@megabrand.com',
        role: 'finance',
      },
      creator: {
        full_name: 'Ananya Verma',
        business_name: 'Ananya Media Studio',
        upi_id: 'ananya@okaxis',
      },
      deal: {
        id: 'deal-123',
        campaign_name: 'Summer Launch 2026',
        deliverables: '2 Instagram Reels',
      },
      milestone: {
        id: 'm-456',
        label: 'Final Settlement',
        custom_label: 'Final Settlement Milestone',
        amount_paise: 5000000,
        due_date: '2026-12-01',
        daysDiff: 0,
      },
      offsetDays: 0,
    });

    // Check HTML contents
    expect(emailResult.html).toContain('Digital Personal Data Protection Act, 2023');
    expect(emailResult.html).toContain('/data-request/opt-out?token=');
    expect(emailResult.html).toContain('/data-request');
    expect(emailResult.html).toContain('Unsubscribe & Stop Reminders');

    // Check Plain Text contents
    expect(emailResult.text).toContain('NOTICE OF PROCESSING (Digital Personal Data Protection Act, 2023)');
    expect(emailResult.text).toContain('/data-request/opt-out?token=');
    expect(emailResult.text).toContain('/data-request');
  });
});
