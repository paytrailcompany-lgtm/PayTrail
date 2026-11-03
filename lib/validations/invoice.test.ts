import { describe, it, expect } from 'vitest';
import { invoiceFormSchema } from './invoice.js';

describe('Invoice Form Validation', () => {
  const validData = {
    deal_id: '123e4567-e89b-12d3-a456-426614174000',
    milestone_id: null,
    invoice_number: 'INV-2026-001',
    issue_date: '2026-11-03',
    due_date: '2026-11-18',
    gst_rate: 18,
    tds_rate: 10,
    is_intra_state: false,
    line_items: [
      {
        id: '1',
        description: 'Brand Deliverables & Content',
        quantity: 1,
        unit_price_rupees: 100000,
      },
    ],
  };

  it('validates a compliant invoice payload', () => {
    const result = invoiceFormSchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('rejects when due date is before issue date', () => {
    const invalid = {
      ...validData,
      issue_date: '2026-11-20',
      due_date: '2026-11-10',
    };
    const result = invoiceFormSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('due date cannot be earlier');
    }
  });

  it('rejects empty line items', () => {
    const invalid = {
      ...validData,
      line_items: [],
    };
    const result = invoiceFormSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('rejects invalid invoice numbers', () => {
    const invalid = {
      ...validData,
      invoice_number: 'I',
    };
    const result = invoiceFormSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});

