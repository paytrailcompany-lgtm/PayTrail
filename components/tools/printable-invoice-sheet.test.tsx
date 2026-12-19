import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrintableInvoiceSheet, type FreeInvoiceData } from './printable-invoice-sheet';

const baseData: FreeInvoiceData = {
  invoiceNumber: 'INV-2026-010',
  issueDate: '2026-11-01',
  dueDate: '2026-11-15',
  creatorBusinessName: '',
  creatorFullName: '',
  creatorAddress: 'Mumbai, MH',
  creatorPan: 'ABCDE1234F',
  creatorGstin: '',
  creatorUpiId: 'creator@upi',
  clientName: 'Nova Skincare',
  clientAddress: 'Bengaluru, KA',
  clientGstin: '',
  lineItems: [
    {
      id: '1',
      description: 'Instagram Reel Deliverable',
      quantity: 1,
      rateINR: 100000,
      amountINR: 100000,
    },
  ],
  gstRate: 18,
  tdsRate: 10,
  isIntraState: true,
};

describe('PrintableInvoiceSheet Phase 1 Correctness', () => {
  it('renders BILL OF SUPPLY with no TAX INVOICE wording or GST lines when GSTIN is missing', () => {
    const html = renderToStaticMarkup(<PrintableInvoiceSheet data={baseData} />);
    expect(html).toContain('BILL OF SUPPLY');
    expect(html).not.toContain('TAX INVOICE');
    expect(html).not.toContain('computer-generated tax invoice');
    expect(html).not.toContain('CGST');
    expect(html).not.toContain('SGST');
    expect(html).not.toContain('IGST');
  });

  it('renders TAX INVOICE when creator has GSTIN and gstRate > 0, with amount in words equal to grand total BEFORE TDS', () => {
    const html = renderToStaticMarkup(
      <PrintableInvoiceSheet
        data={{
          ...baseData,
          creatorBusinessName: 'Aarav Studio',
          creatorGstin: '27AAAAA0000A1Z5',
          gstRate: 18,
          tdsRate: 10,
          isIntraState: false,
        }}
      />
    );

    expect(html).toContain('TAX INVOICE');
    expect(html).toContain('IGST (18%)');
    // Grand total = ₹1,00,000 + ₹18,000 GST = ₹1,18,000 (BEFORE ₹10,000 TDS)
    expect(html).toContain('INR One Lakh Eighteen Thousand Only');
    expect(html).not.toContain('INR One Lakh Eight Thousand Only');
    expect(html).toContain('Less: TDS (10% on base):');
    expect(html).toContain('Net Payable:');
  });

  it('does not render "Beneficiary Beneficiary" placeholder when names are empty', () => {
    const html = renderToStaticMarkup(<PrintableInvoiceSheet data={baseData} />);
    expect(html).not.toContain('Beneficiary Beneficiary');
    expect(html).toContain('Beneficiary Name');
  });
});
