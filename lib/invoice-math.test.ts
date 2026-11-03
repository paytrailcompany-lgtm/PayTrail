import { describe, it, expect } from 'vitest';
import {
  calculateInvoiceTotals,
  generateUpiPaymentUrl,
  generateNextInvoiceNumber,
  generateUpiQrCodeDataUrl,
} from './invoice-math';

describe('Invoice Math & Tax Engine', () => {
  it('calculates 18% GST and 10% TDS (Sec 194J) on professional deal', () => {
    // Deal subtotal: ₹1,00,000 (10,000,000 paise)
    const lineItems = [
      {
        id: 'item-1',
        description: 'Dedicated YouTube Video + 2 Instagram Reels',
        quantity: 1,
        unit_price_paise: 10000000,
        amount_paise: 10000000,
      },
    ];

    const totals = calculateInvoiceTotals({
      lineItems,
      gstRate: 18,
      tdsRate: 10,
      isIntraState: false, // Inter-state (IGST)
    });

    expect(totals.subtotal_paise).toBe(10000000); // ₹1,00,000
    expect(totals.tax_paise).toBe(1800000); // 18% GST = ₹18,000
    expect(totals.igst_paise).toBe(1800000);
    expect(totals.cgst_paise).toBe(0);
    expect(totals.sgst_paise).toBe(0);
    expect(totals.total_paise).toBe(11800000); // Total Invoiced = ₹1,18,000

    // TDS 10% on taxable subtotal (₹1,00,000) = ₹10,000 (1,000,000 paise)
    expect(totals.tds_paise).toBe(1000000);
    // Expected Net Bank Payout = Total Invoiced (₹1,18,000) - TDS (₹10,000) = ₹1,08,000
    expect(totals.expected_payout_paise).toBe(10800000);
  });

  it('splits tax into CGST and SGST for intra-state supply', () => {
    const lineItems = [
      {
        id: 'item-1',
        description: 'Brand Deliverable',
        quantity: 1,
        unit_price_paise: 5000000, // ₹50,000
        amount_paise: 5000000,
      },
    ];

    const totals = calculateInvoiceTotals({
      lineItems,
      gstRate: 18,
      tdsRate: 0,
      isIntraState: true, // Intra-state (CGST 9% + SGST 9%)
    });

    expect(totals.subtotal_paise).toBe(5000000);
    expect(totals.tax_paise).toBe(900000); // 18% = ₹9,000
    expect(totals.cgst_paise).toBe(450000); // 9% = ₹4,500
    expect(totals.sgst_paise).toBe(450000); // 9% = ₹4,500
    expect(totals.igst_paise).toBe(0);
    expect(totals.total_paise).toBe(5900000);
    expect(totals.expected_payout_paise).toBe(5900000);
  });

  it('handles GST-exempt / unregistered creators with 1% Sec 194C TDS', () => {
    const lineItems = [
      {
        id: 'item-1',
        description: 'Podcast Sponsorship',
        quantity: 1,
        unit_price_paise: 2500000, // ₹25,000
        amount_paise: 2500000,
      },
    ];

    const totals = calculateInvoiceTotals({
      lineItems,
      gstRate: 0, // Unregistered / exempt
      tdsRate: 1, // 1% TDS Sec 194C
    });

    expect(totals.subtotal_paise).toBe(2500000);
    expect(totals.tax_paise).toBe(0);
    expect(totals.total_paise).toBe(2500000);
    expect(totals.tds_paise).toBe(25000); // 1% = ₹250
    expect(totals.expected_payout_paise).toBe(2475000); // ₹24,750
  });

  it('generates standard NPCI UPI payment URL with exact rupees and 2 decimal points', () => {
    const url = generateUpiPaymentUrl({
      upiId: 'tanmay@okhdfcbank',
      payeeName: 'Tanmay Bhat Media',
      amountPaise: 12500000, // ₹1,25,000.00
      invoiceNumber: 'INV-2026-001',
    });

    expect(url).toBe(
      'upi://pay?pa=tanmay@okhdfcbank&pn=Tanmay%20Bhat%20Media&am=125000.00&cu=INR&tn=Invoice%20INV-2026-001'
    );
  });

  it('generates sequential invoice numbers per user', () => {
    // If no prior invoices for this year
    expect(generateNextInvoiceNumber([], 2026)).toBe('INV-2026-001');

    // If existing invoices exist
    const existing = ['INV-2026-001', 'INV-2026-002', 'INV-2025-014'];
    expect(generateNextInvoiceNumber(existing, 2026)).toBe('INV-2026-003');

    // Handles arbitrary strings gracefully
    const messy = ['INV-2026-005', 'DRAFT-01', 'INV-2026-008'];
    expect(generateNextInvoiceNumber(messy, 2026)).toBe('INV-2026-009');
  });

  it('generates valid QR code data URL', async () => {
    const upiUrl = 'upi://pay?pa=creator@upi&pn=Creator&am=100.00&cu=INR&tn=Test';
    const qrDataUrl = await generateUpiQrCodeDataUrl(upiUrl);

    expect(qrDataUrl).toBeDefined();
    expect(qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });
});

