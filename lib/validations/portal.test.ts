import { describe, it, expect } from 'vitest';
import {
  brandApproveSchema,
  brandRequestChangesSchema,
  brandRaiseDisputeSchema,
  brandClaimPaymentSchema,
} from './portal';

describe('Brand Approval Portal Validations', () => {
  describe('brandApproveSchema', () => {
    it('accepts approval with or without expected payment date', () => {
      const withDate = brandApproveSchema.safeParse({
        expectedPaymentDate: '2026-11-20',
        notes: 'Approved by finance',
      });
      expect(withDate.success).toBe(true);

      const empty = brandApproveSchema.safeParse({});
      expect(empty.success).toBe(true);
    });

    it('rejects invalid date formats', () => {
      const result = brandApproveSchema.safeParse({
        expectedPaymentDate: '20-11-2026',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('brandRequestChangesSchema', () => {
    it('validates change request details with contact info', () => {
      const valid = brandRequestChangesSchema.safeParse({
        contactName: 'Rahul Verma',
        contactEmail: 'rahul@brand.com',
        reason: 'Please add our Purchase Order number PO-98721 to the invoice header.',
      });
      expect(valid.success).toBe(true);
    });

    it('rejects short reasons or invalid emails', () => {
      const shortReason = brandRequestChangesSchema.safeParse({
        contactName: 'Rahul',
        contactEmail: 'rahul@brand.com',
        reason: 'Fix',
      });
      expect(shortReason.success).toBe(false);

      const invalidEmail = brandRequestChangesSchema.safeParse({
        contactName: 'Rahul',
        contactEmail: 'not-an-email',
        reason: 'Valid reason exceeding 5 characters',
      });
      expect(invalidEmail.success).toBe(false);
    });
  });

  describe('brandRaiseDisputeSchema', () => {
    it('validates dispute reasons', () => {
      const valid = brandRaiseDisputeSchema.safeParse({
        contactName: 'Sarah Jenkins',
        contactEmail: 'sarah@agency.com',
        reason: 'Deliverable 2 video was not approved according to the brand guidelines.',
      });
      expect(valid.success).toBe(true);
    });
  });

  describe('brandClaimPaymentSchema', () => {
    it('validates UTR, date, and payment method', () => {
      const valid = brandClaimPaymentSchema.safeParse({
        utr: 'HDFC000123456789',
        paidDate: '2026-11-05',
        paymentMethod: 'neft',
        contactEmail: 'finance@brand.com',
      });
      expect(valid.success).toBe(true);
    });

    it('rejects invalid UTR with special characters', () => {
      const invalid = brandClaimPaymentSchema.safeParse({
        utr: 'UTR$#@!',
        paidDate: '2026-11-05',
        contactEmail: 'finance@brand.com',
      });
      expect(invalid.success).toBe(false);
    });
  });
});
