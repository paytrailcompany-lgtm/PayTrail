/**
 * Tax Rate Configuration & Calculators for Indian Creators & Freelancers
 *
 * IMPORTANT DISCLAIMER:
 * These rates reflect common provisions under the Indian Income Tax Act (1961) and GST Act (2017).
 * This calculator provides estimates only and does NOT constitute legal or tax advice.
 * Actual TDS rates depend on entity classification, PAN validity, and contract terms.
 * Always verify your tax treatment with a qualified Chartered Accountant (CA).
 */

import { calculateInvoiceTotals, roundHalfUpPaise } from '@/lib/invoice-math';

export interface TdsSectionOption {
  id: string;
  section: string;
  name: string;
  ratePercent: number;
  description: string;
  thresholdINR: number;
}

export const COMMON_TDS_RATES: TdsSectionOption[] = [
  {
    id: '194J_10',
    section: 'Section 194J',
    name: 'Professional & Creative Services (Standard)',
    ratePercent: 10,
    description: 'Most common for content creation, brand sponsorships, and creative direction.',
    thresholdINR: 30000,
  },
  {
    id: '194J_2',
    section: 'Section 194J(a)',
    name: 'Technical Services / Software Consulting',
    ratePercent: 2,
    description: 'Applicable when engagement is classified strictly as technical or software services.',
    thresholdINR: 30000,
  },
  {
    id: '194C_individual_1',
    section: 'Section 194C',
    name: 'Contract Work (Individual / Sole Proprietor)',
    ratePercent: 1,
    description: 'Used when agency contracts creator for content production as a contractor contract.',
    thresholdINR: 30000,
  },
  {
    id: '194C_company_2',
    section: 'Section 194C',
    name: 'Contract Work (Pvt Ltd / LLP Agency)',
    ratePercent: 2,
    description: 'Contractor TDS rate applied when payee is a registered corporate entity.',
    thresholdINR: 30000,
  },
  {
    id: '194O_1',
    section: 'Section 194O',
    name: 'E-Commerce / Creator Marketplace Payouts',
    ratePercent: 1,
    description: 'Deducted by platforms routing creator commerce and affiliate sales.',
    thresholdINR: 500000,
  },
  {
    id: '194R_10',
    section: 'Section 194R',
    name: 'Benefits / Perquisites (Barter & Gifted Products — Review with CA)',
    ratePercent: 10,
    description: 'May apply to non-cash brand perks/barter value above ₹20,000/yr. Confirm applicability and valuation with a CA (not tax advice).',
    thresholdINR: 20000,
  },
  {
    id: 'none_0',
    section: 'No TDS',
    name: 'No TDS / Below Threshold (0%)',
    ratePercent: 0,
    description: 'Use when TDS does not apply to this engagement (confirm with your CA).',
    thresholdINR: 0,
  },
  {
    id: 'custom',
    section: 'Custom Rate',
    name: 'Custom TDS Rate agreed in Contract',
    ratePercent: 0,
    description: 'Enter a custom percentage specified in your Master Services Agreement (MSA).',
    thresholdINR: 0,
  },
];

export interface TdsCalculationInput {
  dealAmountINR: number; // In rupees
  tdsRatePercent: number; // e.g. 10
  gstRatePercent?: number; // e.g. 18 or 0
  isGstRegistered?: boolean;
  isIntraState?: boolean; // true = CGST + SGST, false = IGST
}

export interface TdsCalculationResult {
  dealAmountINR: number;
  tdsRatePercent: number;
  tdsAmountINR: number;
  gstRatePercent: number;
  gstAmountINR: number;
  totalInvoiceAmountINR: number;
  invoiceTotalINR: number;
  expectedBankPayoutINR: number;
  expectedBankAmountINR: number;
  effectiveTakeHomePercent: number;
  thresholdINR: number;
  isAboveThreshold: boolean;
  cbdtRuleNote: string;
  caDisclaimer: string;
}

/**
 * Calculates TDS, GST, and Take-Home Bank Amount
 * Adheres strictly to CBDT Circular No. 23/2017:
 * TDS is deducted on the base contract value excluding GST.
 */
export function calculateCreatorTds(input: TdsCalculationInput): TdsCalculationResult {
  const { dealAmountINR, tdsRatePercent, gstRatePercent = 0 } = input;
  const safeDeal = Math.max(0, Number(dealAmountINR) || 0);
  const safeTdsRate = Math.max(0, Math.min(100, Number(tdsRatePercent) || 0));
  const safeGstRate = Math.max(0, Math.min(100, Number(gstRatePercent) || 0));

  const basePaise = roundHalfUpPaise(safeDeal * 100);
  const totals = calculateInvoiceTotals({
    lineItems: [
      {
        id: 'tds-calc-item',
        description: 'Deal Value',
        quantity: 1,
        unit_price_paise: basePaise,
        amount_paise: basePaise,
      },
    ],
    gstRate: safeGstRate,
    tdsRate: safeTdsRate,
  });

  // 1. TDS deducted strictly on base amount (excluding GST)
  const tdsAmountINR = totals.tds_paise / 100;

  // 2. GST calculated on base amount
  const gstAmountINR = totals.tax_paise / 100;

  // 3. Total invoice value billed to brand
  const totalInvoiceAmountINR = totals.total_paise / 100;

  // 4. Expected bank credit (Invoice Total minus TDS deducted by brand)
  const expectedBankPayoutINR = totals.expected_payout_paise / 100;

  // 5. Effective take-home percentage vs base deal
  const effectiveTakeHomePercent =
    safeDeal > 0 ? Math.round(((expectedBankPayoutINR - gstAmountINR) / safeDeal) * 1000) / 10 : 100;

  const thresholdINR = 30000;
  const isAboveThreshold = safeDeal >= thresholdINR;

  return {
    dealAmountINR: safeDeal,
    tdsRatePercent: safeTdsRate,
    tdsAmountINR,
    gstRatePercent: safeGstRate,
    gstAmountINR,
    totalInvoiceAmountINR,
    invoiceTotalINR: totalInvoiceAmountINR,
    expectedBankPayoutINR,
    expectedBankAmountINR: expectedBankPayoutINR,
    effectiveTakeHomePercent,
    thresholdINR,
    isAboveThreshold,
    cbdtRuleNote:
      'Per CBDT Circular 23/2017, TDS is deducted only on the contract value excluding GST component, provided GST is indicated separately on the invoice.',
    caDisclaimer:
      'These calculations are automated estimates based on provisions of the Indian Income Tax Act (1961) and do not constitute formal legal or tax counsel. Please verify your final tax positions with a qualified Chartered Accountant (CA).',
  };
}
